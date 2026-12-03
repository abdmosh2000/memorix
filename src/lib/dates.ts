const DAY_MS = 24 * 60 * 60 * 1000;

/** Parse a YYYY-MM-DD string as a local calendar date (no timezone shift). */
export function parseDateOnly(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** Format a Date as YYYY-MM-DD in local time. */
export function toDateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** The first anniversary of a wedding date (29 Feb rolls to 1 Mar). */
export function firstAnniversary(weddingDate: string): string {
  const d = parseDateOnly(weddingDate);
  const next = new Date(d.getFullYear() + 1, d.getMonth(), d.getDate());
  return toDateOnly(next);
}

/** Letters open at 09:00 local time on the chosen day. */
export function opensAtFromDate(day: string): Date {
  const d = parseDateOnly(day);
  d.setHours(9, 0, 0, 0);
  return d;
}

export function formatLong(value: Date | string): string {
  const date = typeof value === 'string' ? (value.length === 10 ? parseDateOnly(value) : new Date(value)) : value;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Postmark style: 14 JUN 2027 */
export function formatPostmark(value: Date | string): string {
  const date = typeof value === 'string' ? (value.length === 10 ? parseDateOnly(value) : new Date(value)) : value;
  return date
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    .replace('Sept', 'Sep')
    .toUpperCase();
}

/** Whole days from now until the date, never negative. */
export function daysUntil(value: Date | string, now: Date = new Date()): number {
  const target = typeof value === 'string' ? new Date(value) : value;
  return Math.max(0, Math.ceil((target.getTime() - now.getTime()) / DAY_MS));
}

export function describeWait(value: Date | string, now: Date = new Date()): string {
  const days = daysUntil(value, now);
  if (days === 0) return 'Opens today';
  if (days === 1) return 'Opens tomorrow';
  if (days < 60) return `Opens in ${days} days`;
  const months = Math.round(days / 30.44);
  return `Opens in ${months} months`;
}

export function isOpen(opensAt: string, now: Date = new Date()): boolean {
  return new Date(opensAt).getTime() <= now.getTime();
}
