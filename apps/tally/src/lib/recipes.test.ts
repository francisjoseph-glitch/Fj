import { describe, expect, it } from 'vitest';
import data from '../data/afcd-foods.json';
import { RECIPES } from '../data/recipes';
import { WORKOUTS, workoutMinutes } from '../data/workouts';
import { rowToFood } from './afcd';
import { activityById } from './exercise';
import { perServe, recipeFood, resolveCurated } from './recipes';

const generic = (data.foods as Parameters<typeof rowToFood>[0][]).map(rowToFood);

describe('Tally recipes', () => {
  const resolved = RECIPES.map((r) => resolveCurated(r, generic));

  it('all link to foods in the database', () => {
    expect(resolved.filter((r) => r == null)).toHaveLength(0);
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
  });

  it('have believable nutrition per serve', () => {
    for (const r of resolved) {
      const n = perServe(r!);
      expect(n.kj, r!.name).toBeGreaterThan(400);
      expect(n.kj, r!.name).toBeLessThan(4500);
      expect(n.protein, r!.name).toBeGreaterThan(3);
      // Energy should roughly match the macros (Atwater: 17 kJ/g protein and carbs, 37 kJ/g fat).
      const atwater = n.protein * 17 + n.carbs * 17 + n.fat * 37 + (n.fibre ?? 0) * 8;
      expect(Math.abs(n.kj - atwater) / n.kj, r!.name).toBeLessThan(0.15);
    }
  });

  it('make a diary food with one serve as its serving', () => {
    const r = resolved[0]!;
    const f = recipeFood(r);
    expect(f.source).toBe('recipe');
    expect(f.servings[0].label).toBe('1 serve');
    const serveKj = (f.per100g.kj * f.servings[0].grams) / 100;
    expect(serveKj).toBeCloseTo(perServe(r).kj, 0);
  });
});

describe('workouts', () => {
  it('have timed steps and a known activity', () => {
    for (const w of WORKOUTS) {
      expect(activityById(w.activityId), w.id).toBeTruthy();
      expect(w.steps.every((s) => s.seconds > 0 && s.name), w.id).toBe(true);
      expect(workoutMinutes(w)).toBeGreaterThanOrEqual(8);
      expect(workoutMinutes(w)).toBeLessThanOrEqual(45);
    }
  });
});
