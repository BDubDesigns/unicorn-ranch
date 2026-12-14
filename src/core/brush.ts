import type { Colour, Looks } from './mixing';
import type { GameData } from '../data';
import { careBeats } from './care';
import type { GameState, UnicornState } from './state';

/**
 * Brushing, a need (Brandon, Dec 8): tangles build slowly, and at `brush.tangles.messy` a unicorn
 * wants brushing. In the care view, with the brush from the tray, she brushes it, anywhere on it.
 * It's the least urgent need: it shows in the bubble and on the card, and it asks, but it never
 * makes a unicorn droop, walk anywhere or follow her.
 */

/** Which part of a unicorn her brush is on: its mane (its hair), or its coat. */
export type BrushPart = 'mane' | 'coat';

/** Whether a unicorn is tangled enough to want brushing. */
export function isMessy(unicorn: UnicornState, data: GameData): boolean {
  return unicorn.tangles >= data.brush.tangles.messy;
}

/** A moment away from her brush: a unicorn gets a little more tangled. */
export function tangle(unicorn: UnicornState, dt: number, data: GameData): UnicornState {
  const { perS } = data.brush.tangles;
  return { ...unicorn, tangles: Math.min(1, unicorn.tangles + perS * dt) };
}

/**
 * What her brush throws off a unicorn as she brushes it (Brandon, Dec 9: brushing follows
 * petting's rule, "hearts while the bar fills, sparkles once it's full"): while it's tangled at all
 * (its brushed bar below full), wisps of hair; smooth, its sparkles.
 */
export function brushThrows(unicorn: UnicornState): 'tufts' | 'sparkles' {
  return unicorn.tangles > 0 ? 'tufts' : 'sparkles';
}

/**
 * The colour (a palette name) of the wisps her brush flicks off a unicorn (Brandon, Dec 9: "the
 * right color depending whether it's brushing the main body or the mane"), from the part it's on,
 * never the colour under it (no pink tufts off its nose): its coat's colour on its coat; on its
 * mane, the band of its mane colours there, `share` of the way along it from its forehead (0) to
 * its withers (1), the bands running along it as its mane's puffs are coloured.
 */
export function tuftColour(
  look: string,
  part: BrushPart,
  share: number,
  data: GameData,
  traits: Looks | undefined = data.herd[look],
): Colour {
  if (!traits) throw new Error(`No unicorn ${look} in the herd`);
  if (part === 'coat') return traits.coat;
  const { mane } = traits;
  const band = Math.min(mane.length - 1, Math.max(0, Math.floor(share * mane.length)));
  return mane[band] ?? traits.coat;
}

/** Whether a unicorn's brushed smooth: no tangles left (its brushed bar full). */
export function isSmooth(unicorn: UnicornState): boolean {
  return unicorn.tangles <= 0;
}

/** She takes the brush in her hand, caring for one of her unicorns (not a wild one at the fence). */
export function holdBrush(state: GameState): GameState {
  if (state.caring === null || state.held.kind === 'brush') return state;
  return { ...state, held: { kind: 'brush' } };
}

/**
 * She brushes the unicorn she's caring for, her brush moving on it for `seconds`, anywhere on it as
 * drawn (Brandon, Dec 9: one bar that fills wherever she brushes). It keeps petting's timer
 * (Brandon, Dec 13: "It should use whatever petting uses, that's a good timer"): time, not how far
 * the brush went, so a jumpy or frantic stroke brushes no faster than a gentle one. Every
 * `care.pet.everyS` of it gives `care.pet.hearts`, as petting does, and brushing it from when it
 * asks (`brush.tangles.messy`) to smooth takes `care.pet.fill` of those, as petting it full of love
 * does. Less tangled, it's smooth sooner, with fewer hearts (barely tangled, none yet: hearts for
 * brushing it needed). What she's brushed toward its next heart carries over (in memory only: see
 * `brushS`); smooth, it gives none. Without the brush in her hand, nothing changes.
 */
export function brush(state: GameState, seconds: number, data: GameData): GameState {
  const index = state.caring;
  const unicorn = index === null ? undefined : state.unicorns[index];
  if (index === null || !unicorn || state.held.kind !== 'brush') return state;
  if (seconds <= 0 || isSmooth(unicorn)) return state;
  const { pet } = data.care;
  // How much of its bar a second of brushing smooths: from when it asks, smooth in petting's time.
  const smoothPerS = data.brush.tangles.messy / (pet.fill * pet.everyS);
  // The time it still needs (a hair of rounding counts as the last of it).
  const leftS = unicorn.tangles / smoothPerS;
  const smooth = seconds >= leftS - 1e-9;
  const { beats, carriedS } = careBeats(unicorn.brushS, smooth ? leftS : seconds, Infinity, data);
  const after: UnicornState = {
    ...unicorn,
    tangles: smooth ? 0 : unicorn.tangles - seconds * smoothPerS,
    brushS: carriedS,
    hearts: unicorn.hearts + beats * pet.hearts,
  };
  return { ...state, unicorns: state.unicorns.map((u, i) => (i === index ? after : u)) };
}
