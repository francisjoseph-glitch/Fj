import { useEffect, useRef, useState } from 'react';
import { readyItems, ReviewRow, toReviewItem, type ReviewItem } from '../components/ReviewRow';
import { Icon, Sheet } from '../components/ui';
import { loadAfcd } from '../lib/afcd';
import { classify, matchDish, photoPixels, type Guess } from '../lib/mealScan';
import { MEAL_LABELS, MEALS, type Food, type Meal } from '../lib/types';
import { useStore } from '../state/store';

type Stage =
  | { kind: 'start' }
  | { kind: 'working'; progress: number | null }
  | { kind: 'guesses'; guesses: Guess[] }
  | { kind: 'error'; message: string };

export function MealScan({ date, meal: startMeal, onBack, onDone }: { date: string; meal: Meal; onBack: () => void; onDone: () => void }) {
  const { state, dispatch } = useStore();
  const unit = state.settings.energyUnit;
  const [stage, setStage] = useState<Stage>({ kind: 'start' });
  const [photo, setPhoto] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [rows, setRows] = useState<ReviewItem[] | null>(null);
  const [meal, setMeal] = useState<Meal>(startMeal);
  const [generic, setGeneric] = useState<Food[] | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadAfcd().then(setGeneric).catch(() => setGeneric([]));
  }, []);
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo);
  }, [photo]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setPhoto(URL.createObjectURL(file));
    setRows(null);
    setPicked(new Set());
    setStage({ kind: 'working', progress: null });
    try {
      const pixels = await photoPixels(file);
      const { guesses } = await classify(pixels, (p) => setStage({ kind: 'working', progress: p }));
      setStage({ kind: 'guesses', guesses });
      if (guesses[0]) setPicked(new Set([guesses[0].label]));
    } catch (e) {
      setStage({ kind: 'error', message: (e as Error).message || 'Couldn’t read that photo.' });
    }
  }

  function review() {
    const own = [...state.customFoods, ...state.recentFoods];
    setRows([...picked].map((label, key) => toReviewItem(matchDish(label, own, generic ?? []), key)));
  }

  const ready = readyItems(rows ?? []);

  return (
    <Sheet title="Meal scan" onClose={onBack} full>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} data-testid="meal-photo" />
      <div className="stack">
        {!photo && (
          <p className="small muted">
            Take a photo of your plate from above. Tally guesses the dish on your phone, so the photo isn’t uploaded anywhere. It knows about 2,000 dishes but can’t weigh your serve, so check the amounts.
          </p>
        )}
        {photo && <img src={photo} alt="Your meal" className="meal-photo" />}
        <div className="row">
          <button className="btn primary grow" onClick={() => camera.current?.click()} disabled={stage.kind === 'working'}>
            <Icon name="camera" /> {photo ? 'Retake' : 'Take photo'}
          </button>
          <button className="btn grow" onClick={() => gallery.current?.click()} disabled={stage.kind === 'working'}>
            Choose photo
          </button>
        </div>

        {stage.kind === 'working' && (
          <p className="small" aria-live="polite">
            {stage.progress != null && stage.progress < 1
              ? `Downloading the food model, first time only: ${Math.round(stage.progress * 100)}%`
              : 'Looking at your meal…'}
          </p>
        )}
        {stage.kind === 'error' && <p className="notice error" role="alert">{stage.message}</p>}

        {stage.kind === 'guesses' && !rows && (
          <>
            <p className="section-title">What’s on the plate? Tick everything that fits.</p>
            <div className="stack tight" role="group" aria-label="Guesses">
              {stage.guesses.map((g) => (
                <label key={g.label} className="check guess">
                  <input
                    type="checkbox"
                    checked={picked.has(g.label)}
                    onChange={(e) =>
                      setPicked((s) => {
                        const n = new Set(s);
                        if (e.target.checked) n.add(g.label);
                        else n.delete(g.label);
                        return n;
                      })
                    }
                  />
                  <span className="grow">{g.label}</span>
                  <span className="small muted">{g.p >= 0.01 ? `${Math.round(g.p * 100)}%` : '<1%'}</span>
                </label>
              ))}
            </div>
            {stage.guesses[0] && stage.guesses[0].p < 0.2 && (
              <p className="tiny muted">Tally isn’t confident about this one. If none fit, go back and search instead.</p>
            )}
            <button className="btn primary block" disabled={picked.size === 0 || generic == null} onClick={review}>
              Find in the food database
            </button>
          </>
        )}

        {rows && (
          <>
            {rows.map((r) => (
              <ReviewRow
                key={r.key}
                row={r}
                title={r.spoken.text}
                unit={unit}
                onChange={(patch) => setRows((rs) => rs!.map((x) => (x.key === r.key ? { ...x, ...patch } : x)))}
              />
            ))}
            <label className="field">
              <span>Meal</span>
              <select value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
                {MEALS.map((m) => (
                  <option key={m} value={m}>{MEAL_LABELS[m]}</option>
                ))}
              </select>
            </label>
            <button
              className="btn primary block"
              disabled={ready.length === 0}
              onClick={() => {
                dispatch({ type: 'logFoods', items: ready, date, meal });
                onDone();
              }}
            >
              Log {ready.length} item{ready.length === 1 ? '' : 's'}
            </button>
            <button className="btn block" onClick={() => setRows(null)}>Back to guesses</button>
          </>
        )}
      </div>
    </Sheet>
  );
}
