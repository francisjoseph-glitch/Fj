import { describe, expect, it } from 'vitest';
import { parseSpeech, singular } from './voiceParse';

const short = (s: string) => parseSpeech(s).items.map((i) => [i.quantity, i.unit, i.food]);

describe('parseSpeech', () => {
  it('splits a sentence into foods with counts', () => {
    expect(short('two eggs, a slice of toast and a flat white')).toEqual([
      [2, null, 'egg'],
      [1, 'slice', 'toast'],
      [1, null, 'flat white'],
    ]);
  });

  it('reads weights, volumes and measures', () => {
    expect(short('200g chicken breast with 1 cup of rice')).toEqual([
      [200, 'g', 'chicken breast'],
      [1, 'cup', 'rice'],
    ]);
    expect(short('250 ml milk')).toEqual([[250, 'ml', 'milk']]);
    expect(short('2 tablespoons of peanut butter')).toEqual([[2, 'tbsp', 'peanut butter']]);
  });

  it('understands halves and spoken numbers', () => {
    expect(short('half an avocado')).toEqual([[0.5, null, 'avocado']]);
    expect(short('half a cup of oats')).toEqual([[0.5, 'cup', 'oat']]);
    expect(short('one and a half cups of pasta')).toEqual([[1.5, 'cup', 'pasta']]);
    expect(short('a couple of strawberries')).toEqual([[2, null, 'strawberry']]);
    expect(short('three hundred grams of potatoes')).toEqual([[300, 'g', 'potato']]);
    expect(short('½ cup muesli')).toEqual([[0.5, 'cup', 'muesli']]);
  });

  it('picks up the meal and drops filler words', () => {
    const r = parseSpeech('For lunch I had a schooner of beer and some hot chips');
    expect(r.meal).toBe('lunch');
    expect(r.items.map((i) => [i.quantity, i.unit, i.food])).toEqual([
      [1, 'schooner', 'beer'],
      [1, null, 'hot chip'],
    ]);
  });

  it('ignores empty input', () => {
    expect(parseSpeech('').items).toEqual([]);
    expect(parseSpeech(' , and , ').items).toEqual([]);
  });
});

describe('singular', () => {
  it('handles common plurals without mangling other words', () => {
    expect(singular('strawberries')).toBe('strawberry');
    expect(singular('potatoes')).toBe('potato');
    expect(singular('sandwiches')).toBe('sandwich');
    expect(singular('eggs')).toBe('egg');
    expect(singular('hummus')).toBe('hummus');
    expect(singular('glass')).toBe('glass');
  });
});
