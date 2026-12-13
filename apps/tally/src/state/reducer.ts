import { isValidTime, nowTime, today } from '../lib/dates';
import { newId } from '../lib/id';
import { scale } from '../lib/nutrition';
import type {
  AppState, DiaryEntry, ExerciseEntry, FastEntry, Food, FoodList, FoodListItem, Meal, Nutrients, Profile, Recipe, Settings,
} from '../lib/types';

export type Action =
  | { type: 'setProfile'; profile: Profile }
  | { type: 'updateSettings'; settings: Partial<Settings> }
  | { type: 'logFood'; food: Food; date: string; meal: Meal; grams: number; servingLabel?: string; time?: string }
  | { type: 'logFoods'; items: FoodListItem[]; date: string; meal: Meal; time?: string }
  | { type: 'quickAdd'; date: string; meal: Meal; name: string; nutrients: Nutrients; time?: string }
  | { type: 'updateEntryAmount'; id: string; grams: number; servingLabel?: string }
  | { type: 'moveEntry'; id: string; meal: Meal }
  | { type: 'setEntryTime'; id: string; time: string | null }
  | { type: 'deleteEntry'; id: string }
  | { type: 'deleteEntries'; ids: string[] }
  | { type: 'copyMeal'; fromDate: string; toDate: string; meal: Meal }
  | { type: 'copyEntries'; ids: string[]; dates: string[]; meal?: Meal }
  | { type: 'saveCustomFood'; food: Food }
  | { type: 'deleteCustomFood'; id: string }
  | { type: 'logWeight'; date: string; kg: number }
  | { type: 'deleteWeight'; date: string }
  | { type: 'saveExercise'; exercise: ExerciseEntry }
  | { type: 'deleteExercise'; id: string }
  | { type: 'saveFoodList'; list: FoodList }
  | { type: 'deleteFoodList'; id: string }
  | { type: 'startFast'; start: number; goalHours: number }
  | { type: 'endFast'; id: string; end: number }
  | { type: 'saveFast'; fast: FastEntry }
  | { type: 'deleteFast'; id: string }
  | { type: 'saveRecipe'; recipe: Recipe }
  | { type: 'deleteRecipe'; id: string }
  | { type: 'toggleBookmark'; id: string }
  | { type: 'replaceAll'; state: AppState };

const MAX_RECENT = 50;
/** Most days a single copy can reach, so a mistaken tap can't flood the diary. */
export const MAX_COPY_DAYS = 7;

function remember(recent: Food[], foods: Food[]): Food[] {
  let out = recent;
  for (const food of foods) out = [food, ...out.filter((f) => f.id !== food.id)];
  return out.slice(0, MAX_RECENT);
}

/** Time to stamp on a new entry: the given one, or now when logging for today. */
function stamp(date: string, time: string | undefined): string | undefined {
  if (time && isValidTime(time)) return time;
  return date === today() ? nowTime() : undefined;
}

function entryFor(food: Food, date: string, meal: Meal, grams: number, servingLabel: string | undefined, time: string | undefined): DiaryEntry {
  return {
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
    time,
  };
}

