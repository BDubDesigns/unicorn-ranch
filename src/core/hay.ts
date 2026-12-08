import type { GameData } from '../data';
import type { Point } from './walk';

/**
 * A point in the manger's own frame (m: x along it, + to its right as Lara faces it, z out its
 * front, where she stands), on the ranch. Turned as three.js turns things by the manger's yaw.
 */
export function mangerPoint(x: number, z: number, data: GameData): Point {
  const { at, yaw } = data.ranch.spots.feed;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [at[0] + x * c + z * s, at[1] - x * s + z * c];
}

/** A point on the ranch in the manger's own frame. */
export function mangerLocal(p: Point, data: GameData): Point {
  const { at, yaw } = data.ranch.spots.feed;
  const dx = p[0] - at[0];
  const dz = p[1] - at[1];
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}

/**
 * How much of the footprint of a forkful over `p` (a square `scene.hay.forkful.size` across in the
 * manger's frame, its shadow's size) is over the manger's top, inside its rim (`feed.size`, where
 * the glow runs): 0 to 1.
 */
export function overManger(p: Point, data: GameData): number {
  const [x, z] = mangerLocal(p, data);
  const [length, , width] = data.ranch.spots.feed.size;
  const { size } = data.scene.hay.forkful;
  const over = (at: number, half: number): number =>
    Math.max(0, Math.min(at + size / 2, half) - Math.max(at - size / 2, -half)) / size;
  return over(x, length / 2) * over(z, width / 2);
}

/**
 * Where a forkful let go over `p` lands, or null when it misses the manger. It goes in once
 * `hay.catch` of its footprint is over the manger's top (Brandon's playtest: once its shadow
 * crosses the rim it counts, even with its middle still over the grass), and lands at the nearest
 * point to `p` where all of it is on the hay, at least `hay.inside` in from the manger's edges:
 * never on the rim or the grass.
 */
export function mangerLanding(p: Point, data: GameData): Point | null {
  if (overManger(p, data) < data.hay.catch) return null;
  const [x, z] = mangerLocal(p, data);
  const [hx, hz] = landingHalf(data);
  const clamp = (v: number, half: number): number => Math.min(half, Math.max(-half, v));
  return mangerPoint(clamp(x, hx), clamp(z, hz), data);
}

/** Whether a forkful let go over `p` goes in the manger (see mangerLanding). */
export function inManger(p: Point, data: GameData): boolean {
  return mangerLanding(p, data) !== null;
}

/**
 * How far from the manger's middle a forkful's middle can land, along it and across it (m): all of
 * it `hay.inside` in from the manger's edges.
 */
export function landingHalf(data: GameData): Point {
  const [length, , width] = data.ranch.spots.feed.size;
  const reach = data.hay.inside + data.scene.hay.forkful.size / 2;
  return [length / 2 - reach, width / 2 - reach];
}

/** Where the hay pile is, on the ranch (its middle). */
export function pilePoint(data: GameData): Point {
  return mangerPoint(data.ranch.spots.feed.pile.at, 0, data);
}

/** Whether a point is behind the manger, in the narrow way between it and the stable. */
export function behindManger(p: Point, data: GameData): boolean {
  const [x, z] = mangerLocal(p, data);
  const [length, , width] = data.ranch.spots.feed.size;
  const { pile } = data.ranch.spots.feed;
  return z < -width / 2 && x > -length / 2 && x < pile.at + pile.radius + data.walk.unicorn.radius;
}

/**
 * The way round the manger from one point to another: going in behind it or coming out from
 * behind, by its open end (`eat.back.way`) first; otherwise straight there.
 */
export function wayRoundManger(from: Point, to: Point, data: GameData): Point[] {
  if (behindManger(from, data) === behindManger(to, data)) return [];
  const [x, z] = data.hay.eat.back.way;
  return [mangerPoint(x, z, data)];
}

/**
 * Where unicorns stand to eat, one at each end (Brandon, Dec 8). The first at the manger's far end
 * from the pile, just clear of it, side on to Lara (so it never stands between her and the hay),
 * its head reaching in over the hay, facing the manger's middle. The second behind it at the pile's
 * end (`eat.back`), facing it straight on: in front is where she forks, and past the pile its head
 * wouldn't reach.
 */
export function eatSpots(data: GameData): { at: Point; face: Point }[] {
  const [length, , width] = data.ranch.spots.feed.size;
  const { radius } = data.walk.unicorn;
  const end = length / 2 + radius + data.hay.eat.gap;
  const { along, gap } = data.hay.eat.back;
  const back = width / 2 + radius + gap;
  return [
    { at: mangerPoint(-end, 0, data), face: data.ranch.spots.feed.at },
    { at: mangerPoint(along, -back, data), face: mangerPoint(along, 0, data) },
  ];
}
