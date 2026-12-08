import { describe, expect, it } from 'vitest';
import { fits } from '../src/core/care';
import { onRoots, treeStage, treeThirsty } from '../src/core/orchard';
import { fromSave, toSave } from '../src/core/save';
import {
  jobDone,
  leave,
  newGame,
  pickApple,
  sendToSpot,
  step,
  waterTree,
  type GameState,
} from '../src/core/state';
import { standPoint, type Point } from '../src/core/walk';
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

/** At the trough with the valve all the way open, and the tree picked bare. */
function wateringBare(): GameState {
  const s = newGame(data);
  return { ...s, watering: true, valve: 1, tree: { ...s.tree, water: 0, apples: 0 } };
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
    const watered = { ...thirsty, watering: false, tree: { ...thirsty.tree, water: 1 } };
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
