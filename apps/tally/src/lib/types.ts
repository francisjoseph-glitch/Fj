/** Energy and nutrients for an amount of food. Energy is stored in kJ, the unit on Australian labels. */
export interface Nutrients {
  kj: number;
  protein: number;
  fat: number;
  carbs: number;
  satFat?: number | null;
  sugars?: number | null;
  fibre?: number | null;
  /** Milligrams. */
  sodium?: number | null;
  /** Sugar alcohols counted inside `carbs`, where the label lists them. Used for net carbs. */
  polyols?: number | null;
}

export type FoodSource = 'afcd' | 'off' | 'custom' | 'recipe';

export interface Serving {
  label: string;
  grams: number;
}

export interface Food {
  id: string;
  source: FoodSource;
  name: string;
  brand?: string;
  barcode?: string;
  per100g: Nutrients;
  servings: Serving[];
  /** Set when the stated energy doesn't line up with the macros, so the user can check the label. */
  energyWarning?: boolean;
}

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snacks'];
export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snacks: 'Snacks',
};

export interface DiaryEntry {
  id: string;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  meal: Meal;
  name: string;
  brand?: string;
  foodId?: string;
  /** Snapshot of the food's values so later edits to the food don't rewrite history. */
  per100g?: Nutrients;
  grams?: number;
  servingLabel?: string;
  nutrients: Nutrients;
  createdAt: number;
  /** Local time eaten, HH:MM. Set automatically when logging for today. */
  time?: string;
}

export interface ExerciseEntry {
  id: string;
  date: string;
  time?: string;
  name: string;
  minutes: number;
  /** Energy burned above resting, in kJ. */
  kj: number;
  activityId?: string;
}

export interface FoodListItem {
  food: Food;
  grams: number;
  servingLabel?: string;
}

export interface FoodList {
  id: string;
  name: string;
  items: FoodListItem[];
}

export interface FastEntry {
  id: string;
  /** Epoch milliseconds. */
  start: number;
  end?: number | null;
  goalHours: number;
}

export interface RecipeIngredient {
  food: Food;
  grams: number;
}

export interface Recipe {
  id: string;
  name: string;
  serves: number;
  ingredients: RecipeIngredient[];
  method?: string;
}

export interface WeightEntry {
  date: string;
  kg: number;
}

export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'very';
export type Goal = 'lose' | 'maintain' | 'gain';
export type EnergyUnit = 'kJ' | 'Cal';

export interface Profile {
  sex: Sex;
  birthYear: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  goal: Goal;
  /** Kilograms per week to lose or gain. Ignored for maintain. */
  rateKg: number;
}

export interface Targets {
  kj: number;
  protein: number;
  fat: number;
  carbs: number;
}

/** Percentage of the day's target for each meal. Each set of four adds up to 100. */
export interface MealGoals {
  energy: Record<Meal, number>;
  protein: Record<Meal, number>;
  carbs: Record<Meal, number>;
  fat: Record<Meal, number>;
}

/** Day of the week as JavaScript numbers it: 0 is Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Dashboard = 'macros' | 'heart' | 'carbs';

export interface ExerciseSettings {
  /** Share of exercise energy added back to the day's allowance, 0 to 100. */
  addBackPct: number;
  /** Raise protein, fat and carb targets in proportion too. */
  scaleMacros: boolean;
}

export interface FastingSettings {
  show: boolean;
  goalHours: number;
}

export interface OffAccount {
  user: string;
  password: string;
}

export interface Settings {
  energyUnit: EnergyUnit;
  /** Manual targets replace the calculated ones when set. */
  customTargets?: Targets | null;
  /** Open Food Facts login for sharing new products. Stored only inside the encrypted vault. */
  off?: OffAccount | null;
  /** Targets for particular days of the week, replacing the everyday ones. */
  dayTargets?: Partial<Record<Weekday, Targets>> | null;
  mealGoals?: MealGoals | null;
  exercise?: ExerciseSettings;
  netCarbs?: boolean;
  dashboard?: Dashboard;
  fasting?: FastingSettings;
}

export interface AppState {
  version: 1;
  profile: Profile | null;
  settings: Settings;
  entries: DiaryEntry[];
  weights: WeightEntry[];
  customFoods: Food[];
  /** Foods the user has logged, most recent first, for quick re-adding. */
  recentFoods: Food[];
  exercises: ExerciseEntry[];
  foodLists: FoodList[];
  fasts: FastEntry[];
  /** Recipes the user has built. */
  recipes: Recipe[];
  /** Saved recipe ids, both Tally's and the user's own. */
  bookmarks: string[];
}
