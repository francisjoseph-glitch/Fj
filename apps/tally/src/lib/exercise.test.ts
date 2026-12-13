import { describe, expect, it } from 'vitest';
import { ACTIVITIES, exerciseKj } from './exercise';

describe('exerciseKj', () => {
  it('counts energy above resting', () => {
    // 30 min running at 10 km/h, 80 kg: (9.8 − 1) × 80 × 0.5 = 352 Cal, about 1,473 kJ
    expect(exerciseKj(9.8, 80, 30)).toBe(1470);
    expect(exerciseKj(1, 80, 60)).toBe(0);
    expect(exerciseKj(5, 70, 0)).toBe(0);
  });

  it('has unique activity ids', () => {
    expect(new Set(ACTIVITIES.map((a) => a.id)).size).toBe(ACTIVITIES.length);
  });
});
