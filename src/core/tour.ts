// The title's tour (queue 30, Brandon, Dec 11: "I'd love it to show the live ranch, maybe panning
// over the different buildings and outside screens like ranch and orchard and then inside the barn
// her house and the school"): a slow loop of camera moves behind the logo, one per stop, fading
// through the sky's colour from one place to the next. Pure: where the camera is at a time into
// the loop. It never touches the game (the view draws it; the state stands still).

import type { tourPlaces } from '../data/schema';

/** Where a tour stop is: out on the ranch, or inside one of the buildings. */
export type TourPlace = (typeof tourPlaces)[number];

type Vec3 = readonly [number, number, number];

/** A camera: where it is and what it looks at (m: the world's, or the room's own frame inside). */
export interface Shot {
  eye: Vec3;
  look: Vec3;
}

export interface TourStop {
  /** A name, for tests and logs. */
  id: string;
  place: TourPlace;
  /** How long the camera takes from `from` to `to` (s). */
  holdS: number;
  from: Shot;
  to: Shot;
}

/** Where the tour is now. */
export interface TourFrame {
  /** Which stop, by its index in the list. */
  index: number;
  stop: TourStop;
  /** The camera now. */
  shot: Shot;
  /** How far the screen's faded to the sky's colour (0 clear, 1 all sky), going between places. */
  fade: number;
}

/** The whole loop's length (s). */
export function tourLengthS(stops: readonly TourStop[]): number {
  return stops.reduce((sum, stop) => sum + stop.holdS, 0);
}

/** Whether a stop carries straight on from the one before (same place, ending where it starts). */
function joins(before: TourStop, after: TourStop): boolean {
  const same = (a: Vec3, b: Vec3): boolean => a.every((v, i) => Math.abs(v - (b[i] ?? 0)) < 1e-6);
  return (
    before.place === after.place &&
    same(before.to.eye, after.from.eye) &&
    same(before.to.look, after.from.look)
  );
}

/**
 * The tour at `tS` s in (it loops). Each stop moves its camera from `from` to `to`, easing in and
 * out; between two stops that don't join up, the screen fades to the sky's colour over `fadeS`
 * each side and cuts at the darkest. The very first frame isn't faded (the world fades in under
 * the logo on its own).
 */
export function tourAt(stops: readonly TourStop[], fadeS: number, tS: number): TourFrame {
  const length = tourLengthS(stops);
  const first = stops[0];
  if (!first || length <= 0) throw new Error('A tour needs at least one stop');
  const t = ((tS % length) + length) % length;
  let start = 0;
  let index = 0;
  for (; index < stops.length - 1; index++) {
    const hold = stops[index]?.holdS ?? 0;
    if (t < start + hold) break;
    start += hold;
  }
  const stop = stops[index] ?? first;
  const local = t - start;
  const along = Math.min(1, Math.max(0, local / stop.holdS));
  const eased = along * along * (3 - 2 * along);
  const mix = (a: Vec3, b: Vec3): [number, number, number] => [
    a[0] + (b[0] - a[0]) * eased,
    a[1] + (b[1] - a[1]) * eased,
    a[2] + (b[2] - a[2]) * eased,
  ];
  const shot = { eye: mix(stop.from.eye, stop.to.eye), look: mix(stop.from.look, stop.to.look) };
  const before = stops[(index - 1 + stops.length) % stops.length] ?? stop;
  const after = stops[(index + 1) % stops.length] ?? stop;
  const half = Math.max(fadeS, 1e-6);
  const fadeIn = tS < length || stops.length === 1 ? index > 0 : true;
  const inFade = fadeIn && !joins(before, stop) ? Math.max(0, 1 - local / half) : 0;
  const outFade = !joins(stop, after) ? Math.max(0, 1 - (stop.holdS - local) / half) : 0;
  return { index, stop, shot, fade: Math.min(1, Math.max(inFade, outFade)) };
}
