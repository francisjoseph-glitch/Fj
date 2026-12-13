/**
 * Common spoken foods, the database food they mean, and typical portions in grams.
 * Portions are everyday Australian estimates for a starting point; the review screen
 * always shows the grams so they can be corrected. Liquids are taken as 1 g per mL.
 */
export type CountUnit =
  | 'each' | 'slice' | 'piece' | 'cup' | 'tbsp' | 'tsp' | 'handful' | 'bowl' | 'glass'
  | 'can' | 'bottle' | 'schooner' | 'pot' | 'middy' | 'pint' | 'scoop' | 'packet' | 'bar'
  | 'rasher' | 'fillet' | 'serve' | 'half' | 'splash' | 'row';

export interface Portion {
  /** Spoken forms, lower case and singular. */
  keys: string[];
  /** Exact AFCD food name. */
  food: string;
  /** Grams in one of whatever is counted when no unit is said ("two eggs"). */
  each: number;
  eachLabel: string;
  units?: Partial<Record<CountUnit, number>>;
  /** Used when no number is said ("yoghurt with blueberries") and one of `each` is too small to be the portion. */
  serve?: { grams: number; label: string };
  liquid?: boolean;
}

const BEER = { can: 375, bottle: 375, schooner: 425, pot: 285, middy: 285, pint: 570, glass: 285 };

