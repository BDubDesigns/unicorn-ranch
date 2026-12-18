import type { GameData, Prize } from '../data';
import { busy, lessonRunning } from './guides';
import type { GameState } from './state';
import type { GiftItem } from './stickers';
import { areaAt } from './walk';

/**
 * Presents from the calendar (a holiday's shirts and umbrellas: see core/holidays.ts). A holiday's whole present
 * is one box, unboxed like a sticker book prize (queue 42) with the book's page left out: the box
 * comes tied, with the holiday's mark on its bow, she pulls its ribbon once, its shirts rise out one
 * after another, and a ✓ takes them. Several holidays' boxes come one at a time (Brandon, Dec 17:
 * one box a holiday, "one little event"), and Dad says his line once, over the first shirt of the
 * first box. The shirts are already in her closet when the box comes, as a prize is the moment its
 * row fills; this is only the unwrapping, so a game closed before it just skips it. Never saved.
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

/** An item as a prize (the one Dad's line and the test hooks go by). */
function prizeOf(item: GiftItem): Prize {
  return item.kind === 'shirt'
    ? { kind: 'shirt', shirt: item.shirt }
    : { kind: 'umbrella', umbrella: item.umbrella };
}

/**
 * The next holiday's box comes, tied (the sticker book's prize box, without its page), every item
 * of it in the one box. Dad's line is said over the first item of the first box only (`giftSaid`:
 * what she's heard this game), never over a later item or box.
 */
export function openGift(state: GameState): GameState {
  const [gift, ...rest] = state.gifts;
  const first = gift?.items[0];
  if (!gift || !first) return state.gifts.length > 0 ? openGift({ ...state, gifts: rest }) : state;
  return {
    ...state,
    gifts: rest,
    // (Dad has no line for an umbrella: a box that opens on one leaves his line for a shirt's.)
    giftSaid: state.giftSaid || first.kind === 'shirt',
    book: {
      offer: [],
      chosen: null,
      moving: null,
      prize: prizeOf(first),
      untiedS: null,
      gift: { ...gift, say: !state.giftSaid && first.kind === 'shirt' },
    },
  };
}
