import { describe, expect, it } from 'vitest';
import {
  crateColumn,
  crateFill,
  crateHolds,
  crateMiddle,
  crateRoom,
  crateSlot,
  cratesFootprint,
} from '../src/core/crates';
import { spotIn } from '../src/core/greenhouse';
import { pickApple, newGame, plotStand, type GameState } from '../src/core/state';
import { feedTreat, holdTreat } from '../src/core/treats';
import { toLocal } from '../src/core/route';
import {
  obstacles,
  onGround,
  pushOut,
  standPoint,
  type Obstacle,
  type Point,
} from '../src/core/walk';
import { couplePlaces } from '../src/core/wedding';
import { loadGameData, spotNames } from '../src/data';

// Her crates for what she's picked (queue 47): out on the orchard's lawn, a column for each colour
// of apple; in the greenhouse, a crate for each crop. Each shows what she has of its kind now (each
// crate full before the next), so nothing moves when she picks another kind; solid, and never in
// her way.

const data = loadGameData();
const apples = data.ranch.appleCrates;
const room = data.greenhouse.crates;

describe('how they fill', () => {
  // (Order checked on a column of three crates of six, whatever the data's sizes.)
  const three = { ...apples, count: 3, cols: 3, rows: 2 };

  it('fills each crate before the next, and stays full past the last', () => {
    expect(crateHolds(three)).toBe(6);
    expect(crateFill(0, three)).toEqual([0, 0, 0]);
    expect(crateFill(4, three)).toEqual([4, 0, 0]);
    expect(crateFill(6, three)).toEqual([6, 0, 0]);
    expect(crateFill(7, three)).toEqual([6, 1, 0]);
    expect(crateFill(18, three)).toEqual([6, 6, 6]);
    expect(crateFill(40, three)).toEqual([6, 6, 6]);
    // The data's own: about a harvest's worth or more each colour, and what shows adds up.
    expect(crateRoom(apples)).toBeGreaterThanOrEqual(data.orchard.harvest);
    for (const have of [0, 3, crateRoom(apples), crateRoom(apples) + 5]) {
      const sum = crateFill(have, apples).reduce((a, b) => a + b, 0);
      expect(sum).toBe(Math.min(have, crateRoom(apples)));
    }
  });

  it('has a column for every colour of apple and a crate for every crop, each its own', () => {
    expect([...apples.kinds].sort()).toEqual(Object.keys(data.apples).sort());
    expect([...room.kinds].sort()).toEqual(Object.keys(data.crops).sort());
    // No two kinds share a place.
    for (const crates of [apples, room]) {
      const places = crates.kinds.flatMap((kind) =>
        Array.from({ length: crateRoom(crates) }, (_, i) =>
          crateSlot(crateColumn(kind, crates), i, crates)
            .map((v) => v.toFixed(3))
            .join(),
        ),
      );
      expect(new Set(places).size).toBe(places.length);
    }
  });

  it('shows the apples she has: picked in, fed out', () => {
    // Up at the tree with three ripe apples: she picks two.
    let s: GameState = { ...newGame(data), basket: { red: 5 } };
    const shown = (state: GameState): number =>
      crateFill(state.basket['red'] ?? 0, apples).reduce((a, b) => a + b, 0);
    expect(shown(s)).toBe(5);
    s = { ...s, picking: true, tree: { ...s.tree, apples: 3, water: 1 } };
    s = pickApple(s, data);
    s = pickApple(s, data);
    expect(s.basket['red']).toBe(7);
    expect(shown(s)).toBe(7);
    // Fed one: it comes out of the crates.
    s = { ...s, picking: false, caring: 0 };
    const fed = feedTreat(holdTreat(s, 'red'), data);
    expect(fed.basket['red']).toBe(6);
    expect(shown(fed)).toBe(6);
  });

  it('never moves one kind when she picks or feeds another', () => {
    // What shows in each place: for every kind, its column's places filled as she has them.
    const look = (crates: typeof room, basket: Record<string, number>): string[] =>
      crates.kinds.flatMap((kind) => {
        const have = Math.min(basket[kind] ?? 0, crateRoom(crates));
        const column = crateColumn(kind, crates);
        return Array.from(
          { length: have },
          (_, i) => `${kind}@${crateSlot(column, i, crates).join()}`,
        );
      });
    // A strawberry picked, then one fed: every carrot stays just where it was.
    let s: GameState = { ...newGame(data), basket: { carrot: 4, strawberry: 2 }, caring: 0 };
    const carrots = (state: GameState): string[] =>
      look(room, state.basket).filter((at) => at.startsWith('carrot@'));
    const before = carrots(s);
    expect(before).toHaveLength(4);
    s = { ...s, basket: { ...s.basket, strawberry: 3 } };
    expect(carrots(s)).toEqual(before);
    s = feedTreat(holdTreat(s, 'strawberry'), data);
    expect(s.basket['strawberry']).toBe(2);
    expect(carrots(s)).toEqual(before);
    // The same for apples: a green one picked never moves a red one.
    const reds = (basket: Record<string, number>): string[] =>
      look(apples, basket).filter((at) => at.startsWith('red@'));
    expect(reds({ red: 5, green: 3 })).toEqual(reds({ red: 5 }));
    expect(reds({ red: 5, green: 4, golden: 2 })).toEqual(reds({ red: 5 }));
  });

  it('puts every place inside its own crate', () => {
    for (const crates of [apples, room]) {
      const [width, , depth] = crates.size;
      for (const column of crates.kinds.keys()) {
        for (let i = 0; i < crateRoom(crates); i++) {
          const crate = Math.floor(i / crateHolds(crates));
          const [mx, mz] = crateMiddle(column, crate, crates);
          // Back into the group's own frame (it's turned `yaw` and standing at `at`).
          const [x, z] = toLocal(
            { at: crates.at, yaw: crates.yaw, half: [0, 0] },
            crateSlot(column, i, crates),
          );
          expect(Math.abs(x - mx)).toBeLessThan(width / 2);
          expect(Math.abs(z - mz)).toBeLessThan(depth / 2);
        }
      }
    }
  });

  it('fills the front crate first', () => {
    const [, front] = crateMiddle(0, 0, three);
    const [, back] = crateMiddle(0, three.count - 1, three);
    expect(front).toBeGreaterThan(back);
  });
});

