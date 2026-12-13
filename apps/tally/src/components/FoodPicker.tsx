import { useEffect, useMemo, useState } from 'react';
import { loadAfcd } from '../lib/afcd';
import { energyValue } from '../lib/nutrition';
import { searchFoods } from '../lib/search';
import type { Food, FoodListItem } from '../lib/types';
import { useStore } from '../state/store';
import { Icon, Sheet } from './ui';

/** Search saved and generic foods and pick one. */
export function FoodPicker({ title, onPick, onClose }: { title: string; onPick: (f: Food) => void; onClose: () => void }) {
  const { state } = useStore();
  const unit = state.settings.energyUnit;
  const [q, setQ] = useState('');
  const [afcd, setAfcd] = useState<Food[] | null>(null);
  useEffect(() => {
    loadAfcd().then(setAfcd).catch(() => setAfcd([]));
  }, []);
  const results = useMemo(() => {
    const pool = [...state.customFoods, ...state.recentFoods, ...(afcd ?? [])];
    const list = q.trim() ? searchFoods(pool, q, 40) : [...state.recentFoods, ...state.customFoods];
    return list.filter((f, i, all) => all.findIndex((g) => g.id === f.id) === i).slice(0, 30);
  }, [q, afcd, state.customFoods, state.recentFoods]);

  return (
    <Sheet title={title} onClose={onClose} full>
      <div className="field search">
        <label className="visually-hidden" htmlFor="picker-search">Search foods</label>
        <input id="picker-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search foods" autoFocus autoComplete="off" />
      </div>
      {!q.trim() && results.length === 0 && <p className="empty">Search for a food to add.</p>}
      {q.trim() && afcd == null && <p className="muted small">Loading foods…</p>}
      {results.map((f) => (
        <button key={f.id} className="food-row" onClick={() => onPick(f)}>
          <div className="grow">
            <div className="name">{f.name}</div>
            <div className="meta">{[f.brand, f.servings[0]?.label].filter(Boolean).join(' · ')}</div>
          </div>
          <span className="kj">{energyValue(f.per100g.kj, unit).toLocaleString('en-AU')} {unit}/100 g</span>
        </button>
      ))}
    </Sheet>
  );
}

/** Edit a list of foods with amounts, used by food lists and recipes. */
export function ItemsEditor({ items, onChange }: { items: FoodListItem[]; onChange: (items: FoodListItem[]) => void }) {
  const [picking, setPicking] = useState(false);
  return (
    <div className="stack tight">
      {items.length === 0 && <p className="small muted">No foods yet.</p>}
      {items.map((it, i) => (
        <div key={`${it.food.id}-${i}`} className="row item-row">
          <div className="grow">
            <div className="name">{it.food.name}</div>
            {it.servingLabel && <div className="meta">{it.servingLabel}</div>}
          </div>
          <label className="field grams">
            <span className="visually-hidden">Grams of {it.food.name}</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={it.grams || ''}
              onChange={(e) => {
                const g = Number(e.target.value);
                onChange(items.map((x, j) => (j === i ? { ...x, grams: Number.isFinite(g) ? g : 0, servingLabel: undefined } : x)));
              }}
            />
          </label>
          <span className="small muted">g</span>
          <button type="button" className="icon-btn" aria-label={`Remove ${it.food.name}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>
            <Icon name="trash" />
          </button>
        </div>
      ))}
      <button type="button" className="btn ghost" onClick={() => setPicking(true)}>
        <Icon name="plus" /> Add a food
      </button>
      {picking && (
        <FoodPicker
          title="Add a food"
          onClose={() => setPicking(false)}
          onPick={(food) => {
            const s = food.servings.find((sv) => sv.label !== '100 g') ?? food.servings[0];
            onChange([...items, { food, grams: s?.grams ?? 100, servingLabel: s && s.label !== '100 g' ? s.label : undefined }]);
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}
