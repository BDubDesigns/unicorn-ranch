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

/** Whether hay dropped here goes in the manger: inside its walls, `hay.inside` in from its edges. */
export function inManger(p: Point, data: GameData): boolean {
  const [x, z] = mangerLocal(p, data);
  const [length, , width] = data.ranch.spots.feed.size;
  const margin = data.hay.inside;
  return Math.abs(x) <= length / 2 - margin && Math.abs(z) <= width / 2 - margin;
}

/** Where the hay pile is, on the ranch (its middle). */
export function pilePoint(data: GameData): Point {
  return mangerPoint(data.ranch.spots.feed.pile.at, 0, data);
}

/**
 * Where a unicorn stands to eat: at the manger's far end from the pile, just clear of it, side on
 * to Lara (so it never stands between her and the hay), its head reaching in over the hay; it
 * faces the manger's middle. (Behind it, between it and the stable, is too tight to walk round to.)
 */
export function eatSpot(data: GameData): { at: Point; face: Point } {
  const length = data.ranch.spots.feed.size[0];
  const end = length / 2 + data.walk.unicorn.radius + data.hay.eat.gap;
  return { at: mangerPoint(-end, 0, data), face: data.ranch.spots.feed.at };
}
