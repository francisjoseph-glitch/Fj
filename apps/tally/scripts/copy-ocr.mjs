// Copies the text-recognition engine into public/ocr so Tally serves it itself.
// Nothing about a label photo ever leaves the phone: no third-party CDN, no cloud OCR.
import { copyFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = join(root, 'node_modules');
const out = join(root, 'public', 'ocr');
mkdirSync(out, { recursive: true });

const files = [
  [join(nm, 'tesseract.js', 'dist', 'worker.min.js'), 'worker.min.js'],
  [join(nm, '@tesseract.js-data', 'eng', '4.0.0_best_int', 'eng.traineddata.gz'), 'eng.traineddata.gz'],
];
const coreDir = join(nm, 'tesseract.js-core');
for (const f of readdirSync(coreDir)) {
  // The worker picks one of these at run time depending on what the phone's browser supports.
  if (/^tesseract-core(-relaxedsimd|-simd)?-lstm\.wasm\.js$/.test(f)) files.push([join(coreDir, f), f]);
}

for (const [from, name] of files) {
  if (!existsSync(from)) throw new Error(`Missing ${from}. Run npm install first.`);
  copyFileSync(from, join(out, name));
}
console.log(`Copied ${files.length} OCR files to public/ocr`);
