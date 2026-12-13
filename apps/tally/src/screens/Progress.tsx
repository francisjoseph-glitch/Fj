import { useMemo, useState, type FormEvent } from 'react';
import { DigestsCard } from '../components/DigestsCard';
import { ExportCard } from '../components/ExportCard';
import { InsightsCard } from '../components/InsightsCard';
import { Icon, NumberField, parseNum } from '../components/ui';
import { WeightChart } from '../components/WeightChart';
import { addDays, friendlyDate, isValidISODate, today } from '../lib/dates';
import { energyValue, formatEnergy } from '../lib/nutrition';
import { useStore } from '../state/store';

export function Progress() {
  const { state, dispatch, targets } = useStore();
  const unit = state.settings.energyUnit;
  const [date, setDate] = useState(today());
  const [kg, setKg] = useState('');
  const kgN = parseNum(kg);
  const validKg = kgN != null && kgN >= 20 && kgN <= 400;

  const week = useMemo(() => {
    const end = today();
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(end, i - 6);
      const kj = state.entries.filter((e) => e.date === d).reduce((t, e) => t + e.nutrients.kj, 0);
      return { date: d, kj };
    });
  }, [state.entries]);
  const logged = week.filter((d) => d.kj > 0);
  const avg = logged.length ? logged.reduce((t, d) => t + d.kj, 0) / logged.length : 0;
  const maxKj = Math.max(targets?.kj ?? 0, ...week.map((d) => d.kj), 1);

  const first = state.weights[0];
  const last = state.weights[state.weights.length - 1];
  const change = first && last && first !== last ? last.kg - first.kg : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!validKg || !isValidISODate(date)) return;
    dispatch({ type: 'logWeight', date, kg: Math.round(kgN! * 10) / 10 });
    setKg('');
  }

  return (
    <>
      <header className="topbar">
        <h1>Progress</h1>
      </header>

      <section className="card stack" aria-labelledby="weight-title">
        <div className="card-head">
          <h2 id="weight-title">Weight</h2>
          {change != null && (
            <span className="small muted">
              {change > 0 ? '+' : ''}
              {Math.round(change * 10) / 10} kg since {friendlyDate(first.date)}
            </span>
          )}
        </div>
        {state.weights.length >= 2 ? (
          <WeightChart weights={state.weights} />
        ) : (
          <p className="muted small">Log your weight a few times a week. The line shows the trend, so day-to-day swings matter less.</p>
        )}
        <form className="grid-2" onSubmit={submit}>
          <label className="field">
            <span>Date</span>
            <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          </label>
          <NumberField label="Weight" suffix="kg" value={kg} onChange={setKg} step="0.1" />
          <button className="btn primary" type="submit" disabled={!validKg} style={{ gridColumn: '1 / -1' }}>
            Log weight
          </button>
        </form>
        {state.weights.length > 0 && (
          <div>
            {[...state.weights].reverse().slice(0, 10).map((w) => (
              <div className="entry" key={w.date}>
                <span className="grow">{friendlyDate(w.date)}</span>
                <span className="kj">{w.kg} kg</span>
                <button className="icon-btn" aria-label={`Delete weight for ${friendlyDate(w.date)}`} onClick={() => dispatch({ type: 'deleteWeight', date: w.date })}>
                  <Icon name="trash" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="week-title">
        <div className="card-head">
          <h2 id="week-title">Last 7 days</h2>
          {logged.length > 0 && <span className="small muted">Average {formatEnergy(avg, unit)}</span>}
        </div>
        <svg className="chart" viewBox="0 0 320 140" role="img" aria-label="Energy eaten each day this week">
          {targets && (
            <line x1={0} x2={320} y1={10 + (1 - targets.kj / maxKj) * 100} y2={10 + (1 - targets.kj / maxKj) * 100} stroke="var(--accent)" strokeDasharray="4 4" />
          )}
          {week.map((d, i) => {
            const h = (d.kj / maxKj) * 100;
            const over = targets ? d.kj > targets.kj * 1.05 : false;
            return (
              <g key={d.date}>
                <rect x={i * 46 + 8} y={110 - h} width={30} height={h} rx={6} fill={over ? 'var(--danger)' : 'var(--brand)'} opacity={d.kj ? 1 : 0.15} />
                <text x={i * 46 + 23} y={128} textAnchor="middle">
                  {new Date(d.date + 'T00:00').toLocaleDateString('en-AU', { weekday: 'narrow' })}
                </text>
                {d.kj > 0 && (
                  <title>{`${friendlyDate(d.date)}: ${energyValue(d.kj, unit)} ${unit}`}</title>
                )}
              </g>
            );
          })}
        </svg>
        {targets && <p className="small muted">Dashed line is your daily target of {formatEnergy(targets.kj, unit)}.</p>}
      </section>

      <DigestsCard />
      <InsightsCard />
      <ExportCard />
    </>
  );
}
