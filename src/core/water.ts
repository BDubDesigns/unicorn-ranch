import type { GameData } from '../data';
import type { Point } from './walk';

/**
 * A point in the trough's own frame (m: x along it toward the valve, z out its front, where Lara
 * stands), on the ranch. Turned as three.js turns things by the trough's yaw.
 */
export function troughPoint(x: number, z: number, data: GameData): Point {
  const { at, yaw } = data.ranch.spots.trough;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [at[0] + x * c + z * s, at[1] - x * s + z * c];
}

/** A point on the ranch in the trough's own frame. */
export function troughLocal(p: Point, data: GameData): Point {
  const { at, yaw } = data.ranch.spots.trough;
  const dx = p[0] - at[0];
  const dz = p[1] - at[1];
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}

/** Whether water landing here goes in the trough (inside its walls, less a margin). */
export function inTrough(p: Point, data: GameData): boolean {
  const [x, z] = troughLocal(p, data);
  const [length, , width] = data.ranch.spots.trough.size;
  const { inside } = data.water;
  return Math.abs(x) <= length / 2 - inside && Math.abs(z) <= width / 2 - inside;
}

/**
 * Where a unicorn stands to drink: behind the trough (away from where Lara stands), just clear of
 * it, so its head reaches over the water; it faces the trough's middle.
 */
export function drinkSpot(data: GameData): { at: Point; face: Point } {
  const width = data.ranch.spots.trough.size[2];
  const back = width / 2 + data.walk.unicorn.radius + data.water.drink.gap;
  return { at: troughPoint(0, -back, data), face: data.ranch.spots.trough.at };
}
