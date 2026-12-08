import type { GameData } from '../data';
import { fits } from './care';
import type { Point } from './walk';

/**
 * Where a unicorn that wants her goes to stand: `attention.near` from her, on its own side of her
 * (so it walks straight over, not round her), facing her; if that's inside something, turning
 * round her in steps to the first place it fits. Null if nowhere does (it stays where it is).
 */
export function nearHer(
  from: Point,
  her: Point,
  data: GameData,
): { at: Point; face: Point } | null {
  const { near } = data.attention;
  const first = Math.atan2(from[0] - her[0], from[1] - her[1]);
  for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const heading = first + (turn * Math.PI) / 4;
    const at: Point = [her[0] + Math.sin(heading) * near, her[1] + Math.cos(heading) * near];
    if (fits(at, data.walk.unicorn.radius, data)) return { at, face: her };
  }
  return null;
}

/** Whether a unicorn here is close enough to her to stand and wait (no need to follow her). */
export function withHer(at: Point, her: Point, data: GameData): boolean {
  return Math.hypot(at[0] - her[0], at[1] - her[1]) <= data.attention.far;
}
