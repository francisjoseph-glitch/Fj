import type { Food } from './types';

type Row = [string, string, number, number, number, number | null, number, number | null, number | null, number | null];

export const AFCD_ATTRIBUTION =
  'Generic foods from the Australian Food Composition Database Release 3, © Food Standards Australia New Zealand, CC BY 4.0.';

export function rowToFood(r: Row): Food {
  const [id, name, kj, protein, fat, satFat, carbs, sugars, fibre, sodium] = r;
  return {
    id: `afcd:${id}`,
    source: 'afcd',
    name,
    per100g: { kj, protein, fat, carbs, satFat, sugars, fibre, sodium },
    servings: [{ label: '100 g', grams: 100 }],
  };
}

let cache: Promise<Food[]> | null = null;

/** Loads the bundled food list on first use (it's a separate chunk, about 135 KB). */
export function loadAfcd(): Promise<Food[]> {
  cache ??= import('../data/afcd-foods.json').then((m) => (m.default.foods as Row[]).map(rowToFood));
  return cache;
}
