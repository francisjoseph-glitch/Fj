import { useState, type FormEvent } from 'react';
import { macroPercents } from '../lib/goals';
import { calToKj, energyValue } from '../lib/nutrition';
import type { EnergyUnit, Targets } from '../lib/types';
import { NumberField, parseNum, Sheet } from './ui';

export function TargetsSheet({ title = 'My own targets', hint = 'Use this if a dietitian or coach has given you numbers.', unit, initial, onClose, onSave }: {
  title?: string;
  hint?: string;
  unit: EnergyUnit;
  initial: Targets | null;
  onClose: () => void;
  onSave: (t: Targets) => void;
}) {
  const [energy, setEnergy] = useState(initial ? String(energyValue(initial.kj, unit)) : '');
  const [protein, setProtein] = useState(initial ? String(initial.protein) : '');
  const [fat, setFat] = useState(initial ? String(initial.fat) : '');
  const [carbs, setCarbs] = useState(initial ? String(initial.carbs) : '');
  const e = parseNum(energy);
  const kj = e == null ? null : unit === 'kJ' ? e : calToKj(e);
  const p = parseNum(protein);
  const f = parseNum(fat);
  const c = parseNum(carbs);
  const valid = kj != null && kj >= 1000 && kj <= 40000 && p != null && f != null && c != null && p <= 1000 && f <= 1000 && c <= 2000;
  const pct = valid ? macroPercents({ protein: p!, fat: f!, carbs: c! }) : null;

  function submit(ev: FormEvent) {
    ev.preventDefault();
    if (valid) onSave({ kj: Math.round(kj!), protein: p!, fat: f!, carbs: c! });
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p className="small muted">{hint} Set macros in exact grams.</p>
        <NumberField label="Energy" suffix={unit} value={energy} onChange={setEnergy} />
        <div className="grid-3">
          <NumberField label="Protein" suffix="g" value={protein} onChange={setProtein} />
          <NumberField label="Fat" suffix="g" value={fat} onChange={setFat} />
          <NumberField label="Carbs" suffix="g" value={carbs} onChange={setCarbs} />
        </div>
        {pct && (
          <p className="small muted">
            Macros give {pct.protein}% of energy from protein, {pct.fat}% from fat and {pct.carbs}% from carbs.
          </p>
        )}
        <button className="btn primary block" type="submit" disabled={!valid}>Save targets</button>
      </form>
    </Sheet>
  );
}
