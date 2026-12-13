import { describe, expect, it } from 'vitest';
import { emptyState, exportState, loadState, parseState, saveState, STORAGE_KEY } from './storage';

const profile = {
  sex: 'female',
  birthYear: 1990,
  heightCm: 165,
  weightKg: 68,
  activity: 'light',
  goal: 'lose',
  rateKg: 0.5,
};
const entry = {
  id: 'a',
  date: '2026-12-13',
  meal: 'lunch',
  name: 'Toast',
  nutrients: { kj: 500, protein: 4, fat: 2, carbs: 20 },
  createdAt: 1,
};

describe('storage', () => {
  it('round-trips through localStorage', () => {
    const state = { ...emptyState(), profile, entries: [entry] } as never;
    expect(saveState(state)).toBe(true);
    expect(loadState()).toEqual(state);
  });

  it('starts fresh when saved data is corrupt', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(loadState()).toEqual(emptyState());
  });

  it('drops malformed records but keeps good ones', () => {
    const parsed = parseState({
      version: 1,
      profile: { ...profile, heightCm: -3 },
      settings: { energyUnit: 'Cal', customTargets: { kj: 5 } },
      entries: [entry, { ...entry, id: 'b', date: '2026-02-31' }, { ...entry, id: 'c', meal: 'brunch' }],
      weights: [{ date: '2026-12-01', kg: 70 }, { date: 'x', kg: 70 }, { date: '2026-12-02', kg: 9999 }],
      customFoods: 'nope',
    });
    expect(parsed.profile).toBeNull();
    expect(parsed.settings).toEqual({ energyUnit: 'Cal', customTargets: null });
    expect(parsed.entries.map((e) => e.id)).toEqual(['a']);
    expect(parsed.weights).toHaveLength(1);
    expect(parsed.customFoods).toEqual([]);
  });

  it('rejects unknown versions', () => {
    expect(parseState({ version: 2, entries: [entry] })).toEqual(emptyState());
  });

  it('exports data that imports back cleanly', () => {
    const state = { ...emptyState(), profile, entries: [entry] } as never;
    expect(parseState(JSON.parse(exportState(state)))).toEqual(state);
  });

  it('reports failure when storage is full', () => {
    const full = { setItem: () => { throw new Error('QuotaExceeded'); } } as unknown as Storage;
    expect(saveState(emptyState(), full)).toBe(false);
  });
});
