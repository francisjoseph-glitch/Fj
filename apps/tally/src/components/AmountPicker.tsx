import { useState } from 'react';
import type { Serving } from '../lib/types';
import { NumberField, parseNum } from './ui';

export interface Amount {
  grams: number;
  servingLabel?: string;
}

/** Choose a serving and how many, or type grams directly. Reports null while the input is invalid. */
export function AmountPicker({ servings, initialGrams, onChange }: {
  servings: Serving[];
  initialGrams?: number;
  onChange: (a: Amount | null) => void;
}) {
  const options: Serving[] = [...servings.filter((s) => s.grams !== 1), { label: 'grams', grams: 1 }];
  const startGrams = initialGrams ?? options[0].grams;
  const [unitIdx, setUnitIdx] = useState(initialGrams != null ? options.length - 1 : 0);
  const [qty, setQty] = useState(initialGrams != null ? String(Math.round(initialGrams * 10) / 10) : '1');

  function report(idx: number, q: string) {
    const n = parseNum(q);
    if (n == null || n <= 0) return onChange(null);
    const s = options[idx];
    const grams = n * s.grams;
    const label = s.grams === 1 ? undefined : n === 1 ? s.label : `${n} × ${s.label}`;
    onChange({ grams, servingLabel: label });
  }

  function changeUnit(idx: number) {
    // Keep the same weight when switching between servings and grams.
    const current = (parseNum(qty) ?? 0) * options[unitIdx].grams || startGrams;
    const next = options[idx].grams === 1 ? String(Math.round(current)) : '1';
    setUnitIdx(idx);
    setQty(next);
    report(idx, next);
  }

  return (
    <div className="grid-2">
      <NumberField label="Amount" value={qty} onChange={(v) => { setQty(v); report(unitIdx, v); }} step="any" />
      <label className="field">
        <span>Unit</span>
        <select value={unitIdx} onChange={(e) => changeUnit(Number(e.target.value))}>
          {options.map((s, i) => (
            <option key={s.label} value={i}>{s.label}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
