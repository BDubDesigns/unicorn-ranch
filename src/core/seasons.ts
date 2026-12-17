import type { GameData, Season } from '../data';
import { busy, lessonRunning } from './guides';
import type { GameState } from './state';
import { todayOf, type DateKey } from './today';

/**
 * The seasons (data/seasons.ts): which one the calendar is in, and how hard it's snowing. The ranch
 * is dressed for a season by itself, so Christmas morning finds it done (Brandon, Dec 17). None of
 * it is saved: the season is read off today's date each time the game opens.
 */

/** A day's month and day as one number to compare: December 15 is 1215. */
function monthDay(month: number, day: number): number {
  return month * 100 + day;
}

/**
 * Whether a date is in a window: from its first day to its last, both counted. A window that runs
 * over New Year (`to` before `from`: Dec 15 to Jan 2) is the days from its start to the year's
 * end and the year's start to its end. The year doesn't matter (no leap day is an edge: Feb 29
 * only ever falls inside a window that holds Feb 28 and Mar 1).
 */
export function inWindow(
  date: DateKey,
  from: readonly [number, number],
  to: readonly [number, number],
): boolean {
  const now = monthDay(Number(date.slice(5, 7)), Number(date.slice(8, 10)));
  const start = monthDay(from[0], from[1]);
  const end = monthDay(to[0], to[1]);
  return start <= end ? now >= start && now <= end : now >= start || now <= end;
}

/** The season a date is in (the first listed, if two overlap), or null. */
export function seasonOn(date: DateKey, data: GameData): Season | null {
  return data.seasons.list.find((s) => inWindow(date, s.from, s.to)) ?? null;
}

/** What decides the season. */
export interface SeasonChoice {
  /** The ?season= link: a season's id (it's that one, whatever the date), "off" (none), or nothing. */
  link: string | null;
  /** Whether the ?today= link named a day (a test or screenshot link that wants the date used). */
  dated: boolean;
  /** A test, the ?perf tour or a stand-in sandbox: no season unless the link or a date asks. */
  quiet: boolean;
}

/**
 * The season to show: the link's if it names one (or "off"), none in a quiet run with no day named
 * (so the tests stay as they were: the weather's the same), otherwise whatever today's date says.
 */
export function chooseSeason(choice: SeasonChoice, today: DateKey, data: GameData): Season | null {
  if (choice.link === 'off') return null;
  const named = data.seasons.list.find((s) => s.id === choice.link);
  if (named) return named;
  if (choice.quiet && !choice.dated) return null;
  return seasonOn(today, data);
}

/** The season for this page's link (`params`) and clock. */
export function seasonFor(params: URLSearchParams, quiet: boolean, data: GameData): Season | null {
  return chooseSeason(
    { link: params.get('season'), dated: params.has('today'), quiet },
    todayOf(params),
    data,
  );
}

/**
 * The game's data with a season's tree, snowman and presents made solid (`seasons.dressing`, which
 * `obstacles` in core/walk.ts reads): she and the unicorns walk round them, as round the barn. The
 * data as it was when there's no season. (A new object, so the walking rules' cache starts afresh.)
 */
export function withSeason(data: GameData, season: Season | null): GameData {
  if (!season) return data;
  const dressing = season.decor.flatMap((piece) => {
    switch (piece.kind) {
      case 'tree':
      case 'presents':
        return [{ at: piece.at, yaw: 0, half: piece.solid }];
      case 'snowman':
        return [{ at: piece.at, yaw: piece.yaw, half: piece.solid }];
      default:
        return [];
    }
  });
  return { ...data, seasons: { ...data.seasons, dressing } };
}

/** A smooth 0 to 1 over `t` from 0 to 1 (eased at both ends). */
function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/**
 * How hard it's snowing (0 none to 1 a full fall), `elapsedS` into the game: light all the time,
 * with a thicker flurry for `heavyS` at the end of every `cycleS` (easing in and out over `easeS`),
 * and none while it rains (`rain`, 0 to 1: it eases out as the rain comes in). 0 for a season with
 * no snow.
 */
export function snowfall(season: Season, elapsedS: number, rain: number): number {
  const { snow } = season;
  if (!snow) return 0;
  const into = elapsedS % snow.cycleS;
  const start = snow.cycleS - snow.heavyS;
  const flurry = smooth((into - start) / snow.easeS) * smooth((snow.cycleS - into) / snow.easeS);
  const amount = snow.light + (snow.heavy - snow.light) * flurry;
  return amount * (1 - Math.min(1, Math.max(0, rain)));
}

/**
 * Whether the season's greeting card comes up now: she's free on the ranch (the opening played, no
 * lesson, guide, card, chore or present on the go, standing still), the same calm moments a wild
 * unicorn or a present waits for. The caller shows it once a session (it's never saved).
 */
export function greetingDue(state: GameState): boolean {
  return (
    state.opened &&
    state.opening === null &&
    state.book === null &&
    !busy(state) &&
    !lessonRunning(state) &&
    state.resting === null &&
    state.grownUp === null &&
    state.hero.goal === null
  );
}
