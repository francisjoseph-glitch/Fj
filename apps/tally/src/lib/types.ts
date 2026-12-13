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
}

export type FoodSource = 'afcd' | 'off' | 'custom';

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
}
