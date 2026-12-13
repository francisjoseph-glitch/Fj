import { describe, expect, it } from 'vitest';
import { energyFromMacros, energyValue, formatEnergy, formatGrams, kjToCal, scale, sum } from './nutrition';

const banana = { kj: 399, protein: 1.4, fat: 0.2, carbs: 19.9, sugars: 13.4, fibre: 2.2, sodium: 0, satFat: null };

describe('nutrition', () => {
  it('scales per-100 g values to a portion', () => {
    const n = scale(banana, 120);
    expect(n.kj).toBeCloseTo(478.8);
    expect(n.carbs).toBeCloseTo(23.88);
    expect(n.fibre).toBeCloseTo(2.64);
    expect(n.satFat).toBeUndefined();
  });

  it('treats negative grams as zero', () => {
    expect(scale(banana, -5).kj).toBe(0);
  });

  it('adds nutrients, keeping optional fields only when present', () => {
    const total = sum([scale(banana, 100), { kj: 100, protein: 5, fat: 1, carbs: 0 }]);
    expect(total.kj).toBe(499);
    expect(total.protein).toBeCloseTo(6.4);
    expect(total.sugars).toBeCloseTo(13.4);
  });

  it('works out energy from macros with FSANZ factors', () => {
    expect(energyFromMacros({ protein: 10, fat: 10, carbs: 10, fibre: 5 })).toBe(170 + 370 + 170 + 40);
  });

  it('converts and formats energy in either unit', () => {
    expect(kjToCal(4184)).toBeCloseTo(1000);
    expect(energyValue(2100, 'Cal')).toBe(502);
    expect(formatEnergy(8700, 'kJ')).toBe('8,700 kJ');
    expect(formatEnergy(8700, 'Cal')).toBe('2,079 Cal');
  });

  it('formats grams with a decimal only for small amounts', () => {
    expect(formatGrams(3.26)).toBe('3.3 g');
    expect(formatGrams(42.6)).toBe('43 g');
  });
});
