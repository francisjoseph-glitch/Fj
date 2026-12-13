import { useState, type FormEvent } from 'react';
import { defaultMealGoals, mealTargets, splitTotal } from '../lib/goals';
import { formatEnergy } from '../lib/nutrition';
import { MEAL_LABELS, MEALS, type EnergyUnit, type Meal, type MealGoals, type Targets } from '../lib/types';
import { parseNum, Sheet } from './ui';

type Key = keyof MealGoals;
const KEYS: Key[] = ['energy', 'protein', 'carbs', 'fat'];
const KEY_LABEL: Record<Key, string> = { energy: 'Energy', protein: 'Protein', carbs: 'Carbs', fat: 'Fat' };

type Draft = Record<Key, Record<Meal, string>>;
const toDraft = (g: MealGoals): Draft =>
  Object.fromEntries(KEYS.map((k) => [k, Object.fromEntries(MEALS.map((m) => [m, String(g[k][m])]))])) as Draft;

export function MealGoalsSheet({ initial, targets, unit, onClose, onSave }: {
  initial: MealGoals | null;
  targets: Targets;
  unit: EnergyUnit;
  onClose: () => void;
  onSave: (g: MealGoals) => void;
}) {
  const start = initial ?? defaultMealGoals();
  const sameAtStart = KEYS.every((k) => MEALS.every((m) => start[k][m] === start.energy[m]));
  const [draft, setDraft] = useState<Draft>(toDraft(start));
  const [same, setSame] = useState(sameAtStart);
  const shownKeys: Key[] = same ? ['energy'] : KEYS;

  const parsed = Object.fromEntries(
    KEYS.map((k) => [k, Object.fromEntries(MEALS.map((m) => [m, parseNum(draft[same ? 'energy' : k][m]) ?? NaN]))]),
  ) as unknown as MealGoals;
  const totals = Object.fromEntries(KEYS.map((k) => [k, splitTotal(parsed[k])])) as Record<Key, number>;
  const valid = KEYS.every((k) => Math.abs(totals[k] - 100) < 0.5 && MEALS.every((m) => parsed[k][m] >= 0 && parsed[k][m] <= 100));

  const set = (k: Key, m: Meal) => (v: string) => setDraft((d) => ({ ...d, [k]: { ...d[k], [m]: v } }));

  function submit(e: FormEvent) {
    e.preventDefault();
    if (valid) onSave(parsed);
  }

  return (
    <Sheet title="Meal goals" onClose={onClose} full>
      <form className="stack" onSubmit={submit}>
        <p className="small muted">Share of each day's target, in %. Each row of four has to add up to 100.</p>
        <label className="check">
          <input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} />
          <span>Use the energy split for protein, carbs and fat too</span>
        </label>
        {shownKeys.map((k) => (
          <fieldset key={k} className="stack tight">
            <legend className="section-title">
              {same ? 'Energy and macros' : KEY_LABEL[k]}{' '}
              <span className={Math.abs(totals[k] - 100) < 0.5 ? 'muted' : 'over-text'}>({Math.round(totals[k] * 10) / 10}%)</span>
            </legend>
            <div className="grid-4">
              {MEALS.map((m) => (
                <label className="field" key={m}>
                  <span>{MEAL_LABELS[m]}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    aria-label={`${KEY_LABEL[k]} % for ${MEAL_LABELS[m]}`}
                    value={draft[k][m]}
                    onChange={(e) => set(k, m)(e.target.value)}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        {valid && (
          <div className="card small">
            {MEALS.map((m) => {
              const t = mealTargets(targets, parsed, m);
              return (
                <div className="row between" key={m}>
                  <span>{MEAL_LABELS[m]}</span>
                  <span className="muted">{formatEnergy(t.kj, unit)} · P {t.protein} · C {t.carbs} · F {t.fat} g</span>
                </div>
              );
            })}
          </div>
        )}
        <button className="btn primary block" type="submit" disabled={!valid}>Save meal goals</button>
      </form>
    </Sheet>
  );
}
