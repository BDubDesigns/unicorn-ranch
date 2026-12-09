import type { GameData } from '../data';
import { obstacles, onGround, type Obstacle, type Point } from './walk';

/** Where a unicorn is and which way it faces (yaw; 0 faces +z). */
export interface Pose {
  at: Point;
  heading: number;
}

/** A point in a unicorn's own frame (x to its side, z toward its head), on the ranch. */
export function inFrame(pose: Pose, x: number, z: number): Point {
  const c = Math.cos(pose.heading);
  const s = Math.sin(pose.heading);
  return [pose.at[0] + x * c + z * s, pose.at[1] - x * s + z * c];
}

/** Which side of a unicorn a point is on: 1 its left (+x in its frame), -1 its right. */
export function sideOf(pose: Pose, p: Point): 1 | -1 {
  const x =
    (p[0] - pose.at[0]) * Math.cos(pose.heading) - (p[1] - pose.at[1]) * Math.sin(pose.heading);
  return x >= 0 ? 1 : -1;
}

/** The two places Lara can stand to care for a unicorn: at its shoulder, one each side. */
export function petSpots(pose: Pose, data: GameData): [Point, Point] {
  const { side, forward } = data.care.spots;
  return [inFrame(pose, side, forward), inFrame(pose, -side, forward)];
}

/** The point on a unicorn's neck she faces while caring for it. */
export function neckOf(pose: Pose, data: GameData): Point {
  return inFrame(pose, 0, data.care.spots.neck);
}

/**
 * Whether someone this wide fits here: on the ground and clear of every footprint (and of these
 * `others`: other unicorns' bodies, say).
 */
export function fits(
  p: Point,
  radius: number,
  data: GameData,
  others: readonly Obstacle[] = [],
): boolean {
  if (!onGround(p, data, radius)) return false;
  return [...others, ...obstacles(data)].every((o) => {
    const dx = p[0] - o.at[0];
    const dz = p[1] - o.at[1];
    const c = Math.cos(o.yaw);
    const s = Math.sin(o.yaw);
    const x = dx * c - dz * s;
    const z = dx * s + dz * c;
    return Math.abs(x) >= o.half[0] + radius || Math.abs(z) >= o.half[1] + radius;
  });
}

/** A unicorn's body on the ground, as something to walk round. */
export function bodyOf(pose: Pose, data: GameData): Obstacle {
  const { half, forward } = data.care.body;
  return { spot: null, at: inFrame(pose, 0, forward), yaw: pose.heading, half };
}

/**
 * The spot she'll care for it from: of the two at its shoulders that she fits in (clear of the
 * `others`' bodies too: another unicorn standing beside it), the one nearer her (`from`), so she
 * never walks round it to the far side. Null if neither fits.
 */
export function freeSpot(
  pose: Pose,
  data: GameData,
  from: Point,
  others: readonly Obstacle[] = [],
): Point | null {
  const radius = data.walk.hero.radius;
  const away = (p: Point): number => Math.hypot(p[0] - from[0], p[1] - from[1]);
  const free = petSpots(pose, data).filter((p) => fits(p, radius, data, others));
  free.sort((a, b) => away(a) - away(b));
  return free[0] ?? null;
}

/**
 * Where a unicorn hemmed in on both sides steps out to, to meet her: `come.distance` away, toward
 * her if it can, otherwise turning further round in steps, to the first place it fits with a pet
 * spot free beside it. It faces the way it walked. Null if nowhere will do.
 */
export function comeOut(
  pose: Pose,
  toward: Point,
  data: GameData,
  others: readonly Obstacle[] = [],
): Pose | null {
  const { distance } = data.care.come;
  const first = Math.atan2(toward[0] - pose.at[0], toward[1] - pose.at[1]);
  for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const heading = first + (turn * Math.PI) / 4;
    const at: Point = [
      pose.at[0] + Math.sin(heading) * distance,
      pose.at[1] + Math.cos(heading) * distance,
    ];
    const there = { at, heading };
    const room = fits(at, data.walk.unicorn.radius, data, others);
    if (room && freeSpot(there, data, toward, others)) return there;
  }
  return null;
}
