import type { GameData } from '../data';
import { busy, lessonRunning } from './guides';
import type { GameState } from './state';
import { areaAt } from './walk';

/**
 * Presents from the calendar (a holiday's shirts: see core/holidays.ts). Each is unboxed like a
 * sticker book prize (queue 42), Dad's own line and all, with the book's page left out: the box
 * comes tied, she pulls its ribbon, the shirt rises out, and a ✓ takes it. Several come one at a
 * time. The shirt is already in her closet when the box comes, as a prize is the moment its row
 * fills; this is only the unwrapping, so a game closed before it just skips it. Never saved.
 */

/**
 * Whether a present's box comes now: one is waiting, and she's free on the ranch, standing still
 * with nothing up and nothing going on (no lesson, guide, card or chore), the same moments a wild
 * one waits for.
 */
export function giftDue(state: GameState, data: GameData): boolean {
  return (
    state.gifts.length > 0 &&
    state.book === null &&
    state.opened &&
    !busy(state) &&
    !lessonRunning(state) &&
    state.resting === null &&
    state.grownUp === null &&
    state.hero.goal === null &&
    areaAt(state.hero.at, data) === 'ranch'
  );
}

/** The next present's box comes, tied (the sticker book's prize box, without its page). */
export function openGift(state: GameState): GameState {
  const [shirt, ...rest] = state.gifts;
  if (shirt === undefined) return state;
  return {
    ...state,
    gifts: rest,
    book: {
      offer: [],
      chosen: null,
      moving: null,
      prize: { kind: 'shirt', shirt },
      untiedS: null,
      gift: true,
    },
  };
}
