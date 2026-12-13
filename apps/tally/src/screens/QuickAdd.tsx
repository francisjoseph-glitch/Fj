import { useState, type FormEvent } from 'react';
import { NumberField, parseNum, Sheet } from '../components/ui';
import { calToKj } from '../lib/nutrition';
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

  function submit(ev: FormEvent) {
    ev.preventDefault();
    if (e == null || e <= 0) return;
    dispatch({
      type: 'quickAdd',
      date,
      meal,
      name,
      nutrients: {
        kj: unit === 'kJ' ? e : calToKj(e),
        protein: parseNum(protein) ?? 0,
        fat: parseNum(fat) ?? 0,
        carbs: parseNum(carbs) ?? 0,
      },
    });
    onDone();
  }

  return (
    <Sheet title="Quick add" onClose={onBack} full>
      <form className="stack" onSubmit={submit}>
        <p className="muted small">For meals out or anything you'd rather not weigh. Macros are optional.</p>
        <label className="field">
          <span>Description <span className="muted">(optional)</span></span>
          <input value={name} onChange={(ev) => setName(ev.target.value)} placeholder="e.g. Thai takeaway" />
        </label>
        <NumberField label="Energy" suffix={unit} value={energy} onChange={setEnergy} required autoFocus />
        <div className="grid-3">
          <NumberField label="Protein" suffix="g" value={protein} onChange={setProtein} />
          <NumberField label="Fat" suffix="g" value={fat} onChange={setFat} />
          <NumberField label="Carbs" suffix="g" value={carbs} onChange={setCarbs} />
        </div>
        <button className="btn primary block" type="submit" disabled={e == null || e <= 0}>
          Add
        </button>
      </form>
    </Sheet>
  );
}
