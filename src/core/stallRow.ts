import { stallX, type GameData } from '../data';

/**
 * Looking along the barn's stall row (queue 10; Brandon, Dec 10, after his first look: "the only
 * way to get to the last unicorn in a cramped stall is to keep tapping the farthest left unicorn
 * and nudging the screen just enough to see the next one"). She swipes the row; let go, the view
 * settles on a stop: back at the mirror (as she came in), or a stall in its middle. Arrows at the
 * edges show while there's more row that way, and a tap on one moves a stop along.
 *
 * The view's place along the row is its `pan`: how far (m) it has slid left from where it looks
 * as she comes in (0, the mirror end; more negative, farther along the row into the lean-to).
 * `half` is half the width (m) the view shows across the stall row, from the camera (a phone held
 * upright shows less of it than one on its side): the view measures it and hands it in.
 */

/** How close (m) two places along the row are to count as the same. */
const near = 1e-3;

/** Where the middle of the view is along the row (x, m in the room) with the view at `pan`. */
export function rowMiddle(pan: number, data: GameData): number {
  return data.stable.camera.inside.look[0] + pan;
}

/**
 * How far the view can slide along the row with `built` stalls: from the mirror end (0) to the
 * last stall in the middle, but never past the lean-to's far wall. None at all (both 0) when the
 * whole row fits on the screen as it is.
 */
export function panRange(
  built: number,
  half: number,
  data: GameData,
): { min: number; max: number } {
  const { stalls, size, wing } = data.stable;
  const home = rowMiddle(0, data);
  const last = stallX(stalls, Math.max(0, built - 1));
  if (built <= 0 || last - stalls.apart / 2 >= home - half - near) return { min: 0, max: 0 };
  const far = -size[0] / 2 - wing;
  return { min: Math.min(0, Math.max(last, far + half) - home), max: 0 };
}

/**
 * Where the view can settle, from the mirror end along the row: back at the mirror (0), then each
 * stall not already whole on the screen there in the middle of the view, as far as it can slide (a
 * stop the far wall would push nearly onto the last one gives way to it).
 */
export function rowStops(built: number, half: number, data: GameData): number[] {
  const range = panRange(built, half, data);
  if (range.min === range.max) return [0];
  const { stalls } = data.stable;
  const home = rowMiddle(0, data);
  const stops = [0];
  for (let i = 0; i < built; i++) {
    const x = stallX(stalls, i);
    // One already whole on the screen at the mirror end is no place to go.
    if (x - stalls.apart / 2 >= home - half) continue;
    const pan = x - home;
    if (pan > range.min + stalls.apart / 2) stops.push(pan);
  }
  stops.push(range.min);
  return stops;
}

/**
 * Where the view settles once she lets go of a swipe at `pan`, going `speed` (m/s along the row,
 * negative toward the far end): it carries on `flickS` of that speed, then (with `snap`) settles
 * on the nearest stop, or (without) stops there. Never past either end.
 */
export function settleRow(
  pan: number,
  speed: number,
  built: number,
  half: number,
  data: GameData,
): number {
  const { snap, flickS } = data.stable.camera.pan;
  const range = panRange(built, half, data);
  const thrown = Math.min(range.max, Math.max(range.min, pan + speed * flickS));
  if (!snap) return thrown;
  let best = 0;
  for (const stop of rowStops(built, half, data)) {
    if (Math.abs(stop - thrown) < Math.abs(best - thrown)) best = stop;
  }
  return best;
}

/** Where a tap on an arrow takes the view from `pan`: the next stop that way (or nowhere new). */
export function nextStop(
  pan: number,
  way: 'left' | 'right',
  built: number,
  half: number,
  data: GameData,
): number {
  const stops = rowStops(built, half, data);
  // Left is on along the row (a more negative pan); right is back toward the mirror.
  const ahead =
    way === 'left' ? stops.filter((s) => s < pan - near) : stops.filter((s) => s > pan + near);
  if (ahead.length === 0) return pan;
  return way === 'left' ? Math.max(...ahead) : Math.min(...ahead);
}

/** Which arrows show with the view at `pan`: one each way there's more row to slide to. */
export function rowArrows(
  pan: number,
  built: number,
  half: number,
  data: GameData,
): { left: boolean; right: boolean } {
  const range = panRange(built, half, data);
  return { left: pan > range.min + near, right: pan < range.max - near };
}

/** Where the view slides to put a stall (its index) in its middle, as near as it can. */
export function panToStall(index: number, built: number, half: number, data: GameData): number {
  const range = panRange(built, half, data);
  const pan = stallX(data.stable.stalls, index) - rowMiddle(0, data);
  return Math.min(range.max, Math.max(range.min, pan));
}
