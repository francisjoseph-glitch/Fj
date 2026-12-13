import { describe, expect, it } from 'vitest';
import { cell, diaryCsv, fastingCsv, mealTotalsCsv, toCsv } from './csv';
import { rankFoods, weeklyDigests } from './insights';
import type { DiaryEntry } from './types';

let n = 0;
function entry(date: string, name: string, kj: number, protein: number, extra: Partial<DiaryEntry> = {}): DiaryEntry {
  return { id: String(++n), date, meal: 'lunch', name, nutrients: { kj, protein, fat: 5, carbs: 10, sodium: 100 }, createdAt: n, ...extra };
}

const entries = [
  entry('2026-12-07', 'Chicken', 800, 40, { foodId: 'afcd:1' }),
  entry('2026-12-08', 'Chicken', 800, 40, { foodId: 'afcd:1' }),
  entry('2026-12-08', 'Chips', 1700, 4),
  entry('2026-12-14', 'Oats', 600, 6, { meal: 'breakfast', time: '07:30' }),
];

describe('rankFoods', () => {
  it('groups by food and ranks by total, with shares', () => {
    const r = rankFoods(entries, 'protein', '2026-12-07', '2026-12-13');
    expect(r.map((x) => [x.name, x.times, x.total])).toEqual([['Chicken', 2, 80], ['Chips', 1, 4]]);
    expect(r[0].share).toBeCloseTo(80 / 84);
    expect(rankFoods(entries, 'kj', '2026-12-07', '2026-12-13')[0].name).toBe('Chips');
  });
  it('returns nothing when the nutrient is missing', () => {
    expect(rankFoods(entries, 'fibre', '2026-12-01', '2026-12-31')).toEqual([]);
  });
});

describe('weeklyDigests', () => {
  it('summarises each Monday-to-Sunday week, newest first', () => {
    const d = weeklyDigests(
      {
        entries,
        exercises: [{ id: 'x', date: '2026-12-09', name: 'Run', minutes: 30, kj: 1500 }],
        weights: [{ date: '2026-12-07', kg: 85 }, { date: '2026-12-13', kg: 84.4 }],
        fasts: [{ id: 'f', start: new Date('2026-12-09T20:00').getTime(), end: new Date('2026-12-10T12:00').getTime(), goalHours: 16 }],
      },
      () => 2000,
    );
    expect(d.map((w) => w.start)).toEqual(['2026-12-14', '2026-12-07']);
    const w = d[1];
    expect(w.end).toBe('2026-12-13');
    expect(w.daysLogged).toBe(2);
    expect(w.avg.kj).toBe(1650);
    expect(w.daysOnTarget).toBe(0);
    expect(w.exerciseKj).toBe(1500);
    expect([w.weightStart, w.weightEnd]).toEqual([85, 84.4]);
    expect(w.fastsCompleted).toBe(1);
    expect(w.topFoods).toEqual(['Chips', 'Chicken']);
  });
});

describe('csv', () => {
  it('escapes quotes, commas and line breaks', () => {
    expect(cell('a, "b"')).toBe('"a, ""b"""');
    expect(cell('line\nbreak')).toBe('"line\nbreak"');
    expect(cell(1.23456)).toBe('1.23');
    expect(cell(null)).toBe('');
  });
  it('stops text running as a spreadsheet formula', () => {
    expect(cell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(cell('+61 400')).toBe("'+61 400");
    expect(cell('@sum')).toBe("'@sum");
    expect(cell(-5)).toBe('-5');
  });
  it('writes the diary and meal totals', () => {
    const csv = diaryCsv(entries);
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toMatch(/^Date,Time,Meal,Food/);
    expect(lines).toHaveLength(5);
    expect(lines[4]).toMatch(/^2026-12-14,7:30 am,Breakfast,Oats/);
    const meals = mealTotalsCsv(entries).trim().split('\r\n');
    expect(meals[2]).toMatch(/^2026-12-08,Lunch,2,2500,/);
    expect(toCsv(['a'], [])).toBe('a\r\n');
  });
  it('writes fasts', () => {
    const csv = fastingCsv({ fasts: [{ id: 'f', start: new Date('2026-12-09T20:00').getTime(), end: new Date('2026-12-10T13:00').getTime(), goalHours: 16 }] });
    expect(csv.split('\r\n')[1]).toBe('2026-12-09 20:00,2026-12-10 13:00,17,16,Yes');
  });
});
