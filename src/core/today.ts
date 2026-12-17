/**
 * Today's date, from ONE place. Dates in the game are local calendar dates as 'YYYY-MM-DD' text
 * (they sort and compare as text), never a time: a holiday is the day on her phone's calendar,
 * wherever she is. Everything that needs "today" asks `todayOf`, so the tests can name any day
 * with ?today=YYYY-MM-DD, and nothing else reads the clock for a date.
 */

/** A calendar date as 'YYYY-MM-DD'. */
export type DateKey = string;

/** A real calendar date written as 'YYYY-MM-DD' (not 2027-02-30). */
export function isDateKey(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** A year, month (1 to 12) and day as 'YYYY-MM-DD'. */
export function dateKey(year: number, month: number, day: number): DateKey {
  const pad = (n: number, width: number): string => String(n).padStart(width, '0');
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

/** The year in a 'YYYY-MM-DD' date. */
export function yearOf(date: DateKey): number {
  return Number(date.slice(0, 4));
}

/** The device's local calendar date right now (its own time zone, not UTC's). */
export function localToday(now: Date = new Date()): DateKey {
  return dateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Today: the ?today=YYYY-MM-DD link's day if it names a real one (a test hook, and for trying a
 * holiday on a phone), otherwise the device's local date.
 */
export function todayOf(params: URLSearchParams, now: Date = new Date()): DateKey {
  const link = params.get('today');
  return link !== null && isDateKey(link) ? link : localToday(now);
}
