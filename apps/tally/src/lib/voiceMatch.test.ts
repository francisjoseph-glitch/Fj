import { describe, expect, it } from 'vitest';
import data from '../data/afcd-foods.json';
import { rowToFood } from './afcd';
import { PORTIONS } from './portions';
import type { Food } from './types';
import { amountFor, formatQty, matchSpoken } from './voiceMatch';
import { parseSpeech } from './voiceParse';

const generic = (data.foods as Parameters<typeof rowToFood>[0][]).map(rowToFood);

function match(text: string, own: Food[] = []) {
  return parseSpeech(text).items.map((s) => matchSpoken(s, own, generic));
}

describe('portion table', () => {
  it('points every entry at a real food in the database', () => {
    const names = new Set(generic.map((f) => f.name));
    const missing = PORTIONS.filter((p) => !names.has(p.food)).map((p) => p.food);
    expect(missing).toEqual([]);
  });
  it('has sensible portion sizes', () => {
    for (const p of PORTIONS) {
      expect(p.each).toBeGreaterThan(0);
      expect(p.each).toBeLessThanOrEqual(750);
      for (const g of Object.values(p.units ?? {})) expect(g).toBeGreaterThan(0);
    }
  });
});

describe('matchSpoken', () => {
  it('matches a typical breakfast', () => {
    const [eggs, toast, coffee] = match('two eggs, a slice of toast and a flat white');
    expect(eggs.food?.name).toBe('Egg, chicken, whole, hard-boiled');
    expect(eggs.amount.grams).toBe(100);
    expect(toast.food?.name).toMatch(/^Bread, from white flour.*toasted/);
    expect(toast.amount).toMatchObject({ grams: 30, servingLabel: '1 slice' });
    expect(coffee.food?.name).toMatch(/flat white/);
    expect(coffee.amount.grams).toBe(220);
  });

  it('uses exact weights when given', () => {
    const [chicken] = match('180 grams of chicken breast');
    expect(chicken.food?.name).toMatch(/^Chicken, breast/);
    expect(chicken.amount).toEqual({ grams: 180, estimated: false });
  });

  it('knows Australian drink sizes and the 20 mL tablespoon', () => {
    const [beer] = match('a schooner of beer');
    expect(beer.amount.grams).toBe(425);
    const [pb] = match('2 tablespoons of peanut butter');
    expect(pb.amount).toMatchObject({ grams: 40, servingLabel: '2 tbsp' });
  });

  it('prefers the user’s own foods and their servings', () => {
    const shake: Food = {
      id: 'custom:1', source: 'custom', name: 'Protein shake', per100g: { kj: 400, protein: 20, fat: 1, carbs: 3 },
      servings: [{ label: '1 bottle', grams: 350 }, { label: '100 g', grams: 100 }],
    };
    const [m] = match('a protein shake', [shake]);
    expect(m.food?.id).toBe('custom:1');
    expect(m.amount).toMatchObject({ grams: 350, servingLabel: '1 bottle', estimated: false });
  });

  it('falls back to a search and marks unknown amounts for checking', () => {
    const [m] = match('some blue vein cheese');
    expect(m.food?.name).toBe('Cheese, blue vein');
    expect(m.amount.estimated).toBe(true);
    const [none] = match('zzzz qqqq');
    expect(none.food).toBeNull();
  });

  it('recomputes amounts for a different food', () => {
    const [s] = parseSpeech('1 cup of milk').items;
    const other = generic.find((f) => f.name === 'Milk, cow, fluid, reduced fat (~1%)')!;
    expect(amountFor(other, s, null)).toMatchObject({ grams: 250, servingLabel: '1 cup', estimated: true });
  });
});

describe('portions without a number', () => {
  it('uses a sensible serve for small things', () => {
    const [, berries] = match('yoghurt with blueberries');
    expect(berries.amount).toMatchObject({ grams: 75, servingLabel: '½ cup' });
    const [ten] = match('ten blueberries');
    expect(ten.amount.grams).toBe(15);
    const [wb] = match('two weetbix');
    expect(wb.food?.name).toMatch(/Weet Bix/);
    expect(wb.amount.grams).toBe(34);
  });
});

describe('formatQty', () => {
  it('shows simple fractions', () => {
    expect(formatQty(0.5)).toBe('½');
    expect(formatQty(1.5)).toBe('1½');
    expect(formatQty(2)).toBe('2');
    expect(formatQty(0.33)).toBe('0.33');
  });
});
