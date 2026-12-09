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

/**
 * Whether water landing here goes in the trough: inside its walls, `margin` m in from its outside
 * edges (by default `water.inside`, past the walls' thickness).
 */
export function inTrough(p: Point, data: GameData, margin = data.water.inside): boolean {
  const [x, z] = troughLocal(p, data);
  const [length, , width] = data.ranch.spots.trough.size;
  return Math.abs(x) <= length / 2 - margin && Math.abs(z) <= width / 2 - margin;
}

/**
 * The nearest point to `p` that's in the trough (`p` itself if it already is), a millimetre clear
 * of the edge, so turning it into and out of the trough's frame can't round it back out.
 */
export function intoTrough(p: Point, data: GameData): Point {
  const [x, z] = troughLocal(p, data);
  const [length, , width] = data.ranch.spots.trough.size;
  const inside = data.water.inside + 0.001;
  const clamp = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
  return troughPoint(clamp(x, length / 2 - inside), clamp(z, width / 2 - inside), data);
}

/**
 * Where unicorns stand to drink, two side by side (Brandon, Dec 8): behind the trough (away from
 * where Lara stands), just clear of it, `drink.spread` m either way along it from its middle, so
 * each head reaches over the water; each faces the trough straight on.
 */
export function drinkSpots(data: GameData): { at: Point; face: Point }[] {
  const width = data.ranch.spots.trough.size[2];
  const back = width / 2 + data.walk.unicorn.radius + data.water.drink.gap;
  const { spread } = data.water.drink;
  return [-spread, spread].map((x) => ({
    at: troughPoint(x, -back, data),
    face: troughPoint(x, 0, data),
  }));
}
