import { weekdayOf } from './dates';
import { KJ_PER_G } from './nutrition';
import { MEALS, type ExerciseSettings, type Meal, type MealGoals, type Nutrients, type Settings, type Targets } from './types';

/**
 * FSANZ Daily Intake reference values used for %DI on Australian labels, based on an 8,700 kJ diet
 * (FSANZ NRV consultation paper, Table 5.2). Saturated fat is 10% of energy and sugars 17.5%.
 */
export const DAILY_INTAKE = { kj: 8700, protein: 50, fat: 70, satFat: 24, carbs: 310, sugars: 90, fibre: 30, sodium: 2300 } as const;

export interface Limits {
  satFat: number;
  sugars: number;
  fibre: number;
  sodium: number;
}

/** Upper limits (saturated fat, sugars, sodium) and the fibre target, scaled to the day's energy where FSANZ scales them. */
export function limitsFor(t: Targets): Limits {
  return {
    satFat: Math.round((t.kj * 0.1) / KJ_PER_G.fat),
    sugars: Math.round((t.kj * 0.175) / KJ_PER_G.carbs),
    fibre: DAILY_INTAKE.fibre,
    sodium: DAILY_INTAKE.sodium,
  };
}

/** The day's targets: a weekday override if one is set, otherwise the everyday targets. */
export function targetsForDate(date: string, base: Targets, settings: Settings): Targets {
  return settings.dayTargets?.[weekdayOf(date)] ?? base;
}

export interface DayTargets extends Targets {
  /** Exercise energy added to today's allowance. */
  addedKj: number;
}

/** Adds back the chosen share of exercise energy, and optionally scales the macros with it. */
export function withExercise(t: Targets, exerciseKj: number, ex: ExerciseSettings | undefined): DayTargets {
  const pct = ex?.addBackPct ?? 0;
  const addedKj = Math.round((exerciseKj * pct) / 100);
  if (!addedKj) return { ...t, addedKj: 0 };
  const f = ex?.scaleMacros ? (t.kj + addedKj) / t.kj : 1;
  return {
    kj: t.kj + addedKj,
    protein: Math.round(t.protein * f),
    fat: Math.round(t.fat * f),
    carbs: Math.round(t.carbs * f),
    addedKj,
  };
}

/** One meal's share of the day's targets. */
export function mealTargets(t: Targets, goals: MealGoals, meal: Meal): Targets {
  return {
    kj: Math.round((t.kj * goals.energy[meal]) / 100),
    protein: Math.round((t.protein * goals.protein[meal]) / 100),
    fat: Math.round((t.fat * goals.fat[meal]) / 100),
    carbs: Math.round((t.carbs * goals.carbs[meal]) / 100),
  };
}

export const DEFAULT_SPLIT: Record<Meal, number> = { breakfast: 25, lunch: 30, dinner: 35, snacks: 10 };

export function defaultMealGoals(): MealGoals {
  return { energy: { ...DEFAULT_SPLIT }, protein: { ...DEFAULT_SPLIT }, carbs: { ...DEFAULT_SPLIT }, fat: { ...DEFAULT_SPLIT } };
}

export function splitTotal(split: Record<Meal, number>): number {
  return MEALS.reduce((t, m) => t + (split[m] || 0), 0);
}

/**
 * Net carbs. Australian and NZ labels (and AFCD) already leave fibre out of carbohydrate, so only sugar
 * alcohols listed inside the carbohydrate figure are taken off.
 */
export function netCarbs(n: Pick<Nutrients, 'carbs' | 'polyols'>): number {
  return Math.max(0, n.carbs - (n.polyols ?? 0));
}

export function carbsShown(n: Pick<Nutrients, 'carbs' | 'polyols'>, net: boolean | undefined): number {
  return net ? netCarbs(n) : n.carbs;
}

/** Energy from protein, fat and carbs, as shares that add to 100, for showing a macro split. */
export function macroPercents(t: Pick<Targets, 'protein' | 'fat' | 'carbs'>): { protein: number; fat: number; carbs: number } {
  const p = t.protein * KJ_PER_G.protein;
  const f = t.fat * KJ_PER_G.fat;
  const c = t.carbs * KJ_PER_G.carbs;
  const total = p + f + c || 1;
  const protein = Math.round((p / total) * 100);
  const fat = Math.round((f / total) * 100);
  return { protein, fat, carbs: 100 - protein - fat };
}
