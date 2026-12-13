/**
 * Reads text from a photo entirely on the phone. The engine and English model are served by Tally itself
 * (copied into /ocr at build time), so label photos never go to a third party.
 */

async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  return createImageBitmap(file, { imageOrientation: 'from-image' });
}

function canvasFor(bitmap: ImageBitmap, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Greyscale and stretch the contrast, which helps with glossy packs and dim kitchens. */
function prepareForOcr(bitmap: ImageBitmap): HTMLCanvasElement {
  const canvas = canvasFor(bitmap, 2000);
  const ctx = canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const grey = new Uint8ClampedArray(d.length / 4);
  const hist = new Uint32Array(256);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    grey[j] = g;
    hist[grey[j]]++;
  }
  // Ignore the darkest and brightest 1% when stretching so one glare spot doesn't flatten everything.
  const cut = grey.length * 0.01;
  let lo = 0;
  let hi = 255;
  for (let n = 0; lo < 255 && (n += hist[lo]) < cut; lo++);
  for (let n = 0; hi > 0 && (n += hist[hi]) < cut; hi--);
  const range = Math.max(1, hi - lo);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    const v = ((grey[j] - lo) * 255) / range;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export type OcrProgress = (stage: 'loading' | 'reading', fraction: number) => void;

export async function readTextFromPhoto(file: Blob, onProgress?: OcrProgress): Promise<string> {
  const bitmap = await loadBitmap(file);
  const canvas = prepareForOcr(bitmap);
  bitmap.close();
  const { createWorker, OEM, PSM } = await import('tesseract.js');
  const base = new URL('ocr/', document.baseURI).href;
  onProgress?.('loading', 0);
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: `${base}worker.min.js`,
    corePath: base,
    langPath: base.replace(/\/$/, ''),
    gzip: true,
    workerBlobURL: false,
    logger: (m) => {
      if (m.status === 'recognizing text') onProgress?.('reading', m.progress);
      else onProgress?.('loading', m.progress);
    },
  });
  try {
    // Nutrition panels are a table: reading them as one block keeps each row's label and numbers together.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' });
    let { data } = await worker.recognize(canvas);
    if (data.confidence < 40) {
      // Try again letting the engine find the layout itself; some panels are laid out sideways or in two blocks.
      await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
      const second = (await worker.recognize(canvas)).data;
      if (second.confidence > data.confidence) data = second;
    }
    return data.text;
  } finally {
    // Frees the 100 MB or so the engine holds; phones are short on memory.
    await worker.terminate();
  }
}

/** A JPEG no more than 1,600 px on its long side, for sharing to Open Food Facts. */
export async function photoForUpload(file: Blob): Promise<Blob> {
  const bitmap = await loadBitmap(file);
  const canvas = canvasFor(bitmap, 1600);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not compress the photo'))), 'image/jpeg', 0.85),
  );
}
