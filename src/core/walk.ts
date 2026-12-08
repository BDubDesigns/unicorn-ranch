import type { GameData, SpotName } from '../data';

/** A point on the ground: x, z (m). */
export type Point = readonly [number, number];

/**
 * Where someone is going: the point, the spot it belongs to (if any), what to face there, and which
 * unicorn to pet on arriving (its index), if any.
 */
export interface Goal {
  at: Point;
  spot: SpotName | null;
  face: Point | null;
  pet: number | null;
}

/** Someone walking on the ranch. `heading` is their yaw (radians; 0 faces +z, the camera). */
export interface Walker {
  at: Point;
  heading: number;
  goal: Goal | null;
  /** How long (s) they've made no headway toward their goal; past `stuckS` they give up. */
  stuckS: number;
  /**
   * Which way round they're going while something's in the way (1 or -1; 0 when the way is clear).
   * Kept until they're past it, so they don't turn back where the goal is dead ahead.
   */
  slide: number;
}

/**
 * A rectangle on the ground nobody walks through, turned by `yaw`: a spot's footprint, or (with no
 * spot) a unicorn's body.
 */
export interface Obstacle {
  spot: SpotName | null;
  at: Point;
  yaw: number;
  half: Point;
}

/** How long someone can be held up before they stop trying (s): long enough to slide the length of
 * the stable. */
const stuckS = 3;

const cache = new WeakMap<GameData, Obstacle[]>();

/** Every spot's footprint (the trough's runs on past its end to take in the valve's post). */
export function obstacles(data: GameData): Obstacle[] {
  let list = cache.get(data);
  if (list) return list;
  const { spots } = data.ranch;
  const box = (spot: 'stable' | 'house' | 'school' | 'trough' | 'tree', extra = 0): Obstacle => {
    const s = spots[spot];
    return { spot, at: s.at, yaw: s.yaw, half: [s.size[0] / 2 + extra, s.size[2] / 2] };
  };
  const field = spots.field;
  // The manger and its hay pile, one box round both (the pile's on its right, + along it).
  const manger = spots.feed;
  const from = -manger.size[0] / 2;
  const to = Math.max(manger.size[0] / 2, manger.pile.at + manger.pile.radius);
  const along = (from + to) / 2;
  const c = Math.cos(manger.yaw);
  const s = Math.sin(manger.yaw);
  const feed: Obstacle = {
    spot: 'feed',
    at: [manger.at[0] + along * c, manger.at[1] - along * s],
    yaw: manger.yaw,
    half: [(to - from) / 2, manger.size[2] / 2],
  };
  list = [
    box('stable'),
    box('house'),
    box('school'),
    box('trough', 0.5),
    feed,
    box('tree'),
    { spot: 'field', at: field.at, yaw: 0, half: [field.size[0] / 2, field.size[1] / 2] },
  ];
  cache.set(data, list);
  return list;
}

/** A point turned by `yaw` about y (as three.js turns things), from an obstacle's frame. */
function toWorld(o: Obstacle, x: number, z: number): Point {
  const c = Math.cos(o.yaw);
  const s = Math.sin(o.yaw);
  return [o.at[0] + x * c + z * s, o.at[1] - x * s + z * c];
}

