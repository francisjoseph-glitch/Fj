import { KJ_PER_CAL, KJ_PER_G } from './nutrition';
import type { Activity, Profile, Sex, Targets } from './types';

export const ACTIVITY: Record<Activity, { factor: number; label: string; hint: string }> = {
  sedentary: { factor: 1.2, label: 'Mostly sitting', hint: 'Desk job, little exercise' },
  light: { factor: 1.375, label: 'Lightly active', hint: 'Exercise 1 to 3 days a week' },
  moderate: { factor: 1.55, label: 'Moderately active', hint: 'Exercise 3 to 5 days a week' },
  active: { factor: 1.725, label: 'Very active', hint: 'Hard exercise 6 to 7 days a week' },
  very: { factor: 1.9, label: 'Athlete', hint: 'Physical job plus training' },
};

/** Roughly 7,700 Cal of stored energy per kilogram of body fat. */
export const KJ_PER_KG_FAT = 7700 * KJ_PER_CAL;

/** Energy floors so a fast goal can't push the target to an unsafe level. */
export const MIN_KJ: Record<Sex, number> = {
  female: Math.round(1200 * KJ_PER_CAL),
  male: Math.round(1500 * KJ_PER_CAL),
};

export function ageFrom(birthYear: number, now = new Date()): number {
  return now.getFullYear() - birthYear;
}

/** Resting energy use in kJ/day, Mifflin-St Jeor equation. */
export function bmrKj(p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm'>, age: number): number {
  const cal = 10 * p.weightKg + 6.25 * p.heightCm - 5 * age + (p.sex === 'male' ? 5 : -161);
  return cal * KJ_PER_CAL;
}

/** Total daily energy use in kJ. */
export function tdeeKj(p: Profile, now = new Date()): number {
  return bmrKj(p, ageFrom(p.birthYear, now)) * ACTIVITY[p.activity].factor;
}

export interface TargetResult extends Targets {
  /** True when the goal asked for less than the safe floor and the floor was used. */
  floored: boolean;
  maintenanceKj: number;
}

export function calculateTargets(p: Profile, now = new Date()): TargetResult {
  const maintenanceKj = tdeeKj(p, now);
  const dailyChange = (p.rateKg * KJ_PER_KG_FAT) / 7;
  let kj = maintenanceKj;
  if (p.goal === 'lose') kj -= dailyChange;
  if (p.goal === 'gain') kj += dailyChange;

  let floored = false;
  if (kj < MIN_KJ[p.sex]) {
    kj = MIN_KJ[p.sex];
    floored = true;
  }
  kj = Math.round(kj / 10) * 10;

  // Protein 1.6 g/kg (1.2 when maintaining), fat 30% of energy, carbs make up the rest.
  const protein = Math.round(p.weightKg * (p.goal === 'maintain' ? 1.2 : 1.6));
  const fat = Math.round((kj * 0.3) / KJ_PER_G.fat);
  const carbKj = kj - protein * KJ_PER_G.protein - fat * KJ_PER_G.fat;
  const carbs = Math.max(0, Math.round(carbKj / KJ_PER_G.carbs));

  return { kj, protein, fat, carbs, floored, maintenanceKj: Math.round(maintenanceKj) };
}
