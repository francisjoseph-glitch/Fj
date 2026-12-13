import { useState } from 'react';
import { AmountPicker, type Amount } from '../components/AmountPicker';
import { NutritionTable } from '../components/NutritionTable';
import { Sheet } from '../components/ui';
import { scale } from '../lib/nutrition';
import { MEAL_LABELS, MEALS, type Food, type Meal } from '../lib/types';
import { useStore } from '../state/store';

export function FoodDetail({ food, date, meal: initialMeal, onBack, onDone, onEdit }: {
  food: Food;
  date: string;
  meal: Meal;
  onBack: () => void;
  onDone: () => void;
  onEdit: (f: Food) => void;
}) {
  const { state, dispatch } = useStore();
  const [amount, setAmount] = useState<Amount | null>({
    grams: food.servings[0].grams,
    servingLabel: food.servings[0].grams === 100 && food.servings[0].label === '100 g' ? undefined : food.servings[0].label,
  });
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const shown = scale(food.per100g, amount?.grams ?? 0);
  const isCustom = food.source === 'custom';

  function add() {
    if (!amount) return;
    dispatch({ type: 'logFood', food, date, meal, grams: amount.grams, servingLabel: amount.servingLabel });
    onDone();
  }

  return (
    <Sheet
      title={food.name}
      onClose={onBack}
      full
      actions={isCustom ? <button className="btn ghost" onClick={() => onEdit(food)}>Edit</button> : undefined}
    >
      <div className="stack">
        <p className="muted">
          {[food.brand, food.source === 'afcd' ? 'Australian Food Composition Database' : food.source === 'off' ? 'Open Food Facts' : 'Your food']
            .filter(Boolean)
            .join(' · ')}
        </p>
        {food.energyWarning && (
          <p className="notice">
            The energy listed for this product doesn't line up with its protein, fat and carbs. Check it against the label, or
            create your own version with the right numbers.
          </p>
        )}
        <AmountPicker servings={food.servings} onChange={setAmount} />
        <label className="field">
          <span>Meal</span>
          <select value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
            {MEALS.map((m) => (
              <option key={m} value={m}>{MEAL_LABELS[m]}</option>
            ))}
          </select>
        </label>
        <div className="card">
          <NutritionTable n={shown} unit={state.settings.energyUnit} />
        </div>
        <button className="btn primary block" onClick={add} disabled={!amount}>
          Add to {MEAL_LABELS[meal].toLowerCase()}
        </button>
      </div>
    </Sheet>
  );
}
