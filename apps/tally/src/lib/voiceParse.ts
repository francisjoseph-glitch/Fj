import type { Meal } from './types';

/** One food from a spoken or typed sentence, before it's matched to the database. */
export interface SpokenItem {
  /** The words as said, for showing back. */
  text: string;
  quantity: number;
  /** False when no number was said, so the quantity of 1 is a guess. */
  counted: boolean;
  /** A count unit ("slice", "cup"), a measure ("g", "ml"), or null for plain counts. */
  unit: string | null;
  /** The food words, singular and lower case. */
  food: string;
}

export interface ParsedSpeech {
  items: SpokenItem[];
  meal: Meal | null;
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100,
  couple: 2, few: 3, dozen: 12, half: 0.5, quarter: 0.25, third: 1 / 3,
};

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

/** Spoken unit words mapped to one canonical unit. */
const UNITS: Record<string, string> = {
  g: 'g', gram: 'g', grams: 'g', gm: 'g', gms: 'g', grammes: 'g',
  kg: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', kilograms: 'kg',
  ml: 'ml', mls: 'ml', millilitre: 'ml', millilitres: 'ml', milliliter: 'ml', milliliters: 'ml',
  l: 'l', litre: 'l', litres: 'l', liter: 'l', liters: 'l',
  cup: 'cup', cups: 'cup', mug: 'cup', mugs: 'cup',
  tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp', tbs: 'tbsp',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  slice: 'slice', slices: 'slice', piece: 'piece', pieces: 'piece', bit: 'piece', bits: 'piece',
  handful: 'handful', handfuls: 'handful', bowl: 'bowl', bowls: 'bowl', glass: 'glass', glasses: 'glass',
  can: 'can', cans: 'can', tin: 'can', tins: 'can', stubby: 'can', stubbies: 'can', tinnie: 'can', tinnies: 'can',
  bottle: 'bottle', bottles: 'bottle', schooner: 'schooner', schooners: 'schooner', pot: 'pot', pots: 'pot',
  middy: 'middy', middies: 'middy', pint: 'pint', pints: 'pint', scoop: 'scoop', scoops: 'scoop',
  packet: 'packet', packets: 'packet', pack: 'packet', bag: 'packet', bar: 'bar', bars: 'bar',
  rasher: 'rasher', rashers: 'rasher', fillet: 'fillet', fillets: 'fillet', serve: 'serve', serves: 'serve',
  serving: 'serve', servings: 'serve', portion: 'serve', portions: 'serve', splash: 'splash', row: 'row', rows: 'row', shot: 'each', shots: 'each',
};

const MEAL_WORDS: [RegExp, Meal][] = [
  [/\bfor (?:my )?breakfast\b|\bat breakfast\b|\bthis morning\b/, 'breakfast'],
  [/\bfor (?:my )?lunch\b|\bat lunch\b/, 'lunch'],
  [/\bfor (?:my )?(?:dinner|tea)\b|\bat dinner\b|\btonight\b/, 'dinner'],
  [/\bfor (?:a |my )?snacks?\b|\bas a snack\b/, 'snacks'],
];

const FILLER = /\b(?:i|i've|ive|i'd|just|had|have|ate|eaten|drank|drunk|drink|eat|also|then|some|about|around|roughly|maybe|like|um|uh|of|my|the|for|with a side)\b/g;

