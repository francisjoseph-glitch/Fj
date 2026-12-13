import { describe, expect, it } from 'vitest';
import { emptyState } from '../lib/storage';
import type { Food, Profile } from '../lib/types';
import { reducer } from './reducer';

const oats: Food = {
  id: 'afcd:F1',
  source: 'afcd',
  name: 'Oats, rolled, uncooked',
  per100g: { kj: 1600, protein: 12, fat: 8, carbs: 60 },
  servings: [{ label: '100 g', grams: 100 }],
};
const profile: Profile = {
  sex: 'male', birthYear: 1990, heightCm: 180, weightKg: 85, activity: 'moderate', goal: 'lose', rateKg: 0.5,
};
const D = '2026-12-13';

describe('reducer', () => {
  it('logs a food with scaled nutrients and remembers it', () => {
    const s = reducer(emptyState(), { type: 'logFood', food: oats, date: D, meal: 'breakfast', grams: 40 });
    expect(s.entries).toHaveLength(1);
    expect(s.entries[0].nutrients.kj).toBeCloseTo(640);
    expect(s.recentFoods[0].id).toBe(oats.id);
  });

  it('keeps recent foods unique, newest first', () => {
    let s = reducer(emptyState(), { type: 'logFood', food: oats, date: D, meal: 'breakfast', grams: 40 });
    s = reducer(s, { type: 'logFood', food: { ...oats, id: 'x' }, date: D, meal: 'lunch', grams: 10 });
    s = reducer(s, { type: 'logFood', food: oats, date: D, meal: 'dinner', grams: 10 });
    expect(s.recentFoods.map((f) => f.id)).toEqual([oats.id, 'x']);
  });

  it('changes an entry amount from its snapshot', () => {
    let s = reducer(emptyState(), { type: 'logFood', food: oats, date: D, meal: 'breakfast', grams: 40 });
    s = reducer(s, { type: 'updateEntryAmount', id: s.entries[0].id, grams: 80 });
    expect(s.entries[0].nutrients.kj).toBeCloseTo(1280);
  });

  it('copies a meal to another day', () => {
    let s = reducer(emptyState(), { type: 'logFood', food: oats, date: D, meal: 'breakfast', grams: 40 });
    s = reducer(s, { type: 'quickAdd', date: D, meal: 'breakfast', name: 'Coffee', nutrients: { kj: 300, protein: 4, fat: 4, carbs: 4 } });
    s = reducer(s, { type: 'copyMeal', fromDate: D, toDate: '2026-12-14', meal: 'breakfast' });
    const copied = s.entries.filter((e) => e.date === '2026-12-14');
    expect(copied).toHaveLength(2);
    expect(new Set(s.entries.map((e) => e.id)).size).toBe(4);
  });

  it('records the starting weight when the profile is first set', () => {
    const s = reducer(emptyState(), { type: 'setProfile', profile });
    expect(s.weights).toEqual([{ date: expect.any(String), kg: 85 }]);
  });

  it('keeps one weight per day and updates the profile from the latest', () => {
    let s = reducer(emptyState(), { type: 'setProfile', profile });
    s = reducer(s, { type: 'logWeight', date: '2099-01-01', kg: 84 });
    s = reducer(s, { type: 'logWeight', date: '2099-01-01', kg: 83.5 });
    expect(s.weights.filter((w) => w.date === '2099-01-01')).toEqual([{ date: '2099-01-01', kg: 83.5 }]);
    expect(s.profile?.weightKg).toBe(83.5);
    // An older weigh-in doesn't change the current weight
    s = reducer(s, { type: 'logWeight', date: '2000-01-01', kg: 90 });
    expect(s.profile?.weightKg).toBe(83.5);
    expect(s.weights[0].date).toBe('2000-01-01');
  });

  it('updates and deletes custom foods everywhere they appear', () => {
    let s = reducer(emptyState(), { type: 'saveCustomFood', food: { ...oats, id: 'c1', source: 'custom' } });
    s = reducer(s, { type: 'logFood', food: s.customFoods[0], date: D, meal: 'lunch', grams: 50 });
    s = reducer(s, { type: 'saveCustomFood', food: { ...s.customFoods[0], name: 'My oats' } });
    expect(s.customFoods).toHaveLength(1);
    expect(s.recentFoods[0].name).toBe('My oats');
    s = reducer(s, { type: 'deleteCustomFood', id: 'c1' });
    expect(s.customFoods).toEqual([]);
    expect(s.recentFoods).toEqual([]);
    // The logged entry stays: history isn't rewritten
    expect(s.entries).toHaveLength(1);
  });
});
