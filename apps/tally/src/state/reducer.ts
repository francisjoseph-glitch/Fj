import { today } from '../lib/dates';
import { newId } from '../lib/id';
import { scale } from '../lib/nutrition';
import type { AppState, DiaryEntry, Food, Meal, Nutrients, Profile, Settings } from '../lib/types';

export type Action =
  | { type: 'setProfile'; profile: Profile }
  | { type: 'updateSettings'; settings: Partial<Settings> }
  | { type: 'logFood'; food: Food; date: string; meal: Meal; grams: number; servingLabel?: string }
  | { type: 'quickAdd'; date: string; meal: Meal; name: string; nutrients: Nutrients }
  | { type: 'updateEntryAmount'; id: string; grams: number; servingLabel?: string }
  | { type: 'moveEntry'; id: string; meal: Meal }
  | { type: 'deleteEntry'; id: string }
  | { type: 'copyMeal'; fromDate: string; toDate: string; meal: Meal }
  | { type: 'saveCustomFood'; food: Food }
  | { type: 'deleteCustomFood'; id: string }
  | { type: 'logWeight'; date: string; kg: number }
  | { type: 'deleteWeight'; date: string }
  | { type: 'replaceAll'; state: AppState };

const MAX_RECENT = 50;

function remember(recent: Food[], food: Food): Food[] {
  return [food, ...recent.filter((f) => f.id !== food.id)].slice(0, MAX_RECENT);
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'setProfile': {
      const weights = state.weights.length
        ? state.weights
        : [{ date: today(), kg: action.profile.weightKg }];
      return { ...state, profile: action.profile, weights };
    }
    case 'updateSettings':
      return { ...state, settings: { ...state.settings, ...action.settings } };
    case 'logFood': {
      const { food, date, meal, grams, servingLabel } = action;
      const entry: DiaryEntry = {
        id: newId(),
        date,
        meal,
        name: food.name,
        brand: food.brand,
        foodId: food.id,
        per100g: food.per100g,
        grams,
        servingLabel,
        nutrients: scale(food.per100g, grams),
        createdAt: Date.now(),
      };
      return { ...state, entries: [...state.entries, entry], recentFoods: remember(state.recentFoods, food) };
    }
    case 'quickAdd': {
      const entry: DiaryEntry = {
        id: newId(),
        date: action.date,
        meal: action.meal,
        name: action.name.trim() || 'Quick add',
        nutrients: action.nutrients,
        createdAt: Date.now(),
      };
      return { ...state, entries: [...state.entries, entry] };
    }
    case 'updateEntryAmount':
      return {
        ...state,
        entries: state.entries.map((e) =>
          e.id === action.id && e.per100g
            ? { ...e, grams: action.grams, servingLabel: action.servingLabel, nutrients: scale(e.per100g, action.grams) }
            : e,
        ),
      };
    case 'moveEntry':
      return { ...state, entries: state.entries.map((e) => (e.id === action.id ? { ...e, meal: action.meal } : e)) };
    case 'deleteEntry':
      return { ...state, entries: state.entries.filter((e) => e.id !== action.id) };
    case 'copyMeal': {
      const copies = state.entries
        .filter((e) => e.date === action.fromDate && e.meal === action.meal)
        .map((e) => ({ ...e, id: newId(), date: action.toDate, createdAt: Date.now() }));
      return { ...state, entries: [...state.entries, ...copies] };
    }
    case 'saveCustomFood': {
      const exists = state.customFoods.some((f) => f.id === action.food.id);
      const customFoods = exists
        ? state.customFoods.map((f) => (f.id === action.food.id ? action.food : f))
        : [action.food, ...state.customFoods];
      const recentFoods = state.recentFoods.map((f) => (f.id === action.food.id ? action.food : f));
      return { ...state, customFoods, recentFoods };
    }
    case 'deleteCustomFood':
      return {
        ...state,
        customFoods: state.customFoods.filter((f) => f.id !== action.id),
        recentFoods: state.recentFoods.filter((f) => f.id !== action.id),
      };
    case 'logWeight': {
      const weights = state.weights.filter((w) => w.date !== action.date);
      weights.push({ date: action.date, kg: action.kg });
      weights.sort((a, b) => a.date.localeCompare(b.date));
      const latest = weights[weights.length - 1];
      const profile =
        state.profile && latest.date === action.date ? { ...state.profile, weightKg: action.kg } : state.profile;
      return { ...state, weights, profile };
    }
    case 'deleteWeight':
      return { ...state, weights: state.weights.filter((w) => w.date !== action.date) };
    case 'replaceAll':
      return action.state;
  }
}
