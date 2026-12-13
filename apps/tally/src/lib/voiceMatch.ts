import { findPortion, UNIT_ML, type Portion } from './portions';
import { searchFoods } from './search';
import type { Food } from './types';
import type { SpokenItem } from './voiceParse';

export interface Amount {
  grams: number;
  /** Shown in the diary; undefined means show the grams. */
  servingLabel?: string;
  /** True when grams come from a typical portion or a volume, so they're worth a check. */
  estimated: boolean;
}

export interface MatchedItem {
  spoken: SpokenItem;
  portion: Portion | null;
  food: Food | null;
  /** Other likely foods, best first, including the chosen one. */
  options: Food[];
  amount: Amount;
}

const NICE: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };

export function formatQty(q: number): string {
  const whole = Math.floor(q);
  const frac = Math.round((q - whole) * 100) / 100;
  const f = NICE[String(frac)];
  if (f) return whole ? `${whole}${f}` : f;
  return String(Math.round(q * 100) / 100);
}

const UNIT_NAMES: Record<string, [string, string]> = {
  cup: ['cup', 'cups'], tbsp: ['tbsp', 'tbsp'], tsp: ['tsp', 'tsp'], slice: ['slice', 'slices'], piece: ['piece', 'pieces'],
  handful: ['handful', 'handfuls'], bowl: ['bowl', 'bowls'], glass: ['glass', 'glasses'], can: ['can', 'cans'],
  bottle: ['bottle', 'bottles'], schooner: ['schooner', 'schooners'], pot: ['pot', 'pots'], middy: ['middy', 'middies'],
  pint: ['pint', 'pints'], scoop: ['scoop', 'scoops'], packet: ['packet', 'packets'], bar: ['bar', 'bars'],
  rasher: ['rasher', 'rashers'], fillet: ['fillet', 'fillets'], serve: ['serve', 'serves'], splash: ['splash', 'splashes'],
  row: ['row', 'rows'], half: ['half', 'halves'],
};

function unitLabel(q: number, unit: string): string {
  const names = UNIT_NAMES[unit] ?? [unit, unit];
  return `${formatQty(q)} ${q > 1 ? names[1] : names[0]}`;
}

function round(g: number): number {
  return g < 10 ? Math.round(g * 10) / 10 : Math.round(g);
}

/** Grams for what was said, using the food's own servings first, then typical portions. */
export function amountFor(food: Food, s: SpokenItem, portion: Portion | null): Amount {
  const q = s.quantity;
  const usePortion = portion != null && food.id.startsWith('afcd:') ? portion : null;
  switch (s.unit) {
    case 'g':
      return { grams: round(q), estimated: false };
    case 'kg':
      return { grams: round(q * 1000), estimated: false };
    case 'ml':
      return { grams: round(q), servingLabel: `${formatQty(q)} mL`, estimated: true };
    case 'l':
      return { grams: round(q * 1000), servingLabel: `${formatQty(q)} L`, estimated: true };
  }
  const own = food.servings.find((sv) => sv.label !== '100 g');
  if (s.unit == null) {
    if (own && !usePortion) return { grams: round(q * own.grams), servingLabel: q === 1 ? own.label : `${own.label} × ${formatQty(q)}`, estimated: false };
    const p = usePortion ?? portion;
    if (p?.serve && !s.counted) return { grams: p.serve.grams, servingLabel: p.serve.label, estimated: true };
    if (p) return { grams: round(q * p.each), servingLabel: q === 1 ? p.eachLabel : `${p.eachLabel} × ${formatQty(q)}`, estimated: true };
    if (own) return { grams: round(q * own.grams), servingLabel: q === 1 ? own.label : `${own.label} × ${formatQty(q)}`, estimated: false };
    return { grams: round(q * 100), estimated: true };
  }
  const named = food.servings.find((sv) => sv.label.toLowerCase().includes(s.unit!));
  if (named && !usePortion) return { grams: round(q * named.grams), servingLabel: unitLabel(q, s.unit), estimated: false };
  const perUnit = (usePortion ?? portion)?.units?.[s.unit as keyof Portion['units']];
  if (perUnit) return { grams: round(q * perUnit), servingLabel: unitLabel(q, s.unit), estimated: true };
  const ml = UNIT_ML[s.unit];
  if (ml) return { grams: round(q * ml), servingLabel: unitLabel(q, s.unit), estimated: true };
  if (portion) return { grams: round(q * portion.each), servingLabel: unitLabel(q, s.unit), estimated: true };
  return { grams: round(q * 100), servingLabel: unitLabel(q, s.unit), estimated: true };
}

function unique(foods: Food[]): Food[] {
  const seen = new Set<string>();
  return foods.filter((f) => !seen.has(f.id) && seen.add(f.id));
}

/**
 * Finds the food for one spoken item. The user's own and recent foods win when every word
 * matches; then the common-food table; then a plain search of the generic list.
 */
export function matchSpoken(s: SpokenItem, own: Food[], generic: Food[]): MatchedItem {
  const hit = findPortion(s.food);
  const portion = hit?.portion ?? null;
  const mine = searchFoods(own, s.food, 3);
  const portionFood = portion ? generic.find((f) => f.name === portion.food) ?? null : null;
  const searched = searchFoods(generic, s.food, 6);
  // A partial phrase ("cheese" in "blue vein cheese") only wins if the other words fit that food too.
  const lower = portionFood?.name.toLowerCase() ?? '';
  const fits = portionFood != null && hit!.extra.every((w) => lower.includes(w));
  const best = fits ? portionFood : searched[0] ?? portionFood;
  const options = unique([...mine, ...(best ? [best] : []), ...(portionFood ? [portionFood] : []), ...searched]).slice(0, 8);
  const food = mine[0] ?? best ?? null;
  const amount = food ? amountFor(food, s, portion) : { grams: 0, estimated: true };
  return { spoken: s, portion, food, options, amount };
}
