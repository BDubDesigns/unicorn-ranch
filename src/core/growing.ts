import type { GameData } from '../data';
import { intoBarn, isFoal } from './barn';
import { Rng } from './rng';
import type { GameState } from './state';
import { inWedding, type FoalState } from './wedding';

/**
 * Growing up (queue 26; Brandon, Dec 9: "it grows with time … You can't interact til it's
 * grown?", then "Yes to all"). A foal grows while it's out with her, over `foals.growth.grownS` of
 * play, in three visible sizes; it has no needs, no care view and no hearts till then, but a tap
 * gets a hop and a squeak. It follows one of its parents and, with both out, trots over to the
 * other every 30 to 60 s (Brandon, Dec 10). One foal is out at a time; any other waits in the barn
 * with its parent. Grown, the "All grown up!" card comes up once, and from then it's a unicorn like
 * any other: its needs start, it has its own care view, levels from 1, and can marry.
 */

/** How big a foal is drawn now (a share of a grown one's size): one of the growth's sizes. */
export function foalSize(foal: Pick<FoalState, 'ageS'>, data: GameData): number {
  return data.foals.growth.sizes[sizeStep(foal, data)] ?? data.foals.small;
}

/** Which of its sizes a foal is at (0 the smallest). */
export function sizeStep(foal: Pick<FoalState, 'ageS'>, data: GameData): number {
  const { grownS, sizes } = data.foals.growth;
  return Math.min(sizes.length - 1, Math.max(0, Math.floor((foal.ageS / grownS) * sizes.length)));
}

/** The foals she has out on the ranch (not grown up), oldest first. */
export function foalsOut(state: GameState): FoalState[] {
  return state.foals.filter((f) => !f.grown && state.unicorns.some((u) => u.look === f.look));
}

/**
 * A moment of growing up: each foal out grows (and hops on, if she's tapped it); one with both
 * parents out trots over to the other when its time's up; one that's grown comes up on the "All
 * grown up!" card; and if a second foal is out (a new one at a wedding), the other goes in to the
 * barn to rest with its parent, once the wedding's over.
 */
export function stepGrowing(state: GameState, dt: number, data: GameData): GameState {
  if (state.foals.length === 0) return state;
  const rng = new Rng(state.rng);
  const { grownS } = data.foals.growth;
  const { min, max } = data.foals.switchS;
  const grew: { look: string | null } = { look: null };
  const foals = state.foals.map((foal): FoalState => {
    if (foal.grown) return foal;
    const reactS =
      foal.reactS === null || foal.reactS + dt >= data.foals.hop.seconds ? null : foal.reactS + dt;
    if (!state.unicorns.some((u) => u.look === foal.look)) return { ...foal, reactS };
    const ageS = foal.ageS + dt;
    if (ageS >= grownS && grew.look === null && !state.wedding && state.grownUp === null) {
      grew.look = foal.look;
      return { ...foal, ageS: grownS, grown: true, reactS: null, way: [] };
    }
    // With both parents out (and staying out), it goes to the other now and then.
    const both = foal.parents.every((p) =>
      state.unicorns.some((u) => u.look === p && u.look !== state.toBarn && !inWedding(state, p)),
    );
    if (!both) return { ...foal, ageS: Math.min(ageS, grownS), reactS };
    const switchS = foal.switchS - dt;
    if (switchS > 0) return { ...foal, ageS: Math.min(ageS, grownS), reactS, switchS };
    const other = foal.parents.find((p) => p !== foal.follows) ?? foal.follows;
    return {
      ...foal,
      ageS: Math.min(ageS, grownS),
      reactS,
      follows: other,
      way: [],
      switchS: rng.range(min, max),
    };
  });
  let next: GameState = { ...state, foals, rng: rng.state };
  if (grew.look !== null) next = growUp(next, grew.look, data);
  // One foal out at a time: an older one goes in to rest with the parent it's with.
  const out = foalsOut(next);
  if (out.length > 1 && !next.wedding) {
    for (const extra of out.slice(0, -1)) {
      const index = next.unicorns.findIndex((u) => u.look === extra.look);
      if (index >= 0) next = intoBarn(next, index, data);
    }
  }
  return next;
}

/**
 * A foal's grown up: its needs start where a new unicorn's do (it's level 1, no hearts yet), and
 * the "All grown up!" card comes up for it.
 */
function growUp(state: GameState, look: string, data: GameData): GameState {
  const unicorns = state.unicorns.map((u) =>
    u.look === look
      ? {
          ...u,
          thirst: data.water.start.thirst,
          hunger: data.hay.start.hunger,
          loneliness: data.attention.start.loneliness,
          tangles: data.brush.start.tangles,
          pace: 1,
        }
      : u,
  );
  return { ...state, unicorns, grownUp: look };
}

/** ✓ on the "All grown up!" card: back to the ranch. */
export function closeGrownUp(state: GameState): GameState {
  return state.grownUp === null ? state : { ...state, grownUp: null };
}

/** A tap on a foal: it hops, turns to her and squeaks (no care view till it's grown). */
export function reactFoal(state: GameState, look: string): GameState {
  if (!isFoal(state, look)) return state;
  const foals = state.foals.map((f) => (f.look === look ? { ...f, reactS: 0 } : f));
  return { ...state, foals };
}

/**
 * The game's data with foals growing up in `seconds` (a test and try-out hook, `?grow=40`), the
 * same three steps.
 */
export function quickGrowth(data: GameData, seconds: number): GameData {
  const growth = { ...data.foals.growth, grownS: seconds };
  return { ...data, foals: { ...data.foals, growth } };
}
