import { describe, expect, it } from 'vitest';
import { KJ_PER_CAL } from './nutrition';
import { bmrKj, calculateTargets, MIN_KJ } from './targets';
import type { Profile } from './types';

const now = new Date(2026, 11, 13);
const base: Profile = {
  sex: 'male',
  birthYear: 1991, // 35 in 2026
  heightCm: 180,
  weightKg: 85,
  activity: 'moderate',
  goal: 'maintain',
  rateKg: 0,
};

describe('targets', () => {
  it('matches the Mifflin-St Jeor equation', () => {
    // 10*85 + 6.25*180 - 5*35 + 5 = 1805 Cal
    expect(bmrKj(base, 35) / KJ_PER_CAL).toBeCloseTo(1805);
    // Female offset is -161 instead of +5
    expect(bmrKj({ ...base, sex: 'female' }, 35) / KJ_PER_CAL).toBeCloseTo(1639);
  });

  it('sets maintenance from activity level', () => {
    const t = calculateTargets(base, now);
    expect(t.maintenanceKj).toBe(Math.round(1805 * 1.55 * KJ_PER_CAL));
    expect(t.kj).toBe(Math.round(t.maintenanceKj / 10) * 10);
    expect(t.floored).toBe(false);
  });

  it('subtracts about 2,300 kJ a day to lose 0.5 kg a week', () => {
    const maintain = calculateTargets(base, now);
    const lose = calculateTargets({ ...base, goal: 'lose', rateKg: 0.5 }, now);
    const deficit = maintain.maintenanceKj - lose.kj;
    expect(deficit).toBeGreaterThan(2290);
    expect(deficit).toBeLessThan(2320);
  });

  it('never goes below the safe floor', () => {
    const small: Profile = { ...base, sex: 'female', weightKg: 50, heightCm: 155, activity: 'sedentary', goal: 'lose', rateKg: 1 };
    const t = calculateTargets(small, now);
    expect(t.kj).toBe(Math.round(MIN_KJ.female / 10) * 10);
    expect(t.floored).toBe(true);
  });

  it('splits macros so they add back up to the energy target', () => {
    const t = calculateTargets({ ...base, goal: 'lose', rateKg: 0.5 }, now);
    expect(t.protein).toBe(136); // 1.6 g/kg
    const fromMacros = t.protein * 17 + t.fat * 37 + t.carbs * 17;
    expect(Math.abs(fromMacros - t.kj)).toBeLessThan(40);
  });
});
