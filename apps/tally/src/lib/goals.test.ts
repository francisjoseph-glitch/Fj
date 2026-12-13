import { describe, expect, it } from 'vitest';
import {
  defaultMealGoals, limitsFor, macroPercents, mealTargets, netCarbs, splitTotal, targetsForDate, withExercise,
} from './goals';
import { DEFAULT_SETTINGS } from './storage';

const base = { kj: 8700, protein: 120, fat: 70, carbs: 250 };

describe('goals', () => {
  it('matches the FSANZ Daily Intake values at 8,700 kJ', () => {
    expect(limitsFor(base)).toEqual({ satFat: 24, sugars: 90, fibre: 30, sodium: 2300 });
    expect(limitsFor({ ...base, kj: 11000 }).satFat).toBe(30);
  });

  it('uses weekday overrides', () => {
    const training = { kj: 11000, protein: 160, fat: 80, carbs: 320 };
    const settings = { ...DEFAULT_SETTINGS, dayTargets: { 6: training } };
    expect(targetsForDate('2026-12-12', base, settings)).toBe(training); // a Saturday
    expect(targetsForDate('2026-12-13', base, settings)).toBe(base); // a Sunday
  });

  it('adds back exercise by the chosen share', () => {
    expect(withExercise(base, 2000, { addBackPct: 0, scaleMacros: false })).toEqual({ ...base, addedKj: 0 });
    expect(withExercise(base, 2000, { addBackPct: 50, scaleMacros: false })).toEqual({ ...base, kj: 9700, addedKj: 1000 });
    const scaled = withExercise(base, 1740, { addBackPct: 100, scaleMacros: true });
    expect(scaled.kj).toBe(10440);
    expect(scaled.protein).toBe(144);
    expect(scaled.carbs).toBe(300);
  });

  it('splits targets by meal', () => {
    const g = defaultMealGoals();
    expect(splitTotal(g.energy)).toBe(100);
    expect(mealTargets(base, g, 'dinner')).toEqual({ kj: 3045, protein: 42, fat: 25, carbs: 88 });
  });

  it('takes only sugar alcohols off for net carbs', () => {
    expect(netCarbs({ carbs: 30, polyols: 12 })).toBe(18);
    expect(netCarbs({ carbs: 30 })).toBe(30);
    expect(netCarbs({ carbs: 5, polyols: 9 })).toBe(0);
  });

  it('gives macro percentages that add to 100', () => {
    const p = macroPercents(base);
    expect(p.protein + p.fat + p.carbs).toBe(100);
  });
});
