import { describe, expect, it } from 'vitest';
import {
  crateFill,
  crateHolds,
  crateRoom,
  crateSlot,
  crateSlots,
  cratesFootprint,
} from '../src/core/crates';
import { spotIn } from '../src/core/greenhouse';
import { pickApple, newGame, plotStand, type GameState } from '../src/core/state';
import { feedTreat, holdTreat } from '../src/core/treats';
import { toLocal } from '../src/core/route';
import { obstacles, onGround, pushOut, standPoint, type Point } from '../src/core/walk';
import { loadGameData, spotNames } from '../src/data';

// Crates for what she's picked (queue 47): a row at each apple tree's foot and one in the
// greenhouse, showing what she has now (each crate full before the next), solid, and never in her
// way.

const data = loadGameData();
const tree = data.ranch.spots.tree;
const treeCrates = tree.crates;
const roomCrates = data.greenhouse.crates;
const crops = Object.keys(data.crops);

describe('how they fill', () => {
  it('holds about six a crate, each full before the next, full past the last', () => {
    expect(crateHolds(treeCrates)).toBe(6);
    expect(crateFill(0, treeCrates)).toEqual([0, 0, 0]);
    expect(crateFill(4, treeCrates)).toEqual([4, 0, 0]);
    expect(crateFill(6, treeCrates)).toEqual([6, 0, 0]);
    expect(crateFill(7, treeCrates)).toEqual([6, 1, 0]);
    expect(crateFill(18, treeCrates)).toEqual([6, 6, 6]);
    expect(crateFill(40, treeCrates)).toEqual([6, 6, 6]);
  });

  it('shows the apples she has: picked in, fed out', () => {
    // Up at the tree with six ripe apples: she picks seven over two harvests' worth.
    let s: GameState = { ...newGame(data), basket: { red: 5 } };
    const shown = (state: GameState): number[] => crateFill(state.basket['red'] ?? 0, treeCrates);
    expect(shown(s)).toEqual([5, 0, 0]);
    s = { ...s, picking: true, tree: { ...s.tree, apples: 3, water: 1 } };
    s = pickApple(s, data);
    s = pickApple(s, data);
    expect(s.basket['red']).toBe(7);
    expect(shown(s)).toEqual([6, 1, 0]);
    // Fed one: it comes out of the crates.
    s = { ...s, picking: false, caring: 0 };
    const fed = feedTreat(holdTreat(s, 'red'), data);
    expect(fed.basket['red']).toBe(6);
    expect(shown(fed)).toEqual([6, 0, 0]);
    expect(shown(fed).reduce((a, b) => a + b, 0)).toBe(fed.basket['red']);
  });

  it('shows her crops in the greenhouse, carrots first, and a strawberry fed comes out', () => {
    let s: GameState = { ...newGame(data), basket: { carrot: 4, strawberry: 3 }, caring: 0 };
    expect(crateSlots(s.basket, crops, roomCrates)).toEqual([
      'carrot',
      'carrot',
      'carrot',
      'carrot',
      'strawberry',
      'strawberry',
      'strawberry',
    ]);
    s = feedTreat(holdTreat(s, 'strawberry'), data);
    expect(crateSlots(s.basket, crops, roomCrates).filter((c) => c === 'strawberry')).toHaveLength(
      2,
    );
    // Never more than there's room for, and nothing she hasn't got (apples stay at the trees).
    const lots = crateSlots({ carrot: 30, red: 5 }, crops, roomCrates);
    expect(lots).toHaveLength(crateRoom(roomCrates));
    expect(new Set(lots)).toEqual(new Set(['carrot']));
  });

  it('puts every place inside its crate', () => {
    for (const crates of [treeCrates, roomCrates]) {
      const box = cratesFootprint(crates, { at: [0, 0], yaw: 0 });
      for (let i = 0; i < crateRoom(crates); i++) {
        const [x, z] = toLocal(box, crateSlot(i, crates));
        expect(Math.abs(x)).toBeLessThan(box.half[0]);
        expect(Math.abs(z)).toBeLessThan(box.half[1]);
      }
    }
  });
});

