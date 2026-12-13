import { useMemo, useState } from 'react';
import { Bar, Icon, Ring } from '../components/ui';
import { addDays, friendlyDate } from '../lib/dates';
import { energyValue, formatEnergy, formatGrams, sum } from '../lib/nutrition';
import { MEAL_LABELS, MEALS, type DiaryEntry, type Meal } from '../lib/types';
import { useStore } from '../state/store';
import { EntrySheet } from './EntrySheet';

export function Diary({ date, setDate, onAdd }: { date: string; setDate: (d: string) => void; onAdd: (meal: Meal) => void }) {
  const { state, dispatch, targets } = useStore();
  const unit = state.settings.energyUnit;
  const [editing, setEditing] = useState<DiaryEntry | null>(null);

  const dayEntries = useMemo(() => state.entries.filter((e) => e.date === date), [state.entries, date]);
  const yesterday = addDays(date, -1);
  const totals = sum(dayEntries.map((e) => e.nutrients));
  const target = targets ?? { kj: 0, protein: 0, fat: 0, carbs: 0 };
  const remaining = target.kj - totals.kj;

  return (
    <>
      <header className="topbar">
        <h1>Diary</h1>
        <div className="datenav">
          <button className="icon-btn" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}>
            <Icon name="left" />
          </button>
          <span className="label" aria-live="polite">{friendlyDate(date)}</span>
          <button className="icon-btn" aria-label="Next day" onClick={() => setDate(addDays(date, 1))}>
            <Icon name="right" />
          </button>
        </div>
      </header>

      <section className="card summary" aria-label="Today's totals">
        <Ring value={totals.kj} max={target.kj}>
          <div className="big">{energyValue(Math.abs(remaining), unit).toLocaleString('en-AU')}</div>
          <div className="small muted">{unit} {remaining >= 0 ? 'left' : 'over'}</div>
        </Ring>
        <div className="macros">
          <p className="small muted">
            {formatEnergy(totals.kj, unit)} of {formatEnergy(target.kj, unit)}
          </p>
          <Macro label="Protein" value={totals.protein} max={target.protein} color="var(--protein)" />
          <Macro label="Carbs" value={totals.carbs} max={target.carbs} color="var(--carbs)" />
          <Macro label="Fat" value={totals.fat} max={target.fat} color="var(--fat)" />
        </div>
      </section>

      {MEALS.map((meal) => {
        const items = dayEntries.filter((e) => e.meal === meal);
        const mealKj = items.reduce((t, e) => t + e.nutrients.kj, 0);
        const yesterdayCount = items.length === 0 ? state.entries.filter((e) => e.date === yesterday && e.meal === meal).length : 0;
        return (
          <section className="card" key={meal} aria-labelledby={`meal-${meal}`}>
            <div className="card-head">
              <h2 id={`meal-${meal}`}>{MEAL_LABELS[meal]}</h2>
              <span className="small muted">{items.length > 0 && formatEnergy(mealKj, unit)}</span>
            </div>
            {items.map((e) => (
              <button key={e.id} className="entry" onClick={() => setEditing(e)}>
                <div className="grow">
                  <div className="name">{e.name}</div>
                  <div className="meta">
                    {[e.brand, e.servingLabel ?? (e.grams != null ? formatGrams(e.grams) : 'Quick add')].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <span className="kj">{energyValue(e.nutrients.kj, unit).toLocaleString('en-AU')}</span>
              </button>
            ))}
            <div className="row" style={{ marginTop: items.length ? 8 : 0 }}>
              <button className="btn ghost" onClick={() => onAdd(meal)}>
                <Icon name="plus" /> Add food
              </button>
              {yesterdayCount > 0 && (
                <button className="btn ghost" onClick={() => dispatch({ type: 'copyMeal', fromDate: yesterday, toDate: date, meal })}>
                  Copy from yesterday ({yesterdayCount})
                </button>
              )}
            </div>
          </section>
        );
      })}

      {editing && <EntrySheet entry={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function Macro({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  return (
    <div className="macro">
      <div className="row between">
        <span>{label}</span>
        <span className="val">
          {Math.round(value)} / {Math.round(max)} g
        </span>
      </div>
      <Bar value={value} max={max} color={color} />
    </div>
  );
}
