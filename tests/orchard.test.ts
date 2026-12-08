import { describe, expect, it } from 'vitest';
import { fits } from '../src/core/care';
import { needsWater, onRoots, treeStage, treeThirsty } from '../src/core/orchard';
import { fromSave, toSave } from '../src/core/save';
import {
  jobDone,
  leave,
  newGame,
  pickApple,
  sendToSpot,
  step,
  turnValve,
  waterTree,
  type GameState,
} from '../src/core/state';
import { areaAt, onGround, standPoint, tripVia, type Point } from '../src/core/walk';
import { loadGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;
const { orchard } = data;
const tree = data.ranch.spots.tree;
const roots: Point = [tree.at[0] + tree.roots * 0.5, tree.at[1]];

function run(state: GameState, seconds: number): GameState {
  let s = state;
  for (let t = 0; t < seconds; t += frame) s = step(s, frame, data);
  return s;
}

/** At the tree, in the tree view. */
function atTree(): GameState {
  const s = newGame(data);
  return { ...s, hero: { ...s.hero, at: standPoint('tree', data) }, picking: true };
}

/** At the tap with the valve all the way open, and the tree picked bare. */
function wateringBare(): GameState {
  const s = newGame(data);
  return { ...s, hosing: true, valve: 1, tree: { ...s.tree, water: 0, apples: 0 } };
}

describe('the apple tree', () => {
  it('starts with ripe apples, so she finds out what it is for straight away', () => {
    expect(newGame(data).tree.apples).toBe(orchard.start.apples);
    expect(treeStage(newGame(data).tree, data).kind).toBe('ripe');
  });

  it('takes her to the tree view when she walks to it, and back when she leaves', () => {
    expect(fits(standPoint('tree', data), data.walk.hero.radius, data)).toBe(true);
    let s = sendToSpot(newGame(data), 'tree', data);
    for (let t = 0; t < 25 && !s.picking; t += frame) s = step(s, frame, data);
    expect(s.picking).toBe(true);
    expect(leave(s, data).picking).toBe(false);
  });

  it('picks an apple at a time into her basket, in its colour, till the tree is bare', () => {
    let s = atTree();
    for (let i = 0; i < orchard.start.apples + 2; i++) s = pickApple(s, data);
    expect(s.tree.apples).toBe(0);
    expect(s.basket[tree.apple]).toBe(orchard.start.apples);
    expect(pickApple({ ...newGame(data), picking: false }, data).basket).toEqual({});
  });

  it('pulses the ✓ once she has picked it bare', () => {
    let s = atTree();
    expect(jobDone(s)).toBe(false);
    for (let i = 0; i < orchard.start.apples; i++) s = pickApple(s, data);
    expect(jobDone(s)).toBe(true);
  });

  it('is watered by the hose on its roots, as fast as the valve is open, only while bare', () => {
    expect(onRoots(roots, data)).toBe(true);
    const watered = waterTree(wateringBare(), roots, 1, data);
    expect(watered.tree.water).toBeCloseTo(orchard.fillPerS);
    const half = waterTree({ ...wateringBare(), valve: 0.5 }, roots, 1, data);
    expect(half.tree.water).toBeCloseTo(orchard.fillPerS / 2);
    // Not on the grass beside it, not with apples still on it, not with the valve shut.
    const grass: Point = [tree.at[0] + tree.roots * 2, tree.at[1]];
    expect(waterTree(wateringBare(), grass, 1, data).tree.water).toBe(0);
    const ripe = { ...wateringBare(), tree: { water: 0, grownS: 0, apples: 2, harvests: 0 } };
    expect(waterTree(ripe, roots, 1, data).tree.water).toBe(0);
    expect(waterTree({ ...wateringBare(), valve: 0 }, roots, 1, data).tree.water).toBe(0);
  });

  it('grows once watered, its apples growing toward the next harvest, till they ripen', () => {
    const thirsty = wateringBare();
    expect(treeThirsty(thirsty.tree)).toBe(true);
    expect(treeStage(run(thirsty, 30).tree, data).kind).toBe('bare');
    const watered = { ...thirsty, hosing: false, tree: { ...thirsty.tree, water: 1 } };
    expect(treeThirsty(watered.tree)).toBe(false);
    const half = treeStage(run(watered, orchard.growS / 2).tree, data);
    expect(half).toMatchObject({ kind: 'growing', harvest: 1 });
    if (half.kind === 'growing') expect(half.share).toBeCloseTo(0.5, 1);
    const ripe = run(watered, orchard.growS + 1).tree;
    expect(ripe).toEqual({ water: 0, grownS: 0, apples: orchard.harvest, harvests: 1 });
    // The same harvest that was growing is the one that ripens.
    expect(treeStage(ripe, data)).toMatchObject({ kind: 'ripe', harvest: 1 });
  });

  it('keeps the tree and her basket', () => {
    const kept = { water: 0.4, grownS: 0, apples: 0, harvests: 3 };
    const s = { ...newGame(data), tree: kept, basket: { red: 2 } };
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.tree).toEqual(s.tree);
    expect(loaded.state.basket).toEqual({ red: 2 });
    expect(fromSave(toSave({ ...s, basket: { banana: 1 } }), data)).toEqual({
      problem: 'no apple banana',
    });
  });
});

