import { useState } from 'react';
import { ItemsEditor } from '../components/FoodPicker';
import { Icon, Sheet } from '../components/ui';
import { newId } from '../lib/id';
import { itemNutrients, listTotals } from '../lib/lists';
import { energyValue, formatEnergy } from '../lib/nutrition';
import { MEAL_LABELS, type FoodList, type FoodListItem, type Meal } from '../lib/types';
import { useStore } from '../state/store';

/** Pick a saved list and log all or some of it. */
export function FoodLists({ date, meal, onBack, onDone }: { date: string; meal: Meal; onBack: () => void; onDone: () => void }) {
  const { state } = useStore();
  const unit = state.settings.energyUnit;
  const [open, setOpen] = useState<FoodList | null>(null);
  const [editing, setEditing] = useState<FoodList | 'new' | null>(null);

  if (editing) return <ListEditor list={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />;
  if (open) {
    const current = state.foodLists.find((l) => l.id === open.id);
    if (!current) {
      setOpen(null);
      return null;
    }
    return <LogList list={current} date={date} meal={meal} onBack={() => setOpen(null)} onDone={onDone} onEdit={() => setEditing(current)} />;
  }

  return (
    <Sheet title="Food lists" onClose={onBack} full>
      <p className="small muted">Groups of foods you have often, logged in one go. Save a meal from the diary or build one here.</p>
      <button className="btn block" style={{ margin: '12px 0' }} onClick={() => setEditing('new')}>
        <Icon name="plus" /> New list
      </button>
      {state.foodLists.length === 0 && <p className="empty">No lists yet.</p>}
      {state.foodLists.map((l) => (
        <button key={l.id} className="food-row" onClick={() => setOpen(l)}>
          <div className="grow">
            <div className="name">{l.name}</div>
            <div className="meta">{l.items.length} food{l.items.length === 1 ? '' : 's'}</div>
          </div>
          <span className="kj">{formatEnergy(listTotals(l.items).kj, unit)}</span>
        </button>
      ))}
    </Sheet>
  );
}

function LogList({ list, date, meal, onBack, onDone, onEdit }: {
  list: FoodList;
  date: string;
  meal: Meal;
  onBack: () => void;
  onDone: () => void;
  onEdit: () => void;
}) {
  const { state, dispatch } = useStore();
  const unit = state.settings.energyUnit;
  const [on, setOn] = useState<boolean[]>(() => list.items.map(() => true));
  const chosen = list.items.filter((_, i) => on[i]);
  const total = listTotals(chosen);

  return (
    <Sheet title={list.name} onClose={onBack} full actions={<button className="btn ghost" onClick={onEdit}>Edit</button>}>
      <div className="stack">
        {list.items.map((it, i) => (
          <label key={`${it.food.id}-${i}`} className="check list-item">
            <input type="checkbox" checked={on[i] ?? false} onChange={(e) => setOn((o) => o.map((v, j) => (j === i ? e.target.checked : v)))} />
            <span className="grow">
              {it.food.name}
              <span className="muted small"> · {it.servingLabel ?? `${it.grams} g`}</span>
            </span>
            <span className="kj">{energyValue(itemNutrients(it).kj, unit).toLocaleString('en-AU')}</span>
          </label>
        ))}
        <p className="small">Total {formatEnergy(total.kj, unit)} · P {Math.round(total.protein)} g · C {Math.round(total.carbs)} g · F {Math.round(total.fat)} g</p>
        <button
          className="btn primary block"
          disabled={chosen.length === 0}
          onClick={() => {
            dispatch({ type: 'logFoods', items: chosen, date, meal });
            onDone();
          }}
        >
          Log {chosen.length} to {MEAL_LABELS[meal].toLowerCase()}
        </button>
      </div>
    </Sheet>
  );
}

export function ListEditor({ list, onClose }: { list: FoodList | null; onClose: () => void }) {
  const { dispatch } = useStore();
  const [name, setName] = useState(list?.name ?? '');
  const [items, setItems] = useState<FoodListItem[]>(list?.items ?? []);
  const valid = name.trim().length > 0 && items.length > 0 && items.every((i) => i.grams > 0 && i.grams <= 5000);

  return (
    <Sheet title={list ? 'Edit list' : 'New list'} onClose={onClose} full>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          dispatch({ type: 'saveFoodList', list: { id: list?.id ?? newId(), name: name.trim().slice(0, 60), items } });
          onClose();
        }}
      >
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Work lunch" required />
        </label>
        <ItemsEditor items={items} onChange={setItems} />
        <button className="btn primary block" disabled={!valid}>Save list</button>
        {list && (
          <button
            type="button"
            className="btn danger block"
            onClick={() => {
              if (!confirm(`Delete “${list.name}”?`)) return;
              dispatch({ type: 'deleteFoodList', id: list.id });
              onClose();
            }}
          >
            <Icon name="trash" /> Delete list
          </button>
        )}
      </form>
    </Sheet>
  );
}
