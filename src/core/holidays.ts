import type { GameData, Holiday, HolidayWhen } from '../data';
import type { GameState } from './state';
import { dateKey, yearOf, type DateKey } from './today';

/**
 * The holidays' shirts, unlocked by the calendar (Brandon, Dec 17: "she will unlock them if she
 * plays again after those holidays happen"). The game remembers the day it was last opened
 * (`lastOpened`); opening it again, every holiday that fell after that day, up to and including
 * today, hands over its shirts (`holidays`, in the data) to her closet, once, however long she was
 * away. A holiday that `arrives` on `return` (Christmas) comes the next time she opens the game at
 * all after her first, whatever the day. Each holiday's shirts come to her as one present (see
 * `core/gifts.ts`).
 */

/** The date of a day in a year, by the nth weekday of a month: the 4th Thursday of November. */
function nthWeekday(year: number, month: number, weekday: number, nth: number): number {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return 1 + ((weekday - first + 7) % 7) + (nth - 1) * 7;
}

/** Easter Sunday as [month, day]: the Gregorian computus (the anonymous Meeus/Jones/Butcher rule). */
function easterOf(year: number): [number, number] {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return [month, day];
}

/** The date a holiday falls on in a year, or null (a fixed Feb 29 in a year that has none). */
export function holidayDate(when: HolidayWhen, year: number): DateKey | null {
  switch (when.rule) {
    case 'fixed': {
      // (A day the month hasn't got that year rolls over into the next month: no such day.)
      const real = new Date(Date.UTC(year, when.month - 1, when.day));
      return real.getUTCMonth() === when.month - 1 ? dateKey(year, when.month, when.day) : null;
    }
    case 'nth':
      return dateKey(year, when.month, nthWeekday(year, when.month, when.weekday, when.nth));
    case 'easter': {
      const [month, day] = easterOf(year);
      return dateKey(year, month, day);
    }
  }
}

/** One holiday that has come round: which, and the day. */
export interface Occurrence {
  holiday: Holiday;
  date: DateKey;
}

/** A holiday's date rule: null for one that comes on her return, not on a day. */
function whenOf(holiday: Holiday): HolidayWhen | null {
  return holiday.arrives.kind === 'date' ? holiday.arrives.when : null;
}

/**
 * Every dated holiday that fell after `since` and on or before `today` (a day she played is already
 * done with: its holiday that same day isn't new), earliest first, in the data's order within a
 * day. Every year from `since`'s to `today`'s is checked, so a long absence loses none. Nothing if
 * today isn't after `since` (a phone's clock set back).
 */
export function passed(since: DateKey, today: DateKey, data: GameData): Occurrence[] {
  if (today <= since) return [];
  const found: Occurrence[] = [];
  for (let year = yearOf(since); year <= yearOf(today); year++) {
    for (const holiday of data.holidays) {
      const when = whenOf(holiday);
      const date = when && holidayDate(when, year);
      if (date && date && date > since && date <= today) found.push({ holiday, date });
    }
  }
  return found.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** What opening the game on a day did: the state, and each holiday that gave her something. */
export interface Opened {
  state: GameState;
  unlocked: { holiday: string; date: DateKey; shirts: string[]; umbrellas: string[] }[];
}

/** Each kind of thing a holiday gives, as its closet's list. */
const kinds = ['shirts', 'umbrellas'] as const;

/**
 * The game opens on `today`: the holidays since it was last opened give her their shirts and
 * umbrellas (the ones she has already are skipped, so it never gives one twice): first the dated
 * ones, earliest first, then the ones that come on her return. Each holiday's shirts and umbrellas
 * are one box to unbox (`gifts`, its shirts first). Her first ever opening (no day remembered) gives nothing, there's nothing she missed
 * (and nothing yet to return to). The day is remembered, but never moved back (a phone's clock
 * behind it).
 */
export function openedOn(state: GameState, today: DateKey, data: GameData): Opened {
  const since = state.lastOpened;
  const lastOpened = since === null || today > since ? today : since;
  if (since === null) return { state: { ...state, lastOpened }, unlocked: [] };
  const owned = {
    shirts: new Set(state.closet.shirts),
    umbrellas: new Set(state.closet.umbrellas),
  };
  const due: Occurrence[] = [
    ...passed(since, today, data),
    ...data.holidays
      .filter((holiday) => holiday.arrives.kind === 'return')
      .map((holiday) => ({ holiday, date: today })),
  ];
  const unlocked: Opened['unlocked'] = [];
  for (const { holiday, date } of due) {
    const got = { shirts: [] as string[], umbrellas: [] as string[] };
    for (const kind of kinds) {
      got[kind] = holiday[kind].filter((item) => !owned[kind].has(item));
      for (const item of got[kind]) owned[kind].add(item);
    }
    if (got.shirts.length + got.umbrellas.length > 0) {
      unlocked.push({ holiday: holiday.id, date, ...got });
    }
  }
  const next: GameState = {
    ...state,
    lastOpened,
    closet: {
      ...state.closet,
      shirts: [...state.closet.shirts, ...unlocked.flatMap((u) => u.shirts)],
      umbrellas: [...state.closet.umbrellas, ...unlocked.flatMap((u) => u.umbrellas)],
    },
    // One box a holiday (every holiday in `unlocked` gave her something).
    gifts: [
      ...state.gifts,
      ...unlocked.map((u) => ({
        holiday: u.holiday,
        items: [
          ...u.shirts.map((shirt) => ({ kind: 'shirt' as const, shirt })),
          ...u.umbrellas.map((umbrella) => ({ kind: 'umbrella' as const, umbrella })),
        ],
      })),
    ],
  };
  return { state: next, unlocked };
}

/**
 * ?holidayshirts=halloween:sunny,thanksgiving:stars (a test hook, and to try the presents): those
 * holidays hand over those shirts (any in the wardrobe) in place of the data's lists, the rest of
 * the holidays handing over nothing. Entries that don't name a holiday and a shirt there are, are
 * left out.
 */
export function withHolidayShirts(data: GameData, link: string | null): GameData {
  if (link === null) return data;
  const given = new Map<string, string[]>();
  for (const entry of link.split(',')) {
    const [holiday, shirt] = entry.split(':');
    if (holiday === undefined || shirt === undefined || !(shirt in data.wardrobe.shirts)) continue;
    given.set(holiday, [...(given.get(holiday) ?? []), shirt]);
  }
  return {
    ...data,
    holidays: data.holidays.map((h) => ({ ...h, shirts: given.get(h.id) ?? [] })),
  };
}

/**
 * ?holidayumbrellas=halloween:umbrella-halloween-1 (a test hook, and to try the presents): those
 * holidays hand over those umbrellas (any in the wardrobe) in place of the data's lists, the rest of
 * the holidays handing over none. Entries that don't name a holiday and an umbrella there is, are
 * left out. (The shirts are left as they are: pair it with ?holidayshirts to pick those too.)
 */
export function withHolidayUmbrellas(data: GameData, link: string | null): GameData {
  if (link === null) return data;
  const given = new Map<string, string[]>();
  for (const entry of link.split(',')) {
    const [holiday, umbrella] = entry.split(':');
    if (holiday === undefined || umbrella === undefined || !(umbrella in data.wardrobe.umbrellas)) {
      continue;
    }
    given.set(holiday, [...(given.get(holiday) ?? []), umbrella]);
  }
  return {
    ...data,
    holidays: data.holidays.map((h) => ({ ...h, umbrellas: given.get(h.id) ?? [] })),
  };
}
