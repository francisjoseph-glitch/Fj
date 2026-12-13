/**
 * Tally's own recipes. Ingredients point at foods in the Australian Food Composition Database by
 * exact name, with grams as used (cooked weights where the food is a cooked one), so nutrition
 * is worked out from the same data as everything else.
 */
export interface CuratedIngredient {
  food: string;
  grams: number;
  /** How a cook would measure it. */
  label: string;
}

export interface CuratedRecipe {
  id: string;
  name: string;
  serves: number;
  minutes: number;
  tags: string[];
  blurb: string;
  ingredients: CuratedIngredient[];
  method: string[];
}

export const RECIPES: CuratedRecipe[] = [
  {
    id: 'tally:overnight-oats',
    name: 'Berry overnight oats',
    serves: 1,
    minutes: 5,
    tags: ['Breakfast', 'Vegetarian', 'Make ahead'],
    blurb: 'Mixed the night before, ready when you are.',
    ingredients: [
      { food: 'Oats, rolled, uncooked', grams: 50, label: '½ cup rolled oats' },
      { food: 'Milk, cow, fluid, regular fat (~3.5%)', grams: 150, label: '150 mL milk' },
      { food: 'Yoghurt, natural, regular fat (~3%)', grams: 60, label: '3 tbsp natural yoghurt' },
      { food: 'Blueberry, raw', grams: 60, label: 'a small handful of blueberries' },
      { food: 'Honey', grams: 7, label: '1 tsp honey' },
    ],
    method: [
      'Stir the oats, milk and yoghurt together in a jar or container.',
      'Cover and leave in the fridge overnight, or at least four hours.',
      'Top with the berries and a drizzle of honey before eating.',
    ],
  },
  {
    id: 'tally:eggs-spinach-toast',
    name: 'Scrambled eggs with spinach on toast',
    serves: 1,
    minutes: 10,
    tags: ['Breakfast', 'Vegetarian', 'High protein'],
    blurb: 'A quick hot breakfast with a handful of greens folded through.',
    ingredients: [
      { food: "Egg, chicken, whole, scrambled, with regular fat cow's milk, no fat added", grams: 120, label: '2 eggs and a splash of milk' },
      { food: 'Spinach, baby, fresh, raw', grams: 30, label: 'a large handful of baby spinach' },
      { food: 'Bread, from wholemeal flour, toasted', grams: 60, label: '2 slices wholemeal toast' },
      { food: 'Butter, plain, salted', grams: 5, label: '1 tsp butter' },
    ],
    method: [
      'Whisk the eggs with a splash of milk and a pinch of pepper.',
      'Cook in a non-stick pan over low heat, stirring gently, until just set.',
      'Fold the spinach through off the heat so it wilts.',
      'Serve on buttered toast.',
    ],
  },
  {
    id: 'tally:pb-banana-toast',
    name: 'Peanut butter and banana toast',
    serves: 1,
    minutes: 5,
    tags: ['Breakfast', 'Vegetarian', 'Quick'],
    blurb: 'Two minutes, and it keeps you going until lunch.',
    ingredients: [
      { food: 'Bread, from wholemeal flour, toasted', grams: 60, label: '2 slices wholemeal toast' },
      { food: 'Peanut butter, smooth & crunchy, no added sugar or salt', grams: 20, label: '1 tbsp peanut butter' },
      { food: 'Banana, cavendish, peeled, raw', grams: 100, label: '1 small banana' },
    ],
    method: ['Toast the bread and spread with peanut butter.', 'Slice the banana over the top. A pinch of cinnamon is a good extra.'],
  },
  {
    id: 'tally:banana-smoothie',
    name: 'Banana, oat and peanut smoothie',
    serves: 1,
    minutes: 5,
    tags: ['Breakfast', 'Snack', 'Vegetarian'],
    blurb: 'A filling breakfast you can drink on the way out the door.',
    ingredients: [
      { food: 'Milk, cow, fluid, regular fat (~3.5%)', grams: 250, label: '1 cup milk' },
      { food: 'Banana, cavendish, peeled, raw', grams: 120, label: '1 banana' },
      { food: 'Oats, rolled, uncooked', grams: 20, label: '2 tbsp rolled oats' },
      { food: 'Peanut butter, smooth & crunchy, no added sugar or salt', grams: 20, label: '1 tbsp peanut butter' },
    ],
    method: ['Put everything in a blender with a few ice cubes.', 'Blend until smooth and drink straight away.'],
  },
  {
    id: 'tally:yoghurt-bowl',
    name: 'Yoghurt bowl with strawberries and almonds',
    serves: 1,
    minutes: 5,
    tags: ['Breakfast', 'Snack', 'Vegetarian', 'High protein'],
    blurb: 'Creamy, crunchy and done in five minutes.',
    ingredients: [
      { food: 'Yoghurt, natural, regular fat (~3%)', grams: 200, label: '¾ cup natural yoghurt' },
      { food: 'Strawberry, raw', grams: 100, label: '6 strawberries' },
      { food: 'Nut, almond, with skin, roasted, unsalted', grams: 20, label: 'about 15 almonds' },
      { food: 'Honey', grams: 7, label: '1 tsp honey' },
    ],
    method: ['Spoon the yoghurt into a bowl.', 'Top with sliced strawberries, roughly chopped almonds and the honey.'],
  },
  {
    id: 'tally:chicken-avo-wrap',
    name: 'Chicken, avocado and salad wrap',
    serves: 1,
    minutes: 10,
    tags: ['Lunch', 'High protein'],
    blurb: 'Good for using up leftover cooked chicken.',
    ingredients: [
      { food: 'Bread, wrap, white, commercial', grams: 60, label: '1 wrap' },
      { food: 'Chicken, breast, lean flesh, grilled, no added fat', grams: 90, label: '90 g cooked chicken breast' },
      { food: 'Avocado, hass, raw', grams: 40, label: '¼ avocado' },
      { food: 'Lettuce, cos, raw', grams: 20, label: 'a few cos leaves' },
      { food: 'Tomato, common, raw', grams: 60, label: '½ tomato' },
    ],
    method: [
      'Mash the avocado onto the wrap with a squeeze of lemon and some pepper.',
      'Add the sliced chicken, lettuce and tomato.',
      'Roll up tightly and cut in half.',
    ],
  },
  {
    id: 'tally:tuna-rice-bowl',
    name: 'Tuna and rice bowl',
    serves: 1,
    minutes: 10,
    tags: ['Lunch', 'High protein', 'Quick'],
    blurb: 'Pantry tuna and leftover rice made into a proper lunch.',
    ingredients: [
      { food: 'Rice, brown, boiled, no added salt', grams: 150, label: '¾ cup cooked brown rice' },
      { food: 'Tuna, canned in brine, drained', grams: 95, label: '1 small can tuna, drained' },
      { food: 'Cucumber, Lebanese, unpeeled, raw', grams: 60, label: '½ Lebanese cucumber' },
      { food: 'Carrot, mature, peeled, fresh, raw', grams: 40, label: '½ carrot, grated' },
      { food: 'Avocado, hass, raw', grams: 40, label: '¼ avocado' },
      { food: 'Sauce, soy, commercial, reduced salt', grams: 10, label: '2 tsp reduced-salt soy sauce' },
    ],
    method: [
      'Warm the rice if you like, then put it in a bowl.',
      'Arrange the tuna, cucumber, carrot and avocado on top.',
      'Drizzle with the soy sauce. Sesame seeds or chilli are good extras.',
    ],
  },
  {
    id: 'tally:chickpea-salad',
    name: 'Chickpea, feta and cucumber salad',
    serves: 2,
    minutes: 10,
    tags: ['Lunch', 'Vegetarian', 'High fibre'],
    blurb: 'Keeps well in the fridge for a second lunch.',
    ingredients: [
      { food: 'Chickpea, canned, drained', grams: 250, label: '1 can chickpeas, drained' },
      { food: 'Cucumber, Lebanese, unpeeled, raw', grams: 120, label: '1 Lebanese cucumber' },
      { food: 'Tomato, cherry, raw', grams: 150, label: '1 punnet cherry tomatoes' },
      { food: 'Onion, mature, red skinned, raw', grams: 40, label: '¼ red onion' },
      { food: 'Cheese, fetta (feta)', grams: 60, label: '60 g feta' },
      { food: 'Oil, olive', grams: 10, label: '2 tsp olive oil' },
      { food: 'Juice, lemon', grams: 20, label: 'juice of ½ lemon' },
      { food: 'Parsley, continental, fresh, raw', grams: 10, label: 'a handful of parsley' },
    ],
    method: [
      'Rinse and drain the chickpeas.',
      'Dice the cucumber, halve the tomatoes and finely slice the onion.',
      'Toss everything with the oil and lemon juice, then crumble the feta over.',
    ],
  },
  {
    id: 'tally:beef-stir-fry',
    name: 'Beef and vegetable stir-fry with rice',
    serves: 4,
    minutes: 25,
    tags: ['Dinner', 'High protein', 'Family'],
    blurb: 'A weeknight staple that gets plenty of veg in.',
    ingredients: [
      { food: 'Beef, stir-fry strips, lean, dry-fried, no added fat', grams: 400, label: '500 g lean beef strips (raw weight)' },
      { food: 'Broccoli, fresh, boiled, drained', grams: 300, label: '1 head broccoli' },
      { food: 'Capsicum, red, fresh, raw', grams: 150, label: '1 red capsicum' },
      { food: 'Carrot, mature, peeled, fresh, raw', grams: 120, label: '1 carrot' },
      { food: 'Garlic, peeled, fresh, raw', grams: 10, label: '2 cloves garlic' },
      { food: 'Oil, canola', grams: 20, label: '1 tbsp oil' },
      { food: 'Sauce, soy, commercial, reduced salt', grams: 40, label: '2 tbsp reduced-salt soy sauce' },
      { food: 'Rice, white, boiled or rice cooker, no added salt', grams: 600, label: '3 cups cooked rice' },
    ],
    method: [
      'Start the rice. Slice the vegetables into strips and the garlic finely.',
      'Heat half the oil in a wok until very hot and sear the beef in two batches. Set aside.',
      'Add the rest of the oil, then the garlic and vegetables, and stir-fry for three to four minutes.',
      'Return the beef, add the soy sauce and toss for a minute. Serve over the rice.',
    ],
  },
  {
    id: 'tally:bolognese',
    name: 'Spaghetti bolognese',
    serves: 4,
    minutes: 40,
    tags: ['Dinner', 'Family', 'Freezes well'],
    blurb: 'Lean mince and extra veg, with leftovers for the freezer.',
    ingredients: [
      { food: 'Beef, mince, lower fat, stir-fried, no added fat', grams: 400, label: '500 g lean beef mince (raw weight)' },
      { food: 'Onion, mature, brown skinned, peeled, raw', grams: 150, label: '1 onion' },
      { food: 'Carrot, mature, peeled, fresh, raw', grams: 120, label: '1 carrot, grated' },
      { food: 'Zucchini, green skin, fresh, unpeeled, raw', grams: 150, label: '1 zucchini, grated' },
      { food: 'Garlic, peeled, fresh, raw', grams: 10, label: '2 cloves garlic' },
      { food: 'Tomato, whole, canned in tomato juice, no added salt, undrained', grams: 800, label: '2 cans tomatoes' },
      { food: 'Tomato, paste, no added salt', grams: 40, label: '2 tbsp tomato paste' },
      { food: 'Oil, olive', grams: 10, label: '2 tsp olive oil' },
      { food: 'Pasta, white wheat flour, boiled from dry, no added salt', grams: 720, label: '320 g dry spaghetti' },
      { food: 'Cheese, parmesan, fresh, regular fat', grams: 30, label: '30 g parmesan' },
    ],
    method: [
      'Soften the onion, carrot, zucchini and garlic in the oil for five minutes.',
      'Add the mince and cook, breaking it up, until browned.',
      'Stir in the tomato paste and tomatoes, then simmer for 20 minutes until thick.',
      'Meanwhile cook the spaghetti. Serve with the sauce and grated parmesan.',
    ],
  },
  {
    id: 'tally:salmon-greens',
    name: 'Lemon salmon with potatoes and greens',
    serves: 2,
    minutes: 30,
    tags: ['Dinner', 'High protein'],
    blurb: 'Simple, fresh and on the table in half an hour.',
    ingredients: [
      { food: 'Salmon, Atlantic, fillet, grilled, no added fat', grams: 260, label: '2 salmon fillets' },
      { food: 'Potato, coliban, peeled, boiled, drained', grams: 400, label: '4 small potatoes' },
      { food: 'Bean, green, fresh, boiled, drained', grams: 200, label: '2 handfuls green beans' },
      { food: 'Oil, olive', grams: 10, label: '2 tsp olive oil' },
      { food: 'Juice, lemon', grams: 20, label: 'juice of ½ lemon' },
    ],
    method: [
      'Boil the potatoes until tender, adding the beans for the last three minutes.',
      'Brush the salmon with oil and cook skin side down in a hot pan for four minutes, then turn for two to three.',
      'Squeeze the lemon over the salmon and serve with the potatoes and beans.',
    ],
  },
  {
    id: 'tally:chicken-traybake',
    name: 'Chicken and sweet potato traybake',
    serves: 4,
    minutes: 45,
    tags: ['Dinner', 'Family', 'One tray'],
    blurb: 'Everything on one tray, so there’s hardly any washing up.',
    ingredients: [
      { food: 'Chicken, thigh, lean flesh, baked, no added fat', grams: 500, label: '700 g chicken thigh fillets (raw weight)' },
      { food: 'Sweet potato, orange flesh, peeled, fresh, baked, no added fat', grams: 500, label: '2 sweet potatoes' },
      { food: 'Zucchini, green skin, fresh, unpeeled, raw', grams: 250, label: '2 zucchini' },
      { food: 'Onion, mature, red skinned, raw', grams: 150, label: '1 red onion' },
      { food: 'Oil, olive', grams: 20, label: '1 tbsp olive oil' },
    ],
    method: [
      'Heat the oven to 200°C (fan forced 180°C).',
      'Cut the sweet potato into chunks and roast with half the oil for 15 minutes.',
      'Add the chicken, zucchini and onion wedges, drizzle with the rest of the oil and season.',
      'Roast for another 25 minutes until the chicken is cooked through.',
    ],
  },
  {
    id: 'tally:lentil-soup',
    name: 'Red lentil and vegetable soup',
    serves: 4,
    minutes: 35,
    tags: ['Dinner', 'Vegetarian', 'High fibre', 'Freezes well'],
    blurb: 'Cheap, filling and better the next day.',
    ingredients: [
      { food: 'Lentil, dried, boiled, drained', grams: 500, label: '1 cup red lentils (dry)' },
      { food: 'Onion, mature, brown skinned, peeled, raw', grams: 150, label: '1 onion' },
      { food: 'Carrot, mature, peeled, fresh, raw', grams: 240, label: '2 carrots' },
      { food: 'Celery, fresh, raw', grams: 100, label: '2 sticks celery' },
      { food: 'Tomato, whole, canned in tomato juice, no added salt, undrained', grams: 400, label: '1 can tomatoes' },
      { food: 'Stock, liquid, all flavours (except fish), prepared from commercial powder or cube', grams: 1000, label: '1 L vegetable stock' },
      { food: 'Oil, olive', grams: 10, label: '2 tsp olive oil' },
    ],
    method: [
      'Dice the onion, carrot and celery and soften in the oil for five minutes.',
      'Add the rinsed lentils, tomatoes and stock.',
      'Simmer for 20 to 25 minutes until the lentils break down. Blend half if you like it thicker.',
    ],
  },
  {
    id: 'tally:egg-fried-rice',
    name: 'Egg and vegetable fried rice',
    serves: 2,
    minutes: 15,
    tags: ['Dinner', 'Vegetarian', 'Quick'],
    blurb: 'The best use for yesterday’s rice.',
    ingredients: [
      { food: 'Rice, white, boiled or rice cooker, no added salt', grams: 380, label: '2 cups cold cooked rice' },
      { food: 'Egg, chicken, whole, fried, no fat added', grams: 100, label: '2 eggs' },
      { food: 'Pea, green, frozen, boiled, drained', grams: 80, label: '½ cup frozen peas' },
      { food: 'Corn, kernels, purchased frozen, boiled, drained', grams: 80, label: '½ cup frozen corn' },
      { food: 'Onion, mature, brown skinned, peeled, raw', grams: 60, label: '2 spring onions or ½ onion' },
      { food: 'Oil, canola', grams: 15, label: '3 tsp oil' },
      { food: 'Sauce, soy, commercial, reduced salt', grams: 20, label: '1 tbsp reduced-salt soy sauce' },
    ],
    method: [
      'Scramble the eggs in a little of the oil in a hot wok, then tip out.',
      'Add the rest of the oil, then the onion, peas and corn, and cook for two minutes.',
      'Add the rice and stir-fry until hot, then return the egg and add the soy sauce.',
    ],
  },
];
