import type { GameData } from '../data';
import { fits } from './care';
import type { Point } from './walk';

/**
 * Where a unicorn that wants her goes to stand: `attention.near` from her, on its own side of her
 * (so it walks straight over, not round her), facing her; if that's inside something, or where
 * another unicorn is or is going (`taken`), turning round her in steps to the first place it fits.
 * Null if nowhere does (it stays where it is).
 */
export function nearHer(
  from: Point,
  her: Point,
  data: GameData,
  taken: readonly Point[] = [],
): { at: Point; face: Point } | null {
  const apart = data.walk.unicorn.radius * 2;
  const { near } = data.attention;
  const first = Math.atan2(from[0] - her[0], from[1] - her[1]);
  for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const heading = first + (turn * Math.PI) / 4;
    const at: Point = [her[0] + Math.sin(heading) * near, her[1] + Math.cos(heading) * near];
    const free = taken.every((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) >= apart);
    if (free && fits(at, data.walk.unicorn.radius, data)) return { at, face: her };
  }
  return null;
}

/** Whether a unicorn here is close enough to her to stand and wait (no need to follow her). */
export function withHer(at: Point, her: Point, data: GameData): boolean {
  return Math.hypot(at[0] - her[0], at[1] - her[1]) <= data.attention.far;
}
