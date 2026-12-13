import type { Food } from './types';
import { matchSpoken, type MatchedItem } from './voiceMatch';
import { singular } from './voiceParse';

export interface Guess {
  label: string;
  p: number;
}

type Msg =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'result'; id: number; guesses: Guess[]; ms: number }
  | { type: 'error'; id: number; message: string };

let worker: Worker | null = null;
let nextId = 1;

/** Draws the middle square of the photo at the model's input size. */
export async function photoPixels(file: Blob, size = 192): Promise<Uint8ClampedArray> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  bmp.close?.();
  return ctx.getImageData(0, 0, size, size).data;
}

/**
 * Guesses the dish in a photo. Runs in a background worker on the phone; the first call downloads
 * the model (about 11 MB), which is then kept for offline use.
 */
export function classify(pixels: Uint8ClampedArray, onProgress?: (fraction: number) => void): Promise<{ guesses: Guess[]; ms: number }> {
  worker ??= new Worker(new URL('./foodWorker.ts', import.meta.url), { type: 'module' });
  const id = nextId++;
  const base = new URL('models/food/', document.baseURI).href;
  return new Promise((resolve, reject) => {
    const w = worker!;
    const onMsg = (e: MessageEvent<Msg>) => {
      const m = e.data;
      if (m.type === 'progress') {
        if (m.total) onProgress?.(m.loaded / m.total);
        return;
      }
      if (m.id !== id) return;
      w.removeEventListener('message', onMsg);
      if (m.type === 'result') resolve({ guesses: m.guesses, ms: m.ms });
      else reject(new Error(m.message));
    };
    w.addEventListener('message', onMsg);
    w.onerror = (e) => {
      w.removeEventListener('message', onMsg);
      worker = null;
      reject(new Error(e.message || 'Meal scan stopped unexpectedly.'));
    };
    w.postMessage({ base, pixels, id });
  });
}

const STOP = new Set(['and', 'with', 'style', 'the', 'of', 'in', 'a', 'de', 'la', 'fried', 'food']);

/**
 * Finds database foods for a dish name. Tries the whole name first, then its main words,
 * so "Chicken curry" can still land on chicken if there's no curry in the database.
 */
export function matchDish(label: string, own: Food[], generic: Food[]): MatchedItem {
  const words = label.toLowerCase().replace(/[^a-z\s-]/g, ' ').split(/[\s-]+/).filter(Boolean).map(singular);
  const spoken = (food: string) => ({ text: label, quantity: 1, counted: false, unit: null, food });
  const whole = matchSpoken(spoken(words.join(' ')), own, generic);
  // Main words, longest first, give alternatives and a fallback when the whole name isn't found.
  const options: Food[] = [...whole.options];
  let fallback: MatchedItem | null = null;
  for (const w of [...words].filter((x) => x.length > 2 && !STOP.has(x)).sort((a, b) => b.length - a.length)) {
    const m = matchSpoken(spoken(w), own, generic);
    if (m.food && !fallback) fallback = m;
    for (const f of m.options.slice(0, 3)) if (!options.some((o) => o.id === f.id)) options.push(f);
  }
  const best = whole.food ? whole : fallback;
  if (!best) return whole;
  return { ...best, spoken: spoken(words.join(' ')), options: options.slice(0, 8) };
}
