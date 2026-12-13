import { describe, expect, it } from 'vitest';
import data from '../data/afcd-foods.json';
import { rowToFood } from './afcd';
import { matchDish } from './mealScan';

const generic = (data.foods as Parameters<typeof rowToFood>[0][]).map(rowToFood);

describe('matchDish', () => {
  it('matches common dishes to database foods with a portion', () => {
    expect(matchDish('Cheeseburger', [], generic).food?.name).toMatch(/^Hamburger/);
    expect(matchDish('Fried rice', [], generic).food?.name).toMatch(/^Rice, white, fried/);
    expect(matchDish('Apple pie', [], generic).food?.name).toMatch(/apple/i);
    const toast = matchDish('French toast', [], generic);
    expect(toast.food).not.toBeNull();
    expect(toast.amount.grams).toBeGreaterThan(0);
  });

  it('falls back to the main ingredient', () => {
    const m = matchDish('Chicken curry', [], generic);
    expect(m.food?.name.toLowerCase()).toMatch(/chicken|curry/);
    expect(m.options.length).toBeGreaterThan(1);
  });

  it('returns no food for dishes it cannot place', () => {
    expect(matchDish('Bambalouni', [], generic).food).toBeNull();
  });
});
