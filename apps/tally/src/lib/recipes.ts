import type { CuratedRecipe } from '../data/recipes';
import { scale, sum } from './nutrition';
import type { Food, Nutrients, Recipe, RecipeIngredient } from './types';

export interface ResolvedRecipe {
  id: string;
  name: string;
  serves: number;
  minutes?: number;
  tags: string[];
  blurb?: string;
  ingredients: (RecipeIngredient & { label?: string })[];
  method: string[];
  mine: boolean;
}

/** Links Tally's recipes to the generic food list. Returns null if a food is missing. */
export function resolveCurated(r: CuratedRecipe, generic: Food[]): ResolvedRecipe | null {
  const byName = new Map(generic.map((f) => [f.name, f]));
  const ingredients = r.ingredients.map((i) => {
    const food = byName.get(i.food);
    return food ? { food, grams: i.grams, label: i.label } : null;
  });
  if (ingredients.some((i) => i == null)) return null;
  return { id: r.id, name: r.name, serves: r.serves, minutes: r.minutes, tags: r.tags, blurb: r.blurb, ingredients: ingredients as ResolvedRecipe['ingredients'], method: r.method, mine: false };
}

export function fromUserRecipe(r: Recipe): ResolvedRecipe {
  return {
    id: r.id,
    name: r.name,
    serves: r.serves,
    tags: ['Mine'],
    ingredients: r.ingredients,
    method: r.method ? r.method.split(/\n+/).map((s) => s.trim()).filter(Boolean) : [],
    mine: true,
  };
}

export function recipeTotals(ingredients: RecipeIngredient[]): { grams: number; n: Nutrients } {
  return {
    grams: ingredients.reduce((t, i) => t + i.grams, 0),
    n: sum(ingredients.map((i) => scale(i.food.per100g, i.grams))),
  };
}

export function perServe(r: Pick<ResolvedRecipe, 'ingredients' | 'serves'>): Nutrients {
  const { n } = recipeTotals(r.ingredients);
  return scale(n, 100 / Math.max(1, r.serves));
}

/** The recipe as a food that can go in the diary, with one serve as its serving. */
export function recipeFood(r: Pick<ResolvedRecipe, 'id' | 'name' | 'serves' | 'ingredients'>): Food {
  const { grams, n } = recipeTotals(r.ingredients);
  const per100g = scale(n, grams > 0 ? 10_000 / grams : 0);
  const serve = Math.round((grams / Math.max(1, r.serves)) * 10) / 10;
  return {
    id: `recipe:${r.id.replace(/^tally:/, 'tally-')}`,
    source: 'recipe',
    name: r.name,
    per100g,
    servings: [{ label: '1 serve', grams: serve }, { label: '100 g', grams: 100 }],
  };
}