const upsert = <T extends { id: string }>(items: T[], item: T): T[] =>
  items.some((x) => x.id === item.id) ? items.map((x) => (x.id === item.id ? item : x)) : [item, ...items];

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'setProfile': {
      const weights = state.weights.length ? state.weights : [{ date: today(), kg: action.profile.weightKg }];
      return { ...state, profile: action.profile, weights };
    }
    case 'updateSettings':
      return { ...state, settings: { ...state.settings, ...action.settings } };
    case 'logFood': {
      const { food, date, meal, grams, servingLabel } = action;
      const entry = entryFor(food, date, meal, grams, servingLabel, stamp(date, action.time));
      return { ...state, entries: [...state.entries, entry], recentFoods: remember(state.recentFoods, [food]) };
    }
    case 'logFoods': {
      const time = stamp(action.date, action.time);
      const items = action.items.filter((i) => i.grams > 0);
      const entries = items.map((i) => entryFor(i.food, action.date, action.meal, i.grams, i.servingLabel, time));
      return { ...state, entries: [...state.entries, ...entries], recentFoods: remember(state.recentFoods, items.map((i) => i.food).reverse()) };
    }
    case 'quickAdd': {
      const entry: DiaryEntry = {
        id: newId(),
        date: action.date,
        meal: action.meal,
        name: action.name.trim() || 'Quick add',
        nutrients: action.nutrients,
        createdAt: Date.now(),
        time: stamp(action.date, action.time),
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
    case 'setEntryTime': {
      const time = action.time && isValidTime(action.time) ? action.time : undefined;
      return { ...state, entries: state.entries.map((e) => (e.id === action.id ? { ...e, time } : e)) };
    }
    case 'deleteEntry':
      return { ...state, entries: state.entries.filter((e) => e.id !== action.id) };
    case 'deleteEntries': {
      const ids = new Set(action.ids);
      return { ...state, entries: state.entries.filter((e) => !ids.has(e.id)) };
    }
    case 'copyMeal': {
      const copies = state.entries
        .filter((e) => e.date === action.fromDate && e.meal === action.meal)
        .map((e) => ({ ...e, id: newId(), date: action.toDate, createdAt: Date.now() }));
      return { ...state, entries: [...state.entries, ...copies] };
    }
    case 'copyEntries': {
      const ids = new Set(action.ids);
      const source = state.entries.filter((e) => ids.has(e.id));
      const dates = [...new Set(action.dates)].slice(0, MAX_COPY_DAYS);
      const copies = dates.flatMap((date) =>
        source.map((e) => ({ ...e, id: newId(), date, meal: action.meal ?? e.meal, createdAt: Date.now() })),
      );
      return { ...state, entries: [...state.entries, ...copies] };
    }
    case 'saveCustomFood': {
      const customFoods = upsert(state.customFoods, action.food);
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
      const profile = state.profile && latest.date === action.date ? { ...state.profile, weightKg: action.kg } : state.profile;
      return { ...state, weights, profile };
    }
    case 'deleteWeight':
      return { ...state, weights: state.weights.filter((w) => w.date !== action.date) };
    case 'saveExercise':
      return { ...state, exercises: upsert(state.exercises, action.exercise) };
    case 'deleteExercise':
      return { ...state, exercises: state.exercises.filter((x) => x.id !== action.id) };
    case 'saveFoodList':
      return { ...state, foodLists: upsert(state.foodLists, action.list) };
    case 'deleteFoodList':
      return { ...state, foodLists: state.foodLists.filter((l) => l.id !== action.id) };
    case 'startFast': {
      // Only one fast runs at a time: starting a new one ends any that's open.
      const fasts = state.fasts.map((f) => (f.end == null ? { ...f, end: Math.max(f.start, action.start) } : f));
      return { ...state, fasts: [{ id: newId(), start: action.start, end: null, goalHours: action.goalHours }, ...fasts] };
    }
    case 'endFast':
      return {
        ...state,
        fasts: state.fasts.map((f) => (f.id === action.id ? { ...f, end: Math.max(f.start, action.end) } : f)),
      };
    case 'saveFast':
      return { ...state, fasts: upsert(state.fasts, action.fast).sort((a, b) => b.start - a.start) };
    case 'deleteFast':
      return { ...state, fasts: state.fasts.filter((f) => f.id !== action.id) };
    case 'saveRecipe':
      return { ...state, recipes: upsert(state.recipes, action.recipe) };
    case 'deleteRecipe':
      return {
        ...state,
        recipes: state.recipes.filter((r) => r.id !== action.id),
        bookmarks: state.bookmarks.filter((b) => b !== action.id),
      };
    case 'toggleBookmark':
      return {
        ...state,
        bookmarks: state.bookmarks.includes(action.id) ? state.bookmarks.filter((b) => b !== action.id) : [action.id, ...state.bookmarks],
      };
    case 'replaceAll':
      return action.state;
  }
}
