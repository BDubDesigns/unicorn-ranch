import type { Looks } from './mixing';
import { lessonRunning } from './guides';
import type { GameData, Reward } from '../data';
import type { GameState, UnicornState } from './state';

/**
 * Levels (Unicorns & Foals → Levels; Brandon, Dec 7 and 8): a unicorn's own hearts fill its meter,
 * and each rung of the ladder is a level with a reward it can see on itself. Going up a level
 * plays a celebration wherever she is (even mid-chore) in its old look, then the reward goes on it
 * (the swap), then it's offered: ✓ keeps it, ✗ puts back what it had. Everything it's earned can be swapped later at the stable's
 * mirror. Plain rules: the view draws the celebration from how far through it is.
 */

/** What levels change about how a unicorn looks: its horn, and its sparkles and shimmer on or off. */
export interface Worn {
  horn: string;
  sparkles: boolean;
  shimmer: boolean;
}

/** A unicorn going up a level: its celebration, then the offer. Not saved (see `fromSave`). */
export interface LevelUp {
  /** Which of her unicorns (its index). */
  index: number;
  /** The level it's reached. */
  level: number;
  /**
   * How far through it is (s): celebrating in its old look till `celebration.swapS`, then in the
   * reward till `offerS`, then offering.
   */
  s: number;
  /** What it wore before (✗ puts that back). */
  was: Worn;
}

/** The highest level there is (the ladder's top rung). */
export function topLevel(data: GameData): number {
  return data.levels.ladder.length + 1;
}

/** The level this many hearts reach: 1, and one more for each rung they've reached. */
export function levelOf(hearts: number, data: GameData): number {
  return 1 + data.levels.ladder.filter((rung) => hearts >= rung.hearts).length;
}

/** The hearts a level takes in all (0 for level 1). */
export function heartsFor(level: number, data: GameData): number {
  return level <= 1 ? 0 : (data.levels.ladder[level - 2]?.hearts ?? Infinity);
}

/** The reward a level gives (null for level 1, or past the top). */
export function rewardOf(level: number, data: GameData): Reward | null {
  return data.levels.ladder[level - 2]?.reward ?? null;
}

/**
 * A unicorn's meter: the level it's at, its hearts since that level and how many the next takes
 * from there, and how full it is (0 to 1; full at the top level).
 */
export function meter(
  unicorn: UnicornState,
  data: GameData,
): { level: number; hearts: number; need: number; share: number } {
  const level = unicorn.level;
  if (level >= topLevel(data)) return { level, hearts: 0, need: 0, share: 1 };
  const from = heartsFor(level, data);
  const need = heartsFor(level + 1, data) - from;
  const hearts = Math.max(0, unicorn.hearts - from);
  return { level, hearts, need, share: Math.min(1, hearts / need) };
}

/** What a unicorn wears that levels change. */
export function worn(unicorn: UnicornState): Worn {
  return { horn: unicorn.horn, sparkles: unicorn.sparkles, shimmer: unicorn.shimmer };
}

/** A unicorn wearing a reward. */
export function wearReward(unicorn: UnicornState, reward: Reward): UnicornState {
  if (reward.kind === 'horn') return { ...unicorn, horn: reward.horn };
  return { ...unicorn, [reward.kind]: true };
}

/**
 * Everything a unicorn has earned to wear: the horns (its own first, then each a level gave it, in
 * order) and whether it's earned its sparkles and its shimmer. `looks`: its own, for a grown foal
 * (it isn't in the herd).
 */
export function earned(
  unicorn: Pick<UnicornState, 'look' | 'level'>,
  data: GameData,
  looks: Looks | undefined = data.herd[unicorn.look],
): { horns: string[]; sparkles: boolean; shimmer: boolean } {
  const own = looks?.horn;
  const horns = own === undefined ? [] : [own];
  let sparkles = false;
  let shimmer = false;
  for (let level = 2; level <= unicorn.level; level++) {
    const reward = rewardOf(level, data);
    if (reward?.kind === 'horn' && !horns.includes(reward.horn)) horns.push(reward.horn);
    if (reward?.kind === 'sparkles') sparkles = true;
    if (reward?.kind === 'shimmer') shimmer = true;
  }
  return { horns, sparkles, shimmer };
}

/** Whether a level-up's offer is up now (its celebration's over): ✓ and ✗ show. */
export function offering(state: GameState, data: GameData): boolean {
  return state.levelUp !== null && state.levelUp.s >= data.levels.celebration.offerS;
}

/** Whether a level-up's reward has gone on (its swap's come). */
export function swapped(state: GameState, data: GameData): boolean {
  return state.levelUp !== null && state.levelUp.s >= data.levels.celebration.swapS;
}

/**
 * A level-up moves on, its reward going on at `celebration.swapS`; with none playing, the first of
 * her unicorns whose hearts have reached a level it hasn't been given goes up one (one level at a
 * time, each with its own celebration), still in its old look. Not during a wild one's
 * introduction (it waits till that's over).
 */
export function stepLevels(state: GameState, dtS: number, data: GameData): GameState {
  const was = state.levelUp;
  if (was) {
    const levelUp = { ...was, s: was.s + dtS };
    const { swapS } = data.levels.celebration;
    const reward = rewardOf(was.level, data);
    if (was.s >= swapS || levelUp.s < swapS || !reward) return { ...state, levelUp };
    const unicorns = state.unicorns.map((u, i) => (i === was.index ? wearReward(u, reward) : u));
    return { ...state, unicorns, levelUp };
  }
  // (Not while a wild one's introduced, nor mid-lesson: one thing at a time. It comes after.)
  if (state.intro || lessonRunning(state)) return state;
  const index = state.unicorns.findIndex((u) => u.level < levelOf(u.hearts, data));
  const unicorn = state.unicorns[index];
  if (!unicorn) return state;
  const level = unicorn.level + 1;
  const levelUp: LevelUp = { index, level, s: 0, was: worn(unicorn) };
  const unicorns = state.unicorns.map((u, i) => (i === index ? { ...u, level } : u));
  return { ...state, unicorns, levelUp };
}

/** ✓: it keeps its reward on, and the game goes on. Only once the offer's up. */
export function keepReward(state: GameState, data: GameData): GameState {
  return offering(state, data) ? { ...state, levelUp: null } : state;
}

/** ✗: it puts back what it wore before (it keeps the level, and can wear the reward at the mirror). */
export function putBack(state: GameState, data: GameData): GameState {
  const up = state.levelUp;
  if (!up || !offering(state, data)) return state;
  const unicorns = state.unicorns.map((u, i) => (i === up.index ? { ...u, ...up.was } : u));
  return { ...state, unicorns, levelUp: null };
}

/**
 * A unicorn with this many hearts, at the level they reach, wearing everything that's given it
 * (the newest horn): no celebration (for a ?hearts= link, to try the levels near the top).
 */
export function withHearts(unicorn: UnicornState, hearts: number, data: GameData): UnicornState {
  const level = levelOf(hearts, data);
  const horn = data.herd[unicorn.look]?.horn ?? unicorn.horn;
  let next: UnicornState = { ...unicorn, hearts, level, horn, sparkles: false, shimmer: false };
  for (let l = 2; l <= level; l++) {
    const reward = rewardOf(l, data);
    if (reward) next = wearReward(next, reward);
  }
  return next;
}
