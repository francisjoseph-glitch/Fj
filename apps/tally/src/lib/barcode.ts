import type { Food } from './types';

/** Barcodes compare equal ignoring leading zeros (UPC-A 12 digits vs EAN-13 with a leading 0). */
export function sameBarcode(a: string, b: string): boolean {
  return a.replace(/^0+/, '') === b.replace(/^0+/, '');
}

/** A food the user has saved or logged with this barcode, newest first. */
export function findLocalByBarcode(foods: Food[], code: string): Food | null {
  return foods.find((f) => f.barcode && sameBarcode(f.barcode, code)) ?? null;
}

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
type Detector = { detect(src: ImageBitmapSource): Promise<{ rawValue: string }[]> };
type DetectorCtor = { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };

/** Read a barcode from a still photo. Returns null when none is found. */
export async function decodeBarcodeFromImage(file: Blob): Promise<string | null> {
  const Native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
  if (Native) {
    try {
      const supported = (await Native.getSupportedFormats?.()) ?? FORMATS;
      const formats = FORMATS.filter((f) => supported.includes(f));
      if (formats.length) {
        const bitmap = await createImageBitmap(file);
        const found = await new Native({ formats }).detect(bitmap);
        if (found[0]?.rawValue) return found[0].rawValue;
      }
    } catch {
      // fall through to ZXing
    }
  }
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ]);
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
  hints.set(DecodeHintType.TRY_HARDER, true);
  const url = URL.createObjectURL(file);
  try {
    const result = await new BrowserMultiFormatReader(hints).decodeFromImageUrl(url);
    return result.getText();
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
