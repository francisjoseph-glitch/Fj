import { describe, expect, it, vi } from 'vitest';
import { productFields, shareProduct } from './offWrite';
import type { Food } from './types';

const account = { user: 'tester', password: 'pw' };
const food: Food = {
  id: 'custom:1',
  source: 'custom',
  name: 'Protein Bar Choc',
  brand: 'Acme',
  barcode: '9399999999993',
  per100g: { kj: 1650.4, protein: 30.25, fat: 12, carbs: 35, satFat: 6, sugars: 3.3, fibre: null, sodium: 210 },
  servings: [{ label: '1 serve (45 g)', grams: 45 }, { label: '100 g', grams: 100 }],
};

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });

describe('productFields', () => {
  it('sends per-100 g values with units, skipping unknown ones', () => {
    const p = productFields(food, account, true);
    expect(p.get('code')).toBe('9399999999993');
    expect(p.get('nutrition_data_per')).toBe('100g');
    expect(p.get('nutriment_energy-kj')).toBe('1650');
    expect(p.get('nutriment_proteins')).toBe('30.3');
    expect(p.get('nutriment_sodium')).toBe('210');
    expect(p.get('nutriment_sodium_unit')).toBe('mg');
    expect(p.has('nutriment_fiber')).toBe(false);
    expect(p.get('serving_size')).toBe('45 g');
    expect(p.get('product_name')).toBe('Protein Bar Choc');
    expect(p.get('countries')).toBe('en:australia');
  });

  it("doesn't overwrite the name of a product Open Food Facts already has", () => {
    const p = productFields(food, account, false);
    expect(p.has('product_name')).toBe(false);
    expect(p.has('brands')).toBe(false);
  });

  it('refuses foods without a barcode', () => {
    expect(() => productFields({ ...food, barcode: undefined }, account, true)).toThrow();
  });
});

describe('shareProduct', () => {
  it('posts the product then the label photo', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ status: 1, status_verbose: 'fields saved' })).mockResolvedValueOnce(json({ status: 'status ok' }));
    const result = await shareProduct(food, account, { isNew: true, photo: new Blob(['x'], { type: 'image/jpeg' }) }, fetcher);
    expect(result).toEqual({ ok: true, photo: true });
    expect(fetcher.mock.calls[0][1].method).toBe('POST');
    const form = fetcher.mock.calls[1][1].body as FormData;
    expect(form.get('imagefield')).toBe('nutrition_en');
    expect(form.get('code')).toBe('9399999999993');
  });

  it('explains a rejected login', async () => {
    const fetcher = vi.fn().mockResolvedValue(json({ status: 0, status_verbose: 'Incorrect user name or password' }));
    const result = await shareProduct(food, account, { isNew: true }, fetcher);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).toMatch(/username or password/);
  });

  it('reports a network failure without throwing', async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const result = await shareProduct(food, account, { isNew: true }, fetcher);
    expect(result.ok).toBe(false);
  });

  it('still counts the product as shared if only the photo fails', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ status: 1 })).mockRejectedValueOnce(new TypeError('Failed'));
    expect(await shareProduct(food, account, { isNew: true, photo: new Blob(['x']) }, fetcher)).toEqual({ ok: true, photo: false });
  });
});
