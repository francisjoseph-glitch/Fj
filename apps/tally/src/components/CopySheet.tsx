import { useMemo, useState } from 'react';
import { addDays, friendlyDate, parseISODate } from '../lib/dates';
import { MEAL_LABELS, MEALS, type Meal } from '../lib/types';
import { MAX_COPY_DAYS } from '../state/reducer';
import { useStore } from '../state/store';
import { Sheet } from './ui';

/** Copy chosen diary entries to up to seven days at once. */
export function CopySheet({ ids, fromDate, onClose, onDone }: { ids: string[]; fromDate: string; onClose: () => void; onDone: () => void }) {
  const { dispatch } = useStore();
  const [start, setStart] = useState(addDays(fromDate, 1));
  const [picked, setPicked] = useState<Set<string>>(() => new Set([addDays(fromDate, 1)]));
  const [meal, setMeal] = useState<Meal | 'same'>('same');
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(start, i)), [start]);
  const full = picked.size >= MAX_COPY_DAYS;

  function toggle(d: string) {
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(d)) n.delete(d);
      else if (n.size < MAX_COPY_DAYS) n.add(d);
      return n;
    });
  }

  function copy() {
    dispatch({ type: 'copyEntries', ids, dates: [...picked].sort(), meal: meal === 'same' ? undefined : meal });
    onDone();
  }

  return (
    <Sheet title={`Copy ${ids.length} item${ids.length === 1 ? '' : 's'}`} onClose={onClose}>
      <div className="stack">
        <p className="small muted">Pick up to {MAX_COPY_DAYS} days. {picked.size} chosen.</p>
        <div className="row between">
          <button className="btn ghost" onClick={() => setStart(addDays(start, -14))}>Earlier</button>
          <button className="btn ghost" onClick={() => setStart(addDays(start, 14))}>Later</button>
        </div>
        <div className="day-grid" role="group" aria-label="Days to copy to">
          {days.map((d) => {
            const on = picked.has(d);
            const dt = parseISODate(d);
            return (
              <button
                key={d}
                className={`day-chip${on ? ' on' : ''}`}
                aria-pressed={on}
                aria-label={friendlyDate(d)}
                disabled={!on && full}
                onClick={() => toggle(d)}
              >
                <span className="tiny">{dt.toLocaleDateString('en-AU', { weekday: 'short' })}</span>
                <span>{dt.getDate()}</span>
                <span className="tiny">{dt.toLocaleDateString('en-AU', { month: 'short' })}</span>
              </button>
            );
          })}
        </div>
        <label className="field">
          <span>Meal</span>
          <select value={meal} onChange={(e) => setMeal(e.target.value as Meal | 'same')}>
            <option value="same">Keep the same meal</option>
            {MEALS.map((m) => (
              <option key={m} value={m}>{MEAL_LABELS[m]}</option>
            ))}
          </select>
        </label>
        <button className="btn primary block" disabled={picked.size === 0} onClick={copy}>
          Copy to {picked.size} day{picked.size === 1 ? '' : 's'}
        </button>
      </div>
    </Sheet>
  );
}
