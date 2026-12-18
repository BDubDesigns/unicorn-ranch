import type { GameData } from '../data';

/**
 * Her mirror's buttons fade while she shows off what she's picked (Brandon, Dec 17): at the mirror
 * Lara wants to SEE her new hair, shirt or umbrella, front and back as she turns, and the buttons
 * sit over her body. So the moment she picks one the rows dim (data's home.fade: to `opacity` over
 * `outS` s), stay dim while she twirls (or her umbrella turns), then come slowly back (`inS` s).
 * Only dim, never hidden or switched off: a tap on a dim button works at once. Looks only: nothing
 * here is saved or changes the game.
 */

/** Where the fade is: solid, going dim, dim, or coming back. */
export type FadePhase = 'solid' | 'out' | 'faded' | 'in';

/**
 * How opaque the buttons are one step (`dtS` s) on from `level` (0 to 1): towards dim while `held`
 * (she's showing something off), towards solid after, each at the pace of its own time.
 */
export function stepMirrorFade(level: number, held: boolean, dtS: number, data: GameData): number {
  const { opacity, outS, inS } = data.home.fade;
  const span = 1 - opacity;
  if (held) return Math.max(opacity, level - (span * dtS) / outS);
  return Math.min(1, level + (span * dtS) / inS);
}

/** Which part of the fade `level` is in (the test hook's word for it). */
export function fadePhase(level: number, held: boolean, data: GameData): FadePhase {
  const { opacity } = data.home.fade;
  if (held) return level > opacity ? 'out' : 'faded';
  return level < 1 ? 'in' : 'solid';
}
