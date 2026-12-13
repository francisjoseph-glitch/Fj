import { isValidISODate, isValidTime } from './dates';
import {
  MEALS, type AppState, type Dashboard, type DiaryEntry, type ExerciseEntry, type FastEntry, type Food, type FoodList,
  type Meal, type MealGoals, type Nutrients, type Profile, type Recipe, type Settings, type Targets, type WeightEntry,
  type Weekday,
} from './types';

/** Key used by version 0.1, which stored data unencrypted. Only read to migrate. */
export const STORAGE_KEY = 'tally:v1';

export const DEFAULT_SETTINGS: Settings = {
  energyUnit: 'kJ',
  customTargets: null,
  off: null,
  dayTargets: null,
  mealGoals: null,
  exercise: { addBackPct: 0, scaleMacros: false },
  netCarbs: false,
  dashboard: 'macros',
  fasting: { show: false, goalHours: 16 },
};

export function emptyState(): AppState {
  return {
    version: 1,
    profile: null,
    settings: structuredClone(DEFAULT_SETTINGS),
    entries: [],
    weights: [],
    customFoods: [],
    recentFoods: [],
    exercises: [],
    foodLists: [],
    fasts: [],
    recipes: [],
    bookmarks: [],
  };
}

const isNum = (v: unknown, min = 0, max = Infinity): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const list = <T>(v: unknown, ok: (x: unknown) => x is T, max = 100_000): T[] => (Array.isArray(v) ? v.filter(ok).slice(0, max) : []);

function validNutrients(n: unknown): n is Nutrients {
  return isObj(n) && isNum(n.kj) && isNum(n.protein) && isNum(n.fat) && isNum(n.carbs);
}

function validTargets(t: unknown): t is Targets {
  return isObj(t) && isNum(t.kj, 1000, 40000) && isNum(t.protein, 0, 1000) && isNum(t.fat, 0, 1000) && isNum(t.carbs, 0, 2000);
}
const pickTargets = (t: Targets): Targets => ({ kj: t.kj, protein: t.protein, fat: t.fat, carbs: t.carbs });

function validProfile(p: unknown): p is Profile {
  return (
    isObj(p) &&
    (p.sex === 'male' || p.sex === 'female') &&
    isNum(p.birthYear, 1900, 2100) &&
    isNum(p.heightCm, 50, 260) &&
    isNum(p.weightKg, 20, 400) &&
    typeof p.activity === 'string' &&
    (p.goal === 'lose' || p.goal === 'maintain' || p.goal === 'gain') &&
    isNum(p.rateKg, 0, 2)
  );
}

function validEntry(e: unknown): e is DiaryEntry {
  return (
    isObj(e) &&
    typeof e.id === 'string' &&
    isValidISODate(e.date) &&
    MEALS.includes(e.meal as Meal) &&
    typeof e.name === 'string' &&
    validNutrients(e.nutrients) &&
    (e.time === undefined || isValidTime(e.time))
  );
}

function validWeight(w: unknown): w is WeightEntry {
  return isObj(w) && isValidISODate(w.date) && isNum(w.kg, 20, 400);
}

function validFood(f: unknown): f is Food {
  return (
    isObj(f) &&
    typeof f.id === 'string' &&
    typeof f.name === 'string' &&
    validNutrients(f.per100g) &&
    Array.isArray(f.servings) &&
    f.servings.length > 0 &&
    f.servings.every((s) => isObj(s) && typeof s.label === 'string' && isNum(s.grams, 0.01, 100_000))
  );
}

function validExercise(x: unknown): x is ExerciseEntry {
  return (
    isObj(x) && typeof x.id === 'string' && isValidISODate(x.date) && isText(x.name) &&
    isNum(x.minutes, 0, 1440) && isNum(x.kj, 0, 50_000) && (x.time === undefined || isValidTime(x.time))
  );
}

function validFoodList(l: unknown): l is FoodList {
  return (
    isObj(l) && typeof l.id === 'string' && isText(l.name) && Array.isArray(l.items) &&
    l.items.every((i) => isObj(i) && validFood(i.food) && isNum(i.grams, 0.01, 100_000))
  );
}

