import { friendlyTime } from '../lib/dates';
import { carbsShown, mealTargets } from '../lib/goals';
import { energyValue, formatEnergy, formatGrams, sum } from '../lib/nutrition';
import { MEAL_LABELS, type DiaryEntry, type Meal } from '../lib/types';
import { useStore } from '../state/store';
import { Bar, Icon } from './ui';

export function MealCard({ date, meal, items, yesterdayCount, selecting, selected, onToggle, onOpen, onAdd, onCopyYesterday, onSaveList }: {
  date: string;
  meal: Meal;
  items: DiaryEntry[];
  yesterdayCount: number;
  selecting: boolean;
  selected: Set<string>;
  onToggle: (id: string) => void;
  onOpen: (e: DiaryEntry) => void;
  onAdd: () => void;
  onCopyYesterday: () => void;
  onSaveList: () => void;
}) {
  const { state, targetsFor } = useStore();
  const unit = state.settings.energyUnit;
  const totals = sum(items.map((e) => e.nutrients));
  const day = targetsFor(date);
  const goal = day && state.settings.mealGoals ? mealTargets(day, state.settings.mealGoals, meal) : null;
  const carbs = carbsShown(totals, state.settings.netCarbs);
  const canSave = items.some((e) => e.per100g && e.grams);

  return (
    <section className="card" aria-labelledby={`meal-${meal}`}>
      <div className="card-head">
        <h2 id={`meal-${meal}`}>{MEAL_LABELS[meal]}</h2>
        <span className="small muted">
          {items.length > 0 || goal ? formatEnergy(totals.kj, unit) : ''}
          {goal ? ` of ${formatEnergy(goal.kj, unit)}` : ''}
        </span>
      </div>
      {goal && <Bar value={totals.kj} max={goal.kj} color="var(--brand)" />}
      {(items.length > 0 || goal) && (
        <p className="meal-macros small muted" aria-label={`${MEAL_LABELS[meal]} macros`}>
          <span>P {Math.round(totals.protein)}{goal ? `/${goal.protein}` : ''} g</span>
          <span>{state.settings.netCarbs ? 'Net C' : 'C'} {Math.round(carbs)}{goal ? `/${goal.carbs}` : ''} g</span>
          <span>F {Math.round(totals.fat)}{goal ? `/${goal.fat}` : ''} g</span>
        </p>
      )}
      {items.map((e) => {
        const isSel = selected.has(e.id);
        return (
          <button
            key={e.id}
            className={`entry${isSel ? ' selected' : ''}`}
            onClick={() => (selecting ? onToggle(e.id) : onOpen(e))}
            aria-pressed={selecting ? isSel : undefined}
          >
            {selecting && <span className={`tick${isSel ? ' on' : ''}`} aria-hidden="true">{isSel && <Icon name="check" />}</span>}
            <div className="grow">
              <div className="name">{e.name}</div>
              <div className="meta">
                {[e.time && friendlyTime(e.time), e.brand, e.servingLabel ?? (e.grams != null ? formatGrams(e.grams) : 'Quick add')]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </div>
            <span className="kj">{energyValue(e.nutrients.kj, unit).toLocaleString('en-AU')}</span>
          </button>
        );
      })}
      {!selecting && (
        <div className="row" style={{ marginTop: items.length ? 8 : 0 }}>
          <button className="btn ghost" onClick={onAdd}>
            <Icon name="plus" /> Add food
          </button>
          {yesterdayCount > 0 && (
            <button className="btn ghost" onClick={onCopyYesterday}>Copy from yesterday ({yesterdayCount})</button>
          )}
          {canSave && (
            <button className="btn ghost" onClick={onSaveList}>
              <Icon name="list" /> Save as list
            </button>
          )}
        </div>
      )}
    </section>
  );
}
