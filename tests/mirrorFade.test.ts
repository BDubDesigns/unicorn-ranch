import { describe, expect, it } from 'vitest';
import { fadePhase, stepMirrorFade } from '../src/core/mirrorFade';
import { GameDataError, loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const { opacity, outS, inS } = data.home.fade;

/** The level after `s` s of steps of `dtS`, from `level`. */
function run(level: number, held: boolean, s: number, dtS = 1 / 60): number {
  let now = level;
  for (let t = 0; t < s - 1e-9; t += dtS) now = stepMirrorFade(now, held, dtS, data);
  return now;
}

describe("her mirror's rows fade while she shows off a pick", () => {
  it('dims to the data’s opacity over its out time, and no further', () => {
    expect(run(1, true, outS / 2)).toBeCloseTo((1 + opacity) / 2, 1);
    expect(run(1, true, outS + 0.1)).toBe(opacity);
    expect(run(opacity, true, 5)).toBe(opacity);
    // Dim, not hidden.
    expect(opacity).toBeGreaterThan(0);
  });

  it('comes back over its (slower) in time, and no further', () => {
    expect(inS).toBeGreaterThan(outS);
    expect(run(opacity, false, inS / 2)).toBeCloseTo((1 + opacity) / 2, 1);
    expect(run(opacity, false, inS + 0.1)).toBe(1);
    expect(run(1, false, 5)).toBe(1);
  });

  it('turns round part way: a new pick mid fade-in dims again from where it is', () => {
    const half = run(opacity, false, inS / 2);
    const lower = stepMirrorFade(half, true, 0.05, data);
    expect(lower).toBeLessThan(half);
    expect(lower).toBeGreaterThan(opacity);
  });

  it('names where the fade is, for the test hook', () => {
    expect(fadePhase(1, false, data)).toBe('solid');
    expect(fadePhase(0.5, true, data)).toBe('out');
    expect(fadePhase(opacity, true, data)).toBe('faded');
    expect(fadePhase(0.5, false, data)).toBe('in');
  });

  it('is checked at startup: dim but never hidden, with times that take time', () => {
    const withFade = (fade: Partial<typeof rawGameData.home.fade>): typeof rawGameData => ({
      ...rawGameData,
      home: { ...rawGameData.home, fade: { ...rawGameData.home.fade, ...fade } },
    });
    expect(() => parseGameData(withFade({ opacity: 0 }))).toThrow(GameDataError);
    expect(() => parseGameData(withFade({ opacity: 1.2 }))).toThrow(/home\.fade\.opacity/);
    expect(() => parseGameData(withFade({ outS: 0 }))).toThrow(/home\.fade\.outS/);
    expect(() => parseGameData(withFade({ inS: -1 }))).toThrow(/home\.fade\.inS/);
  });
});
