import { describe, expect, it } from 'vitest';
import { loadAfcd } from './afcd';
import { searchFoods } from './search';

describe('searchFoods over the bundled Australian data', () => {
  it('loads every food from the AFCD file', async () => {
    const foods = await loadAfcd();
    expect(foods.length).toBeGreaterThan(1500);
    expect(foods.every((f) => f.per100g.kj >= 0 && f.id.startsWith('afcd:'))).toBe(true);
  });

  it('puts plain matches first', async () => {
    const foods = await loadAfcd();
    const top = searchFoods(foods, 'banana', 3).map((f) => f.name);
    expect(top[0]).toMatch(/^Banana, /);
    expect(top).not.toContain('Banana chip');
  });

  it('requires every word to match', async () => {
    const foods = await loadAfcd();
    const results = searchFoods(foods, 'chicken breast grilled');
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((f) => /chicken/i.test(f.name) && /breast/i.test(f.name) && /grilled/i.test(f.name))).toBe(true);
  });

  it('matches word prefixes and ignores case and punctuation', async () => {
    const foods = await loadAfcd();
    expect(searchFoods(foods, 'RICE wh').some((f) => f.name.startsWith('Rice, white'))).toBe(true);
  });

  it('returns nothing for an empty or unmatched query', async () => {
    const foods = await loadAfcd();
    expect(searchFoods(foods, '   ')).toEqual([]);
    expect(searchFoods(foods, 'zzqx')).toEqual([]);
  });
});
