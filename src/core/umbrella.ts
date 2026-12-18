import type { GameData } from '../data';
import type { OutfitChoice } from './home';
import type { Closet } from './stickers';

/**
 * Her umbrella (data/umbrella.ts; Brandon, Dec 17: "unicorns react to rain but also an umbrella
 * would be awesome", "auto comes out"). When a shower reaches her out of doors she opens the one
 * she's chosen by herself, and shuts it as the rain fades; indoors it's never out. Plain rules: the
 * view draws it from how far through opening it is (`share`, 0 shut to 1 open). Looks only: nothing
 * of it is saved, and no rule of the game depends on it.
 */

/** How the umbrella is drawn at one moment of its opening or shutting (see `umbrellaFrame`). */
export interface UmbrellaFrame {
  /** How far it's been brought up from her side (0 to 1). */
  arm: number;
  /** How far the canopy is open: 0 furled, 1 open, a little over as it springs open. */
  canopy: number;
  /** It appears in her hand (0 to 1) as she takes hold. */
  scale: number;
}

/** Where in its turning it is, and how far it's leant in for her mirror (see `UmbrellaView`). */
export interface UmbrellaPlace {
  /** How far round it's turned about its stick (0 to 1, a whole turn; 1 is as it stands). */
  turn: number;
  /** How far it's tilted in over her head for the mirror (0 as in the rain, 1 at her mirror). */
  lean: number;
}

const smooth = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/**
 * Whether she wants it up: `rain` (0 to 1, how hard) at least `rain.openAt`, or, with it up already
 * (`up`), still over `rain.closeBelow` (so a shower's edges don't flap it); never indoors.
 */
export function wantsUmbrella(
  rain: number,
  indoors: boolean,
  up: boolean,
  data: GameData,
): boolean {
  if (indoors) return false;
  const { openAt, closeBelow } = data.umbrella.rain;
  return rain >= (up ? closeBelow : openAt) && rain > 0;
}

/**
 * Whether her mirror has her umbrella up (Brandon, Dec 17: "Lara pull the umbrella out and hold it
 * while an umbrella type is selected"): the last thing she picked there was an umbrella design
 * (`lastPick`, null once she's picked nothing, or left), and she's still at her mirror. A path of
 * its own, not a loosening of `wantsUmbrella`'s rule: in the rain, indoors, she still keeps it
 * shut. Picking a shirt or hair, or leaving the mirror, puts it away. Switching which kind of
 * drawers shows (shirts or umbrellas) isn't a pick.
 */
export function heldAtMirror(lastPick: OutfitChoice['kind'] | null, atMirror: boolean): boolean {
  return atMirror && lastPick === 'umbrella';
}

/** Opening or shutting `dtS` on (clamped as the game's is): `share` moves toward 1 or 0. */
export function stepUmbrella(share: number, want: boolean, dtS: number, data: GameData): number {
  const dt = Math.min(Math.max(dtS, 0), data.timing.maxStepS);
  const { openS, closeS } = data.umbrella.open;
  return want ? Math.min(1, share + dt / openS) : Math.max(0, share - dt / closeS);
}

/**
 * How it's drawn at `share` of the way open (written into `out`, so no frame allocates): her arm
 * comes up over the first `armEnd` of it, the canopy springs open from `popStart` with a little
 * overshoot (and, shutting, folds smoothly, with none), and it appears in her hand in its first
 * tenth.
 */
export function umbrellaFrame(
  share: number,
  closing: boolean,
  data: GameData,
  out: UmbrellaFrame,
): UmbrellaFrame {
  const { armEnd, popStart, overshoot } = data.umbrella.open;
  out.arm = smooth(share / Math.max(armEnd, 1e-6));
  const t = Math.min(1, Math.max(0, (share - popStart) / Math.max(1 - popStart, 1e-6)));
  // Springing open: an ease-out-back curve, which goes a little past 1 and settles on it.
  const c1 = overshoot;
  const spring = 1 + (c1 + 1) * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  out.canopy = t <= 0 ? 0 : closing ? smooth(t) : spring;
  out.scale = smooth(share / 0.1);
  return out;
}

/**
 * Her closet with these umbrella designs put in it (a test and try-on link's: `all` is every design
 * in the wardrobe, as the holidays will hand them over). Names the wardrobe hasn't got are left out
 * (and listed in `unknown`); one she has already isn't put in twice.
 */
export function grantUmbrellas(
  closet: Closet,
  names: readonly string[],
  data: GameData,
): { closet: Closet; unknown: string[] } {
  const designs = Object.keys(data.wardrobe.umbrellas);
  const unknown: string[] = [];
  const umbrellas = [...closet.umbrellas];
  for (const name of names.flatMap((entry) => (entry === 'all' ? designs : [entry]))) {
    if (!designs.includes(name)) unknown.push(name);
    else if (!umbrellas.includes(name)) umbrellas.push(name);
  }
  return { closet: { ...closet, umbrellas }, unknown };
}
