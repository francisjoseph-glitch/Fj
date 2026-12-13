import { carbsShown, limitsFor } from '../lib/goals';
import { energyValue, formatEnergy, sum } from '../lib/nutrition';
import type { DiaryEntry } from '../lib/types';
import { useStore } from '../state/store';
import { Bar, Ring } from './ui';

export function DaySummary({ date, entries }: { date: string; entries: DiaryEntry[] }) {
  const { state, targetsFor } = useStore();
  const s = state.settings;
  const unit = s.energyUnit;
  const t = targetsFor(date) ?? { kj: 0, protein: 0, fat: 0, carbs: 0, addedKj: 0 };
  const totals = sum(entries.map((e) => e.nutrients));
  const remaining = t.kj - totals.kj;
  const limits = limitsFor(t);
  const dash = s.dashboard ?? 'macros';
  const carbLabel = s.netCarbs ? 'Net carbs' : 'Carbs';

  return (
    <section className="card summary" aria-label="Day totals">
      <div>
        <Ring value={totals.kj} max={t.kj}>
          <div className="big">{energyValue(Math.abs(remaining), unit).toLocaleString('en-AU')}</div>
          <div className="small muted">{unit} {remaining >= 0 ? 'left' : 'over'}</div>
        </Ring>
      </div>
      <div className="macros">
        <p className="small muted">
          {formatEnergy(totals.kj, unit)} of {formatEnergy(t.kj, unit)}
          {t.addedKj > 0 && <span className="exercise-note">Includes {formatEnergy(t.addedKj, unit)} from exercise</span>}
        </p>
        <Meter label="Protein" value={totals.protein} max={t.protein} color="var(--protein)" />
        <Meter label={carbLabel} value={carbsShown(totals, s.netCarbs)} max={t.carbs} color="var(--carbs)" />
        <Meter label="Fat" value={totals.fat} max={t.fat} color="var(--fat)" />
        {dash === 'heart' && (
          <>
            <Meter label="Saturated fat" value={totals.satFat ?? 0} max={limits.satFat} color="var(--fat)" limit />
            <Meter label="Sodium" value={totals.sodium ?? 0} max={limits.sodium} color="var(--protein)" unit="mg" limit />
            <Meter label="Fibre" value={totals.fibre ?? 0} max={limits.fibre} color="var(--brand)" />
          </>
        )}
        {dash === 'carbs' && (
          <>
            <Meter label="Sugars" value={totals.sugars ?? 0} max={limits.sugars} color="var(--carbs)" limit />
            <Meter label="Fibre" value={totals.fibre ?? 0} max={limits.fibre} color="var(--brand)" />
          </>
        )}
        {dash !== 'macros' && <p className="tiny muted">Limits and fibre are FSANZ Daily Intake values, scaled to your energy target.</p>}
      </div>
    </section>
  );
}

function Meter({ label, value, max, color, unit = 'g', limit }: {
  label: string;
  value: number;
  max: number;
  color: string;
  unit?: string;
  /** An upper limit rather than a goal to reach. */
  limit?: boolean;
}) {
  return (
    <div className="macro">
      <div className="row between">
        <span>{label}{limit ? <span className="muted"> limit</span> : null}</span>
        <span className="val">{Math.round(value).toLocaleString('en-AU')} / {Math.round(max).toLocaleString('en-AU')} {unit}</span>
      </div>
      <Bar value={value} max={max} color={color} />
    </div>
  );
}
