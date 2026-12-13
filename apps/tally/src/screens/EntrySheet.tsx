import { useState } from 'react';
import { AmountPicker, type Amount } from '../components/AmountPicker';
import { NutritionTable } from '../components/NutritionTable';
import { Icon, Sheet } from '../components/ui';
import { isValidTime } from '../lib/dates';
import { scale } from '../lib/nutrition';
import { MEAL_LABELS, MEALS, type DiaryEntry, type Meal } from '../lib/types';
import { useStore } from '../state/store';

export function EntrySheet({ entry, onClose }: { entry: DiaryEntry; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const [amount, setAmount] = useState<Amount | null>(entry.grams != null ? { grams: entry.grams, servingLabel: entry.servingLabel } : null);
  const [meal, setMeal] = useState<Meal>(entry.meal);
  const [time, setTime] = useState(entry.time ?? '');
  const canResize = entry.per100g != null && entry.grams != null;
  const shown = canResize && amount ? scale(entry.per100g!, amount.grams) : entry.nutrients;

  function save() {
    if (canResize && amount && amount.grams !== entry.grams) {
      dispatch({ type: 'updateEntryAmount', id: entry.id, grams: amount.grams, servingLabel: amount.servingLabel });
    }
    if (meal !== entry.meal) dispatch({ type: 'moveEntry', id: entry.id, meal });
    if (time !== (entry.time ?? '')) dispatch({ type: 'setEntryTime', id: entry.id, time: time && isValidTime(time) ? time : null });
    onClose();
  }

  return (
    <Sheet title={entry.name} onClose={onClose}>
      <div className="stack">
        {entry.brand && <p className="muted">{entry.brand}</p>}
        {canResize && (
          <AmountPicker servings={[{ label: '100 g', grams: 100 }]} initialGrams={entry.grams} onChange={setAmount} />
        )}
        <div className="grid-2">
        <label className="field">
          <span>Meal</span>
          <select value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
            {MEALS.map((m) => (
              <option key={m} value={m}>{MEAL_LABELS[m]}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Time eaten</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        </div>
        <div className="card">
          <NutritionTable n={shown} unit={state.settings.energyUnit} />
        </div>
        <button className="btn primary block" onClick={save} disabled={canResize && !amount}>
          Save
        </button>
        <button
          className="btn danger block"
          onClick={() => {
            dispatch({ type: 'deleteEntry', id: entry.id });
            onClose();
          }}
        >
          <Icon name="trash" /> Remove from diary
        </button>
      </div>
    </Sheet>
  );
}