describe('on the ranch, solid and out of her way', () => {
  const plots = data.ranch.plots.at;
  const rows = plots.map((at) => cratesFootprint(treeCrates, { at, yaw: tree.yaw }));

  it('stands at every tree and plot, solid', () => {
    for (const row of rows) {
      expect(obstacles(data).some((o) => o.at[0] === row.at[0] && o.at[1] === row.at[1])).toBe(
        true,
      );
      // Walking into a crate pushes her out.
      expect(pushOut({ spot: null, ...row }, row.at, data.walk.hero.radius)).not.toBeNull();
    }
  });

  it('sits inside its own plot, clear of its trunk and the other plots', () => {
    const [w, d] = data.ranch.plots.size;
    for (const [i, row] of rows.entries()) {
      for (const [x, z] of corners(row)) {
        const at = plots[i] ?? [0, 0];
        expect(Math.abs(x - at[0])).toBeLessThan(w / 2);
        expect(Math.abs(z - at[1])).toBeLessThan(d / 2);
      }
      const trunk: Box = {
        at: plots[i] ?? [0, 0],
        yaw: tree.yaw,
        half: [tree.size[0] / 2, tree.size[2] / 2],
      };
      expect(overlaps(row, trunk)).toBe(false);
    }
  });

  it('is clear of every stepping stone, every spot she stands at, and the ground’s edge', () => {
    const { radius } = data.ranch.paths;
    for (const row of rows) {
      for (const stone of stones(data.ranch.paths.routes)) {
        expect(pushOut({ spot: null, ...row }, stone, radius * 1.25), String(stone)).toBeNull();
      }
      for (const spot of spotNames) {
        const at = standPoint(spot, data);
        expect(pushOut({ spot: null, ...row }, at, data.walk.hero.radius), spot).toBeNull();
      }
      // And where she stands at each plot, to plant it or pick its tree.
      for (const [i] of plots.entries()) {
        const at = plotStand(i, data);
        if (at)
          expect(
            pushOut({ spot: null, ...row }, at, data.walk.hero.radius),
            `plot ${String(i)}`,
          ).toBeNull();
      }
      for (const corner of corners(row)) expect(onGround(corner, data)).toBe(true);
    }
  });
});

describe('in the greenhouse, clear of its stones, beds and jars', () => {
  const row = cratesFootprint(roomCrates, { at: [0, 0], yaw: 0 });
  const box = { spot: null, ...row };

  it('stands on its floor, inside its walls', () => {
    const [width, , depth] = data.greenhouse.size;
    for (const [x, z] of corners(row)) {
      expect(Math.abs(x)).toBeLessThan(width / 2);
      expect(z).toBeGreaterThan(-depth / 2);
      expect(z).toBeLessThan(data.greenhouse.front);
    }
  });

  it('is clear of the stones from the door', () => {
    const { radius } = data.ranch.paths;
    for (const stone of stones(data.greenhouse.floor.stones)) {
      expect(pushOut(box, stone, radius * 1.25), String(stone)).toBeNull();
    }
  });

  it('is clear of every bed and jar, and the bench', () => {
    const { jar, bench } = data.greenhouse;
    for (const [bedIndex, bed] of data.greenhouse.beds.entries()) {
      for (let spot = 0; spot < bed.cols * bed.rows; spot++) {
        const at = spotIn(bedIndex, spot, data);
        if (!at) continue;
        // A wooden bed's spot, half a spot's room round it (and its boards); a jar, its belly.
        const clear = bed.look === 'jar' ? jar.radius + jar.pocket : bed.apart / 2 + 0.1;
        expect(pushOut(box, at, clear), `${bed.crop} ${String(spot)}`).toBeNull();
      }
    }
    const benchBox: Box = {
      at: bench.at,
      yaw: 0,
      half: [bench.size[0] / 2, bench.size[2] / 2],
    };
    expect(overlaps(row, benchBox)).toBe(false);
  });
});

interface Box {
  at: Point;
  yaw: number;
  half: readonly [number, number];
}

/** A box's four corners, in the world. */
function corners(box: Box): Point[] {
  const c = Math.cos(box.yaw);
  const s = Math.sin(box.yaw);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx = 0, sz = 0]): Point => {
    const x = sx * box.half[0];
    const z = sz * box.half[1];
    return [box.at[0] + x * c + z * s, box.at[1] - x * s + z * c];
  });
}

/** Whether two boxes overlap (each one's corners, or middle, inside the other: enough for these). */
function overlaps(a: Box, b: Box): boolean {
  const inside = (box: Box, p: Point): boolean => {
    const [x, z] = toLocal(box, p);
    return Math.abs(x) < box.half[0] && Math.abs(z) < box.half[1];
  };
  return (
    [...corners(a), a.at].some((p) => inside(b, p)) ||
    [...corners(b), b.at].some((p) => inside(a, p))
  );
}

/** Every stepping stone's middle along these paths, as the view lays them (each nudged aside). */
function stones(routes: readonly { from: readonly number[]; to: readonly number[] }[]): Point[] {
  const { radius, gap } = data.ranch.paths;
  return routes.flatMap(({ from, to }) => {
    const [fx = 0, fz = 0] = from;
    const [tx = 0, tz = 0] = to;
    const count = Math.max(1, Math.floor(Math.hypot(tx - fx, tz - fz) / gap));
    return Array.from({ length: count + 1 }, (_, i): Point => {
      const t = i / count;
      const nudge = (i % 2 === 0 ? 1 : -1) * radius * 0.25;
      return [fx + (tx - fx) * t + nudge, fz + (tz - fz) * t];
    });
  });
}
