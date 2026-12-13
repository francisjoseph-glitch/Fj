import { scale, sum } from './nutrition';
import type { DiaryEntry, Food, FoodListItem, FoodSource, Nutrients } from './types';

function sourceOf(foodId: string | undefined): FoodSource {
  const prefix = foodId?.split(':')[0];
  return prefix === 'afcd' || prefix === 'off' || prefix === 'recipe' ? prefix : 'custom';
}

/**
 * Turns a logged entry back into something that can be logged again.
 * Quick adds have no per-100 g values, so they can't be saved this way.
 */
export function entryToItem(e: DiaryEntry): FoodListItem | null {
  if (!e.per100g || !e.grams || e.grams <= 0) return null;
  const food: Food = {
    id: e.foodId ?? `custom:${e.id}`,
    source: sourceOf(e.foodId),
    name: e.name,
    brand: e.brand,
    per100g: e.per100g,
    servings: [{ label: e.servingLabel ?? `${e.grams} g`, grams: e.grams }],
  };
  return { food, grams: e.grams, servingLabel: e.servingLabel };
}

export function itemNutrients(i: FoodListItem): Nutrients {
  return scale(i.food.per100g, i.grams);
}

export function listTotals(items: FoodListItem[]): Nutrients {
  return sum(items.map(itemNutrients));
}
