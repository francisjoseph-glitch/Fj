import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyState, parseState } from '../lib/storage';
import type { Food } from '../lib/types';
import { MAX_COPY_DAYS, reducer } from './reducer';

const egg: Food = {
  id: 'afcd:egg', source: 'afcd', name: 'Egg, whole, raw', per100g: { kj: 570, protein: 12.6, fat: 9.9, carbs: 0.3 },
  servings: [{ label: '100 g', grams: 100 }],
};
const toast: Food = { ...egg, id: 'afcd:toast', name: 'Bread, wholemeal, toasted', per100g: { kj: 1100, protein: 10, fat: 3, carbs: 45 } };

describe('reducer: new features', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 13, 7, 42));
  });
  afterEach(() => vi.useRealTimers());

  it('stamps the time on food logged for today, not for other days', () => {
    let s = reducer(emptyState(), { type: 'logFood', food: egg, date: '2026-12-13', meal: 'breakfast', grams: 50 });
    s = reducer(s, { type: 'logFood', food: egg, date: '2026-12-10', meal: 'breakfast', grams: 50 });
    expect(s.entries[0].time).toBe('07:42');
    expect(s.entries[1].time).toBeUndefined();
    s = reducer(s, { type: 'setEntryTime', id: s.entries[1].id, time: '06:15' });
    expect(s.entries[1].time).toBe('06:15');
    s = reducer(s, { type: 'setEntryTime', id: s.entries[1].id, time: '25:00' });
    expect(s.entries[1].time).toBeUndefined();
  });

  it('logs several foods at once and remembers them in order', () => {
    const s = reducer(emptyState(), {
      type: 'logFoods', date: '2026-12-13', meal: 'breakfast',
      items: [{ food: egg, grams: 100 }, { food: toast, grams: 35, servingLabel: '1 slice' }, { food: toast, grams: 0 }],
    });
    expect(s.entries).toHaveLength(2);
    expect(s.entries[1].servingLabel).toBe('1 slice');
    expect(s.recentFoods.map((f) => f.id)).toEqual(['afcd:egg', 'afcd:toast']);
  });

  it('copies chosen entries to several days, capped at a week', () => {
    let s = reducer(emptyState(), { type: 'logFood', food: egg, date: '2026-12-13', meal: 'breakfast', grams: 100 });
    s = reducer(s, { type: 'logFood', food: toast, date: '2026-12-13', meal: 'breakfast', grams: 35 });
    const ids = s.entries.map((e) => e.id);
    const dates = Array.from({ length: 9 }, (_, i) => `2026-12-${String(14 + i).padStart(2, '0')}`);
    s = reducer(s, { type: 'copyEntries', ids, dates, meal: 'lunch' });
    expect(s.entries).toHaveLength(2 + 2 * MAX_COPY_DAYS);
    expect(new Set(s.entries.map((e) => e.id)).size).toBe(s.entries.length);
    expect(s.entries.filter((e) => e.date === '2026-12-14').every((e) => e.meal === 'lunch')).toBe(true);
    expect(s.entries.some((e) => e.date === '2026-12-21')).toBe(false);
  });

  it('runs one fast at a time', () => {
    let s = reducer(emptyState(), { type: 'startFast', start: 1000, goalHours: 16 });
    s = reducer(s, { type: 'startFast', start: 5000, goalHours: 14 });
    expect(s.fasts).toHaveLength(2);
    expect(s.fasts.filter((f) => f.end == null)).toHaveLength(1);
    expect(s.fasts[1].end).toBe(5000);
    s = reducer(s, { type: 'endFast', id: s.fasts[0].id, end: 100 });
    expect(s.fasts[0].end).toBe(5000); // never before the start
  });

  it('saves, bookmarks and deletes recipes and lists', () => {
    let s = reducer(emptyState(), { type: 'saveRecipe', recipe: { id: 'r1', name: 'Eggs on toast', serves: 1, ingredients: [{ food: egg, grams: 100 }] } });
    s = reducer(s, { type: 'toggleBookmark', id: 'r1' });
    s = reducer(s, { type: 'toggleBookmark', id: 'tally:porridge' });
    expect(s.bookmarks).toEqual(['tally:porridge', 'r1']);
    s = reducer(s, { type: 'deleteRecipe', id: 'r1' });
    expect(s.recipes).toHaveLength(0);
    expect(s.bookmarks).toEqual(['tally:porridge']);
    s = reducer(s, { type: 'saveFoodList', list: { id: 'l1', name: 'Breakfast', items: [{ food: egg, grams: 100 }] } });
    s = reducer(s, { type: 'saveFoodList', list: { id: 'l1', name: 'Brekkie', items: [] } });
    expect(s.foodLists).toEqual([{ id: 'l1', name: 'Brekkie', items: [] }]);
  });
});

describe('parseState: new fields', () => {
  it('keeps valid data and drops anything malformed', () => {
    const raw = JSON.parse(JSON.stringify({
      ...emptyState(),
      settings: {
        energyUnit: 'kJ',
        dayTargets: { 6: { kj: 11000, protein: 160, fat: 80, carbs: 300 }, 2: { kj: 5 } },
        mealGoals: {
          energy: { breakfast: 25, lunch: 30, dinner: 35, snacks: 10 },
          protein: { breakfast: 25, lunch: 25, dinner: 25, snacks: 25 },
          carbs: { breakfast: 25, lunch: 25, dinner: 25, snacks: 25 },
          fat: { breakfast: 25, lunch: 25, dinner: 25, snacks: 25 },
        },
        exercise: { addBackPct: 50, scaleMacros: true },
        netCarbs: true,
        dashboard: 'heart',
        fasting: { show: true, goalHours: 16 },
      },
      exercises: [{ id: 'x', date: '2026-12-13', name: 'Run', minutes: 30, kj: 1500 }, { id: 'bad', date: 'nope' }],
      fasts: [{ id: 'f', start: 10, end: 5, goalHours: 16 }, { id: 'g', start: 10, end: null, goalHours: 16 }],
      bookmarks: ['a', 'a', 3],
    }));
    const s = parseState(raw);
    expect(s.settings.dayTargets).toEqual({ 6: { kj: 11000, protein: 160, fat: 80, carbs: 300 } });
    expect(s.settings.mealGoals?.energy.dinner).toBe(35);
    expect(s.settings.exercise).toEqual({ addBackPct: 50, scaleMacros: true });
    expect(s.settings.netCarbs).toBe(true);
    expect(s.settings.dashboard).toBe('heart');
    expect(s.exercises.map((x) => x.id)).toEqual(['x']);
    expect(s.fasts.map((f) => f.id)).toEqual(['g']);
    expect(s.bookmarks).toEqual(['a']);
  });

  it('rejects meal goals that do not add up to 100', () => {
    const s = parseState({ version: 1, settings: { mealGoals: { energy: { breakfast: 50, lunch: 50, dinner: 50, snacks: 0 } } } });
    expect(s.settings.mealGoals).toBeNull();
  });

  it('fills defaults for data saved by older versions', () => {
    const s = parseState({ version: 1, settings: { energyUnit: 'Cal' }, entries: [] });
    expect(s.exercises).toEqual([]);
    expect(s.settings.exercise?.addBackPct).toBe(0);
    expect(s.settings.fasting).toEqual({ show: false, goalHours: 16 });
    expect(s.settings.energyUnit).toBe('Cal');
  });
});
