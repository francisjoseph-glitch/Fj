import { describe, expect, it, vi } from 'vitest';
import { isBarcode, lookupBarcode, parseProduct, searchProducts, servingLabel } from './off';

const weetBix = {
  code: '9300652010794',
  product_name: 'Weet-Bix',
  brands: 'Sanitarium',
  serving_size: '33 g (2 biscuits)',
  serving_quantity: 33,
  nutriments: {
    'energy-kj_100g': 1480,
    'energy-kcal_100g': 353.4,
    proteins_100g: 12.4,
    fat_100g: 1.3,
    'saturated-fat_100g': 0.3,
    carbohydrates_100g: 65.9,
    sugars_100g: 3.3,
    fiber_100g: 12.9,
    sodium_100g: 0.27,
  },
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('parseProduct', () => {
  it('maps label values per 100 g, converting sodium to mg', () => {
    const food = parseProduct(weetBix)!;
    expect(food.id).toBe('off:9300652010794');
    expect(food.brand).toBe('Sanitarium');
    expect(food.per100g).toMatchObject({ kj: 1480, protein: 12.4, carbs: 65.9, fibre: 12.9, sodium: 270 });
    expect(food.energyWarning).toBeUndefined();
  });

  it('offers the label serving before 100 g', () => {
    const food = parseProduct(weetBix)!;
    expect(food.servings[0]).toEqual({ label: '1 serve, 33 g (2 biscuits)', grams: 33 });
    expect(food.servings[1]).toEqual({ label: '100 g', grams: 100 });
  });

  it('picks the energy value that matches the macros when kJ and Cal disagree', () => {
    // Real-world bad entry: kJ field holds a per-serve figure, Cal field is per 100 g.
    const bad = { ...weetBix, nutriments: { ...weetBix.nutriments, 'energy-kj_100g': 584, 'energy-kcal_100g': 371 } };
    const food = parseProduct(bad)!;
    expect(food.per100g.kj).toBe(Math.round(371 * 4.184));
  });

  it('keeps serving labels readable', () => {
    expect(servingLabel('1 serving (31 g)', 31)).toBe('1 serving (31 g)');
    expect(servingLabel('5g', 5)).toBe('1 serve, 5g');
    expect(servingLabel('', 40)).toBe('1 serve (40 g)');
  });

  it('flags products whose kJ and Cal contradict each other', () => {
    // Real Open Food Facts entry: 584 kJ and 371 Cal per 100 g, macros entered per serve.
    const messy = { ...weetBix, nutriments: { 'energy-kj_100g': 584, 'energy-kcal_100g': 371, proteins_100g: 3.8, fat_100g: 3.8, carbohydrates_100g: 20.4 } };
    expect(parseProduct(messy)!.energyWarning).toBe(true);
  });

  it('flags products whose energy is far from their macros', () => {
    const bad = { ...weetBix, nutriments: { ...weetBix.nutriments, 'energy-kj_100g': 506, 'energy-kcal_100g': undefined } };
    expect(parseProduct(bad)!.energyWarning).toBe(true);
  });

  it('works out energy from macros when none is given, and flags it', () => {
    const none = { ...weetBix, nutriments: { proteins_100g: 10, fat_100g: 10, carbohydrates_100g: 10 } };
    const food = parseProduct(none)!;
    expect(food.per100g.kj).toBe(710);
    expect(food.energyWarning).toBe(true);
  });

  it('cleans language prefixes and lowercase from search brands', () => {
    const food = parseProduct({ ...weetBix, brands: ['xx:devondale'] })!;
    expect(food.brand).toBe('Devondale');
  });

  it('rejects products without macros', () => {
    expect(parseProduct({ code: '123', product_name: 'Mystery', nutriments: {} })).toBeNull();
  });

  it('uses salt when sodium is missing', () => {
    const salty = { ...weetBix, nutriments: { ...weetBix.nutriments, sodium_100g: undefined, salt_100g: 1 } };
    expect(parseProduct(salty)!.per100g.sodium).toBe(400);
  });
});

describe('lookupBarcode', () => {
  it('validates barcodes', () => {
    expect(isBarcode('9300652010794')).toBe(true);
    expect(isBarcode('12ab')).toBe(false);
  });

  it('returns found, incomplete or not-found', async () => {
    const found = vi.fn().mockResolvedValue(jsonResponse({ status: 1, product: weetBix }));
    expect((await lookupBarcode('9300652010794', found)).status).toBe('found');

    const partial = vi.fn().mockResolvedValue(jsonResponse({ status: 1, product: { product_name: 'Thing', nutriments: {} } }));
    expect(await lookupBarcode('9300652010794', partial)).toEqual({ status: 'incomplete', name: 'Thing' });

    const missing = vi.fn().mockResolvedValue(jsonResponse({ status: 0 }, 404));
    expect((await lookupBarcode('9300652010794', missing)).status).toBe('not-found');
  });

  it('retries 12-digit UPC codes as 13-digit EAN', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ status: 0 }, 404))
      .mockResolvedValueOnce(jsonResponse({ status: 1, product: weetBix }));
    const result = await lookupBarcode('930065201079', fetcher);
    expect(result.status).toBe('found');
    expect(fetcher.mock.calls[1][0]).toContain('/0930065201079.json');
  });

  it('throws on server errors so the UI can say so', async () => {
    const broken = vi.fn().mockResolvedValue(new Response('oops', { status: 500 }));
    await expect(lookupBarcode('9300652010794', broken)).rejects.toThrow('500');
  });
});

describe('searchProducts', () => {
  it('filters to Australia, drops unusable hits and dedupes', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      jsonResponse({ hits: [weetBix, weetBix, { code: '1', product_name: 'Empty', nutriments: {} }] }),
    );
    const foods = await searchProducts('weet-bix', fetcher);
    expect(foods).toHaveLength(1);
    const url = new URL(fetcher.mock.calls[0][0]);
    expect(url.searchParams.get('q')).toBe('weet-bix countries:"en:australia"');
  });

  it('strips query syntax characters from user input', async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse({ hits: [] }));
    await searchProducts('milk "full cream" (2L)', fetcher);
    const q = new URL(fetcher.mock.calls[0][0]).searchParams.get('q')!;
    expect(q.startsWith('milk  full cream   2L')).toBe(true);
  });

  it('retries after a server error before giving up', async () => {
    vi.useFakeTimers();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response('oops', { status: 500 }))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse({ hits: [weetBix] }));
    const pending = searchProducts('weet-bix', fetcher);
    await vi.runAllTimersAsync();
    expect(await pending).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(3);

    const down = vi.fn().mockResolvedValue(new Response('oops', { status: 500 }));
    const failing = searchProducts('weet-bix', down);
    const assertion = expect(failing).rejects.toThrow('500');
    await vi.runAllTimersAsync();
    await assertion;
    expect(down).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it('skips the request for very short queries', async () => {
    const fetcher = vi.fn();
    expect(await searchProducts('a', fetcher)).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
