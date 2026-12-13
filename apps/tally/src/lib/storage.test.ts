import { describe, expect, it } from 'vitest';
import { emptyState, parseState } from './storage';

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

describe('parseState', () => {
  it('keeps valid data as is', () => {
    const state = { ...emptyState(), profile, entries: [entry] };
    expect(parseState(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it('drops malformed records but keeps good ones', () => {
    const parsed = parseState({
      version: 1,
      profile: { ...profile, heightCm: -3 },
      settings: { energyUnit: 'Cal', customTargets: { kj: 5 }, off: { user: '', password: 'x' } },
      entries: [entry, { ...entry, id: 'b', date: '2026-02-31' }, { ...entry, id: 'c', meal: 'brunch' }],
      weights: [{ date: '2026-12-01', kg: 70 }, { date: 'x', kg: 70 }, { date: '2026-12-02', kg: 9999 }],
      customFoods: 'nope',
    });
    expect(parsed.profile).toBeNull();
    expect(parsed.settings).toMatchObject({ energyUnit: 'Cal', customTargets: null, off: null, dayTargets: null, mealGoals: null });
    expect(parsed.entries.map((e) => e.id)).toEqual(['a']);
    expect(parsed.weights).toHaveLength(1);
    expect(parsed.customFoods).toEqual([]);
  });

  it('keeps a valid Open Food Facts login and custom targets', () => {
    const parsed = parseState({
      version: 1,
      settings: { off: { user: 'me', password: 'secret' }, customTargets: { kj: 8000, protein: 150, fat: 60, carbs: 200 } },
    });
    expect(parsed.settings.off).toEqual({ user: 'me', password: 'secret' });
    expect(parsed.settings.customTargets?.kj).toBe(8000);
  });

  it('rejects unknown versions', () => {
    expect(parseState({ version: 2, entries: [entry] })).toEqual(emptyState());
  });
});