function validFast(f: unknown): f is FastEntry {
  return (
    isObj(f) && typeof f.id === 'string' && isNum(f.start, 0) && isNum(f.goalHours, 1, 72) &&
    (f.end == null || (isNum(f.end, 0) && f.end >= f.start))
  );
}

function validRecipe(r: unknown): r is Recipe {
  return (
    isObj(r) && typeof r.id === 'string' && isText(r.name) && isNum(r.serves, 1, 100) && Array.isArray(r.ingredients) &&
    r.ingredients.length > 0 && r.ingredients.every((i) => isObj(i) && validFood(i.food) && isNum(i.grams, 0.01, 100_000)) &&
    (r.method === undefined || typeof r.method === 'string')
  );
}

function validSplit(v: unknown): v is Record<Meal, number> {
  if (!isObj(v) || !MEALS.every((m) => isNum(v[m], 0, 100))) return false;
  const total = MEALS.reduce((t, m) => t + (v[m] as number), 0);
  return Math.abs(total - 100) < 0.5;
}

function parseMealGoals(v: unknown): MealGoals | null {
  if (!isObj(v)) return null;
  const keys = ['energy', 'protein', 'carbs', 'fat'] as const;
  return keys.every((k) => validSplit(v[k])) ? (v as unknown as MealGoals) : null;
}

function parseDayTargets(v: unknown): Settings['dayTargets'] {
  if (!isObj(v)) return null;
  const out: Partial<Record<Weekday, Targets>> = {};
  for (let d = 0; d < 7; d++) {
    const t = v[d];
    if (validTargets(t)) out[d as Weekday] = pickTargets(t);
  }
  return Object.keys(out).length ? out : null;
}

function parseSettings(raw: unknown): Settings {
  const s = isObj(raw) ? raw : {};
  const ex = isObj(s.exercise) ? s.exercise : {};
  const fa = isObj(s.fasting) ? s.fasting : {};
  const off = s.off;
  const dashboards: Dashboard[] = ['macros', 'heart', 'carbs'];
  return {
    energyUnit: s.energyUnit === 'Cal' ? 'Cal' : 'kJ',
    customTargets: validTargets(s.customTargets) ? pickTargets(s.customTargets) : null,
    off: isObj(off) && isText(off.user) && isText(off.password) ? { user: off.user, password: off.password } : null,
    dayTargets: parseDayTargets(s.dayTargets),
    mealGoals: parseMealGoals(s.mealGoals),
    exercise: {
      addBackPct: isNum(ex.addBackPct, 0, 100) ? ex.addBackPct : 0,
      scaleMacros: ex.scaleMacros === true,
    },
    netCarbs: s.netCarbs === true,
    dashboard: dashboards.includes(s.dashboard as Dashboard) ? (s.dashboard as Dashboard) : 'macros',
    fasting: {
      show: fa.show === true,
      goalHours: isNum(fa.goalHours, 1, 72) ? fa.goalHours : 16,
    },
  };
}

/** Parse and validate saved, decrypted or restored data. Drops anything malformed instead of failing outright. */
export function parseState(raw: unknown): AppState {
  const base = emptyState();
  if (!isObj(raw) || raw.version !== 1) return base;
  const recipes = list(raw.recipes, validRecipe);
  return {
    version: 1,
    profile: validProfile(raw.profile) ? raw.profile : null,
    settings: parseSettings(raw.settings),
    entries: list(raw.entries, validEntry),
    weights: list(raw.weights, validWeight),
    customFoods: list(raw.customFoods, validFood),
    recentFoods: list(raw.recentFoods, validFood, 50),
    exercises: list(raw.exercises, validExercise),
    foodLists: list(raw.foodLists, validFoodList),
    fasts: list(raw.fasts, validFast),
    recipes,
    bookmarks: Array.isArray(raw.bookmarks) ? [...new Set(raw.bookmarks.filter((b): b is string => isText(b)))] : [],
  };
}
