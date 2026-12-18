import { describe, expect, it } from 'vitest';
import { screenShape, verticalFov } from '../src/core/fit';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const { page, fit } = data.scene;

describe('the page on any screen', () => {
  it('is upright and full size on a phone held upright', () => {
    for (const [width, height] of [
      [360, 640],
      [412, 915],
      [390, 844],
    ] as const) {
      expect(screenShape(width, height, page)).toEqual({
        wide: false,
        unit: 1,
        grow: 1,
        phoneSideways: false,
      });
    }
  });

  it('shrinks together upright on a phone narrower than it was drawn for, or too short', () => {
    expect(screenShape(320, 640, page).unit).toBeCloseTo(320 / page.shortPx);
    expect(screenShape(360, 400, page).unit).toBeCloseTo(400 / page.tallPx);
  });

  it('is laid out sideways at full size on a phone on its side (Brandon, Dec 10)', () => {
    for (const [width, height] of [
      [640, 360],
      [844, 390],
      [568, 320],
    ] as const) {
      expect(screenShape(width, height, page)).toMatchObject({
        wide: true,
        unit: 1,
        phoneSideways: true,
      });
    }
  });

  it('is wide, full size and no phone on a tablet or a laptop', () => {
    for (const [width, height] of [
      [1024, 768],
      [1280, 800],
    ] as const) {
      expect(screenShape(width, height, page)).toMatchObject({
        wide: true,
        unit: 1,
        phoneSideways: false,
      });
    }
  });

  it('grows what asks to on a roomier wide screen, by its tighter side, never under 1 or over the most', () => {
    // The least screen the layouts are drawn for, and a phone held upright, don't grow.
    expect(screenShape(568, 320, page).grow).toBe(1);
    expect(screenShape(480, 300, page).grow).toBe(1);
    expect(screenShape(360, 640, page).grow).toBe(1);
    // A phone on its side: by its height (the width has more to spare).
    expect(screenShape(915, 412, page).grow).toBeCloseTo(412 / page.wide.shortPx);
    // A squarer screen runs out of width first.
    expect(screenShape(1024, 768, page).grow).toBeCloseTo(1024 / page.wide.longPx);
    // A huge one stops at the most.
    expect(screenShape(2000, 900, page).grow).toBe(page.wide.maxGrow);
  });

  it('shrinks sideways only under the least screen its layouts are drawn for', () => {
    expect(screenShape(640, 300, page).unit).toBeCloseTo(300 / page.wide.shortPx);
    expect(screenShape(480, 320, page).unit).toBeCloseTo(480 / page.wide.longPx);
  });
});

describe("the camera's fit", () => {
  const across = (fov: number, width: number, height: number): number =>
    (Math.atan(Math.tan((fov * Math.PI) / 360) * (width / height)) * 360) / Math.PI;

  it('shows its width on a phone held upright, as ever', () => {
    const fov = verticalFov(fit, 360, 640, page);
    expect(across(fov, 360, 640)).toBeCloseTo(fit.horizontalDeg);
    // A squarish upright one (the browser's bar showing) runs out of height first.
    expect(verticalFov(fit, 360, 560, page)).toBe(fit.verticalDeg);
  });

  it('fits a tablet or a laptop by its height, as ever', () => {
    expect(verticalFov(fit, 1280, 800, page)).toBe(fit.verticalDeg);
    expect(verticalFov(fit, 1024, 768, page)).toBe(fit.verticalDeg);
  });

  it('narrows on a phone on its side, so things are not drawn half the size', () => {
    const sideways = verticalFov(fit, 640, 360, page);
    expect(sideways).toBeLessThan(fit.verticalDeg);
    expect(sideways).toBeGreaterThanOrEqual(fit.sidewaysDeg);
    // Drawn at least three quarters as big as held upright (px for each metre, by the tangent).
    const px = (fov: number, height: number): number => height / Math.tan((fov * Math.PI) / 360);
    const upright = px(verticalFov(fit, 360, 640, page), 640);
    expect(px(sideways, 360) / upright).toBeGreaterThan(0.75);
    // By the old rule (its height alone) it was about half.
    expect(px(fit.verticalDeg, 360) / upright).toBeLessThan(0.65);
  });

  it('never narrows past as big as upright, however low sidewaysDeg is', () => {
    const fov = verticalFov({ ...fit, sidewaysDeg: 10 }, 640, 360, page);
    expect(fov).toBeCloseTo(fit.horizontalDeg);
  });

  it('eases back to its height as a wide screen gets taller', () => {
    const fovs = [360, 420, 480, 540, 600, 700].map((height) =>
      verticalFov(fit, height * 2, height, page),
    );
    for (const [i, fov] of fovs.entries()) {
      if (i > 0) expect(fov).toBeGreaterThanOrEqual(fovs[i - 1] ?? 0);
    }
    expect(fovs.at(-1)).toBe(fit.verticalDeg);
  });
});

describe('sideways data', () => {
  it('fails loudly when the names would not fit a phone on its side', () => {
    const card = { ...rawGameData.naming.card, columns: { upright: 4, sideways: 12 } };
    const bad = { ...rawGameData, naming: { ...rawGameData.naming, card } };
    expect(() => parseGameData(bad)).toThrow(/naming\.card\.columns\.sideways/);
  });

  it("fails loudly on a view's sideways fit wider than its fit on a tall screen", () => {
    const camera = { ...rawGameData.camera, sideways: { tree: { deg: 80 } } };
    expect(() => parseGameData({ ...rawGameData, camera })).toThrow(/camera\.sideways\.tree\.deg/);
  });

  it('ships with "turn me" off: sideways is played first (Brandon, Dec 10)', () => {
    expect(page.turnMe.on).toBe(false);
  });
});
