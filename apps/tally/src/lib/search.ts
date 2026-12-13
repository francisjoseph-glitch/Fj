import type { Food } from './types';

function normalise(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Score how well a food matches the query. Every query word must appear somewhere
 * (prefix match on a word); earlier and whole-word matches score higher. 0 means no match.
 */
export function score(food: Food, query: string): number {
  const words = normalise(query).split(' ').filter(Boolean);
  if (words.length === 0) return 0;
  const name = normalise(food.name);
  const hay = `${name} ${normalise(food.brand ?? '')}`.split(' ');
  const firstSegment = normalise(food.name.split(',')[0]);

  let total = 0;
  for (const w of words) {
    const idx = hay.findIndex((h) => h.startsWith(w));
    if (idx === -1) return 0;
    total += hay[idx] === w ? 3 : 2;
    total += Math.max(0, 3 - idx * 0.5);
  }
  if (firstSegment === words.join(' ')) total += 6;
  else if (firstSegment.startsWith(words[0])) total += 3;
  // Prefer plain, shorter names ("Banana, raw") over long prepared dishes.
  total -= name.length / 40;
  if (/\braw\b/.test(name)) total += 0.5;
  return total;
}

export function searchFoods(foods: Food[], query: string, limit = 30): Food[] {
  const scored: { food: Food; s: number }[] = [];
  for (const food of foods) {
    const s = score(food, query);
    if (s > 0) scored.push({ food, s });
  }
  scored.sort((a, b) => b.s - a.s);
  return scored.slice(0, limit).map((x) => x.food);
}
