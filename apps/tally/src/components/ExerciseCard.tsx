import { useState } from 'react';
import { friendlyTime, isValidTime, nowTime, today } from '../lib/dates';
import { ACTIVITIES, activityById, exerciseKj, weightOn } from '../lib/exercise';
import { newId } from '../lib/id';
import { energyValue, formatEnergy, KJ_PER_CAL } from '../lib/nutrition';
import type { ExerciseEntry } from '../lib/types';
import { useStore } from '../state/store';
import { Icon, NumberField, parseNum, Segmented, Sheet } from './ui';

export function ExerciseCard({ date }: { date: string }) {
  const { state, targetsFor } = useStore();
  const unit = state.settings.energyUnit;
  const items = state.exercises.filter((x) => x.date === date).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
  const total = items.reduce((t, x) => t + x.kj, 0);
  const added = targetsFor(date)?.addedKj ?? 0;
  const [editing, setEditing] = useState<ExerciseEntry | 'new' | null>(null);

  return (
    <section className="card" aria-labelledby="exercise-head">
      <div className="card-head">
        <h2 id="exercise-head">Exercise</h2>
        <span className="small muted">{items.length > 0 && `${formatEnergy(total, unit)} burned`}</span>
      </div>
      {items.length > 0 && (
        <p className="tiny muted">
          {added > 0 ? `${formatEnergy(added, unit)} added to today's allowance.` : 'Not added to your allowance. Change this in Settings.'}
        </p>
      )}
      {items.map((x) => (
        <button key={x.id} className="entry" onClick={() => setEditing(x)}>
          <div className="grow">
            <div className="name">{x.name}</div>
            <div className="meta">{[x.time && friendlyTime(x.time), `${x.minutes} min`].filter(Boolean).join(' · ')}</div>
          </div>
          <span className="kj">{energyValue(x.kj, unit).toLocaleString('en-AU')}</span>
        </button>
      ))}
      <div className="row" style={{ marginTop: items.length ? 8 : 0 }}>
        <button className="btn ghost" onClick={() => setEditing('new')}>
          <Icon name="plus" /> Add exercise
        </button>
      </div>
      {editing && <ExerciseSheet date={date} entry={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

export function ExerciseSheet({ date, entry, preset, onClose }: {
  date: string;
  entry: ExerciseEntry | null;
  /** Prefill from a workout routine. */
  preset?: { name: string; minutes: number; activityId?: string };
  onClose: () => void;
}) {
  const { state, dispatch } = useStore();
  const unit = state.settings.energyUnit;
  const kg = weightOn(date, state.weights, state.profile?.weightKg);
  const startActivity = entry?.activityId ?? preset?.activityId;
  const [mode, setMode] = useState<'estimate' | 'manual'>(entry && !entry.activityId ? 'manual' : 'estimate');
  const [activity, setActivity] = useState<string>(startActivity ?? 'walk');
  const [name, setName] = useState(entry && !entry.activityId ? entry.name : preset?.name ?? '');
  const [minutes, setMinutes] = useState(String(entry?.minutes ?? preset?.minutes ?? 30));
  const [energy, setEnergy] = useState(entry && !entry.activityId ? String(energyValue(entry.kj, unit)) : '');
  const [time, setTime] = useState(entry?.time ?? (date === today() ? nowTime() : ''));

  const mins = parseNum(minutes);
  const act = activityById(activity);
  const estimate = act && kg && mins ? exerciseKj(act.met, kg, mins) : null;
  const manualVal = parseNum(energy);
  const manualKj = manualVal != null ? Math.round(unit === 'Cal' ? manualVal * KJ_PER_CAL : manualVal) : null;
  const kj = mode === 'estimate' ? estimate : manualKj;
  const finalName = mode === 'estimate' ? (preset?.name && preset.activityId === activity ? preset.name : act?.name ?? '') : name.trim();
  const valid = kj != null && kj > 0 && kj <= 20_000 && mins != null && mins > 0 && mins <= 1440 && finalName.length > 0 && (time === '' || isValidTime(time));

  function save() {
    if (!valid) return;
    dispatch({
      type: 'saveExercise',
      exercise: {
        id: entry?.id ?? newId(),
        date,
        time: time || undefined,
        name: finalName.slice(0, 80),
        minutes: Math.round(mins!),
        kj: kj!,
        activityId: mode === 'estimate' ? activity : undefined,
      },
    });
    onClose();
  }

  return (
    <Sheet title={entry ? 'Edit exercise' : 'Add exercise'} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Segmented
          label="How to work out energy"
          value={mode}
          onChange={setMode}
          options={[{ value: 'estimate', label: 'Estimate it' }, { value: 'manual', label: 'From my watch' }]}
        />
        {mode === 'estimate' ? (
          <label className="field">
            <span>Activity</span>
            <select value={activity} onChange={(e) => setActivity(e.target.value)}>
              {ACTIVITIES.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </label>
        ) : (
          <label className="field">
            <span>What you did</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Morning run" />
          </label>
        )}
        <div className="grid-2">
          <NumberField label="Minutes" value={minutes} onChange={setMinutes} step="1" />
          <label className="field">
            <span>Time</span>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>
        {mode === 'manual' && <NumberField label="Energy burned" suffix={unit} value={energy} onChange={setEnergy} step="1" />}
        {mode === 'estimate' && (
          <p className="small" aria-live="polite">
            {estimate != null
              ? <>About <strong>{formatEnergy(estimate, unit)}</strong> above resting, based on {kg} kg. A typical figure for this activity, not a measurement.</>
              : 'Add your weight in your profile to get an estimate.'}
          </p>
        )}
        <button className="btn primary block" disabled={!valid}>Save</button>
        {entry && (
          <button
            type="button"
            className="btn danger block"
            onClick={() => {
              dispatch({ type: 'deleteExercise', id: entry.id });
              onClose();
            }}
          >
            <Icon name="trash" /> Delete
          </button>
        )}
      </form>
    </Sheet>
  );
}
