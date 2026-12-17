import type { GameData } from '../data';
import { Rng } from './rng';

/**
 * The unicorns in the rain (Brandon, Dec 17: "unicorns react to rain"): now and then, once a shower
 * is hard enough, one of the unicorns out on the ranch gives its head a wet-dog shake or a little
 * shiver. Which, when and how long are the data's (`weather.reactions`); the view only animates the
 * one named. Looks only: no rule of the game reads any of it.
 *
 * Like the weather it has its own clock and its own seeded random numbers, apart from the game's,
 * and none of it is saved: the game's own random numbers (and so its replays) are the same with or
 * without it.
 */
export type Reaction = 'shake' | 'shiver';

export interface Reactions {
  /** Seconds of hard rain till the next reaction, or null while it isn't raining hard enough. */
  waitS: number | null;
  /** Its random numbers' state (see `Rng`). */
  rng: number;
}

/** What one frame decided: the unicorn (its look's name) that reacts now, and how. */
export interface Fired {
  look: string;
  kind: Reaction;
}

/** No reaction due, its random numbers seeded afresh from the weather's seed. */
export function newReactions(data: GameData): Reactions {
  return { waitS: null, rng: new Rng(`${data.weather.seed}:reactions`).state };
}

/**
 * A frame of reactions: with the rain at `rain` (0 to 1) and these `unicorns` out on the ranch, `dtS`
 * of play on (clamped as the game's is; none while paused). The wait runs while it rains hard enough
 * (the first, `firstS`, from the shower's start, then `everyS`), and at 0 one of the unicorns
 * reacts. The state returned is the same object when nothing changed.
 */
export function stepReactions(
  reactions: Reactions,
  rain: number,
  unicorns: readonly { look: string }[],
  dtS: number,
  paused: boolean,
  data: GameData,
): { reactions: Reactions; fired: Fired | null } {
  const { minRain, firstS, everyS, shakeShare } = data.weather.reactions;
  if (rain < minRain) {
    return {
      reactions: reactions.waitS === null ? reactions : { ...reactions, waitS: null },
      fired: null,
    };
  }
  const rng = new Rng(reactions.rng);
  if (reactions.waitS === null) {
    return { reactions: { rng: rng.state, waitS: rng.range(...firstS) }, fired: null };
  }
  if (paused) return { reactions, fired: null };
  const dt = Math.min(Math.max(dtS, 0), data.timing.maxStepS);
  const waitS = reactions.waitS - dt;
  if (waitS > 0) return { reactions: { ...reactions, waitS }, fired: null };
  // Due: one of the unicorns out (none out: it waits its turn again), and which it does.
  const look =
    unicorns.length > 0 ? (unicorns[rng.int(0, unicorns.length - 1)]?.look ?? null) : null;
  const kind: Reaction = rng.chance(shakeShare) ? 'shake' : 'shiver';
  const next = { rng: rng.state, waitS: rng.range(...everyS) };
  return { reactions: next, fired: look === null ? null : { look, kind } };
}
