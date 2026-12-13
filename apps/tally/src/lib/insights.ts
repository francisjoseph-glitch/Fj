import { addDays, weekStart } from './dates';
import { sum } from './nutrition';
import type { AppState, DiaryEntry, Nutrients } from './types';

export type InsightNutrient = 'protein' | 'fibre' | 'kj' | 'satFat' | 'sugars' | 'sodium';

/** Nutrients you generally want more of, and ones worth keeping an eye on. */
export const HELPING: InsightNutrient[] = ['protein', 'fibre'];
export const WATCHING: InsightNutrient[] = ['kj', 'satFat', 'sugars', 'sodium'];

export const NUTRIENT_LABEL: Record<InsightNutrient, string> = {
  protein: 'Protein',
  fibre: 'Fibre',
  kj: 'Energy',
  satFat: 'Saturated fat',
  sugars: 'Sugars',
  sodium: 'Sodium',
};

export interface FoodRank {
  name: string;
  brand?: string;
  times: number;
  total: number;
  /** Share of everything you ate of this nutrient in the period, 0 to 1. */
  share: number;
}

function keyOf(e: DiaryEntry): string {
  return e.foodId ?? `name:${e.name.toLowerCase()}`;
}

function value(n: Nutrients, k: InsightNutrient): number {
  return (n[k] as number | null | undefined) ?? 0;
}

/** Foods that gave you the most of one nutrient between two dates, inclusive. */
export function rankFoods(entries: DiaryEntry[], nutrient: InsightNutrient, from: string, to: string, limit = 8): FoodRank[] {
  const inRange = entries.filter((e) => e.date >= from && e.date <= to);
  const total = inRange.reduce((t, e) => t + value(e.nutrients, nutrient), 0);
  if (total <= 0) return [];
  const groups = new Map<string, FoodRank>();
  for (const e of inRange) {
    const v = value(e.nutrients, nutrient);
    const k = keyOf(e);
    const g = groups.get(k) ?? { name: e.name, brand: e.brand, times: 0, total: 0, share: 0 };
    g.times += 1;
    g.total += v;
    groups.set(k, g);
  }
  return [...groups.values()]
    .filter((g) => g.total > 0)
    .map((g) => ({ ...g, share: g.total / total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

export interface WeekDigest {
  /** Monday of the week. */
  start: string;
  end: string;
  daysLogged: number;
  /** Averages over the days with food logged. */
  avg: Nutrients;
  avgTargetKj: number | null;
  /** Logged days within 10% of that day's energy target. */
  daysOnTarget: number;
  exerciseKj: number;
  exerciseMinutes: number;
  weightStart: number | null;
  weightEnd: number | null;
  fastsCompleted: number;
  topFoods: string[];
}

/**
 * A summary for every week that has anything logged, newest first. Weeks run Monday to Sunday.
 * targetsKj gives the energy target for a date, including any exercise added back.
 */
export function weeklyDigests(state: Pick<AppState, 'entries' | 'exercises' | 'weights' | 'fasts'>, targetsKj: (date: string) => number | null): WeekDigest[] {
  const weeks = new Set<string>();
  for (const e of state.entries) weeks.add(weekStart(e.date));
  for (const x of state.exercises) weeks.add(weekStart(x.date));
  for (const w of state.weights) weeks.add(weekStart(w.date));

  return [...weeks]
    .sort()
    .reverse()
    .map((start) => {
      const end = addDays(start, 6);
      const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
      const entries = state.entries.filter((e) => e.date >= start && e.date <= end);
      const byDay = days.map((d) => entries.filter((e) => e.date === d)).filter((list) => list.length > 0);
      const dayTotals = byDay.map((list) => ({ date: list[0].date, n: sum(list.map((e) => e.nutrients)) }));
      const n = dayTotals.length;
      const totals = sum(dayTotals.map((d) => d.n));
      const avg: Nutrients = { kj: 0, protein: 0, fat: 0, carbs: 0 };
      if (n) {
        for (const k of Object.keys(totals) as (keyof Nutrients)[]) {
          const v = totals[k];
          if (typeof v === 'number') avg[k] = v / n;
        }
      }
      const targets = dayTotals.map((d) => targetsKj(d.date)).filter((t): t is number => t != null);
      const daysOnTarget = dayTotals.filter((d) => {
        const t = targetsKj(d.date);
        return t != null && Math.abs(d.n.kj - t) <= t * 0.1;
      }).length;
      const ex = state.exercises.filter((x) => x.date >= start && x.date <= end);
      const weights = state.weights.filter((w) => w.date >= start && w.date <= end).sort((a, b) => (a.date < b.date ? -1 : 1));
      const startMs = new Date(`${start}T00:00`).getTime();
      const endMs = new Date(`${addDays(end, 1)}T00:00`).getTime();
      const fastsCompleted = state.fasts.filter((f) => f.end != null && f.end >= startMs && f.end < endMs).length;
      return {
        start,
        end,
        daysLogged: n,
        avg,
        avgTargetKj: targets.length ? targets.reduce((a, b) => a + b, 0) / targets.length : null,
        daysOnTarget,
        exerciseKj: ex.reduce((t, x) => t + x.kj, 0),
        exerciseMinutes: ex.reduce((t, x) => t + x.minutes, 0),
        weightStart: weights[0]?.kg ?? null,
        weightEnd: weights.length > 1 ? weights[weights.length - 1].kg : null,
        fastsCompleted,
        topFoods: rankFoods(entries, 'kj', start, end, 3).map((f) => f.name),
      };
    });
}
