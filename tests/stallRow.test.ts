import { describe, expect, it } from 'vitest';
import {
  nextStop,
  panRange,
  panToStall,
  rowArrows,
  rowMiddle,
  rowStops,
  settleRow,
} from '../src/core/stallRow';
import { loadGameData, stallX } from '../src/data';

const data = loadGameData();
const { stalls, camera, size, wing } = data.stable;
// Half the row the view shows: a phone held upright, and one on its side (wider).
const upright =
  (camera.inside.eye[2] - stalls.z) * Math.tan((data.scene.fit.horizontalDeg * Math.PI) / 360);
const sideways = upright * 2.2;
const most = stalls.most;
const far = -size[0] / 2 - wing;

/** The stall in the middle of the view at `pan`, whole on the screen (as the test hook says). */
function middleStall(pan: number, half: number, built: number): number | null {
  const middle = rowMiddle(pan, data);
  for (let i = 0; i < built; i++) {
    const x = stallX(stalls, i);
    const whole = x - stalls.apart / 2 >= middle - half && x + stalls.apart / 2 <= middle + half;
    if (whole && Math.abs(x - middle) < stalls.apart * 0.1) return i;
  }
  return null;
}

describe('the stall row', () => {
  it("doesn't slide at all while the whole row fits on the screen", () => {
    expect(panRange(1, upright, data)).toEqual({ min: 0, max: 0 });
    expect(rowStops(1, upright, data)).toEqual([0]);
    expect(rowArrows(0, 1, upright, data)).toEqual({ left: false, right: false });
  });

  it('slides from the mirror end to the last stall in the middle, never past the far wall', () => {
    const range = panRange(most, upright, data);
    expect(range.max).toBe(0);
    expect(rowMiddle(range.min, data)).toBeCloseTo(stallX(stalls, most - 1), 6);
    expect(rowMiddle(range.min, data) - upright).toBeGreaterThanOrEqual(far - 1e-6);
    // On its side the view's wider: it stops where the far wall meets the screen's edge.
    const wide = panRange(most, sideways, data);
    expect(rowMiddle(wide.min, data) - sideways).toBeGreaterThanOrEqual(far - 1e-6);
  });

  it('stops at the mirror end, then each stall in the middle, whole, out to the last', () => {
    const stops = rowStops(most, upright, data);
    expect(stops[0]).toBe(0);
    for (const stop of stops.slice(1)) expect(middleStall(stop, upright, most)).not.toBeNull();
    expect(middleStall(stops[stops.length - 1] ?? 0, upright, most)).toBe(most - 1);
    // In order along the row, each a good way on from the last.
    for (let i = 1; i < stops.length; i++) {
      expect((stops[i] ?? 0) - (stops[i - 1] ?? 0)).toBeLessThan(-stalls.apart / 2);
    }
  });

  it('settles a swipe on the nearest stop, carried on a little by a flick, and never past an end', () => {
    const stops = rowStops(most, upright, data);
    const two = stops[2] ?? NaN;
    expect(settleRow(two + 0.3, 0, most, upright, data)).toBeCloseTo(two, 6);
    expect(settleRow(two - 0.3, 0, most, upright, data)).toBeCloseTo(two, 6);
    // A flick on along the row (speed toward the far end) carries it to the next stop.
    const flick = -stalls.apart / camera.pan.flickS;
    expect(settleRow(two, flick, most, upright, data)).toBeCloseTo(stops[3] ?? NaN, 6);
    expect(settleRow(-100, 0, most, upright, data)).toBeCloseTo(stops[stops.length - 1] ?? NaN, 6);
    expect(settleRow(100, 0, most, upright, data)).toBe(0);
  });

  it('can be switched to stop where it is let go (no snap), still within the ends', () => {
    const loose = {
      ...data,
      stable: { ...data.stable, camera: { ...camera, pan: { ...camera.pan, snap: false } } },
    };
    expect(settleRow(-1.234, 0, most, upright, loose)).toBeCloseTo(-1.234, 6);
    expect(settleRow(-100, 0, most, upright, loose)).toBeCloseTo(
      panRange(most, upright, loose).min,
      6,
    );
  });

  it('shows an arrow each way there is more row, and a tap moves a stop', () => {
    const stops = rowStops(most, upright, data);
    expect(rowArrows(0, most, upright, data)).toEqual({ left: true, right: false });
    const end = stops[stops.length - 1] ?? NaN;
    expect(rowArrows(end, most, upright, data)).toEqual({ left: false, right: true });
    expect(rowArrows(stops[2] ?? NaN, most, upright, data)).toEqual({ left: true, right: true });
    // Left, one stop at a time to the end, and back.
    let pan = 0;
    const seen = [pan];
    while (rowArrows(pan, most, upright, data).left) {
      pan = nextStop(pan, 'left', most, upright, data);
      seen.push(pan);
    }
    expect(seen).toEqual(stops);
    expect(nextStop(end, 'left', most, upright, data)).toBe(end);
    expect(nextStop(end, 'right', most, upright, data)).toBeCloseTo(
      stops[stops.length - 2] ?? NaN,
      6,
    );
  });

  it('slides a tapped stall to the middle, as near as it can', () => {
    expect(middleStall(panToStall(3, most, upright, data), upright, most)).toBe(3);
    expect(panToStall(0, 1, upright, data)).toBe(0);
  });
});
