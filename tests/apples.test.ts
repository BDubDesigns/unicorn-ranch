import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/data';
import { appleMiddle, appleSpots, canopyPuffs } from '../src/view/canopy';
import { ripeLook } from '../src/view/ripen';

const data = loadGameData();
const { canopy } = data.ranch.spots.tree;
const { tree } = data.scene;
const { ripen, grow, apple } = tree;
const n = data.orchard.harvest;

function hsl(colour: number): { h: number; s: number; l: number } {
  const out = { h: 0, s: 0, l: 0 };
  return new THREE.Color(colour).getHSL(out, THREE.SRGBColorSpace);
}

describe('a ripening apple', () => {
  it('grows from small and pale to full size in its own colour, for any apple', () => {
    for (const { colour: key } of Object.values(data.apples)) {
      const colour = data.palette[key] ?? 0;
      const ripe = hsl(colour);
      const start = ripeLook(colour, 0, ripen);
      expect(start.scale).toBeCloseTo(ripen.size);
      // Pale, not white: the same hue and lightness, a third of the saturation.
      const pale = hsl(start.colour);
      expect(pale.h).toBeCloseTo(ripe.h, 1);
      expect(pale.l).toBeCloseTo(ripe.l, 1);
      expect(pale.s).toBeCloseTo(ripe.s * ripen.saturation, 1);
      expect(ripeLook(colour, 1, ripen)).toEqual({ colour, scale: 1 });
    }
  });

  it('ripens smoothly: a little bigger and more coloured every moment', () => {
    const colour = data.palette['appleRed'] ?? 0;
    let last = ripeLook(colour, 0, ripen);
    for (let share = 0.1; share <= 1; share += 0.1) {
      const now = ripeLook(colour, share, ripen);
      expect(now.scale).toBeGreaterThan(last.scale);
      expect(hsl(now.colour).s).toBeGreaterThanOrEqual(hsl(last.colour).s);
      last = now;
    }
  });
});

describe("the tree's apples", () => {
  const puffs = canopyPuffs(canopy);
  const middles = (harvest: number): THREE.Vector3[] =>
    appleSpots(canopy, n, harvest, tree).map((s) =>
      appleMiddle(s, apple, grow.sink, new THREE.Vector3()),
    );

  it('hang in the same places for a harvest, and somewhere new the next', () => {
    expect(middles(4)).toEqual(middles(4));
    expect(middles(5)).not.toEqual(middles(4));
  });

  it('hang on the front of its canopy, half their radius in the leaves, never overlapping', () => {
    for (let harvest = 0; harvest < 300; harvest++) {
      const spots = appleSpots(canopy, n, harvest, tree);
      expect(spots).toHaveLength(n);
      const centres = middles(harvest);
      for (const [i, centre] of centres.entries()) {
        // On the side facing her.
        expect(centre.z).toBeGreaterThan(0);
        // Its middle half its radius out of the leaves: out of every puff by at most that, and
        // touching the outermost.
        const out = Math.min(...puffs.map((p) => p.distanceToPoint(centre)));
        expect(out).toBeCloseTo((apple / 2) * (1 - grow.sink), 5);
        for (const other of centres.slice(i + 1))
          expect(centre.distanceTo(other)).toBeGreaterThanOrEqual(grow.apart);
      }
    }
  });
});
