import { describe, expect, it } from 'vitest';
import { findLocalByBarcode, sameBarcode } from './barcode';
import type { Food } from './types';

const f = (id: string, barcode?: string): Food => ({
  id, source: 'custom', name: id, barcode, per100g: { kj: 1, protein: 0, fat: 0, carbs: 0 }, servings: [],
});

describe('barcode matching', () => {
  it('treats UPC-A and its EAN-13 form as the same code', () => {
    expect(sameBarcode('012345678905', '0012345678905')).toBe(true);
    expect(sameBarcode('9300652010794', '9300652010795')).toBe(false);
  });

  it('finds the first saved food with the barcode', () => {
    const foods = [f('a'), f('b', '9399999999993'), f('c', '9399999999993')];
    expect(findLocalByBarcode(foods, '9399999999993')?.id).toBe('b');
    expect(findLocalByBarcode(foods, '123')).toBeNull();
  });
});
