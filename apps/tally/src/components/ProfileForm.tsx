import { useState, type FormEvent } from 'react';
import { formatEnergy } from '../lib/nutrition';
import { ACTIVITY, calculateTargets } from '../lib/targets';
import type { Activity, EnergyUnit, Goal, Profile, Sex } from '../lib/types';
import { NumberField, parseNum, Segmented } from './ui';

const RATES = [0.25, 0.5, 0.75, 1];
const THIS_YEAR = new Date().getFullYear();

export function ProfileForm({ initial, unit, submitLabel, onSubmit }: {
  initial?: Profile | null;
  unit: EnergyUnit;
  submitLabel: string;
  onSubmit: (p: Profile) => void;
}) {
  const [sex, setSex] = useState<Sex>(initial?.sex ?? 'female');
  const [age, setAge] = useState(initial ? String(THIS_YEAR - initial.birthYear) : '');
  const [height, setHeight] = useState(initial ? String(initial.heightCm) : '');
  const [weight, setWeight] = useState(initial ? String(initial.weightKg) : '');
  const [activity, setActivity] = useState<Activity>(initial?.activity ?? 'light');
  const [goal, setGoal] = useState<Goal>(initial?.goal ?? 'lose');
  const [rate, setRate] = useState(initial?.rateKg || 0.5);

  const ageN = parseNum(age);
  const heightN = parseNum(height);
  const weightN = parseNum(weight);
  const valid =
    ageN != null && ageN >= 16 && ageN <= 100 &&
    heightN != null && heightN >= 100 && heightN <= 250 &&
    weightN != null && weightN >= 30 && weightN <= 350;

  const profile: Profile | null = valid
    ? {
        sex,
        birthYear: THIS_YEAR - Math.round(ageN!),
        heightCm: heightN!,
        weightKg: weightN!,
        activity,
        goal,
        rateKg: goal === 'maintain' ? 0 : rate,
      }
    : null;
  const preview = profile ? calculateTargets(profile) : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (profile) onSubmit(profile);
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="field">
        <span>Sex (used in the energy formula)</span>
        <Segmented label="Sex" value={sex} onChange={setSex} options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]} />
      </div>
      <div className="grid-3">
        <NumberField label="Age" value={age} onChange={setAge} step="1" required />
        <NumberField label="Height" suffix="cm" value={height} onChange={setHeight} step="1" required />
        <NumberField label="Weight" suffix="kg" value={weight} onChange={setWeight} step="0.1" required />
      </div>
      {age && ageN != null && ageN < 16 && (
        <p className="notice">Tally's targets are designed for adults. Under 16, talk to a GP or dietitian instead.</p>
      )}
      <label className="field">
        <span>How active are you?</span>
        <select value={activity} onChange={(e) => setActivity(e.target.value as Activity)}>
          {Object.entries(ACTIVITY).map(([key, a]) => (
            <option key={key} value={key}>
              {a.label}: {a.hint.toLowerCase()}
            </option>
          ))}
        </select>
      </label>
      <div className="field">
        <span>Goal</span>
        <Segmented
          label="Goal"
          value={goal}
          onChange={setGoal}
          options={[
            { value: 'lose', label: 'Lose' },
            { value: 'maintain', label: 'Maintain' },
            { value: 'gain', label: 'Gain' },
          ]}
        />
      </div>
      {goal !== 'maintain' && (
        <label className="field">
          <span>Rate</span>
          <select value={rate} onChange={(e) => setRate(Number(e.target.value))}>
            {RATES.map((r) => (
              <option key={r} value={r}>
                {r} kg a week
              </option>
            ))}
          </select>
        </label>
      )}
      {preview && (
        <div className="target-preview" aria-live="polite">
          <p className="small">Your daily target</p>
          <p className="big">{formatEnergy(preview.kj, unit)}</p>
          <p className="small">
            Protein {preview.protein} g · Fat {preview.fat} g · Carbs {preview.carbs} g
          </p>
          {preview.floored && (
            <p className="small" style={{ marginTop: 8 }}>
              That rate would put you below a safe minimum, so the target is set at the floor instead.
            </p>
          )}
        </div>
      )}
      <button className="btn primary block" type="submit" disabled={!valid}>
        {submitLabel}
      </button>
    </form>
  );
}
