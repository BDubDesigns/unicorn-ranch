import { describe, expect, it } from 'vitest';
import { nearHer } from '../src/core/attention';
import { fits, petSpots } from '../src/core/care';
import { drinkSpots } from '../src/core/water';
import { fromSave, toSave } from '../src/core/save';
import {
  isFull,
  isLonely,
  jobDone,
  newGame,
  sendToGround,
  startCare,
  step,
  stroke,
  type GameState,
  type UnicornState,
} from '../src/core/state';
import type { Point } from '../src/core/walk';
import { GameDataError, loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;
const { attention, care } = data;
const { lonely, perS } = attention.loneliness;

function run(state: GameState, seconds: number): GameState {
  let s = state;
  for (let t = 0; t < seconds; t += frame) s = step(s, frame, data);
  return s;
}

function unicorn(s: GameState): UnicornState {
  const u = s.unicorns[0];
  if (!u) throw new Error('No unicorn');
  return u;
}

/** A game with the first unicorn changed, and not thirsty or hungry unless the change says so. */
function withUnicorn(change: Partial<UnicornState>, s = newGame(data)): GameState {
  const calm = { thirst: 0, hunger: 0, restS: 0 };
  return { ...s, unicorns: s.unicorns.map((u, i) => (i === 0 ? { ...u, ...calm, ...change } : u)) };
}

const apart = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Lara standing here (across the yard from the unicorn, so it has to walk to her). */
function herAt(at: Point, s: GameState): GameState {
  return { ...s, hero: { ...s.hero, at, goal: null } };
}

/** Lara at its side, caring for it. */
function caring(s: GameState): GameState {
  const at = petSpots(unicorn(s), data)[0];
  return startCare({ ...s, hero: { ...s.hero, at } }, 0, data);
}

describe('wanting her attention', () => {
  it('starts not wanting her, and wants her after a while away from her', () => {
    const s = newGame(data);
    expect(unicorn(s).loneliness).toBe(attention.start.loneliness);
    expect(isLonely(unicorn(s), data)).toBe(false);
    const later = run(withUnicorn({ loneliness: 0 }), 10);
    expect(unicorn(later).loneliness).toBeCloseTo(perS * 10, 3);
    const lonelyAfterS = (lonely - attention.start.loneliness) / perS;
    expect(isLonely(unicorn(run(withUnicorn({}), lonelyAfterS + 1)), data)).toBe(true);
  });

  it('does not get lonelier while she cares for it, nor while it is full of love', () => {
    const cared = run(caring(withUnicorn({ loneliness: 0.4 })), 5);
    expect(unicorn(cared).loneliness).toBeCloseTo(0.4);
    const full = withUnicorn({ loneliness: 0, fullUntilS: 30 });
    expect(unicorn(run(full, 5)).loneliness).toBe(0);
  });

  it('fills an equal share with each heart she strokes in, all of it once it is full of love', () => {
    let s = caring(withUnicorn({ loneliness: 0.9 }));
    const missing: number[] = [];
    for (let i = 0; i < care.pet.fill; i++) {
      s = stroke(s, care.pet.everyS, data);
      missing.push(unicorn(s).loneliness);
    }
    expect(missing[0]).toBeCloseTo(0.9 * (1 - 1 / care.pet.fill));
    expect(missing.at(-1)).toBe(0);
    // Full of love the same moment: the ✓ pulses.
    expect(isFull(s, 0)).toBe(true);
    expect(jobDone(s)).toBe(true);
  });

  it('walks over to stand near her, facing her, and follows when she walks off', () => {
    const s = herAt([-5, 3], withUnicorn({ loneliness: 1 }));
    expect(apart(unicorn(s).at, s.hero.at)).toBeGreaterThan(attention.far);
    const there = run(s, 15);
    const u = unicorn(there);
    // (Within a step of `near`: walking counts as there that close.)
    expect(Math.abs(apart(u.at, s.hero.at) - attention.near)).toBeLessThanOrEqual(data.walk.arrive);
    expect(u.goal).toBeNull();
    const toHer = Math.atan2(s.hero.at[0] - u.at[0], s.hero.at[1] - u.at[1]);
    const off = Math.atan2(Math.sin(toHer - u.heading), Math.cos(toHer - u.heading));
    expect(Math.abs(off)).toBeLessThan(0.1);
    // She walks off across the yard: it follows her there.
    const followed = run(sendToGround(there, [4.5, 4], data), 30);
    expect(apart(unicorn(followed).at, followed.hero.at)).toBeLessThanOrEqual(attention.far);
  });

  it('stands somewhere it fits, even with her right by a building', () => {
    const spot = nearHer(
      [0, 0],
      [data.ranch.spots.house.at[0], data.ranch.spots.house.at[1] + 3],
      data,
    );
    expect(spot).not.toBeNull();
    if (spot) expect(fits(spot.at, data.walk.unicorn.radius, data)).toBe(true);
  });
});

describe('her among its other needs', () => {
  it('goes to drink first when its thirst is more urgent and there is water', () => {
    const s = withUnicorn({ thirst: 1, loneliness: lonely + 0.1 }, { ...newGame(data), trough: 1 });
    expect(unicorn(step(s, frame, data)).goal?.spot).toBe('trough');
  });

  it('goes to her first when it is lonelier than it is thirsty, water or not', () => {
    const s = herAt(
      [-5, 3],
      withUnicorn({ thirst: 0.6, loneliness: 1 }, { ...newGame(data), trough: 1 }),
    );
    const goal = unicorn(step(s, frame, data)).goal;
    expect(goal?.spot).toBeNull();
    expect(goal?.face).toEqual(s.hero.at);
  });

  it('goes to her rather than wait by a dry trough, and leaves one that runs dry', () => {
    // She's across the yard from the trough.
    const dry = herAt([4.5, 4], { ...newGame(data), trough: 0 });
    const waiting = withUnicorn({ thirst: 1, loneliness: lonely + 0.1 }, dry);
    expect(unicorn(step(waiting, frame, data)).goal?.face).toEqual(dry.hero.at);
    const drinking = withUnicorn(
      {
        thirst: 1,
        loneliness: lonely + 0.1,
        drinking: true,
        at: drinkSpots(data)[0]?.at ?? [0, 0],
      },
      dry,
    );
    const after = unicorn(step(drinking, frame, data));
    expect(after.drinking).toBe(false);
    expect(after.goal?.face).toEqual(dry.hero.at);
  });
});

describe('the save', () => {
  it('keeps how lonely it is, and throws away one that is out of range', () => {
    const s = withUnicorn({ loneliness: 0.42 });
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(unicorn(loaded.state).loneliness).toBeCloseTo(0.42);
    const saved = JSON.parse(toSave(s)) as { state: { unicorns: { loneliness: number }[] } };
    const first = saved.state.unicorns[0];
    if (first) first.loneliness = 2;
    expect(fromSave(JSON.stringify(saved), data)).toHaveProperty('problem');
  });
});

describe('the data', () => {
  it('fails loudly when it would follow her from nearer than it stands', () => {
    const bad = { ...rawGameData, attention: { ...rawGameData.attention, far: 1 } };
    expect(() => parseGameData(bad)).toThrow(GameDataError);
    expect(() => parseGameData(bad)).toThrow(/attention\.far/);
  });
});
