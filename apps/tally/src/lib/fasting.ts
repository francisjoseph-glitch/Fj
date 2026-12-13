import type { FastEntry } from './types';

export const FAST_PRESETS = [
  { label: '12:12', hours: 12 },
  { label: '14:10', hours: 14 },
  { label: '16:8', hours: 16 },
  { label: '18:6', hours: 18 },
  { label: '20:4', hours: 20 },
];

const HOUR = 3_600_000;

export interface FastStatus {
  elapsedMs: number;
  goalMs: number;
  remainingMs: number;
  /** 0 to 1, capped at 1. */
  progress: number;
  reached: boolean;
  goalAt: number;
}

export function fastStatus(f: FastEntry, now: number): FastStatus {
  const end = f.end ?? now;
  const elapsedMs = Math.max(0, end - f.start);
  const goalMs = f.goalHours * HOUR;
  return {
    elapsedMs,
    goalMs,
    remainingMs: Math.max(0, goalMs - elapsedMs),
    progress: goalMs ? Math.min(1, elapsedMs / goalMs) : 0,
    reached: elapsedMs >= goalMs,
    goalAt: f.start + goalMs,
  };
}

/** "14 h 05 m". */
export function formatDuration(ms: number): string {
  const totalMin = Math.floor(ms / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h} h ${String(m).padStart(2, '0')} m`;
}

export interface FastingStats {
  completed: number;
  reachedGoal: number;
  averageHours: number;
  longestHours: number;
}

export function fastingStats(fasts: FastEntry[]): FastingStats {
  const done = fasts.filter((f) => f.end != null);
  const hours = done.map((f) => (f.end! - f.start) / HOUR);
  return {
    completed: done.length,
    reachedGoal: done.filter((f) => (f.end! - f.start) / HOUR >= f.goalHours).length,
    averageHours: hours.length ? Math.round((hours.reduce((a, b) => a + b, 0) / hours.length) * 10) / 10 : 0,
    longestHours: hours.length ? Math.round(Math.max(...hours) * 10) / 10 : 0,
  };
}

/** Value for a datetime-local input. */
export function toLocalInput(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(v: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const t = new Date(v).getTime();
  return Number.isFinite(t) ? t : null;
}
