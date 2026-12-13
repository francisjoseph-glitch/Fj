import { useEffect, useRef, useState } from 'react';
import { readyItems, ReviewRow, toReviewItem, type ReviewItem } from '../components/ReviewRow';
import { Icon, Sheet } from '../components/ui';
import { loadAfcd } from '../lib/afcd';
import { listen, speechSupported } from '../lib/speech';
import { MEAL_LABELS, MEALS, type Food, type Meal } from '../lib/types';
import { matchSpoken } from '../lib/voiceMatch';
import { parseSpeech } from '../lib/voiceParse';
import { useStore } from '../state/store';


export function VoiceLog({ date, meal: startMeal, onBack, onDone }: { date: string; meal: Meal; onBack: () => void; onDone: () => void }) {
  const { state, dispatch } = useStore();
  const unit = state.settings.energyUnit;
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<ReviewItem[] | null>(null);
  const [meal, setMeal] = useState<Meal>(startMeal);
  const [generic, setGeneric] = useState<Food[] | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const base = useRef('');

  useEffect(() => {
    loadAfcd().then(setGeneric).catch(() => setGeneric([]));
    return () => stop.current?.();
  }, []);

  function toggleMic() {
    if (listening) {
      stop.current?.();
      return;
    }
    setError(null);
    base.current = text ? `${text.trim()}, ` : '';
    setListening(true);
    stop.current = listen(
      (finalText, inter) => {
        setText(base.current + finalText);
        setInterim(inter);
      },
      (err) => {
        setListening(false);
        setInterim('');
        stop.current = null;
        if (err) setError(err);
      },
    );
  }

  function review() {
    stop.current?.();
    const parsed = parseSpeech(text);
    if (parsed.meal) setMeal(parsed.meal);
    const own = [...state.customFoods, ...state.recentFoods];
    setRows(
      parsed.items.map((s, key) => toReviewItem(matchSpoken(s, own, generic ?? []), key)),
    );
  }

  function update(key: number, patch: Partial<ReviewItem>) {
    setRows((rs) => rs!.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  const ready = readyItems(rows ?? []);

  function log() {
    dispatch({
      type: 'logFoods',
      date,
      meal,
      items: ready,
    });
    onDone();
  }

  return (
    <Sheet title="Say what you ate" onClose={onBack} full>
      {!rows ? (
        <div className="stack">
          <p className="small muted">For example: “two eggs, a slice of toast and a flat white” or “200 grams of chicken with a cup of rice”.</p>
          <label className="field">
            <span>What you ate</span>
            <textarea
              rows={4}
              value={text + (interim ? ` ${interim}` : '')}
              onChange={(e) => setText(e.target.value)}
              readOnly={listening}
              maxLength={600}
              placeholder="Type, or tap the microphone"
            />
          </label>
          <div className="row">
            {speechSupported() && (
              <button className={`btn${listening ? ' danger' : ''}`} onClick={toggleMic} aria-pressed={listening}>
                <Icon name="mic" /> {listening ? 'Stop' : 'Speak'}
              </button>
            )}
            <button className="btn primary grow" onClick={review} disabled={!text.trim() || generic == null}>
              {generic == null ? 'Loading foods…' : 'Find foods'}
            </button>
          </div>
          {listening && <p className="small" aria-live="polite">Listening…</p>}
          {error && <p className="notice error" role="alert">{error}</p>}
          <p className="tiny muted">
            {speechSupported()
              ? 'Speech is turned into text by your phone’s speech service (Apple or Google), which processes the audio. Typing, or the mic on your keyboard, works just as well.'
              : 'This browser can’t listen directly. Tap the mic on your keyboard to dictate, then tap Find foods.'}
          </p>
        </div>
      ) : (
        <div className="stack">
          {rows.length === 0 && <p className="empty">Couldn’t pick out any foods. Go back and try wording it differently.</p>}
          {rows.map((r) => (
            <ReviewRow key={r.key} row={r} title={`“${r.spoken.text}”`} unit={unit} onChange={(patch) => update(r.key, patch)} />
          ))}
          <label className="field">
            <span>Meal</span>
            <select value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
              {MEALS.map((m) => (
                <option key={m} value={m}>{MEAL_LABELS[m]}</option>
              ))}
            </select>
          </label>
          <button className="btn primary block" disabled={ready.length === 0} onClick={log}>
            Log {ready.length} item{ready.length === 1 ? '' : 's'}
          </button>
          <button className="btn block" onClick={() => setRows(null)}>Back to edit</button>
        </div>
      )}
    </Sheet>
  );
}
