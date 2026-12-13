import { friendlyTime } from './dates';
import { KJ_PER_CAL } from './nutrition';
import { MEAL_LABELS, MEALS, type AppState, type DiaryEntry, type Nutrients } from './types';

type Cell = string | number | null | undefined;

/**
 * A spreadsheet-safe field. Text starting with = + - @ or a tab could run as a formula when
 * the file is opened in Excel or Numbers, so it gets a leading apostrophe.
 */
export function cell(v: Cell): string {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v * 100) / 100) : '';
  let s = v;
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: Cell[][]): string {
  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

const NUTRIENT_HEADER = ['Energy (kJ)', 'Energy (Cal)', 'Protein (g)', 'Fat (g)', 'Saturated fat (g)', 'Carbohydrate (g)', 'Sugars (g)', 'Fibre (g)', 'Sodium (mg)'];

function nutrientCells(n: Nutrients): Cell[] {
  return [n.kj, n.kj / KJ_PER_CAL, n.protein, n.fat, n.satFat, n.carbs, n.sugars, n.fibre, n.sodium];
}

function byDateTime(a: DiaryEntry, b: DiaryEntry): number {
  return a.date.localeCompare(b.date) || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal) || (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt - b.createdAt;
}

export function diaryCsv(entries: DiaryEntry[]): string {
  return toCsv(
    ['Date', 'Time', 'Meal', 'Food', 'Brand', 'Amount (g)', 'Serving', ...NUTRIENT_HEADER],
    [...entries].sort(byDateTime).map((e) => [e.date, e.time ? friendlyTime(e.time) : '', MEAL_LABELS[e.meal], e.name, e.brand, e.grams, e.servingLabel, ...nutrientCells(e.nutrients)]),
  );
}

export function mealTotalsCsv(entries: DiaryEntry[]): string {
  const groups = new Map<string, DiaryEntry[]>();
  for (const e of [...entries].sort(byDateTime)) {
    const k = `${e.date}|${e.meal}`;
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  const rows: Cell[][] = [];
  for (const list of groups.values()) {
    const t = list.reduce<Nutrients>(
      (a, e) => {
        const n = e.nutrients;
        return {
          kj: a.kj + n.kj, protein: a.protein + n.protein, fat: a.fat + n.fat, carbs: a.carbs + n.carbs,
          satFat: (a.satFat ?? 0) + (n.satFat ?? 0), sugars: (a.sugars ?? 0) + (n.sugars ?? 0),
          fibre: (a.fibre ?? 0) + (n.fibre ?? 0), sodium: (a.sodium ?? 0) + (n.sodium ?? 0),
        };
      },
      { kj: 0, protein: 0, fat: 0, carbs: 0 },
    );
    rows.push([list[0].date, MEAL_LABELS[list[0].meal], list.length, ...nutrientCells(t)]);
  }
  return toCsv(['Date', 'Meal', 'Items', ...NUTRIENT_HEADER], rows);
}

export function weightCsv(state: Pick<AppState, 'weights'>): string {
  return toCsv(['Date', 'Weight (kg)'], [...state.weights].sort((a, b) => a.date.localeCompare(b.date)).map((w) => [w.date, w.kg]));
}

export function exerciseCsv(state: Pick<AppState, 'exercises'>): string {
  return toCsv(
    ['Date', 'Time', 'Activity', 'Minutes', 'Energy (kJ)', 'Energy (Cal)', 'How worked out'],
    [...state.exercises]
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''))
      .map((x) => [x.date, x.time ? friendlyTime(x.time) : '', x.name, x.minutes, x.kj, x.kj / KJ_PER_CAL, x.activityId ? 'Estimate' : 'Entered']),
  );
}

function localStamp(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fastingCsv(state: Pick<AppState, 'fasts'>): string {
  return toCsv(
    ['Started', 'Ended', 'Hours', 'Goal (hours)', 'Reached goal'],
    [...state.fasts]
      .sort((a, b) => a.start - b.start)
      .map((f) => {
        const hours = f.end != null ? (f.end - f.start) / 3_600_000 : null;
        return [localStamp(f.start), f.end != null ? localStamp(f.end) : 'Running', hours, f.goalHours, hours == null ? '' : hours >= f.goalHours ? 'Yes' : 'No'];
      }),
  );
}

export const EXPORTS = [
  { id: 'diary', label: 'Food diary, item by item', file: 'tally-food-diary', make: (s: AppState) => diaryCsv(s.entries) },
  { id: 'meals', label: 'Meal totals', file: 'tally-meal-totals', make: (s: AppState) => mealTotalsCsv(s.entries) },
  { id: 'weight', label: 'Weight', file: 'tally-weight', make: weightCsv },
  { id: 'exercise', label: 'Exercise', file: 'tally-exercise', make: exerciseCsv },
  { id: 'fasting', label: 'Fasting', file: 'tally-fasting', make: fastingCsv },
] as const;
