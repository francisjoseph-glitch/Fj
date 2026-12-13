import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Sheet } from '../components/ui';
import { decodeBarcodeFromImage, findLocalByBarcode } from '../lib/barcode';
import { isBarcode, lookupBarcode } from '../lib/off';
import type { Food } from '../lib/types';
import { useStore } from '../state/store';

type Status =
  | { kind: 'starting' }
  | { kind: 'scanning' }
  | { kind: 'no-camera'; reason: string }
  | { kind: 'looking-up'; code: string }
  | { kind: 'missing'; code: string; name?: string; incomplete: boolean }
  | { kind: 'error'; code: string }
  | { kind: 'reading-photo' }
  | { kind: 'photo-failed' };

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
type DetectorCtor = { new (opts: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };

/** Starts the camera and calls onCode with each barcode read. Returns a stop function. */
async function startCamera(video: HTMLVideoElement, onCode: (code: string) => void): Promise<() => void> {
  const Native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
  const supported = Native?.getSupportedFormats ? await Native.getSupportedFormats().catch(() => []) : [];
  const formats = FORMATS.filter((f) => supported.includes(f));

  if (Native && formats.length > 0) {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    video.srcObject = stream;
    await video.play();
    const detector = new Native({ formats });
    let stopped = false;
    const tick = async () => {
      if (stopped) return;
      try {
        const found = await detector.detect(video);
        if (found[0]?.rawValue) onCode(found[0].rawValue);
      } catch {
        // Frame not ready yet; try again on the next tick.
      }
      if (!stopped) setTimeout(tick, 200);
    };
    tick();
    return () => {
      stopped = true;
      stream.getTracks().forEach((t) => t.stop());
    };
  }

  // Safari and Firefox don't have BarcodeDetector, so fall back to ZXing (loaded only when needed).
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ]);
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]);
  const reader = new BrowserMultiFormatReader(hints);
  const controls = await reader.decodeFromConstraints({ video: { facingMode: 'environment' }, audio: false }, video, (result) => {
    if (result) onCode(result.getText());
  });
  return () => controls.stop();
}

function cameraError(err: unknown): string {
  const name = (err as Error)?.name;
  if (name === 'NotAllowedError') return 'Camera access is blocked. Allow it in your browser settings, or type the barcode below.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera found. Type the barcode below instead.';
  return "The camera couldn't start. Type the barcode below instead.";
}

export function Scanner({ initialCode, onBack, onFound, onCreate }: {
  initialCode?: string;
  onBack: () => void;
  onFound: (food: Food) => void;
  onCreate: (barcode: string, name: string | undefined, offHasProduct: boolean) => void;
}) {
  const { state } = useStore();
  const video = useRef<HTMLVideoElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const localFoods = useRef([...state.customFoods, ...state.recentFoods]);
  const stopRef = useRef<(() => void) | null>(null);
  const busy = useRef(false);
  const [status, setStatus] = useState<Status>({ kind: 'starting' });
  const [manual, setManual] = useState(initialCode ?? '');

  const lookup = useCallback(
    async (code: string) => {
      if (busy.current) return;
      busy.current = true;
      stopRef.current?.();
      stopRef.current = null;
      navigator.vibrate?.(40);
      // Foods you've saved come first, so products you added scan instantly, even offline.
      const local = findLocalByBarcode(localFoods.current, code);
      if (local) {
        busy.current = false;
        return onFound(local);
      }
      setStatus({ kind: 'looking-up', code });
      try {
        const result = await lookupBarcode(code);
        if (result.status === 'found') return onFound(result.food);
        setStatus({ kind: 'missing', code, name: result.status === 'incomplete' ? result.name : undefined, incomplete: result.status === 'incomplete' });
      } catch {
        setStatus({ kind: 'error', code });
      } finally {
        busy.current = false;
      }
    },
    [onFound],
  );

  useEffect(() => {
    if (initialCode) {
      lookup(initialCode);
      return;
    }
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      setStatus({ kind: 'no-camera', reason: 'Barcode scanning needs a secure (https) connection and a camera. Type the barcode below instead.' });
      return;
    }
    startCamera(video.current!, (code) => isBarcode(code) && lookup(code))
      .then((stop) => {
        if (cancelled) return stop();
        stopRef.current = stop;
        setStatus((s) => (s.kind === 'starting' ? { kind: 'scanning' } : s));
      })
      .catch((err) => !cancelled && setStatus({ kind: 'no-camera', reason: cameraError(err) }));
    return () => {
      cancelled = true;
      stopRef.current?.();
    };
  }, [initialCode, lookup]);

  async function fromPhoto(file: File | undefined) {
    if (!file) return;
    stopRef.current?.();
    stopRef.current = null;
    setStatus({ kind: 'reading-photo' });
    const code = await decodeBarcodeFromImage(file).catch(() => null);
    if (code && isBarcode(code)) lookup(code);
    else setStatus({ kind: 'photo-failed' });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (isBarcode(manual)) lookup(manual.trim());
  }

  const showVideo = status.kind === 'starting' || status.kind === 'scanning';

  return (
    <Sheet title="Scan barcode" onClose={onBack} full>
      <div className="stack">
        <div className="scanner" hidden={!showVideo}>
          <video ref={video} playsInline muted />
          <div className="frame" />
          <p className="status">{status.kind === 'starting' ? 'Starting camera…' : 'Point at a barcode'}</p>
        </div>
        {status.kind === 'no-camera' && <p className="notice">{status.reason}</p>}
        {status.kind === 'reading-photo' && <p className="muted" aria-live="polite">Reading the barcode in your photo…</p>}
        {status.kind === 'photo-failed' && (
          <p className="notice">Couldn't find a barcode in that photo. Get closer so the barcode fills most of the picture, keep it in focus, and avoid glare.</p>
        )}
        <button className="btn block" onClick={() => photoRef.current?.click()}>Take a photo of the barcode instead</button>
        <input ref={photoRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { fromPhoto(e.target.files?.[0]); e.target.value = ''; }} />
        {status.kind === 'looking-up' && <p className="muted" aria-live="polite">Looking up {status.code}…</p>}
        {status.kind === 'error' && (
          <p className="notice error">
            Couldn't reach Open Food Facts to look up {status.code}. Check your connection and try again.
          </p>
        )}
        {status.kind === 'missing' && (
          <div className="card stack">
            <p>
              {status.incomplete
                ? `${status.name ?? 'This product'} is in Open Food Facts, but without full nutrition information.`
                : `Barcode ${status.code} isn't in Open Food Facts yet.`}
            </p>
            <p className="muted small">Snap the nutrition panel and Tally fills in the numbers for you to check. It'll scan straight away next time.</p>
            <button className="btn primary block" onClick={() => onCreate(status.code, status.name, status.incomplete)}>
              Create this food
            </button>
          </div>
        )}
        <form className="row" onSubmit={submit}>
          <label className="field grow">
            <span>Or type the barcode</span>
            <input inputMode="numeric" pattern="[0-9]*" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 9300652010794" />
          </label>
          <button className="btn" type="submit" style={{ alignSelf: 'end' }} disabled={!isBarcode(manual)}>
            Look up
          </button>
        </form>
      </div>
    </Sheet>
  );
}
