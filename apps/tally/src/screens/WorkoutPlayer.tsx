import { useEffect, useRef, useState } from 'react';
import { ExerciseSheet } from '../components/ExerciseCard';
import { Bar, Icon, Sheet } from '../components/ui';
import { type Workout, workoutMinutes } from '../data/workouts';
import { activityById } from '../lib/exercise';
import { today } from '../lib/dates';

function mmss(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.value = 0.08;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.15);
    o.onended = () => ctx.close();
  } catch {
    /* sound is a nice extra */
  }
}

/** Steps through a routine with a timer, then offers to log it. */
export function WorkoutPlayer({ workout, onClose }: { workout: Workout; onClose: () => void }) {
  const [index, setIndex] = useState(-1);
  const [left, setLeft] = useState(workout.steps[0].seconds);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [logging, setLogging] = useState(false);
  const elapsed = useRef(0);
  const step = index >= 0 ? workout.steps[index] : null;
  const next = workout.steps[index + 1];

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      elapsed.current += 1;
      setLeft((l) => l - 1);
    }, 1000);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (!running || left > 0) return;
    beep();
    if (index + 1 >= workout.steps.length) {
      setRunning(false);
      setDone(true);
    } else {
      setIndex(index + 1);
      setLeft(workout.steps[index + 1].seconds);
    }
  }, [left, running, index, workout.steps]);

  function start() {
    setIndex(0);
    setLeft(workout.steps[0].seconds);
    elapsed.current = 0;
    setRunning(true);
  }

  function skip() {
    if (index + 1 >= workout.steps.length) {
      setRunning(false);
      setDone(true);
    } else {
      setIndex(index + 1);
      setLeft(workout.steps[index + 1].seconds);
    }
  }

  const minutes = Math.max(1, Math.round(elapsed.current / 60));

  if (logging) {
    return (
      <ExerciseSheet
        date={today()}
        entry={null}
        preset={{ name: workout.name, minutes: done ? Math.max(minutes, 1) : workoutMinutes(workout), activityId: workout.activityId }}
        onClose={onClose}
      />
    );
  }

  return (
    <Sheet title={workout.name} onClose={onClose} full>
      <div className="stack">
        {index < 0 && !done && (
          <>
            <p>{workout.blurb}</p>
            <p className="small muted">
              {workoutMinutes(workout)} min · {workout.level} · {workout.focus} · energy estimated as {activityById(workout.activityId)?.name.toLowerCase()}
            </p>
            <ol className="method">
              {workout.steps.filter((s) => !s.rest).map((s, i) => (
                <li key={i}>{s.name} <span className="muted small">· {mmss(s.seconds)}</span></li>
              ))}
            </ol>
            <p className="tiny muted">Go at your own pace and stop if anything hurts. If you’re new to exercise, pregnant or have a health condition, check with your GP first.</p>
            <button className="btn primary block" onClick={start}>
              <Icon name="play" /> Start
            </button>
            <button className="btn block" onClick={() => setLogging(true)}>I did this already, log it</button>
          </>
        )}

        {step && !done && (
          <div className={`player${step.rest ? ' rest' : ''}`}>
            <p className="small muted">Step {index + 1} of {workout.steps.length}</p>
            <h3 className="player-name" aria-live="polite">{step.name}</h3>
            <p className="player-time" aria-label={`${left} seconds left`}>{mmss(Math.max(0, left))}</p>
            <Bar value={step.seconds - left} max={step.seconds} color="var(--brand)" />
            <p>{step.cue}</p>
            {next && <p className="small muted">Next: {next.name}</p>}
            <div className="row">
              <button className="btn primary grow" onClick={() => setRunning((r) => !r)}>
                <Icon name={running ? 'pause' : 'play'} /> {running ? 'Pause' : 'Resume'}
              </button>
              <button className="btn grow" onClick={skip}>Skip</button>
            </div>
            <button className="btn ghost" onClick={() => { setRunning(false); setDone(true); }}>Finish early</button>
          </div>
        )}

        {done && (
          <div className="stack">
            <p className="player-name">Nice work.</p>
            <p>You did {minutes} minute{minutes === 1 ? '' : 's'}. Log it to add it to today’s exercise.</p>
            <button className="btn primary block" onClick={() => setLogging(true)}>Log workout</button>
            <button className="btn block" onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
