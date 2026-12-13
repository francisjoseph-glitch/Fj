/** Local calendar date as YYYY-MM-DD. */
export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function today(): string {
  return toISODate(new Date());
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function isValidISODate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toISODate(parseISODate(s)) === s;
}

/** "Today", "Yesterday", "Tomorrow" or e.g. "Sat 13 Dec". */
export function friendlyDate(iso: string, now = today()): string {
  if (iso === now) return 'Today';
  if (iso === addDays(now, -1)) return 'Yesterday';
  if (iso === addDays(now, 1)) return 'Tomorrow';
  return parseISODate(iso).toLocaleDateString('en-AU', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** Local time as HH:MM. */
export function timeOf(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function nowTime(): string {
  return timeOf(new Date());
}

export function isValidTime(s: unknown): s is string {
  return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

/** "7:05 am" style, for display. */
export function friendlyTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h < 12 ? 'am' : 'pm';
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** Monday of the week containing `iso` (Australian weeks start on Monday). */
export function weekStart(iso: string): string {
  const day = parseISODate(iso).getDay();
  return addDays(iso, -((day + 6) % 7));
}

export function weekdayOf(iso: string): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  return parseISODate(iso).getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

/** Days from a to b, inclusive of neither end's time zone quirks. */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);
}
