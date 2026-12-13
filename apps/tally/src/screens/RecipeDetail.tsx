import { useState } from 'react';
import { NutritionTable } from '../components/NutritionTable';
import { Icon, Sheet } from '../components/ui';
import { nowTime, today } from '../lib/dates';
import { perServe, recipeFood, type ResolvedRecipe } from '../lib/recipes';
import { MEAL_LABELS, MEALS, type Meal } from '../lib/types';
import { useStore } from '../state/store';

const SERVES = [0.5, 1, 1.5, 2, 3];

function guessMeal(): Meal {
  const h = Number(nowTime().slice(0, 2));
  return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snacks';
}

export function RecipeDetail({ recipe, onClose, onEdit }: { recipe: ResolvedRecipe; onClose: () => void; onEdit?: () => void }) {
  const { state, dispatch } = useStore();
  const unit = state.settings.energyUnit;
  const [serves, setServes] = useState(1);
  const [meal, setMeal] = useState<Meal>(guessMeal());
  const [logged, setLogged] = useState(false);
  const saved = state.bookmarks.includes(recipe.id);
  const n = perServe(recipe);

  function log() {
    const food = recipeFood(recipe);
    const grams = Math.round(food.servings[0].grams * serves * 10) / 10;
    dispatch({ type: 'logFood', food, date: today(), meal, grams, servingLabel: `${serves} serve${serves === 1 ? '' : 's'}` });
    setLogged(true);
  }

  return (
    <Sheet
      title={recipe.name}
      onClose={onClose}
      full
      actions={
        <button className="icon-btn" aria-pressed={saved} aria-label={saved ? 'Remove bookmark' : 'Bookmark'} onClick={() => dispatch({ type: 'toggleBookmark', id: recipe.id })}>
          <span className={saved ? 'star on' : 'star'}><Icon name="star" /></span>
        </button>
      }
    >
      <div className="stack">
        {recipe.blurb && <p>{recipe.blurb}</p>}
        <p className="small muted">
          Serves {recipe.serves}
          {recipe.minutes ? ` · ${recipe.minutes}\u00a0min` : ''}
          {recipe.tags.length ? ` · ${recipe.tags.join(', ')}` : ''}
        </p>

        <div className="card">
          <p className="section-title" style={{ marginTop: 0 }}>Per serve</p>
          <NutritionTable n={n} unit={unit} />
        </div>

        <div className="card stack tight">
          <div className="grid-2">
            <label className="field">
              <span>Serves eaten</span>
              <select value={serves} onChange={(e) => setServes(Number(e.target.value))}>
                {SERVES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Meal</span>
              <select value={meal} onChange={(e) => setMeal(e.target.value as Meal)}>
                {MEALS.map((m) => (
                  <option key={m} value={m}>{MEAL_LABELS[m]}</option>
                ))}
              </select>
            </label>
          </div>
          <button className="btn primary block" onClick={log}>Log to today’s {MEAL_LABELS[meal].toLowerCase()}</button>
          {logged && <p className="small" role="status">Added to today’s diary.</p>}
        </div>

        <section>
          <h3>Ingredients</h3>
          <ul className="plain ingredients">
            {recipe.ingredients.map((i, k) => (
              <li key={k}>
                {i.label ?? i.food.name}
                <span className="muted small"> · {Math.round(i.grams)} g</span>
              </li>
            ))}
          </ul>
        </section>
        {recipe.method.length > 0 && (
          <section>
            <h3>Method</h3>
            <ol className="method">
              {recipe.method.map((m, k) => (
                <li key={k}>{m}</li>
              ))}
            </ol>
          </section>
        )}
        {!recipe.mine && <p className="tiny muted">Nutrition worked out from the Australian Food Composition Database. Cooked ingredients use cooked weights.</p>}
        {onEdit && (
          <button className="btn block" onClick={onEdit}>
            <Icon name="edit" /> Edit recipe
          </button>
        )}
      </div>
    </Sheet>
  );
}
