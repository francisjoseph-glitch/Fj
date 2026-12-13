import { useEffect, useMemo, useState } from 'react';
import { Icon, Segmented } from '../components/ui';
import { RECIPES } from '../data/recipes';
import { WORKOUTS, workoutMinutes, type Workout } from '../data/workouts';
import { loadAfcd } from '../lib/afcd';
import { listTotals } from '../lib/lists';
import { energyValue, formatEnergy } from '../lib/nutrition';
import { fromUserRecipe, perServe, resolveCurated, type ResolvedRecipe } from '../lib/recipes';
import type { Food, FoodList, Recipe } from '../lib/types';
import { useStore } from '../state/store';
import { ListEditor } from './FoodLists';
import { RecipeBuilder } from './RecipeBuilder';
import { RecipeDetail } from './RecipeDetail';
import { WorkoutPlayer } from './WorkoutPlayer';

type Section = 'recipes' | 'workouts' | 'lists';
const FILTERS = ['All', 'Saved', 'Mine', 'Breakfast', 'Lunch', 'Dinner', 'Snack', 'Vegetarian', 'High protein'];

export function Explore() {
  const { state } = useStore();
  const unit = state.settings.energyUnit;
  const [section, setSection] = useState<Section>('recipes');
  const [generic, setGeneric] = useState<Food[] | null>(null);
  const [filter, setFilter] = useState('All');
  const [open, setOpen] = useState<string | null>(null);
  const [building, setBuilding] = useState<Recipe | 'new' | null>(null);
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [list, setList] = useState<FoodList | 'new' | null>(null);

  useEffect(() => {
    loadAfcd().then(setGeneric).catch(() => setGeneric([]));
  }, []);

  const all = useMemo<ResolvedRecipe[]>(() => {
    const curated = generic ? RECIPES.map((r) => resolveCurated(r, generic)).filter((r): r is ResolvedRecipe => r != null) : [];
    return [...state.recipes.map(fromUserRecipe), ...curated];
  }, [generic, state.recipes]);

  const shown = all.filter((r) =>
    filter === 'All' ? true : filter === 'Saved' ? state.bookmarks.includes(r.id) : filter === 'Mine' ? r.mine : r.tags.includes(filter),
  );
  const current = all.find((r) => r.id === open) ?? null;
  const ownRecipe = current?.mine ? state.recipes.find((r) => r.id === current.id) ?? null : null;

  return (
    <>
      <header className="topbar">
        <h1>Explore</h1>
      </header>
      <Segmented
        label="Explore"
        value={section}
        onChange={setSection}
        options={[{ value: 'recipes', label: 'Recipes' }, { value: 'workouts', label: 'Workouts' }, { value: 'lists', label: 'Food lists' }]}
      />

      {section === 'recipes' && (
        <>
          <div className="chips scroll" role="group" aria-label="Filter recipes" style={{ margin: '12px 0' }}>
            {FILTERS.map((f) => (
              <button key={f} type="button" className="chip good" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>
            ))}
          </div>
          <button className="btn block" onClick={() => setBuilding('new')} style={{ marginBottom: 12 }}>
            <Icon name="plus" /> New recipe
          </button>
          {generic == null && <p className="muted small">Loading recipes…</p>}
          {generic != null && shown.length === 0 && (
            <p className="empty">{filter === 'Saved' ? 'Tap the star on a recipe to save it here.' : filter === 'Mine' ? 'Recipes you build show up here.' : 'No recipes match.'}</p>
          )}
          {shown.map((r) => {
            const n = perServe(r);
            return (
              <button key={r.id} className="card recipe-card" onClick={() => setOpen(r.id)}>
                <div className="row between">
                  <span className="name">{r.name}</span>
                  {state.bookmarks.includes(r.id) && <span className="star on" aria-label="Saved"><Icon name="star" /></span>}
                </div>
                <span className="small muted">
                  {energyValue(n.kj, unit).toLocaleString('en-AU')}{'\u00a0'}{unit} a serve · P{'\u00a0'}{Math.round(n.protein)}{'\u00a0'}g
                  {r.minutes ? ` · ${r.minutes}\u00a0min` : ''}
                  {r.mine ? ' · Mine' : ''}
                </span>
              </button>
            );
          })}
          <p className="tiny muted">Tally’s recipes are written for Tally, with nutrition worked out from the Australian Food Composition Database.</p>
        </>
      )}

      {section === 'workouts' && (
        <div style={{ marginTop: 12 }}>
          {WORKOUTS.map((w) => (
            <button key={w.id} className="card recipe-card" onClick={() => setWorkout(w)}>
              <span className="name">{w.name}</span>
              <span className="small muted">{workoutMinutes(w)}{'\u00a0'}min · {w.level} · {w.focus}</span>
              <span className="small">{w.blurb}</span>
            </button>
          ))}
          <p className="tiny muted">Energy for a logged workout is a typical estimate for that kind of activity, based on your weight.</p>
        </div>
      )}

      {section === 'lists' && (
        <div style={{ marginTop: 12 }}>
          <button className="btn block" onClick={() => setList('new')} style={{ marginBottom: 12 }}>
            <Icon name="plus" /> New food list
          </button>
          {state.foodLists.length === 0 && <p className="empty">No lists yet. Build one here, or save a meal from the diary.</p>}
          {state.foodLists.map((l) => (
            <button key={l.id} className="card recipe-card" onClick={() => setList(l)}>
              <span className="name">{l.name}</span>
              <span className="small muted">{l.items.length} food{l.items.length === 1 ? '' : 's'} · {formatEnergy(listTotals(l.items).kj, unit)}</span>
            </button>
          ))}
          <p className="tiny muted">To log a list, tap Add food in the diary, then Food lists.</p>
        </div>
      )}

      {current && !building && (
        <RecipeDetail recipe={current} onClose={() => setOpen(null)} onEdit={ownRecipe ? () => setBuilding(ownRecipe) : undefined} />
      )}
      {building && (
        <RecipeBuilder
          recipe={building === 'new' ? null : building}
          onClose={() => {
            if (building !== 'new' && !state.recipes.some((r) => r.id === building.id)) setOpen(null);
            setBuilding(null);
          }}
        />
      )}
      {workout && <WorkoutPlayer workout={workout} onClose={() => setWorkout(null)} />}
      {list && <ListEditor list={list === 'new' ? null : list} onClose={() => setList(null)} />}
    </>
  );
}
