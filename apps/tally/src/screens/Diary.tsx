import { useMemo, useState } from 'react';
import { CopySheet } from '../components/CopySheet';
import { DaySummary } from '../components/DaySummary';
import { ExerciseCard } from '../components/ExerciseCard';
import { FastingCard } from '../components/FastingCard';
import { MealCard } from '../components/MealCard';
import { SaveListSheet } from '../components/SaveListSheet';
import { Icon } from '../components/ui';
import { addDays, friendlyDate } from '../lib/dates';
import { MEAL_LABELS, MEALS, type DiaryEntry, type Meal } from '../lib/types';
import { useStore } from '../state/store';
import { EntrySheet } from './EntrySheet';

/** Entries with a time come first, in time order; the rest keep the order they were added. */
function byTime(a: DiaryEntry, b: DiaryEntry): number {
  if (a.time && b.time) return a.time.localeCompare(b.time) || a.createdAt - b.createdAt;
  if (a.time) return -1;
  if (b.time) return 1;
  return a.createdAt - b.createdAt;
}

export function Diary({ date, setDate, onAdd }: { date: string; setDate: (d: string) => void; onAdd: (meal: Meal) => void }) {
  const { state, dispatch } = useStore();
  const [editing, setEditing] = useState<DiaryEntry | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [copying, setCopying] = useState(false);
  const [saveList, setSaveList] = useState<Meal | null>(null);

  const dayEntries = useMemo(() => state.entries.filter((e) => e.date === date).sort(byTime), [state.entries, date]);
  const yesterday = addDays(date, -1);

  function changeDate(d: string) {
    setSelecting(false);
    setSelected(new Set());
    setDate(d);
  }

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function stopSelecting() {
    setSelecting(false);
    setSelected(new Set());
  }

  return (
    <>
      <header className="topbar">
        <h1>Diary</h1>
        <div className="datenav">
          <button className="icon-btn" aria-label="Previous day" onClick={() => changeDate(addDays(date, -1))}>
            <Icon name="left" />
          </button>
          <span className="label" aria-live="polite">{friendlyDate(date)}</span>
          <button className="icon-btn" aria-label="Next day" onClick={() => changeDate(addDays(date, 1))}>
            <Icon name="right" />
          </button>
        </div>
      </header>

      <DaySummary date={date} entries={dayEntries} />

      {dayEntries.length > 0 && (
        <div className="row between select-bar">
          {selecting ? (
            <>
              <span className="small">{selected.size} selected</span>
              <div className="row">
                <button className="btn ghost" onClick={() => setSelected(new Set(dayEntries.map((e) => e.id)))}>All</button>
                <button className="btn ghost" onClick={stopSelecting}>Done</button>
              </div>
            </>
          ) : (
            <>
              <span />
              <button className="btn ghost" onClick={() => setSelecting(true)}>
                <Icon name="copy" /> Select to copy or remove
              </button>
            </>
          )}
        </div>
      )}

      {MEALS.map((meal) => {
        const items = dayEntries.filter((e) => e.meal === meal);
        const yesterdayCount = items.length === 0 ? state.entries.filter((e) => e.date === yesterday && e.meal === meal).length : 0;
        return (
          <MealCard
            key={meal}
            date={date}
            meal={meal}
            items={items}
            yesterdayCount={yesterdayCount}
            selecting={selecting}
            selected={selected}
            onToggle={toggle}
            onOpen={setEditing}
            onAdd={() => onAdd(meal)}
            onCopyYesterday={() => dispatch({ type: 'copyMeal', fromDate: yesterday, toDate: date, meal })}
            onSaveList={() => setSaveList(meal)}
          />
        );
      })}

      {!selecting && <ExerciseCard date={date} />}
      {!selecting && state.settings.fasting?.show && <FastingCard />}

      {selecting && selected.size > 0 && (
        <div className="action-bar" role="toolbar" aria-label="Selected items">
          <button className="btn primary" onClick={() => setCopying(true)}>
            <Icon name="copy" /> Copy to days
          </button>
          <button
            className="btn danger"
            onClick={() => {
              if (!confirm(`Remove ${selected.size} item${selected.size === 1 ? '' : 's'} from this day?`)) return;
              dispatch({ type: 'deleteEntries', ids: [...selected] });
              stopSelecting();
            }}
          >
            <Icon name="trash" /> Remove
          </button>
        </div>
      )}

      {editing && <EntrySheet entry={editing} onClose={() => setEditing(null)} />}
      {copying && (
        <CopySheet
          ids={[...selected]}
          fromDate={date}
          onClose={() => setCopying(false)}
          onDone={() => {
            setCopying(false);
            stopSelecting();
          }}
        />
      )}
      {saveList && (
        <SaveListSheet
          entries={dayEntries.filter((e) => e.meal === saveList)}
          defaultName={`My ${MEAL_LABELS[saveList].toLowerCase()}`}
          onClose={() => setSaveList(null)}
        />
      )}
    </>
  );
}
