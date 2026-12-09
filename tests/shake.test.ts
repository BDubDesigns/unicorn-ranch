import { describe, expect, it } from 'vitest';
import { shakeMove, shakeStart, type Shake } from '../src/core/shake';
import type { Point } from '../src/core/walk';
import { loadGameData } from '../src/data';

const data = loadGameData();
const { travel, speed, wobble, gapS } = data.orchard.shake;

/**
 * A finger moving through these points (shares of the screen), one every `stepS`: how many good
 * shakes it makes.
 */
function shakes(points: readonly Point[], stepS: number): number {
  const [first, ...rest] = points;
  if (!first) return 0;
  let shake: Shake = shakeStart(first, 0);
  let good = 0;
  for (const [i, at] of rest.entries()) {
    const moved = shakeMove(shake, at, (i + 1) * stepS, data.orchard.shake);
    shake = moved.shake;
    if (moved.good) good++;
  }
  return good;
}

/** Back and forth across the screen `strokes` times, `width` each way, in `steps` moves a stroke. */
function swipes(strokes: number, width: number, steps = 6, y = 0.5): Point[] {
  const points: Point[] = [[0.5 - width / 2, y]];
  for (let s = 0; s < strokes; s++) {
    for (let i = 1; i <= steps; i++) {
      const t = s % 2 === 0 ? i / steps : 1 - i / steps;
      points.push([0.5 - width / 2 + width * t, y]);
    }
  }
  return points;
}

describe('shaking the apple tree', () => {
  it('counts each turn back after a quick swipe across as a good shake', () => {
    // Four strokes, each a third of the screen in a fifth of a second: three turns.
    expect(shakes(swipes(4, 0.35), 0.03)).toBe(3);
  });

  it('counts a swipe up and down, or slantwise, as well as across', () => {
    const slant = swipes(3, 0.35).map(([x, y]): Point => [x, y + (x - 0.5)]);
    expect(shakes(slant, 0.03)).toBe(2);
  });

  it('needs the finger to turn back: one long swipe is no shake', () => {
    expect(shakes(swipes(1, 0.8), 0.03)).toBe(0);
  });

  it('does not count a little wiggle, too short to be a shake', () => {
    expect(shakes(swipes(6, travel * 0.6), 0.03)).toBe(0);
  });

  it('does not count a slow drag back and forth', () => {
    // Each stroke takes long enough to be slower than `speed`, with no pause past `gapS`.
    const width = travel * 1.5;
    const stepS = Math.min(gapS * 0.8, (width / speed) * 0.5);
    expect(shakes(swipes(4, width, 4), stepS)).toBe(0);
  });

  it('is not fooled by a wobble at the end of a stroke', () => {
    const wobbly: Point[] = [
      [0.2, 0.5],
      [0.4, 0.5],
      [0.6, 0.5],
      [0.6 - wobble / 2, 0.5],
      [0.62, 0.5],
    ];
    expect(shakes(wobbly, 0.03)).toBe(0);
    // The turn that follows counts once, from its far end.
    expect(shakes([...wobbly, [0.4, 0.5], [0.2, 0.5]], 0.03)).toBe(1);
  });

  it('starts over after the finger rests a while', () => {
    let shake = shakeStart([0.2, 0.5], 0);
    shake = shakeMove(shake, [0.6, 0.5], 0.1, data.orchard.shake).shake;
    // Still past `gapS`, then back: the stroke before the rest doesn't count.
    const after = shakeMove(shake, [0.3, 0.5], 0.1 + gapS * 2, data.orchard.shake);
    expect(after.good).toBe(false);
    expect(after.shake.from).toEqual([0.3, 0.5]);
  });
});
