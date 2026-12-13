import type { EnergyUnit, Nutrients } from './types';

/** FSANZ energy factors, kJ per gram (Food Standards Code, Standard 1.2.8). */
export const KJ_PER_G = { protein: 17, fat: 37, carbs: 17, fibre: 8 } as const;
export const KJ_PER_CAL = 4.184;

export const ZERO: Nutrients = { kj: 0, protein: 0, fat: 0, carbs: 0 };

const OPTIONAL = ['satFat', 'sugars', 'fibre', 'sodium', 'polyols'] as const;

/** Nutrients for `grams` of a food given its per-100 g values. */
export function scale(per100g: Nutrients, grams: number): Nutrients {
  const f = Math.max(0, grams) / 100;
  const out: Nutrients = {
    kj: per100g.kj * f,
    protein: per100g.protein * f,
    fat: per100g.fat * f,
    carbs: per100g.carbs * f,
  };
  for (const key of OPTIONAL) {
    const v = per100g[key];
    if (v != null) out[key] = v * f;
  }
  return out;
}

export function sum(list: Nutrients[]): Nutrients {
  const out: Nutrients = { ...ZERO };
  for (const n of list) {
    out.kj += n.kj;
    out.protein += n.protein;
    out.fat += n.fat;
    out.carbs += n.carbs;
    for (const key of OPTIONAL) {
      const v = n[key];
      if (v != null) out[key] = (out[key] ?? 0) + v;
    }
  }
  return out;
}

/** Energy implied by the macros, in kJ. */
export function energyFromMacros(n: Pick<Nutrients, 'protein' | 'fat' | 'carbs' | 'fibre'>): number {
  return (
    n.protein * KJ_PER_G.protein +
    n.fat * KJ_PER_G.fat +
    n.carbs * KJ_PER_G.carbs +
    (n.fibre ?? 0) * KJ_PER_G.fibre
  );
}

export function kjToCal(kj: number): number {
  return kj / KJ_PER_CAL;
}

export function calToKj(cal: number): number {
  return cal * KJ_PER_CAL;
}

/** Whole number in the chosen unit, e.g. 2100 kJ shown as "502" when the unit is Cal. */
export function energyValue(kj: number, unit: EnergyUnit): number {
  return Math.round(unit === 'kJ' ? kj : kjToCal(kj));
}

export function formatEnergy(kj: number, unit: EnergyUnit): string {
  return `${energyValue(kj, unit).toLocaleString('en-AU')} ${unit}`;
}

export function formatGrams(g: number): string {
  if (g >= 10) return `${Math.round(g)} g`;
  return `${Math.round(g * 10) / 10} g`;
}
