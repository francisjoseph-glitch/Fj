import { useState } from 'react';
import { FAST_PRESETS } from '../lib/fasting';
import { formatEnergy } from '../lib/nutrition';
import type { Dashboard, Targets, Weekday } from '../lib/types';
import { useStore } from '../state/store';
import { MealGoalsSheet } from './MealGoalsSheet';
import { TargetsSheet } from './TargetsSheet';
import { Segmented } from './ui';

/** Monday first, the Australian convention. */
export const WEEK: { day: Weekday; label: string }[] = [
  { day: 1, label: 'Monday' }, { day: 2, label: 'Tuesday' }, { day: 3, label: 'Wednesday' }, { day: 4, label: 'Thursday' },
  { day: 5, label: 'Friday' }, { day: 6, label: 'Saturday' }, { day: 0, label: 'Sunday' },
];

const ADD_BACK = [
  { value: '0', label: 'None' },
  { value: '50', label: 'Half' },
  { value: '100', label: 'All' },
];

export function GoalsSection() {
  const { state, dispatch, targets } = useStore();
  const s = state.settings;
  const unit = s.energyUnit;
  const [editDay, setEditDay] = useState<Weekday | null>(null);
  const [editMeals, setEditMeals] = useState(false);
  const dayTargets = s.dayTargets ?? {};
  const byDay = s.dayTargets != null;
  const short = (t: Targets) => `${formatEnergy(t.kj, unit)} · P ${t.protein} · F ${t.fat} · C ${t.carbs} g`;
  const update = (settings: Partial<typeof s>) => dispatch({ type: 'updateSettings', settings });

  function setDay(day: Weekday, t: Targets | null) {
    const next = { ...dayTargets };
    if (t) next[day] = t;
    else delete next[day];
    update({ dayTargets: Object.keys(next).length ? next : {} });
  }

  return (
    <>
      <section className="card stack" aria-labelledby="byday-title">
        <h2 id="byday-title">Targets by day</h2>
        <label className="check">
          <input type="checkbox" checked={byDay} onChange={(e) => update({ dayTargets: e.target.checked ? {} : null })} />
          <span>Different targets on some days, for training days or calorie cycling</span>
        </label>
        {byDay && targets && (
          <div>
            {WEEK.map(({ day, label }) => {
              const t = dayTargets[day];
              return (
                <div className="entry" key={day}>
                  <div className="grow">
                    <div className="name">{label}</div>
                    <div className="meta">{t ? short(t) : 'Everyday targets'}</div>
                  </div>
                  <button className="btn" onClick={() => setEditDay(day)} aria-label={`Set targets for ${label}`}>Set</button>
                  {t && <button className="btn ghost" onClick={() => setDay(day, null)} aria-label={`Reset ${label}`}>Reset</button>}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card stack" aria-labelledby="mealgoals-title">
        <h2 id="mealgoals-title">Meal goals</h2>
        <label className="check">
          <input type="checkbox" checked={s.mealGoals != null} onChange={(e) => (e.target.checked ? setEditMeals(true) : update({ mealGoals: null }))} />
          <span>Give each meal its own energy and macro budget</span>
        </label>
        {s.mealGoals && (
          <>
            <p className="small muted">
              Energy split: breakfast {s.mealGoals.energy.breakfast}%, lunch {s.mealGoals.energy.lunch}%, dinner {s.mealGoals.energy.dinner}%,
              snacks {s.mealGoals.energy.snacks}%.
            </p>
            <button className="btn" onClick={() => setEditMeals(true)}>Edit meal goals</button>
          </>
        )}
      </section>

      <section className="card stack" aria-labelledby="exercise-title">
        <h2 id="exercise-title">Exercise</h2>
        <div className="field">
          <span>Add exercise energy back to your day</span>
          <Segmented
            label="Add exercise energy back"
            value={ADD_BACK.some((o) => Number(o.value) === s.exercise?.addBackPct) ? String(s.exercise?.addBackPct) : '0'}
            onChange={(v) => update({ exercise: { addBackPct: Number(v), scaleMacros: s.exercise?.scaleMacros ?? false } })}
            options={ADD_BACK}
          />
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={s.exercise?.scaleMacros ?? false}
            disabled={!s.exercise?.addBackPct}
            onChange={(e) => update({ exercise: { addBackPct: s.exercise?.addBackPct ?? 0, scaleMacros: e.target.checked } })}
          />
          <span>Raise protein, fat and carb targets in proportion</span>
        </label>
        <p className="small muted">
          Tally counts exercise energy above what you'd burn resting, since your target already covers that. Many people add
          back half because exercise estimates often run high.
        </p>
      </section>

      <section className="card stack" aria-labelledby="carbs-title">
        <h2 id="carbs-title">Carbs and the Today screen</h2>
        <label className="check">
          <input type="checkbox" checked={s.netCarbs ?? false} onChange={(e) => update({ netCarbs: e.target.checked })} />
          <span>Net carbs mode</span>
        </label>
        <p className="small muted">
          Australian and NZ labels already leave fibre out of carbohydrate, so net carbs here only takes off sugar alcohols
          (polyols) where a product lists them. For most foods the number won't change.
        </p>
        <div className="field">
          <span>Today summary shows</span>
          <Segmented<Dashboard>
            label="Today summary"
            value={s.dashboard ?? 'macros'}
            onChange={(dashboard) => update({ dashboard })}
            options={[
              { value: 'macros', label: 'Macros' },
              { value: 'heart', label: 'Heart health' },
              { value: 'carbs', label: 'Carb aware' },
            ]}
          />
        </div>
      </section>

      <section className="card stack" aria-labelledby="fasting-title">
        <h2 id="fasting-title">Intermittent fasting</h2>
        <label className="check">
          <input
            type="checkbox"
            checked={s.fasting?.show ?? false}
            onChange={(e) => update({ fasting: { goalHours: s.fasting?.goalHours ?? 16, show: e.target.checked } })}
          />
          <span>Show the fasting tracker on the Diary</span>
        </label>
        <label className="field">
          <span>Schedule (fasting hours : eating hours)</span>
          <select
            value={s.fasting?.goalHours ?? 16}
            onChange={(e) => update({ fasting: { show: s.fasting?.show ?? false, goalHours: Number(e.target.value) } })}
          >
            {FAST_PRESETS.map((p) => (
              <option key={p.hours} value={p.hours}>{p.label}</option>
            ))}
          </select>
        </label>
      </section>

      {editDay != null && targets && (
        <TargetsSheet
          title={`${WEEK.find((w) => w.day === editDay)!.label} targets`}
          hint="These replace your everyday targets on this day each week."
          unit={unit}
          initial={dayTargets[editDay] ?? targets}
          onClose={() => setEditDay(null)}
          onSave={(t) => {
            setDay(editDay, t);
            setEditDay(null);
          }}
        />
      )}
      {editMeals && targets && (
        <MealGoalsSheet
          initial={s.mealGoals ?? null}
          targets={targets}
          unit={unit}
          onClose={() => setEditMeals(false)}
          onSave={(mealGoals) => {
            update({ mealGoals });
            setEditMeals(false);
          }}
        />
      )}
    </>
  );
}
