import { useMemo, useState } from 'react';
import { parseISODate } from '../lib/dates';
import { weeklyDigests, type WeekDigest } from '../lib/insights';
import { formatEnergy } from '../lib/nutrition';
import { useStore } from '../state/store';

function range(w: WeekDigest): string {
  const a = parseISODate(w.start);
  const b = parseISODate(w.end);
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  return `${a.toLocaleDateString('en-AU', opts)} to ${b.toLocaleDateString('en-AU', { ...opts, year: 'numeric' })}`;
}

/** A summary of every week you've logged, Monday to Sunday. */
export function DigestsCard() {
  const { state, targetsFor } = useStore();
  const unit = state.settings.energyUnit;
  const digests = useMemo(() => weeklyDigests(state, (d) => targetsFor(d)?.kj ?? null), [state, targetsFor]);
  const [open, setOpen] = useState<string | null>(digests[0]?.start ?? null);
  const [shown, setShown] = useState(8);

  return (
    <section className="card stack" aria-labelledby="digest-title">
      <h2 id="digest-title">Weekly digests</h2>
      {digests.length === 0 && <p className="muted small">Your first digest appears once you log some food.</p>}
      {digests.slice(0, shown).map((w) => {
        const isOpen = open === w.start;
        const diff = w.avgTargetKj ? w.avg.kj - w.avgTargetKj : null;
        return (
          <div key={w.start} className="digest">
            <button className="digest-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : w.start)}>
              <span className="grow">{range(w)}</span>
              <span className="small muted">{w.daysLogged} day{w.daysLogged === 1 ? '' : 's'} logged</span>
            </button>
            {isOpen && (
              <dl className="digest-body">
                {w.daysLogged > 0 && (
                  <>
                    <dt>Average eaten</dt>
                    <dd>
                      {formatEnergy(w.avg.kj, unit)} a day
                      {diff != null && <span className="muted"> ({diff >= 0 ? `${formatEnergy(diff, unit)} over` : `${formatEnergy(-diff, unit)} under`} target)</span>}
                    </dd>
                    <dt>Average macros</dt>
                    <dd>P {Math.round(w.avg.protein)} g · C {Math.round(w.avg.carbs)} g · F {Math.round(w.avg.fat)} g · fibre {Math.round(w.avg.fibre ?? 0)} g</dd>
                    <dt>Days within 10% of target</dt>
                    <dd>{w.daysOnTarget} of {w.daysLogged}</dd>
                  </>
                )}
                {w.exerciseMinutes > 0 && (
                  <>
                    <dt>Exercise</dt>
                    <dd>{w.exerciseMinutes} min, {formatEnergy(w.exerciseKj, unit)}</dd>
                  </>
                )}
                {w.weightStart != null && (
                  <>
                    <dt>Weight</dt>
                    <dd>
                      {w.weightEnd != null
                        ? `${w.weightStart} to ${w.weightEnd} kg (${w.weightEnd - w.weightStart > 0 ? '+' : ''}${Math.round((w.weightEnd - w.weightStart) * 10) / 10} kg)`
                        : `${w.weightStart} kg`}
                    </dd>
                  </>
                )}
                {w.fastsCompleted > 0 && (
                  <>
                    <dt>Fasts finished</dt>
                    <dd>{w.fastsCompleted}</dd>
                  </>
                )}
                {w.topFoods.length > 0 && (
                  <>
                    <dt>Most energy from</dt>
                    <dd>{w.topFoods.join(', ')}</dd>
                  </>
                )}
              </dl>
            )}
          </div>
        );
      })}
      {digests.length > shown && (
        <button className="btn ghost" onClick={() => setShown((n) => n + 12)}>Show older weeks ({digests.length - shown})</button>
      )}
    </section>
  );
}
