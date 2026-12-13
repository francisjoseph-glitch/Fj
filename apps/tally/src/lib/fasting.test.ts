import { describe, expect, it } from 'vitest';
import { fastingStats, fastStatus, formatDuration, fromLocalInput, toLocalInput } from './fasting';
import { weightOn } from './exercise';
import { entryToItem, listTotals } from './lists';
import type { DiaryEntry } from './types';

const H = 3_600_000;

describe('fasting', () => {
  it('tracks progress towards the goal', () => {
    const s = fastStatus({ id: 'a', start: 0, goalHours: 16 }, 8 * H);
    expect(s.progress).toBe(0.5);
    expect(s.reached).toBe(false);
    expect(s.remainingMs).toBe(8 * H);
    expect(s.goalAt).toBe(16 * H);
    const done = fastStatus({ id: 'a', start: 0, end: 17 * H, goalHours: 16 }, 99 * H);
    expect(done.reached).toBe(true);
    expect(done.progress).toBe(1);
    expect(done.elapsedMs).toBe(17 * H);
  });

  it('formats durations', () => {
    expect(formatDuration(14 * H + 5 * 60_000)).toBe('14 h 05 m');
    expect(formatDuration(0)).toBe('0 h 00 m');
  });

  it('summarises completed fasts only', () => {
    const s = fastingStats([
      { id: '1', start: 0, end: 16 * H, goalHours: 16 },
      { id: '2', start: 0, end: 12 * H, goalHours: 16 },
      { id: '3', start: 0, goalHours: 16 },
    ]);
    expect(s).toEqual({ completed: 2, reachedGoal: 1, averageHours: 14, longestHours: 16 });
    expect(fastingStats([])).toEqual({ completed: 0, reachedGoal: 0, averageHours: 0, longestHours: 0 });
  });

  it('round-trips datetime-local values', () => {
    const t = new Date(2026, 11, 13, 19, 30).getTime();
    expect(toLocalInput(t)).toBe('2026-12-13T19:30');
    expect(fromLocalInput('2026-12-13T19:30')).toBe(t);
    expect(fromLocalInput('nonsense')).toBeNull();
  });
});

describe('weightOn', () => {
  const w = [{ date: '2026-12-01', kg: 82 }, { date: '2026-12-10', kg: 81 }];
  it('uses the latest weight on or before the date', () => {
    expect(weightOn('2026-12-12', w, 85)).toBe(81);
    expect(weightOn('2026-12-05', w, 85)).toBe(82);
    expect(weightOn('2026-11-01', w, 85)).toBe(85);
    expect(weightOn('2026-11-01', [], undefined)).toBeNull();
  });
});

describe('entryToItem', () => {
  const base: DiaryEntry = {
    id: 'e1', date: '2026-12-13', meal: 'breakfast', name: 'Oats', foodId: 'afcd:F123',
    per100g: { kj: 1500, protein: 12, fat: 8, carbs: 60 }, grams: 40, servingLabel: '½ cup',
    nutrients: { kj: 600, protein: 4.8, fat: 3.2, carbs: 24 }, createdAt: 1,
  };
  it('rebuilds a loggable item from a diary entry', () => {
    const item = entryToItem(base)!;
    expect(item.food.id).toBe('afcd:F123');
    expect(item.food.source).toBe('afcd');
    expect(item.grams).toBe(40);
    expect(listTotals([item]).kj).toBe(600);
  });
  it('skips quick adds', () => {
    expect(entryToItem({ ...base, per100g: undefined, grams: undefined })).toBeNull();
  });
});
