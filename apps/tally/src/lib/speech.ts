/** Minimal types for the browser speech recogniser, which isn't in TypeScript's DOM library. */
interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
export interface Recogniser {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type Ctor = new () => Recogniser;

export function speechSupported(): boolean {
  return getCtor() != null;
}

function getCtor(): Ctor | null {
  const w = globalThis as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access is off. Allow it in your browser settings, or type instead.',
  'service-not-allowed': 'Speech recognition isn’t available here. On iPhone, turn on Siri, or type and use the keyboard’s mic.',
  'no-speech': 'Didn’t catch anything. Try again a little closer to the phone.',
  network: 'Speech recognition needs an internet connection. You can still type.',
  'audio-capture': 'No microphone found.',
};

/**
 * Listens once and reports the text as it comes in. Returns a stop function.
 * Speech is turned into text by the phone's own speech service (Apple or Google).
 */
export function listen(onText: (finalText: string, interim: string) => void, onDone: (error?: string) => void): () => void {
  const Ctor = getCtor();
  if (!Ctor) {
    onDone('Speech recognition isn’t available in this browser. Type instead, or use the keyboard’s mic.');
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = 'en-AU';
  rec.continuous = true;
  rec.interimResults = true;
  let finalText = '';
  let error: string | undefined;
  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += `${r[0].transcript} `;
      else interim += r[0].transcript;
    }
    onText(finalText.trim(), interim.trim());
  };
  rec.onerror = (e) => {
    if (e.error !== 'aborted') error = ERRORS[e.error] ?? 'Speech recognition stopped. You can type instead.';
  };
  rec.onend = () => onDone(error);
  try {
    rec.start();
  } catch {
    onDone('Couldn’t start the microphone. Type instead.');
  }
  return () => rec.stop();
}