export const PORTIONS: Portion[] = [
  { keys: ['egg', 'boiled egg', 'hard boiled egg', 'poached egg'], food: 'Egg, chicken, whole, hard-boiled', each: 50, eachLabel: '1 egg' },
  { keys: ['fried egg'], food: 'Egg, chicken, whole, fried, no fat added', each: 50, eachLabel: '1 egg' },
  { keys: ['toast', 'slice of toast', 'piece of toast'], food: 'Bread, from white flour, added fibre, toasted', each: 30, eachLabel: '1 slice', units: { slice: 30, piece: 30 } },
  { keys: ['bread', 'white bread', 'slice of bread'], food: 'Bread, from white flour', each: 35, eachLabel: '1 slice', units: { slice: 35, piece: 35 } },
  { keys: ['flat white', 'latte', 'cappuccino', 'coffee', 'white coffee'], food: "Coffee, flat white/latte/cappuccino, from ground coffee beans, with regular fat cow's milk", each: 220, eachLabel: '1 regular cup', units: { cup: 220 }, liquid: true },
  { keys: ['long black', 'black coffee', 'americano'], food: 'Coffee, long black, from ground coffee beans', each: 200, eachLabel: '1 cup', units: { cup: 200 }, liquid: true },
  { keys: ['espresso', 'short black'], food: 'Coffee, espresso, from ground coffee beans', each: 30, eachLabel: '1 shot', units: { cup: 30 }, liquid: true },
  { keys: ['tea', 'cup of tea', 'black tea'], food: 'Tea, regular, black, brewed from leaf or teabags, without milk', each: 250, eachLabel: '1 cup', units: { cup: 250 }, liquid: true },
  { keys: ['green tea'], food: 'Tea, green, plain, without milk', each: 250, eachLabel: '1 cup', units: { cup: 250 }, liquid: true },
  { keys: ['banana'], food: 'Banana, cavendish, peeled, raw', each: 120, eachLabel: '1 medium' },
  { keys: ['apple'], food: 'Apple, fuji, unpeeled, raw', each: 150, eachLabel: '1 medium' },
  { keys: ['orange'], food: 'Orange, navel, peeled, raw', each: 130, eachLabel: '1 medium' },
  { keys: ['mandarin'], food: 'Mandarin, peeled, raw', each: 70, eachLabel: '1 medium' },
  { keys: ['strawberry'], food: 'Strawberry, raw', each: 12, eachLabel: '1 berry', units: { cup: 150, handful: 60, bowl: 150 }, serve: { grams: 150, label: '1 cup' } },
  { keys: ['blueberry'], food: 'Blueberry, raw', each: 1.5, eachLabel: '1 berry', units: { cup: 150, handful: 40, bowl: 150 }, serve: { grams: 75, label: '½ cup' } },
  { keys: ['grape'], food: 'Grape, green, raw', each: 5, eachLabel: '1 grape', units: { cup: 150, handful: 50, bowl: 150 }, serve: { grams: 100, label: '1 small bunch' } },
  { keys: ['avocado', 'avo'], food: 'Avocado, hass, raw', each: 150, eachLabel: '1 whole', units: { half: 75, slice: 15 } },
  { keys: ['tomato'], food: 'Tomato, common, raw', each: 120, eachLabel: '1 medium', units: { slice: 15 } },
  { keys: ['carrot'], food: 'Carrot, mature, peeled, fresh, raw', each: 80, eachLabel: '1 medium', units: { cup: 130 } },
  { keys: ['broccoli'], food: 'Broccoli, fresh, boiled, drained', each: 90, eachLabel: '1 cup', units: { cup: 90, piece: 15, bowl: 150 } },
  { keys: ['potato'], food: 'Potato, coliban, peeled, boiled, drained', each: 150, eachLabel: '1 medium' },
  { keys: ['sweet potato'], food: 'Sweet potato, orange flesh, peeled, fresh, baked, no added fat', each: 150, eachLabel: '1 medium' },
  { keys: ['hot chip', 'chip from the takeaway', 'fry', 'french fry'], food: 'Potato, chips, regular, independent takeaway outlet, deep fried, blended oil, salted', each: 150, eachLabel: '1 serve', units: { serve: 150, handful: 50, bowl: 200, packet: 150 } },
  { keys: ['chip', 'crisp', 'potato chip'], food: 'Potato crisps or chips, plain, salted', each: 45, eachLabel: '1 packet', units: { packet: 45, handful: 20, bowl: 60 } },
  { keys: ['rice', 'white rice'], food: 'Rice, white, boiled or rice cooker, no added salt', each: 190, eachLabel: '1 cup', units: { cup: 190, bowl: 250, serve: 190 } },
  { keys: ['pasta', 'spaghetti', 'penne'], food: 'Pasta, white wheat flour & egg, boiled from dry, no added salt', each: 180, eachLabel: '1 cup', units: { cup: 180, bowl: 300, serve: 180 } },
  { keys: ['weetbix', 'weet bix', 'weet-bix', 'wheat biscuit'], food: 'Breakfast cereal, whole wheat, biscuit, added vitamins & minerals (Sanitarium Weet Bix)', each: 17, eachLabel: '1 biscuit' },
  { keys: ['pie', 'meat pie'], food: 'Pie, savoury, meat, commercial, ready to eat', each: 175, eachLabel: '1 pie' },
  { keys: ['burger', 'hamburger', 'cheeseburger'], food: 'Hamburger, white roll, beef patty, with cheese, onion, pickles & sauce, fast food chain', each: 120, eachLabel: '1 burger' },
  { keys: ['wrap', 'tortilla'], food: 'Bread, wrap, white, commercial', each: 60, eachLabel: '1 wrap' },
  { keys: ['oat', 'rolled oat'], food: 'Oats, rolled, uncooked', each: 40, eachLabel: '½ cup', units: { cup: 80, scoop: 40 } },
  { keys: ['porridge', 'oatmeal'], food: "Porridge, rolled oats, prepared with regular fat cow's milk", each: 250, eachLabel: '1 bowl', units: { bowl: 250, cup: 250 } },
  { keys: ['muesli', 'granola'], food: 'Muesli, toasted, added dried fruit & nuts, unfortified', each: 60, eachLabel: '½ cup', units: { cup: 120, bowl: 60 } },
  { keys: ['milk', 'glass of milk'], food: 'Milk, cow, fluid, regular fat (~3.5%)', each: 250, eachLabel: '1 cup', units: { cup: 250, glass: 250, splash: 30 }, liquid: true },
  { keys: ['yoghurt', 'yogurt', 'natural yoghurt', 'greek yoghurt'], food: 'Yoghurt, natural, regular fat (~3%)', each: 170, eachLabel: '1 tub', units: { cup: 250, tbsp: 20, bowl: 200 } },
  { keys: ['cheese', 'cheddar'], food: 'Cheese, cheddar, natural, regular fat', each: 20, eachLabel: '1 slice', units: { slice: 20, cup: 110 } },
  { keys: ['butter'], food: 'Butter, plain, salted', each: 7, eachLabel: '1 serve', units: { tsp: 5, tbsp: 20 } },
  { keys: ['peanut butter'], food: 'Peanut butter, smooth & crunchy, added sugar & salt', each: 20, eachLabel: '1 tbsp', units: { tsp: 7, tbsp: 20 } },
  { keys: ['honey'], food: 'Honey', each: 28, eachLabel: '1 tbsp', units: { tsp: 7, tbsp: 28 } },
  { keys: ['sugar'], food: 'Sugar, white, granulated or lump', each: 4, eachLabel: '1 tsp', units: { tsp: 4, tbsp: 16 } },
  { keys: ['olive oil', 'oil'], food: 'Oil, olive', each: 18, eachLabel: '1 tbsp', units: { tsp: 4.5, tbsp: 18 } },
  { keys: ['chicken', 'chicken breast'], food: 'Chicken, breast, lean flesh, grilled, no added fat', each: 150, eachLabel: '1 piece', units: { fillet: 150, piece: 150, cup: 140 } },
  { keys: ['steak', 'rump steak'], food: 'Beef, rump steak, lean, grilled, no added fat', each: 200, eachLabel: '1 steak', units: { piece: 200 } },
  { keys: ['mince', 'beef mince'], food: 'Beef, mince, lower fat, stir-fried, no added fat', each: 100, eachLabel: '1 serve', units: { cup: 200, serve: 100 } },
  { keys: ['salmon'], food: 'Salmon, Atlantic, fillet, grilled, no added fat', each: 150, eachLabel: '1 fillet', units: { fillet: 150, piece: 150 } },
  { keys: ['tuna', 'tin of tuna', 'can of tuna'], food: 'Tuna, canned in brine, drained', each: 95, eachLabel: '1 small can', units: { can: 95 } },
  { keys: ['bacon'], food: "Bacon, middle rasher, untrimmed, baked, roasted, fried, grilled or BBQ'd, no added fat", each: 25, eachLabel: '1 rasher', units: { rasher: 25, slice: 25, piece: 25 } },
  { keys: ['sausage', 'snag'], food: 'Sausage, beef, grilled, no added fat', each: 60, eachLabel: '1 sausage' },
  { keys: ['ham'], food: 'Ham, leg, lean', each: 15, eachLabel: '1 slice', units: { slice: 15 } },
  { keys: ['almond'], food: 'Nut, almond, with skin, raw, unsalted', each: 1.2, eachLabel: '1 almond', units: { handful: 30, cup: 140 }, serve: { grams: 30, label: '1 handful' } },
  { keys: ['croissant'], food: 'Croissant, plain', each: 60, eachLabel: '1 croissant' },
  { keys: ['muffin', 'blueberry muffin'], food: 'Muffin, cake-style, berry, commercial', each: 110, eachLabel: '1 muffin' },
  { keys: ['english muffin'], food: 'Muffin, English style, from white flour, toasted', each: 65, eachLabel: '1 muffin', units: { half: 33 } },
  { keys: ['pizza', 'slice of pizza'], food: 'Pizza, supreme, takeaway style', each: 100, eachLabel: '1 slice', units: { slice: 100, piece: 100 } },
  { keys: ['chocolate', 'milk chocolate'], food: 'Chocolate, milk', each: 10, eachLabel: '1 row', units: { bar: 50, piece: 5, row: 10 } },
  { keys: ['ice cream'], food: 'Ice cream, vanilla flavour, regular fat', each: 50, eachLabel: '1 scoop', units: { scoop: 50, cup: 140, bowl: 100 } },
  { keys: ['beer'], food: 'Beer, full strength (alcohol 4-4.9% v/v)', each: 375, eachLabel: '1 can', units: BEER, liquid: true },
  { keys: ['light beer'], food: 'Beer, light (alcohol 1-2.9% v/v)', each: 375, eachLabel: '1 can', units: BEER, liquid: true },
  { keys: ['red wine', 'wine'], food: 'Wine, red', each: 150, eachLabel: '1 glass', units: { glass: 150, bottle: 750 }, liquid: true },
  { keys: ['white wine'], food: 'Wine, white', each: 150, eachLabel: '1 glass', units: { glass: 150, bottle: 750 }, liquid: true },
  { keys: ['orange juice', 'juice', 'oj'], food: 'Juice, orange, commercial', each: 250, eachLabel: '1 glass', units: { glass: 250, cup: 250, bottle: 350 }, liquid: true },
  { keys: ['coke', 'cola', 'soft drink'], food: 'Soft drink, cola flavour', each: 375, eachLabel: '1 can', units: { can: 375, bottle: 600, glass: 250 }, liquid: true },
  { keys: ['diet coke', 'coke zero', 'diet cola'], food: 'Soft drink, cola flavour, intense sweetened or diet', each: 375, eachLabel: '1 can', units: { can: 375, bottle: 600, glass: 250 }, liquid: true },
  { keys: ['water', 'glass of water'], food: 'Water, tap', each: 250, eachLabel: '1 glass', units: { glass: 250, bottle: 600, cup: 250 }, liquid: true },
];

/** Volumes in mL for units that are measures, used when a food has no specific figure. Australian tablespoon is 20 mL. */
export const UNIT_ML: Partial<Record<string, number>> = { cup: 250, tbsp: 20, tsp: 5, glass: 250, can: 375, bottle: 600, schooner: 425, pot: 285, middy: 285, pint: 570 };

const INDEX = new Map<string, Portion>();
for (const p of PORTIONS) for (const k of p.keys) INDEX.set(k, p);

export interface PortionHit {
  portion: Portion;
  /** Words said that aren't part of the matched phrase, such as "blue vein" in "blue vein cheese". */
  extra: string[];
}

/** The longest known food phrase within the words ("two slices of white bread" finds "white bread"). */
export function findPortion(phrase: string): PortionHit | null {
  const words = phrase.split(' ').filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const hit = INDEX.get(words.slice(i).join(' '));
    if (hit) return { portion: hit, extra: words.slice(0, i) };
  }
  for (let j = words.length - 1; j > 0; j--) {
    const hit = INDEX.get(words.slice(0, j).join(' '));
    if (hit) return { portion: hit, extra: words.slice(j) };
  }
  return null;
}