describe("the orchard's tap", () => {
  /** At the orchard's tap, in the hose view. */
  function atTap(tree: Partial<GameState['tree']> = {}): GameState {
    const s = newGame(data);
    const at = standPoint('tap', data);
    return { ...s, hero: { ...s.hero, at }, hosing: true, tree: { ...s.tree, ...tree } };
  }

  it('takes her to the hose view when she walks to it, and closes it when she leaves', () => {
    expect(fits(standPoint('tap', data), data.walk.hero.radius, data)).toBe(true);
    let s = sendToSpot(newGame(data), 'tap', data);
    for (let t = 0; t < 30 && !s.hosing; t += frame) s = step(s, frame, data);
    expect(s.hosing).toBe(true);
    s = turnValve(s, Math.PI, data);
    expect(s.valve).toBeGreaterThan(0);
    const left = leave(s, data);
    expect(left.hosing).toBe(false);
    expect(left.valve).toBe(0);
  });

  it('is done (the ✓ pulses) when no tree needs water, and not while one does', () => {
    expect(needsWater([])).toBe(false);
    // A tree with apples on it doesn't need water: done straight away.
    expect(jobDone(atTap())).toBe(true);
    const thirsty = { ...atTap({ apples: 0, water: 0 }), valve: 1 };
    expect(needsWater([thirsty.tree])).toBe(true);
    expect(jobDone(thirsty)).toBe(false);
    let s = thirsty;
    for (let t = 0; t < 1 / orchard.fillPerS + 0.1; t += frame)
      s = waterTree(s, roots, frame, data);
    expect(s.tree.water).toBe(1);
    expect(jobDone(s)).toBe(true);
  });

  it("is the only hose that waters a tree: the trough's is for the unicorns", () => {
    const bare = { ...newGame(data), tree: { water: 0, grownS: 0, apples: 0, harvests: 0 } };
    const trough = { ...bare, watering: true, valve: 1 };
    expect(waterTree(trough, roots, 1, data).tree.water).toBe(0);
    expect(waterTree({ ...bare, hosing: true, valve: 1 }, roots, 1, data).tree.water).toBeCloseTo(
      orchard.fillPerS,
    );
  });
});

describe('the way to the orchard and home', () => {
  /** Runs till she gets there (or gives up), checking she's on the ground every step. */
  function walkThere(start: GameState, seconds = 30): { s: GameState; off: number } {
    let s = start;
    let off = 0;
    for (let t = 0; t < seconds && s.hero.goal; t += frame) {
      s = step(s, frame, data);
      if (!onGround(s.hero.at, data)) off++;
    }
    return { s, off };
  }
  const near = (a: Point, b: Point): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.2;

  it('has the tree, the tap and the sign in the orchard, and the grove on the ranch', () => {
    for (const spot of ['tree', 'tap', 'sign'] as const) {
      expect(areaAt(data.ranch.spots[spot].at, data), spot).toBe('orchard');
    }
    expect(areaAt(data.ranch.spots.grove.at, data)).toBe('ranch');
    expect(areaAt(newGame(data).hero.at, data)).toBe('ranch');
  });

  it('walks her out to the orchard when she taps the grove, along the lane', () => {
    const sent = sendToSpot(newGame(data), 'grove', data);
    expect(sent.hero.goal?.via?.length).toBeGreaterThan(0);
    const { s, off } = walkThere(sent);
    expect(off).toBe(0);
    expect(s.hero.goal).toBeNull();
    expect(near(s.hero.at, standPoint('grove', data))).toBe(true);
    expect(areaAt(s.hero.at, data)).toBe('orchard');
  });

  it('walks her home when she taps the sign', () => {
    const out = walkThere(sendToSpot(newGame(data), 'grove', data)).s;
    const { s, off } = walkThere(sendToSpot(out, 'sign', data));
    expect(off).toBe(0);
    expect(near(s.hero.at, standPoint('sign', data))).toBe(true);
    expect(areaAt(s.hero.at, data)).toBe('ranch');
  });

  it('goes by the lane from anywhere on the ranch to anything in the orchard, and back', () => {
    for (const spot of ['house', 'stable', 'feed', 'trough', 'field'] as const) {
      const from = walkThere(sendToSpot(newGame(data), spot, data)).s;
      const there = walkThere(sendToSpot(from, 'tree', data), 40);
      expect(there.off, spot).toBe(0);
      expect(near(there.s.hero.at, standPoint('tree', data)), spot).toBe(true);
      const back = walkThere(sendToSpot(there.s, spot, data), 40);
      expect(back.off, spot).toBe(0);
      expect(near(back.s.hero.at, standPoint(spot, data)), spot).toBe(true);
    }
  });

  it('takes no detour along the lane within an area', () => {
    expect(tripVia(standPoint('house', data), standPoint('trough', data), data)).toEqual([]);
    expect(tripVia(standPoint('tap', data), standPoint('tree', data), data)).toEqual([]);
    // Already part way along it, she doesn't go back to its start.
    const { points } = data.walk.lane;
    const middle = points[1] ?? [0, 0];
    expect(tripVia(middle, standPoint('tree', data), data)).not.toContainEqual(points[0]);
  });

  it('keeps a lonely unicorn on the ranch: it waits by the grove while she is in the orchard', () => {
    const start = newGame(data);
    const inOrchard = { ...start, hero: { ...start.hero, at: standPoint('tap', data) } };
    const lonely = {
      ...inOrchard,
      unicorns: inOrchard.unicorns.map((u) => ({ ...u, thirst: 0, hunger: 0, loneliness: 1 })),
    };
    let s = lonely;
    for (let t = 0; t < 40; t += frame) {
      s = step(s, frame, data);
      const unicorn = s.unicorns[0];
      if (unicorn) expect(areaAt(unicorn.at, data)).toBe('ranch');
    }
    const unicorn = s.unicorns[0];
    const home = data.walk.lane.points[0] ?? [0, 0];
    expect(unicorn && Math.hypot(unicorn.at[0] - home[0], unicorn.at[1] - home[1])).toBeLessThan(
      data.attention.far,
    );
  });
});
