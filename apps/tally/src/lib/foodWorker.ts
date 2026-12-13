/// <reference lib="webworker" />
import { buildNet, topLabels, type FoodNet, type ModelSpec } from './foodNet';

let net: Promise<FoodNet> | null = null;

async function fetchWithProgress(url: string, onProgress: (loaded: number, total: number) => void): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Couldn't download the food model (${res.status}).`);
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    loaded += value.length;
    onProgress(loaded, total);
  }
  const out = new Uint8Array(loaded);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out.buffer;
}

function load(base: string): Promise<FoodNet> {
  net ??= (async () => {
    const spec = (await (await fetch(new URL('model.json', base))).json()) as ModelSpec;
    const weights = await fetchWithProgress(new URL('weights.bin', base).href, (loaded, total) =>
      postMessage({ type: 'progress', loaded, total }),
    );
    return buildNet(spec, weights);
  })();
  net.catch(() => (net = null));
  return net;
}

self.onmessage = async (e: MessageEvent<{ base: string; pixels: Uint8ClampedArray; id: number }>) => {
  const { base, pixels, id } = e.data;
  try {
    const model = await load(base);
    const started = performance.now();
    const probs = model.run(pixels, 4);
    postMessage({ type: 'result', id, guesses: topLabels(model, probs, 6), ms: Math.round(performance.now() - started) });
  } catch (err) {
    postMessage({ type: 'error', id, message: (err as Error).message });
  }
};