describe('out on the orchard’s lawn, solid and out of her way', () => {
  const block = cratesFootprint(apples);
  const box = { spot: null, ...block };
  const { orchard } = data.walk.areas;

  it('is solid', () => {
    expect(obstacles(data).some((o) => o.at[0] === block.at[0] && o.at[1] === block.at[1])).toBe(
      true,
    );
    // Walking into it pushes her out.
    expect(pushOut(box, block.at, data.walk.hero.radius)).not.toBeNull();
  });

  it('stands on the orchard’s open lawn, off every plot and clear of the arch', () => {
    for (const corner of corners(block)) {
      expect(onGround(corner, data)).toBe(true);
      expect(Math.hypot(corner[0] - orchard.at[0], corner[1] - orchard.at[1])).toBeLessThan(
        orchard.radius,
      );
    }
    const [w, d] = data.ranch.plots.size;
    for (const at of data.ranch.plots.at) {
      expect(overlaps(block, { at, yaw: 0, half: [w / 2, d / 2] })).toBe(false);
    }
    const { arch } = data.ranch.spots;
    expect(
      overlaps(block, { at: arch.at, yaw: arch.yaw, half: [arch.size[0] / 2, arch.size[2] / 2] }),
    ).toBe(false);
  });

  it('is clear of every stepping stone, every spot she stands at, and every solid thing', () => {
    const { radius } = data.ranch.paths;
    for (const stone of stones(data.ranch.paths.routes)) {
      expect(pushOut(box, stone, radius * 1.25), String(stone)).toBeNull();
    }
    for (const spot of spotNames) {
      expect(pushOut(box, standPoint(spot, data), data.walk.hero.radius), spot).toBeNull();
    }
    // And where she stands at each plot, to plant it or pick its tree.
    for (const [i] of data.ranch.plots.at.entries()) {
      const at = plotStand(i, data);
      if (at) expect(pushOut(box, at, data.walk.hero.radius), `plot ${String(i)}`).toBeNull();
    }
    // Between it and anything else solid, either she fits with room to spare or the gap's shut
    // (she walks round): never one only just her width, where she'd wedge. Every point round its
    // edge, 5 cm apart, measured as she's pushed out of things (each grown by her size).
    const width = data.walk.hero.radius * 2;
    const edge = outline(block, 0.05);
    const within = (o: Obstacle, gap: number): boolean =>
      edge.some((p) => pushOut(o, p, gap) !== null);
    for (const o of obstacles(data)) {
      if (o.at[0] === block.at[0] && o.at[1] === block.at[1]) continue;
      const what = `${o.spot ?? 'scenery'} at ${String(o.at)}`;
      expect(within(o, 0), what).toBe(false);
      expect(within(o, width) === within(o, width + 0.2), what).toBe(true);
      expect(pushOut(box, o.at, 0), what).toBeNull();
    }
  });

  it('leaves the wedding’s couple their places, with a unicorn’s room round each', () => {
    // (However it's turned, nose or rump to them.)
    const [, length] = data.care.body.half;
    for (const at of couplePlaces(data)) {
      expect(pushOut(box, at, length + data.walk.hero.radius), String(at)).toBeNull();
    }
  });
});

describe('in the greenhouse, clear of its stones, beds and jars', () => {
  const row = cratesFootprint(room);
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

/** Points round a box's edge, about `step` m apart, in the world. */
function outline(box: Box, step: number): Point[] {
  const c = corners(box);
  return c.flatMap((from, i) => {
    const to = c[(i + 1) % c.length] ?? from;
    const n = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step));
    return Array.from({ length: n }, (_, k): Point => [
      from[0] + ((to[0] - from[0]) * k) / n,
      from[1] + ((to[1] - from[1]) * k) / n,
    ]);
  });
}

/**
 * Whether two boxes overlap: separated along none of their four sides' directions (the
 * separating-axis test, exact for two boxes).
 */
function overlaps(a: Box, b: Box): boolean {
  const axes = [a.yaw, b.yaw].flatMap((yaw): Point[] => [
    [Math.cos(yaw), -Math.sin(yaw)],
    [Math.sin(yaw), Math.cos(yaw)],
  ]);
  return axes.every(([ax, az]) => {
    const span = (box: Box): [number, number] => {
      const dots = corners(box).map(([x, z]) => x * ax + z * az);
      return [Math.min(...dots), Math.max(...dots)];
    };
    const [a0, a1] = span(a);
    const [b0, b1] = span(b);
    return a0 < b1 && b0 < a1;
  });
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
