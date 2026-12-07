import type { GameData } from '../data';
import { obstacles, type Point } from './walk';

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

/** The two places Lara can stand to pet a unicorn: at its shoulder, one each side. */
export function petSpots(pose: Pose, data: GameData): [Point, Point] {
  const { side, forward } = data.care.spots;
  return [inFrame(pose, side, forward), inFrame(pose, -side, forward)];
}

/** The point on a unicorn's neck she faces while petting. */
export function neckOf(pose: Pose, data: GameData): Point {
  return inFrame(pose, 0, data.care.spots.neck);
}

/** Whether someone this wide fits here: on the ranch and clear of every footprint. */
export function fits(p: Point, radius: number, data: GameData): boolean {
  if (Math.hypot(p[0], p[1]) > data.walk.bounds - radius) return false;
  return obstacles(data).every((o) => {
    const dx = p[0] - o.at[0];
    const dz = p[1] - o.at[1];
    const c = Math.cos(o.yaw);
    const s = Math.sin(o.yaw);
    const x = dx * c - dz * s;
    const z = dx * s + dz * c;
    return Math.abs(x) >= o.half[0] + radius || Math.abs(z) >= o.half[1] + radius;
  });
}

/**
 * The pet spot she'll use: of the two at its shoulders that she fits in, the one more toward
 * `care.spots.prefer` (the camera's side, so the unicorn never hides her). Null if neither fits.
 */
export function freeSpot(pose: Pose, data: GameData): Point | null {
  const radius = data.walk.hero.radius;
  const [px, pz] = data.care.spots.prefer;
  const toward = (p: Point): number => (p[0] - pose.at[0]) * px + (p[1] - pose.at[1]) * pz;
  const free = petSpots(pose, data).filter((p) => fits(p, radius, data));
  free.sort((a, b) => toward(b) - toward(a));
  return free[0] ?? null;
}

/**
 * Where a unicorn hemmed in on both sides steps out to, to meet her: `come.distance` away, toward
 * her if it can, otherwise turning further round in steps, to the first place it fits with a pet
 * spot free beside it. It faces the way it walked. Null if nowhere will do.
 */
export function comeOut(pose: Pose, toward: Point, data: GameData): Pose | null {
  const { distance } = data.care.come;
  const first = Math.atan2(toward[0] - pose.at[0], toward[1] - pose.at[1]);
  for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const heading = first + (turn * Math.PI) / 4;
    const at: Point = [
      pose.at[0] + Math.sin(heading) * distance,
      pose.at[1] + Math.cos(heading) * distance,
    ];
    const there = { at, heading };
    if (fits(at, data.walk.unicorn.radius, data) && freeSpot(there, data)) return there;
  }
  return null;
}
