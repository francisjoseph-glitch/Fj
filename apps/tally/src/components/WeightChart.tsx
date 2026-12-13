import { parseISODate } from '../lib/dates';
import type { WeightEntry } from '../lib/types';

/** Weigh-ins as dots with a 7-entry moving average line, which smooths out daily water swings. */
export function WeightChart({ weights }: { weights: WeightEntry[] }) {
  if (weights.length < 2) return null;
  const W = 320;
  const H = 160;
  const pad = { l: 34, r: 8, t: 10, b: 22 };
  const times = weights.map((w) => parseISODate(w.date).getTime());
  const kgs = weights.map((w) => w.kg);
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const lo = Math.floor(Math.min(...kgs) - 0.5);
  const hi = Math.ceil(Math.max(...kgs) + 0.5);
  const x = (t: number) => pad.l + ((t - t0) / Math.max(1, t1 - t0)) * (W - pad.l - pad.r);
  const y = (kg: number) => pad.t + (1 - (kg - lo) / Math.max(1, hi - lo)) * (H - pad.t - pad.b);

  const trend = weights.map((_, i) => {
    const win = kgs.slice(Math.max(0, i - 6), i + 1);
    return win.reduce((a, b) => a + b, 0) / win.length;
  });
  const path = trend.map((kg, i) => `${i ? 'L' : 'M'}${x(times[i]).toFixed(1)},${y(kg).toFixed(1)}`).join(' ');
  const fmt = (t: number) => new Date(t).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Weight from ${weights[0].kg} kg to ${weights[weights.length - 1].kg} kg`}>
      {[lo, (lo + hi) / 2, hi].map((v) => (
        <g key={v}>
          <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
          <text x={pad.l - 6} y={y(v) + 4} textAnchor="end">{Math.round(v * 10) / 10}</text>
        </g>
      ))}
      <text x={pad.l} y={H - 4}>{fmt(t0)}</text>
      <text x={W - pad.r} y={H - 4} textAnchor="end">{fmt(t1)}</text>
      {weights.map((w, i) => (
        <circle key={w.date} cx={x(times[i])} cy={y(w.kg)} r={3} fill="var(--accent)" opacity={0.7} />
      ))}
      <path d={path} fill="none" stroke="var(--brand)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