/** A world point in an obstacle's own frame. */
function toLocal(o: Obstacle, p: Point): Point {
  const dx = p[0] - o.at[0];
  const dz = p[1] - o.at[1];
  const c = Math.cos(o.yaw);
  const s = Math.sin(o.yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}

/**
 * If a circle this wide at `p` overlaps the obstacle, where to put it so it just touches, and
 * which way is out (a unit vector); otherwise null.
 */
export function pushOut(o: Obstacle, p: Point, radius: number): { at: Point; out: Point } | null {
  const [x, z] = toLocal(o, p);
  const hx = o.half[0] + radius;
  const hz = o.half[1] + radius;
  if (Math.abs(x) >= hx || Math.abs(z) >= hz) return null;
  // Out the nearest side.
  const sideX = x >= 0 ? 1 : -1;
  const sideZ = z >= 0 ? 1 : -1;
  const local: Point = hx - Math.abs(x) < hz - Math.abs(z) ? [sideX * hx, z] : [x, sideZ * hz];
  const normal: Point = local[0] === x ? [0, sideZ] : [sideX, 0];
  const at = toWorld(o, local[0], local[1]);
  const tip = toWorld(o, normal[0], normal[1]);
  return { at, out: [tip[0] - o.at[0], tip[1] - o.at[1]] };
}

/** The spot whose footprint a point is in, if any. */
export function spotAt(p: Point, data: GameData): SpotName | null {
  return obstacles(data).find((o) => pushOut(o, p, 0) !== null)?.spot ?? null;
}

/** Where Lara stands to use a spot: `standGap` in front of it (the field's: outside its gate). */
export function standPoint(spot: SpotName, data: GameData): Point {
  const gap = data.walk.standGap;
  if (spot === 'field') {
    const { at, size } = data.ranch.spots.field;
    return [at[0], at[1] - size[1] / 2 - gap];
  }
  const s = data.ranch.spots[spot];
  const o: Obstacle = { spot, at: s.at, yaw: s.yaw, half: [0, 0] };
  return toWorld(o, 0, s.size[2] / 2 + gap);
}

/** A goal at a spot: stand in front of it, facing it. */
export function goToSpot(spot: SpotName, data: GameData): Goal {
  return { at: standPoint(spot, data), spot, face: data.ranch.spots[spot].at, pet: null };
}

/**
 * A goal from a tap on the grass: inside a spot's footprint counts as the spot itself (a forgiving
 * target for small fingers); otherwise the point, kept on the ranch and clear of everything.
 */
export function goToGround(p: Point, radius: number, data: GameData): Goal {
  const spot = spotAt(p, data);
  if (spot) return goToSpot(spot, data);
  let at = withinBounds(p, data);
  for (const o of obstacles(data)) at = pushOut(o, at, radius)?.at ?? at;
  return { at, spot: null, face: null, pet: null };
}

/**
 * A goal beside someone (a unicorn): just out of their way, on the near side, facing them, and
 * petting them on arrival if `pet` is their index.
 */
export function goToWalker(target: Walker, from: Point, gap: number, pet: number | null): Goal {
  const dx = from[0] - target.at[0];
  const dz = from[1] - target.at[1];
  const length = Math.hypot(dx, dz) || 1;
  return {
    at: [target.at[0] + (dx / length) * gap, target.at[1] + (dz / length) * gap],
    spot: null,
    face: target.at,
    pet,
  };
}

function withinBounds(p: Point, data: GameData): Point {
  const r = Math.hypot(p[0], p[1]);
  const max = data.walk.bounds;
  return r <= max ? p : [(p[0] / r) * max, (p[1] / r) * max];
}

/** Keeps a walker this wide out of every footprint (and these others) and on the ranch. */
function settle(p: Point, radius: number, data: GameData, others: readonly Obstacle[]): Point {
  let at = withinBounds(p, data);
  for (let pass = 0; pass < 2; pass++) {
    for (const o of [...others, ...obstacles(data)]) at = pushOut(o, at, radius)?.at ?? at;
  }
  return at;
}

/** The yaw that faces from one point toward another. */
export function headingTo(from: Point, to: Point): number {
  return Math.atan2(to[0] - from[0], to[1] - from[1]);
}

/**
 * Moves a walker toward their goal for one step: straight there, and where something's in the way,
 * sliding along its side (toward the goal) until the way is clear. On arrival they face what the
 * goal says and the goal clears; if they make no headway for a while, they give up. `others` are
 * in the way too (unicorns' bodies, for Lara).
 */
export function walkStep(
  w: Walker,
  speed: number,
  radius: number,
  dtS: number,
  data: GameData,
  others: readonly Obstacle[] = [],
): Walker {
  const { goal } = w;
  if (!goal) return w;
  const dx = goal.at[0] - w.at[0];
  const dz = goal.at[1] - w.at[1];
  const distance = Math.hypot(dx, dz);
  if (distance <= data.walk.arrive) {
    const heading = goal.face ? headingTo(w.at, goal.face) : w.heading;
    return { ...w, heading, goal: null, stuckS: 0, slide: 0 };
  }
  const stride = Math.min(speed * dtS, distance);
  const dir: Point = [dx / distance, dz / distance];
  let move: Point = dir;
  let slide = 0;
  const blocked = [...others, ...obstacles(data)]
    .map((o) => pushOut(o, [w.at[0] + dir[0] * stride, w.at[1] + dir[1] * stride], radius))
    .find((hit) => hit !== null);
  if (blocked) {
    // Along the side, the same way round as before; or, meeting it fresh, whichever way leads
    // toward the goal (one way round if it's dead ahead).
    const [nx, nz] = blocked.out;
    const along: Point = [-nz, nx];
    const toward = along[0] * dir[0] + along[1] * dir[1];
    slide = w.slide !== 0 ? w.slide : toward >= 0 ? 1 : -1;
    move = [along[0] * slide, along[1] * slide];
  }
  const at = settle([w.at[0] + move[0] * stride, w.at[1] + move[1] * stride], radius, data, others);
  const left = Math.hypot(goal.at[0] - at[0], goal.at[1] - at[1]);
  const stuck = left > distance - stride * 0.25 ? w.stuckS + dtS : 0;
  if (stuck > stuckS) return { ...w, at, goal: null, stuckS: 0, slide: 0 };
  const moved = Math.hypot(at[0] - w.at[0], at[1] - w.at[1]);
  const heading = moved > 1e-6 ? headingTo(w.at, at) : w.heading;
  return { at, heading, goal, stuckS: stuck, slide };
}
