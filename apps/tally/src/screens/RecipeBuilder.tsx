import { useState } from 'react';
import { ItemsEditor } from '../components/FoodPicker';
import { Icon, Sheet } from '../components/ui';
import { newId } from '../lib/id';
import { perServe } from '../lib/recipes';
import { formatEnergy } from '../lib/nutrition';
import type { FoodListItem, Recipe } from '../lib/types';
import { useStore } from '../state/store';

export function RecipeBuilder({ recipe, onClose }: { recipe: Recipe | null; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const [name, setName] = useState(recipe?.name ?? '');
  const [serves, setServes] = useState(String(recipe?.serves ?? 4));
  const [items, setItems] = useState<FoodListItem[]>(recipe?.ingredients ?? []);
  const [method, setMethod] = useState(recipe?.method ?? '');
  const s = Number(serves);
  const valid = name.trim().length > 0 && Number.isInteger(s) && s >= 1 && s <= 50 && items.length > 0 && items.every((i) => i.grams > 0 && i.grams <= 10_000);
  const n = items.length ? perServe({ ingredients: items, serves: s >= 1 ? s : 1 }) : null;

  return (
    <Sheet title={recipe ? 'Edit recipe' : 'New recipe'} onClose={onClose} full>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          dispatch({
            type: 'saveRecipe',
            recipe: { id: recipe?.id ?? newId(), name: name.trim().slice(0, 80), serves: s, ingredients: items.map(({ food, grams }) => ({ food, grams })), method: method.trim().slice(0, 4000) || undefined },
          });
          onClose();
        }}
      >
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required placeholder="Mum’s lasagne" />
        </label>
        <label className="field">
          <span>Serves</span>
          <input type="number" inputMode="numeric" min={1} max={50} step={1} value={serves} onChange={(e) => setServes(e.target.value)} />
        </label>
        <p className="section-title">Ingredients</p>
        <p className="tiny muted">Use cooked weights for cooked foods such as rice or pasta, or pick the uncooked version of the food.</p>
        <ItemsEditor items={items} onChange={setItems} />
        {n && <p className="small">Per serve: {formatEnergy(n.kj, state.settings.energyUnit)} · P {Math.round(n.protein)} g · C {Math.round(n.carbs)} g · F {Math.round(n.fat)} g</p>}
        <label className="field">
          <span>Method <span className="muted">(optional, one step per line)</span></span>
          <textarea rows={5} value={method} onChange={(e) => setMethod(e.target.value)} maxLength={4000} />
        </label>
        <button className="btn primary block" disabled={!valid}>Save recipe</button>
        {recipe && (
          <button
            type="button"
            className="btn danger block"
            onClick={() => {
              if (!confirm(`Delete “${recipe.name}”?`)) return;
              dispatch({ type: 'deleteRecipe', id: recipe.id });
              onClose();
            }}
          >
            <Icon name="trash" /> Delete recipe
          </button>
        )}
      </form>
    </Sheet>
  );
}
