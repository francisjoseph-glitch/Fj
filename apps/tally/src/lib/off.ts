/**
 * Open Food Facts client: barcode lookup and product search.
 * Data is crowdsourced under the Open Database Licence (ODbL), so values are
 * sanity-checked before use and the user can always edit what they log.
 */
import { calToKj, energyFromMacros } from './nutrition';
import type { Food, Nutrients, Serving } from './types';

const PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product/';
const SEARCH_URL = 'https://search.openfoodfacts.org/search';
const FIELDS = 'code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments';

type Raw = Record<string, unknown>;

function num(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
}

function cleanBrand(brands: unknown): string | undefined {
  const list = Array.isArray(brands) ? brands : typeof brands === 'string' ? brands.split(',') : [];
  const first = list
    .map((b) => String(b).replace(/^[a-z]{2}:/, '').trim())
    .find((b) => b.length > 0);
  if (!first) return undefined;
  // Search results come lowercased ("devondale"); title-case those.
  return first === first.toLowerCase() ? first.replace(/\b\w/g, (c) => c.toUpperCase()) : first;
}

/**
 * Pick the energy figure that best matches the macros. Crowdsourced entries often have
 * kJ and Cal that disagree (one typed in the wrong box), so prefer whichever is closer
 * to what protein, fat and carbs add up to.
 */
export function resolveEnergy(n: Raw, macros: Nutrients): { kj: number; warning: boolean } | null {
  const candidates: number[] = [];
  const kj = num(n['energy-kj_100g']) ?? num(n['energy_100g']);
  const cal = num(n['energy-kcal_100g']);
  if (kj != null) candidates.push(kj);
  if (cal != null) candidates.push(calToKj(cal));

  const expected = energyFromMacros(macros);
  if (candidates.length === 0) {
    return expected > 0 ? { kj: expected, warning: true } : null;
  }
  if (expected <= 0) return { kj: candidates[0], warning: false };

  const best = candidates.reduce((a, b) => (Math.abs(a - expected) <= Math.abs(b - expected) ? a : b));
  const off = Math.abs(best - expected) / Math.max(best, expected);
  // If the label's own kJ and Cal disagree, something was typed in wrong even if one matches the macros.
  const selfConflict = candidates.length === 2 && Math.abs(candidates[0] - candidates[1]) / Math.max(...candidates) > 0.15;
  return { kj: best, warning: off > 0.2 || selfConflict };
}

/** "1 serving (31 g)" stays as is; "33 g (2 biscuits)" becomes "1 serve, 33 g (2 biscuits)". */
export function servingLabel(size: unknown, grams: number): string {
  const text = typeof size === 'string' ? size.replace(/\s+/g, ' ').trim() : '';
  if (!text) return `1 serve (${grams} g)`;
  if (/serv/i.test(text)) return text;
  return `1 serve, ${text}`;
}

/** Turn an Open Food Facts product into a Food, or null if it lacks usable nutrition data. */
export function parseProduct(p: Raw): Food | null {
  const code = typeof p.code === 'string' ? p.code : String(p.code ?? '');
  const name = String(p.product_name_en || p.product_name || '').trim();
  const n = (p.nutriments ?? {}) as Raw;
  if (!code || !name) return null;

  const protein = num(n['proteins_100g']);
  const fat = num(n['fat_100g']);
  const carbs = num(n['carbohydrates_100g']);
  if (protein == null || fat == null || carbs == null) return null;

  const sodiumG = num(n['sodium_100g']) ?? (num(n['salt_100g']) != null ? num(n['salt_100g'])! / 2.5 : null);
  const macros: Nutrients = {
    kj: 0,
    protein,
    fat,
    carbs,
    satFat: num(n['saturated-fat_100g']),
    sugars: num(n['sugars_100g']),
    fibre: num(n['fiber_100g']),
    sodium: sodiumG != null ? Math.round(sodiumG * 1000) : null,
  };
  // Sugar alcohols sit inside the carbohydrate figure on labels that list them.
  const polyols = num(n['polyols_100g']);
  if (polyols != null && polyols > 0 && polyols <= carbs) macros.polyols = polyols;
  const energy = resolveEnergy(n, macros);
  if (!energy) return null;

  const servings: Serving[] = [{ label: '100 g', grams: 100 }];
  const servingGrams = num(p.serving_quantity);
  if (servingGrams && servingGrams > 0 && servingGrams !== 100) {
    servings.unshift({ label: servingLabel(p.serving_size, servingGrams), grams: servingGrams });
  }

  return {
    id: `off:${code}`,
    source: 'off',
    name,
    brand: cleanBrand(p.brands),
    barcode: code,
    per100g: { ...macros, kj: Math.round(energy.kj) },
    servings,
    energyWarning: energy.warning || undefined,
  };
}

