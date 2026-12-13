import { useEffect, useState } from 'react';
import { FAST_PRESETS, fastingStats, fastStatus, formatDuration, fromLocalInput, toLocalInput } from '../lib/fasting';
import { newId } from '../lib/id';
import type { FastEntry } from '../lib/types';
import { useStore } from '../state/store';
import { Bar, Icon, Sheet } from './ui';

function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function clock(ms: number): string {
  return new Date(ms).toLocaleString('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
}

export function FastingCard() {
  const { state, dispatch } = useStore();
  const now = useNow(30_000);
  const goal = state.settings.fasting?.goalHours ?? 16;
  const open = state.fasts.find((f) => f.end == null) ?? null;
  const [sheet, setSheet] = useState<'history' | 'new' | FastEntry | null>(null);
  const st = open ? fastStatus(open, now) : null;

  return (
    <section className="card" aria-labelledby="fast-head">
      <div className="card-head">
        <h2 id="fast-head">Fasting</h2>
        <button className="btn ghost" onClick={() => setSheet('history')}>History</button>
      </div>
      {open && st ? (
        <div className="stack tight">
          <p>
            <strong aria-live="polite">{formatDuration(st.elapsedMs)}</strong>
            <span className="muted"> of {open.goalHours} h</span>
          </p>
          <Bar value={st.elapsedMs} max={st.goalMs} color="var(--brand)" />
          <p className="small muted">
            Started {clock(open.start)}. {st.reached ? 'Goal reached.' : `Goal at ${clock(st.goalAt)}, ${formatDuration(st.remainingMs)} to go.`}
          </p>
          <div className="row">
            <button className="btn primary" onClick={() => dispatch({ type: 'endFast', id: open.id, end: Date.now() })}>End fast</button>
            <button className="btn ghost" onClick={() => setSheet(open)}>Edit start</button>
          </div>
        </div>
      ) : (
        <div className="row">
          <button className="btn primary" onClick={() => dispatch({ type: 'startFast', start: Date.now(), goalHours: goal })}>
            Start a {goal} h fast
          </button>
          <button className="btn ghost" onClick={() => setSheet('new')}>Log a past fast</button>
        </div>
      )}
      {sheet === 'history' && <FastHistory onClose={() => setSheet(null)} onEdit={(f) => setSheet(f)} />}
      {sheet && sheet !== 'history' && <FastSheet fast={sheet === 'new' ? null : sheet} onClose={() => setSheet(null)} />}
    </section>
  );
}

function FastHistory({ onClose, onEdit }: { onClose: () => void; onEdit: (f: FastEntry) => void }) {
  const { state } = useStore();
  const now = Date.now();
  const list = [...state.fasts].sort((a, b) => b.start - a.start);
  const s = fastingStats(state.fasts);
  return (
    <Sheet title="Fasting history" onClose={onClose}>
      <div className="stack">
        <div className="grid-2">
          <div className="card"><div className="tiny muted">Completed</div><strong>{s.completed}</strong></div>
          <div className="card"><div className="tiny muted">Reached goal</div><strong>{s.reachedGoal}</strong></div>
          <div className="card"><div className="tiny muted">Average</div><strong>{s.averageHours} h</strong></div>
          <div className="card"><div className="tiny muted">Longest</div><strong>{s.longestHours} h</strong></div>
        </div>
        {list.length === 0 && <p className="muted">No fasts yet.</p>}
        {list.map((f) => {
          const st = fastStatus(f, now);
          return (
            <button key={f.id} className="entry" onClick={() => onEdit(f)}>
              <div className="grow">
                <div className="name">{formatDuration(st.elapsedMs)}{f.end == null ? ' so far' : ''}</div>
                <div className="meta">{clock(f.start)}{f.end != null ? ` to ${clock(f.end)}` : ''} · goal {f.goalHours} h</div>
              </div>
              <span className={`tag${st.reached ? '' : ' muted'}`}>{st.reached ? 'Goal met' : f.end == null ? 'Running' : 'Short'}</span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

function FastSheet({ fast, onClose }: { fast: FastEntry | null; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const goalDefault = state.settings.fasting?.goalHours ?? 16;
  const [start, setStart] = useState(toLocalInput(fast?.start ?? Date.now() - goalDefault * 3_600_000));
  const [end, setEnd] = useState(fast ? (fast.end != null ? toLocalInput(fast.end) : '') : toLocalInput(Date.now()));
  const [goal, setGoal] = useState(fast?.goalHours ?? goalDefault);
  const s = fromLocalInput(start);
  const e = end === '' ? null : fromLocalInput(end);
  const now = Date.now();
  const isOpen = fast != null && fast.end == null;
  const error =
    s == null ? 'Enter a start time.'
    : s > now ? 'The start can’t be in the future.'
    : end !== '' && e == null ? 'Enter a valid end time.'
    : e != null && e < s ? 'The end must be after the start.'
    : e != null && e > now ? 'The end can’t be in the future.'
    : !isOpen && e == null ? 'Enter an end time.'
    : e != null && e - s > 7 * 24 * 3_600_000 ? 'That’s longer than a week. Check the dates.'
    : null;

  function save() {
    if (error || s == null) return;
    dispatch({ type: 'saveFast', fast: { id: fast?.id ?? newId(), start: s, end: e, goalHours: goal } });
    onClose();
  }

  return (
    <Sheet title={fast ? 'Edit fast' : 'Log a past fast'} onClose={onClose}>
      <form className="stack" onSubmit={(ev) => { ev.preventDefault(); save(); }}>
        <label className="field">
          <span>Started</span>
          <input type="datetime-local" value={start} onChange={(ev) => setStart(ev.target.value)} required />
        </label>
        <label className="field">
          <span>Ended{isOpen ? <span className="muted"> (leave empty while it’s running)</span> : null}</span>
          <input type="datetime-local" value={end} onChange={(ev) => setEnd(ev.target.value)} />
        </label>
        <label className="field">
          <span>Goal</span>
          <select value={goal} onChange={(ev) => setGoal(Number(ev.target.value))}>
            {FAST_PRESETS.map((p) => (
              <option key={p.hours} value={p.hours}>{p.label} ({p.hours} h)</option>
            ))}
          </select>
        </label>
        {error && <p className="small over-text" role="alert">{error}</p>}
        <button className="btn primary block" disabled={!!error}>Save</button>
        {fast && (
          <button
            type="button"
            className="btn danger block"
            onClick={() => {
              dispatch({ type: 'deleteFast', id: fast.id });
              onClose();
            }}
          >
            <Icon name="trash" /> Delete
          </button>
        )}
      </form>
    </Sheet>
  );
}
