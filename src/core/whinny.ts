import type { GameData } from '../data';
import { Rng } from './rng';
import type { GameState } from './state';
import { foalNamed } from './wedding';

/**
 * A unicorn's whinny (queue 45): when it whinnies, and at what pitch. Out on the ranch, a unicorn
 * of hers on the screen whinnies as she comes up to it, and now and then while one's on the screen;
 * never two close together, never over anyone talking, never while a moment's staged. Never saved:
 * a fresh game (or a reload) starts the gaps again. Its own seeded numbers, apart from the game's,
 * so a whinny never changes how the rest plays.
 */
export interface Whinnies {
  /** Its random numbers' state (see `Rng`). */
  rng: number;
  /** How long (s, counting only while one's on the screen and it's quiet) till the next now-and-then one. */
  untilS: number;
  /** How long (s) since the last whinny (any unicorn's). */
  sinceS: number;
  /** Her unicorns she's near now (within `nearM`, till she's further than `farM`). */
  near: string[];
  /** When (s, on its own clock) each unicorn last whinnied. */
  lastS: Record<string, number>;
  /** Its own clock (s): how long it's counted. */
  clockS: number;
  /** One that's due as she came up to it, waiting for quiet: who, and how long it's waited (s). */
  due: { look: string; waitS: number } | null;
}

/** Why a unicorn whinnied: she came up to it, or now and then. */
export type WhinnyWhy = 'near' | 'now';

/** A whinny that starts this frame: who, why, and its pitch (a share of the recording's). */
export interface Whinny {
  look: string;
  why: WhinnyWhy;
  pitch: number;
}

/** No whinnies yet: the first now-and-then one a whole gap away, nobody near (till the first look). */
export function newWhinnies(data: GameData, seed: number | string = 'whinny'): Whinnies {
  const rng = new Rng(seed);
  const { min, max } = data.sounds.whinny.everyS;
  const untilS = rng.range(min, max);
  // (As if the last was long ago: the first can come as soon as she walks up to one.)
  return { rng: rng.state, untilS, sinceS: Infinity, near: [], lastS: {}, clockS: 0, due: null };
}

/**
 * Whether a whinny may come now: out on the ranch (not inside anywhere, not in class), playing (not
 * paused), and nothing staged (the opening, a wedding, a level-up, a newcomer's introduction, the
 * naming card, her sticker book).
 */
export function mayWhinny(state: GameState): boolean {
  return (
    !state.paused &&
    state.opening === null &&
    state.wedding === null &&
    state.levelUp === null &&
    state.intro === null &&
    state.naming === null &&
    state.book === null &&
    state.lesson === null &&
    state.stable === null &&
    state.home === null &&
    state.greenhouse === null
  );
}

/**
 * A unicorn's whinny pitch: its own, by its name in the herd; a foal's (it isn't in the herd) the
 * middle of its parents', times `foal` while it's little.
 */
export function whinnyPitch(state: GameState, look: string, data: GameData): number {
  const { pitch, foal } = data.sounds.whinny;
  const own = pitch[look];
  if (own !== undefined) return own;
  const record = foalNamed(state, look);
  if (!record) return 1;
  const [a, b] = record.parents.map((parent) => whinnyPitch(state, parent, data));
  const middle = ((a ?? 1) + (b ?? 1)) / 2;
  return record.grown ? middle : middle * foal;
}

/**
 * A frame of whinnies (`dtS` of play): who whinnies now, if anyone, and what it knows after. She
 * comes up to one of hers on the screen (within `nearM`, having been further than `farM`) that
 * hasn't whinnied for `againS`: it whinnies (once it's quiet, waiting up to `waitS`). Otherwise,
 * once `everyS`'s gap has gone by (counted only while one's on the screen and it's quiet), one of
 * those on the screen whinnies, picked at random. Never two within `apartS`.
 */
export function stepWhinnies(
  whinnies: Whinnies,
  state: GameState,
  dtS: number,
  data: GameData,
): { whinnies: Whinnies; whinny: Whinny | null } {
  const config = data.sounds.whinny;
  const her = state.hero.at;
  const clockS = whinnies.clockS + dtS;
  const sinceS = whinnies.sinceS + dtS;
  const allowed = mayWhinny(state);
  const quiet = state.sees.quiet;
  const shown = state.unicorns.filter((u) => state.sees.looks.includes(u.look));
  // Who she's near now (`nearM` in, `farM` out, so standing at the edge doesn't flicker).
  const near: string[] = [];
  const cameUp: string[] = [];
  for (const unicorn of state.unicorns) {
    const metres = Math.hypot(unicorn.at[0] - her[0], unicorn.at[1] - her[1]);
    const was = whinnies.near.includes(unicorn.look);
    if (metres <= config.nearM || (was && metres <= config.farM)) {
      near.push(unicorn.look);
      if (!was) cameUp.push(unicorn.look);
    }
  }
  const rested = (look: string): boolean =>
    clockS - (whinnies.lastS[look] ?? -Infinity) >= config.againS;
  // One coming up now (on the screen, rested) takes the place of one still waiting.
  const fresh = allowed
    ? cameUp.find((look) => rested(look) && shown.some((u) => u.look === look))
    : undefined;
  let due = fresh !== undefined ? { look: fresh, waitS: 0 } : whinnies.due;
  if (due && fresh === undefined) {
    const waitS = due.waitS + dtS;
    // Let go if it's waited too long, or it's gone (off the screen, she's walked off, or it's
    // no longer the time for it).
    const still = allowed && near.includes(due.look) && shown.some((u) => u.look === due?.look);
    due = still && waitS <= config.waitS ? { look: due.look, waitS } : null;
  }
  const counting = allowed && quiet && shown.length > 0;
  let untilS = counting ? whinnies.untilS - dtS : whinnies.untilS;
  const after = { ...whinnies, clockS, sinceS, near, due, untilS };
  if (!allowed || !quiet || sinceS < config.apartS) return { whinnies: after, whinny: null };
  const rng = new Rng(whinnies.rng);
  let who: { look: string; why: WhinnyWhy } | null = null;
  if (due) who = { look: due.look, why: 'near' };
  else if (untilS <= 0 && shown.length > 0) {
    const pick = shown[rng.int(0, shown.length - 1)];
    if (pick) who = { look: pick.look, why: 'now' };
  }
  if (!who) return { whinnies: after, whinny: null };
  // A whinny starts the now-and-then gap over (one she came up to counts as one).
  const { min, max } = config.everyS;
  untilS = rng.range(min, max);
  return {
    whinnies: {
      ...after,
      rng: rng.state,
      untilS,
      sinceS: 0,
      due: null,
      lastS: { ...whinnies.lastS, [who.look]: clockS },
    },
    whinny: { ...who, pitch: whinnyPitch(state, who.look, data) },
  };
}
