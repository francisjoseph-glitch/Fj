import { useMemo, useState } from 'react';
import { addDays, today } from '../lib/dates';
import { HELPING, NUTRIENT_LABEL, rankFoods, WATCHING, type InsightNutrient } from '../lib/insights';
import { energyValue } from '../lib/nutrition';
import { useStore } from '../state/store';
import { Bar, Segmented } from './ui';

const PERIODS = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
];

/** Which foods gave you the most of the good stuff, and the most of what's worth watching. */
export function InsightsCard() {
  const { state } = useStore();
  const unit = state.settings.energyUnit;
  const [period, setPeriod] = useState('30');
  const [nutrient, setNutrient] = useState<InsightNutrient>('protein');
  const to = today();
  const from = addDays(to, -(Number(period) - 1));
  const ranks = useMemo(() => rankFoods(state.entries, nutrient, from, to), [state.entries, nutrient, from, to]);
  const good = HELPING.includes(nutrient);

  function fmt(v: number) {
    if (nutrient === 'kj') return `${energyValue(v, unit).toLocaleString('en-AU')} ${unit}`;
    if (nutrient === 'sodium') return `${Math.round(v).toLocaleString('en-AU')} mg`;
    return `${Math.round(v * 10) / 10} g`;
  }

  return (
    <section className="card stack" aria-labelledby="insights-title">
      <h2 id="insights-title">Food insights</h2>
      <Segmented label="Period" value={period} onChange={setPeriod} options={PERIODS} />
      <div className="field">
        <span>Foods giving you the most</span>
        <div className="chips" role="group" aria-label="Nutrient">
          {HELPING.map((k) => (
            <button key={k} type="button" className="chip good" aria-pressed={nutrient === k} onClick={() => setNutrient(k)}>{NUTRIENT_LABEL[k]}</button>
          ))}
          {WATCHING.map((k) => (
            <button key={k} type="button" className="chip watch" aria-pressed={nutrient === k} onClick={() => setNutrient(k)}>{NUTRIENT_LABEL[k]}</button>
          ))}
        </div>
        <p className="tiny muted">Green are worth getting more of. Amber are worth keeping an eye on.</p>
      </div>
      {ranks.length === 0 ? (
        <p className="muted small">Nothing logged with {NUTRIENT_LABEL[nutrient].toLowerCase()} in this period yet.</p>
      ) : (
        <ol className="rank-list">
          {ranks.map((r) => (
            <li key={r.name + r.brand}>
              <div className="row between">
                <span className="grow name">{r.name}</span>
                <span className="small val">{Math.round(r.share * 100)}%</span>
              </div>
              <Bar value={r.share} max={1} color={good ? 'var(--brand)' : 'var(--carbs)'} />
              <div className="tiny muted">{fmt(r.total)} over {r.times} time{r.times === 1 ? '' : 's'}</div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
