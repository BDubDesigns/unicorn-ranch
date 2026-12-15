import { describe, expect, it } from 'vitest';
import {
  aimOff,
  aimShare,
  aimTools,
  defaultSettings,
  fromSettings,
  landingPx,
  stepAim,
  stepVolume,
  toSettings,
} from '../src/core/settings';
import { loadGameData, rawGameData } from '../src/data';

const data = loadGameData();
const { share, most } = data.settings.aim;
/** The default settings with this aim. */
const aimed = (aim: number) => ({ ...defaultSettings(), aim });

describe('where every tool lands (queue 43)', () => {
  it('is one shared distance in the data: 10% of the screen by default, about 20% at most', () => {
    expect(share).toBe(0.1);
    expect(share * most).toBeCloseTo(0.2);
  });

  // Each tool that lands above her finger, at off, the default and the far right, on an upright
  // phone (640 px tall) and one on its side (320).
  for (const tool of aimTools) {
    describe(tool, () => {
      for (const height of [640, 320]) {
        it(`lands under her finger with the aim off (${String(height)} px)`, () => {
          expect(landingPx(tool, height, aimed(0), data)).toBe(0);
        });
        it(`lands 10% of the screen above it by default (${String(height)} px)`, () => {
          expect(landingPx(tool, height, defaultSettings(), data)).toBeCloseTo(height * 0.1);
        });
        it(`lands about 20% above it at the slider's far right (${String(height)} px)`, () => {
          expect(landingPx(tool, height, aimed(most), data)).toBeCloseTo(height * 0.2);
        });
      }
    });
  }

  it('no tool keeps a distance of its own in the data any more', () => {
    const raw = rawGameData as unknown as {
      scene: { treat: object; plot: { shovel: object } };
      camera: { hay: { fork: object }; hand: object };
      greenhouse: { seed: object; can: object };
    };
    expect(raw.scene.treat).not.toHaveProperty('aboveUp');
    expect(raw.scene.plot.shovel).not.toHaveProperty('aimUp');
    expect(raw.camera.hay.fork).not.toHaveProperty('aimUp');
    expect(raw.camera.hand).not.toHaveProperty('aimUp');
    expect(raw.camera.hand).not.toHaveProperty('liftPx');
    expect(raw.greenhouse.seed).not.toHaveProperty('aboveUp');
    expect(raw.greenhouse.can).not.toHaveProperty('aboveUp');
  });
});

describe('the aim setting', () => {
  it('defaults to the shared distance, and 0 is off', () => {
    expect(defaultSettings().aim).toBe(1);
    expect(aimOff(defaultSettings())).toBe(false);
    expect(aimOff(aimed(0))).toBe(true);
    expect(aimShare(aimed(0.5), data)).toBeCloseTo(0.05);
  });

  it("snaps to the slider's steps and stays within it", () => {
    expect(stepAim(0.34, data)).toBe(0.3);
    expect(stepAim(-1, data)).toBe(0);
    expect(stepAim(9, data)).toBe(most);
    expect(stepAim(Number.NaN, data)).toBe(1);
  });
});

describe('the kept settings', () => {
  it('a fresh device has the defaults', () => {
    expect(fromSettings(null, data)).toEqual({ settings: defaultSettings(), problems: [] });
  });

  it('read back as kept', () => {
    const kept = toSettings(aimed(0));
    expect(fromSettings(kept, data).settings.aim).toBe(0);
    expect(fromSettings(toSettings(aimed(1.5)), data).settings.aim).toBe(1.5);
    const quiet = { ...defaultSettings(), music: 0.3, sounds: 0, voices: 0.75 };
    expect(fromSettings(toSettings(quiet), data).settings).toEqual(quiet);
  });

  it('one that does not fit falls back to its default, and is named', () => {
    expect(fromSettings('{"aim": 7}', data)).toEqual({
      settings: defaultSettings(),
      problems: ['aim'],
    });
    expect(fromSettings('{"aim": "far"}', data).problems).toEqual(['aim']);
    expect(fromSettings('nope', data)).toEqual({
      settings: defaultSettings(),
      problems: ['not JSON'],
    });
    expect(fromSettings('[1]', data).problems).toEqual(['not an object']);
  });

  it("a device kept before the volumes (queue 43's) gets them at full, its aim kept", () => {
    expect(fromSettings('{"aim": 0}', data)).toEqual({ settings: aimed(0), problems: [] });
  });

  it('a volume that does not fit falls back to full on its own; the others stay', () => {
    expect(fromSettings('{"aim": 2, "music": 3, "sounds": 0.5, "voices": "loud"}', data)).toEqual({
      settings: { aim: 2, music: 1, sounds: 0.5, voices: 1 },
      problems: ['music', 'voices'],
    });
  });

  it('a volume snaps to its steps, within 0 and 1', () => {
    expect(stepVolume(0.52, data)).toBe(0.5);
    expect(stepVolume(-0.2, data)).toBe(0);
    expect(stepVolume(1.4, data)).toBe(1);
  });

  it('kept apart from the save, under their own key', () => {
    expect(data.settings.key).not.toBe(data.save.key);
  });
});
