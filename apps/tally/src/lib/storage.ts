import { isValidISODate } from './dates';
import { MEALS, type AppState, type DiaryEntry, type Food, type Nutrients, type Profile, type WeightEntry } from './types';

export const STORAGE_KEY = 'tally:v1';

export function emptyState(): AppState {
  return {
    version: 1,
    profile: null,
    settings: { energyUnit: 'kJ', customTargets: null },
    entries: [],
    weights: [],
    customFoods: [],
    recentFoods: [],
  };
}

const isNum = (v: unknown, min = 0, max = Infinity): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function validNutrients(n: unknown): n is Nutrients {
  return isObj(n) && isNum(n.kj) && isNum(n.protein) && isNum(n.fat) && isNum(n.carbs);
}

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
    MEALS.includes(e.meal as never) &&
    typeof e.name === 'string' &&
    validNutrients(e.nutrients)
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
    Array.isArray(f.servings)
  );
}

/** Parse and validate saved or imported data. Drops anything malformed instead of failing outright. */
export function parseState(raw: unknown): AppState {
  const base = emptyState();
  if (!isObj(raw) || raw.version !== 1) return base;
  const settings = isObj(raw.settings) ? raw.settings : {};
  return {
    version: 1,
    profile: validProfile(raw.profile) ? raw.profile : null,
    settings: {
      energyUnit: settings.energyUnit === 'Cal' ? 'Cal' : 'kJ',
      customTargets:
        isObj(settings.customTargets) &&
        isNum(settings.customTargets.kj, 1000, 40000) &&
        isNum(settings.customTargets.protein) &&
        isNum(settings.customTargets.fat) &&
        isNum(settings.customTargets.carbs)
          ? (settings.customTargets as unknown as AppState['settings']['customTargets'])
          : null,
    },
    entries: Array.isArray(raw.entries) ? raw.entries.filter(validEntry) : [],
    weights: Array.isArray(raw.weights) ? raw.weights.filter(validWeight) : [],
    customFoods: Array.isArray(raw.customFoods) ? raw.customFoods.filter(validFood) : [],
    recentFoods: Array.isArray(raw.recentFoods) ? raw.recentFoods.filter(validFood).slice(0, 50) : [],
  };
}

export function loadState(storage: Storage = localStorage): AppState {
  try {
    const text = storage.getItem(STORAGE_KEY);
    return text ? parseState(JSON.parse(text)) : emptyState();
  } catch {
    return emptyState();
  }
}

export function saveState(state: AppState, storage: Storage = localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    // Storage full or blocked (private browsing). The app keeps working in memory.
    return false;
  }
}

export function exportState(state: AppState): string {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
}
