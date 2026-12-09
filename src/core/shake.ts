/** A point on the screen, in shares of its shorter side (x across, y down). */
export type Point = readonly [number, number];

/**
 * What makes a good stroke: at least `travel` (shares of the screen's shorter side) at `speed` or
 * faster (those a second), a turn back of less than `wobble` being no turn; a finger still for
 * `gapS` starts over.
 */
export interface StrokeRules {
  travel: number;
  speed: number;
  wobble: number;
  gapS: number;
}

/**
 * Her finger shaking the apple tree, swiping back and forth across the screen: the stroke it's
 * making now (where it began and when, and the farthest it's gone from there and when), and when
 * it last moved. Points are on the screen, in shares of its shorter side (so a shake feels the same
 * on every phone); times in seconds.
 */
export interface Shake {
  from: Point;
  fromS: number;
  far: Point;
  farS: number;
  lastS: number;
}

/** A finger comes down at `at` at `tS`: its first stroke begins. */
export function shakeStart(at: Point, tS: number): Shake {
  return { from: at, fromS: tS, far: at, farS: tS, lastS: tS };
}

const apart = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * The finger moves to `at` at `tS`. Going on (farther from where the stroke began), the stroke
 * goes on; turning back, more than a wobble, ends it at its farthest point, and the next stroke
 * begins there, going back. A stroke that went at least `travel`, at `speed` or faster, ending in
 * a turn, is a good shake (`good`): that's what knocks an apple loose. A finger still for longer
 * than `gapS` starts over.
 */
export function shakeMove(
  shake: Shake,
  at: Point,
  tS: number,
  rules: StrokeRules,
): { shake: Shake; good: boolean } {
  const { travel, speed, wobble, gapS } = rules;
  if (tS - shake.lastS > gapS) return { shake: shakeStart(at, tS), good: false };
  const reach = apart(shake.far, shake.from);
  if (apart(at, shake.from) >= reach) {
    return { shake: { ...shake, far: at, farS: tS, lastS: tS }, good: false };
  }
  if (apart(at, shake.far) < wobble) return { shake: { ...shake, lastS: tS }, good: false };
  // Turned back: the stroke from where it began to its farthest is done.
  const tookS = Math.max(shake.farS - shake.fromS, 1e-3);
  const good = reach >= travel && reach / tookS >= speed;
  return { shake: { from: shake.far, fromS: shake.farS, far: at, farS: tS, lastS: tS }, good };
}

/**
 * Her finger digging, swiping down the screen: the highest it's been since its last dig (y, in
 * shares of the screen's shorter side, down is +), and when it last moved.
 */
export interface Dig {
  top: number;
  lastS: number;
}

/** A finger comes down at `at` at `tS`, ready to dig. */
export function digStart(at: Point, tS: number): Dig {
  return { top: at[1], lastS: tS };
}

/**
 * The finger moves to `at` at `tS`. Going down at least `travel` from the highest it's been since
 * the last dig is a dig (`good`), and the next one is measured from there; going back up just
 * raises where the next one starts. Any speed counts, and scrubbing up and down digs as well as
 * lifting the finger each time: there's no wrong way to dig. A finger still for longer than
 * `gapS` starts over.
 */
export function digMove(
  dig: Dig,
  at: Point,
  tS: number,
  rules: Pick<StrokeRules, 'travel' | 'gapS'>,
): { dig: Dig; good: boolean } {
  if (tS - dig.lastS > rules.gapS) return { dig: digStart(at, tS), good: false };
  const y = at[1];
  if (y - dig.top >= rules.travel) return { dig: { top: y, lastS: tS }, good: true };
  return { dig: { top: Math.min(dig.top, y), lastS: tS }, good: false };
}