export type LookupResult =
  | { status: 'found'; food: Food }
  | { status: 'incomplete'; name?: string }
  | { status: 'not-found' };

export function isBarcode(s: string): boolean {
  return /^\d{8,14}$/.test(s.trim());
}

export async function lookupBarcode(code: string, fetcher: typeof fetch = fetch): Promise<LookupResult> {
  const clean = code.trim();
  if (!isBarcode(clean)) return { status: 'not-found' };
  const result = await lookupOnce(clean, fetcher);
  // Scanners read UPC-A as 12 digits; Open Food Facts often stores the 13-digit EAN form.
  if (result.status === 'not-found' && clean.length === 12) return lookupOnce(`0${clean}`, fetcher);
  return result;
}

async function lookupOnce(clean: string, fetcher: typeof fetch): Promise<LookupResult> {
  const res = await fetcher(`${PRODUCT_URL}${clean}.json?fields=${FIELDS}`);
  if (!res.ok && res.status !== 404) throw new Error(`Open Food Facts returned ${res.status}`);
  const body = (await res.json()) as Raw;
  if (body.status !== 1 || !body.product) return { status: 'not-found' };
  const product: Raw = { ...(body.product as Raw), code: clean };
  const food = parseProduct(product);
  if (food) return { status: 'found', food };
  const name = String(product.product_name ?? '').trim();
  return { status: 'incomplete', name: name || undefined };
}

/**
 * The search service sometimes fails a first request with a 500 that carries no CORS
 * headers (the browser reports it as a network error), then answers the next one fine.
 */
async function withRetry<T>(run: () => Promise<T>, signal?: AbortSignal, attempts = 3, delayMs = 700): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await run();
    } catch (err) {
      if ((err as Error).name === 'AbortError' || signal?.aborted || i >= attempts) throw err;
      await new Promise((r) => setTimeout(r, delayMs * i));
    }
  }
}

/** Search Australian products by name. Retries briefly, then throws on network or server errors. */
export async function searchProducts(query: string, fetcher: typeof fetch = fetch, signal?: AbortSignal): Promise<Food[]> {
  const terms = query.replace(/["\\:()]/g, ' ').trim();
  if (terms.length < 2) return [];
  const params = new URLSearchParams({
    q: `${terms} countries:"en:australia"`,
    page_size: '25',
    fields: FIELDS,
  });
  const body = (await withRetry(async () => {
    const res = await fetcher(`${SEARCH_URL}?${params}`, { signal });
    if (!res.ok) throw new Error(`Open Food Facts search returned ${res.status}`);
    return res.json();
  }, signal)) as { hits?: Raw[] };
  const seen = new Set<string>();
  const foods: Food[] = [];
  for (const hit of body.hits ?? []) {
    const food = parseProduct(hit);
    if (!food || seen.has(food.id)) continue;
    seen.add(food.id);
    foods.push(food);
  }
  // Clean entries first; ones whose energy doesn't match their macros go last.
  return foods.sort((a, b) => Number(!!a.energyWarning) - Number(!!b.energyWarning));
}
