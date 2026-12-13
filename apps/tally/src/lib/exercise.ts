import { KJ_PER_CAL } from './nutrition';

/**
 * Typical MET values (multiples of resting energy use), rounded from the Compendium of Physical
 * Activities. They're population averages: a watch or chest strap will usually be closer for you.
 */
export const ACTIVITIES = [
  { id: 'walk', name: 'Walking, moderate pace (about 5 km/h)', met: 3.5 },
  { id: 'walk-brisk', name: 'Walking, brisk (about 6.5 km/h)', met: 5.0 },
  { id: 'hike', name: 'Hiking', met: 6.0 },
  { id: 'jog-walk', name: 'Jog and walk intervals', met: 6.0 },
  { id: 'run-8', name: 'Running, 8 km/h', met: 8.3 },
  { id: 'run-10', name: 'Running, 10 km/h', met: 9.8 },
  { id: 'run-12', name: 'Running, 12 km/h', met: 11.5 },
  { id: 'cycle', name: 'Cycling, moderate (16 to 19 km/h)', met: 6.8 },
  { id: 'cycle-fast', name: 'Cycling, fast (19 to 22 km/h)', met: 8.0 },
  { id: 'cycle-stationary', name: 'Exercise bike, moderate', met: 6.8 },
  { id: 'swim', name: 'Swimming laps, moderate', met: 5.8 },
  { id: 'weights', name: 'Weight training, general', met: 3.5 },
  { id: 'weights-hard', name: 'Weight training, vigorous', met: 6.0 },
  { id: 'circuit', name: 'Circuit or HIIT class', met: 8.0 },
  { id: 'rowing', name: 'Rowing machine, moderate', met: 7.0 },
  { id: 'elliptical', name: 'Cross-trainer, moderate', met: 5.0 },
  { id: 'yoga', name: 'Yoga', met: 2.5 },
  { id: 'pilates', name: 'Pilates', met: 3.0 },
  { id: 'tennis', name: 'Tennis, singles', met: 8.0 },
  { id: 'football', name: 'Football or soccer, casual', met: 7.0 },
  { id: 'basketball', name: 'Basketball, general', met: 6.5 },
  { id: 'golf', name: 'Golf, walking with clubs', met: 4.8 },
  { id: 'gardening', name: 'Gardening', met: 3.8 },
  { id: 'stairs', name: 'Stair climber machine', met: 9.0 },
] as const;

export type ActivityId = (typeof ACTIVITIES)[number]['id'];

/**
 * Energy burned above resting, in kJ: (MET − 1) × body weight × hours. Resting energy is left out
 * because the daily target already counts it, so adding it back would double count.
 */
export function exerciseKj(met: number, weightKg: number, minutes: number): number {
  const cal = Math.max(0, met - 1) * weightKg * (minutes / 60);
  return Math.round((cal * KJ_PER_CAL) / 10) * 10;
}

export function activityById(id: string | undefined) {
  return ACTIVITIES.find((a) => a.id === id);
}

/** Most recent logged weight on or before the date, falling back to the profile weight. */
export function weightOn(date: string, weights: { date: string; kg: number }[], profileKg: number | undefined): number | null {
  const past = weights.filter((w) => w.date <= date).sort((a, b) => (a.date < b.date ? 1 : -1));
  return past[0]?.kg ?? profileKg ?? null;
}
