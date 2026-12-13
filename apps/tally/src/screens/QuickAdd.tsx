import { useState, type FormEvent } from 'react';
import { NumberField, parseNum, Sheet } from '../components/ui';
import { calToKj, formatEnergy } from '../lib/nutrition';
import type { Meal } from '../lib/types';
import { useStore } from '../state/store';

export function QuickAdd({ date, meal, onBack, onDone }: { date: string; meal: Meal; onBack: () => void; onDone: () => void }) {
  const { state, dispatch } = useStore();
  const unit = state.settings.energyUnit;
  const [name, setName] = useState('');
  const [energy, setEnergy] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
  const [carbs, setCarbs] = useState('');
  const e = parseNum(energy);
  const p = parseNum(protein) ?? 0;
  const f = parseNum(fat) ?? 0;
  const c = parseNum(carbs) ?? 0;
  // Energy from macros, using the label factors: 17 kJ per gram of protein or carbohydrate, 37 per gram of fat.
  const fromMacros = Math.round(p * 17 + c * 17 + f * 37);
  const kj = e != null && e > 0 ? (unit === 'kJ' ? e : calToKj(e)) : fromMacros;
  const valid = kj > 0 && kj <= 50_000 && p <= 1000 && f <= 1000 && c <= 2000;

  function submit(ev: FormEvent) {
    ev.preventDefault();
    if (!valid) return;
    dispatch({
      type: 'quickAdd',
      date,
      meal,
      name,
      nutrients: {
        kj,
        protein: p,
        fat: f,
        carbs: c,
      },
    });
    onDone();
  }

  return (
    <Sheet title="Quick add" onClose={onBack} full>
      <form className="stack" onSubmit={submit}>
        <p className="muted small">For meals out or anything you'd rather not weigh. Enter the energy, the macros, or both. Leave energy blank and it's worked out from the macros.</p>
        <label className="field">
          <span>Description <span className="muted">(optional)</span></span>
          <input value={name} onChange={(ev) => setName(ev.target.value)} placeholder="e.g. Thai takeaway" />
        </label>
        <div className="grid-3">
          <NumberField label="Protein" suffix="g" value={protein} onChange={setProtein} autoFocus />
          <NumberField label="Carbs" suffix="g" value={carbs} onChange={setCarbs} />
          <NumberField label="Fat" suffix="g" value={fat} onChange={setFat} />
        </div>
        <NumberField label="Energy" suffix={unit} value={energy} onChange={setEnergy} />
        {(e == null || e <= 0) && fromMacros > 0 && (
          <p className="small" aria-live="polite">Energy from macros: <strong>{formatEnergy(fromMacros, unit)}</strong></p>
        )}
        {e != null && e > 0 && fromMacros > 0 && Math.abs(kj - fromMacros) > Math.max(200, kj * 0.2) && (
          <p className="tiny muted">The macros add up to about {formatEnergy(fromMacros, unit)}, so one of the numbers may be off.</p>
        )}
        <button className="btn primary block" type="submit" disabled={!valid}>
          Add
        </button>
      </form>
    </Sheet>
  );
}