/** Simple singular form for matching: "strawberries" to "strawberry", "potatoes" to "potato". */
export function singular(word: string): string {
  if (word.length <= 3) return word;
  if (/(?:ss|us|is)$/.test(word)) return word;
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (/(?:oes|ches|shes|xes|sses)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

function readNumber(tokens: string[], i: number): { value: number; used: number } | null {
  const t = tokens[i];
  if (t == null) return null;
  let value: number | null = null;
  let used = 1;
  const frac = FRACTIONS[t];
  if (frac != null) value = frac;
  else if (/^\d+(?:\.\d+)?$/.test(t)) value = Number(t);
  else if (/^\d+\/\d+$/.test(t)) {
    const [a, b] = t.split('/').map(Number);
    value = b ? a / b : null;
  } else if (t in NUMBER_WORDS) value = NUMBER_WORDS[t];
  if (value == null) return null;

  // "a half", "a quarter", "a couple", "a dozen"
  if ((t === 'a' || t === 'an') && tokens[i + 1] && ['half', 'quarter', 'couple', 'few', 'dozen', 'third'].includes(tokens[i + 1])) {
    value = NUMBER_WORDS[tokens[i + 1]];
    used = 2;
  }
  // "one and a half", "2 and a half"
  if (tokens[i + used] === 'and' && (tokens[i + used + 1] === 'a' || tokens[i + used + 1] === 'an') && tokens[i + used + 2] === 'half') {
    value += 0.5;
    used += 3;
  }
  // "two hundred", "1 ½"
  if (tokens[i + used] === 'hundred' && value < 100) {
    value *= 100;
    used += 1;
  }
  const nextFrac = FRACTIONS[tokens[i + used]];
  if (nextFrac != null && value >= 1) {
    value += nextFrac;
    used += 1;
  }
  // "half of a"
  if (tokens[i + used] === 'of' && (tokens[i + used + 1] === 'a' || tokens[i + used + 1] === 'an')) used += 2;
  return { value, used };
}

function parseOne(raw: string): SpokenItem | null {
  const text = raw.trim();
  // "200g", "1.5kg", "250ml" said or typed without a space
  const spaced = text.toLowerCase().replace(/(\d)(g|kg|ml|l)\b/g, '$1 $2').replace(/([½¼¾⅓⅔])/g, ' $1 ');
  const tokens = spaced.replace(/[^a-z0-9.\/½¼¾⅓⅔' ]+/g, ' ').split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;

  let i = 0;
  let quantity = 1;
  let counted = false;
  const n = readNumber(tokens, i);
  if (n) {
    quantity = n.value;
    counted = true;
    i += n.used;
  }
  let unit: string | null = null;
  if (tokens[i] && UNITS[tokens[i]]) {
    unit = UNITS[tokens[i]];
    i += 1;
  }
  const rest = tokens.slice(i).join(' ').replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
  // "half a cup of" with the unit after the number
  if (!unit) {
    const m = rest.match(/^(?:a |an )?(\w+) (.+)$/);
    if (m && UNITS[m[1]]) {
      unit = UNITS[m[1]];
      return finish(text, quantity, counted, unit, m[2]);
    }
  }
  return finish(text, quantity, counted, unit, rest);
}

function finish(text: string, quantity: number, counted: boolean, unit: string | null, food: string): SpokenItem | null {
  const words = food.replace(/^(?:a|an) /, '').split(' ').filter(Boolean).map(singular);
  if (words.length === 0 || !(quantity > 0) || quantity > 5000) return null;
  return { text, quantity, counted, unit: unit === 'each' ? null : unit, food: words.join(' ') };
}

/** Splits "two eggs, toast with butter and a flat white for breakfast" into separate foods. */
export function parseSpeech(input: string): ParsedSpeech {
  let s = ` ${input.toLowerCase().replace(/[’]/g, "'")} `;
  let meal: Meal | null = null;
  for (const [re, m] of MEAL_WORDS) {
    if (re.test(s)) {
      meal = m;
      s = s.replace(re, ' ');
      break;
    }
  }
  // Keep "one and a half" together before splitting on "and".
  s = s.replace(/ and an? half\b/g, ' ½');
  const parts = s
    .split(/,|;|\n|\.(?!\d)| and then | then | plus | and also | along with | with | and | & /)
    .map((p) => p.trim())
    .filter(Boolean);
  const items = parts.map(parseOne).filter((x): x is SpokenItem => x != null).slice(0, 20);
  return { items, meal };
}
