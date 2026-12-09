import { describe, expect, it } from 'vitest';
import { fits } from '../src/core/care';
import { fromSave, toSave } from '../src/core/save';
import {
  atStop,
  isThirsty,
  leave,
  newGame,
  pour,
  salt,
  sendToSpot,
  step,
  touchUnicorn,
  turnValve,
  type GameState,
  type UnicornState,
} from '../src/core/state';
import { drinkSpots, inTrough, intoTrough, troughPoint } from '../src/core/water';
import { standPoint, type Point } from '../src/core/walk';
import { loadGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;
const { water } = data;

function run(state: GameState, seconds: number): GameState {
  let s = state;
  for (let t = 0; t < seconds; t += frame) s = step(s, frame, data);
  return s;
}

/** A game with Lara at the trough, in the water view. */
function atTrough(): GameState {
  const start = newGame(data);
  return {
    ...start,
    hero: { ...start.hero, at: standPoint('trough', data) },
    watering: true,
  };
}

/** The unicorn, changed. */
function withUnicorn(s: GameState, change: Partial<UnicornState>): GameState {
  return { ...s, unicorns: s.unicorns.map((u, i) => (i === 0 ? { ...u, ...change } : u)) };
}

const unicorn = (s: GameState): UnicornState => {
  const u = s.unicorns[0];
  if (!u) throw new Error('No unicorn');
  return u;
};
const middle: Point = troughPoint(0, 0, data);

describe('the trough', () => {
  it('starts empty, with a thirsty unicorn, so she finds out what it is for', () => {
    const s = newGame(data);
    expect(s.trough).toBe(water.start.level);
    expect(isThirsty(unicorn(s), data)).toBe(true);
    expect(s.valve).toBe(0);
  });

  it('takes her to the water view when she walks to it', () => {
    const sent = sendToSpot(newGame(data), 'trough', data);
    expect(sent.watering).toBe(false);
    const there = run(sent, 8);
    expect(there.watering).toBe(true);
    expect(there.valve).toBe(0);
  });

  it('opens anticlockwise and closes clockwise, as real taps do, one turn end to end', () => {
    const turn = Math.PI * 2 * water.valve.turns;
    let s = turnValve(atTrough(), turn / 2, data);
    expect(s.valve).toBeCloseTo(0.5);
    s = turnValve(s, -turn / 4, data);
    expect(s.valve).toBeCloseTo(0.25);
    expect(turnValve(newGame(data), turn, data).valve).toBe(0);
  });

  it('stops at shut and at all the way open', () => {
    const turn = Math.PI * 2 * water.valve.turns;
    const shut = atTrough();
    expect(atStop(shut, -1)).toBe(true);
    expect(turnValve(shut, -turn, data).valve).toBe(0);
    expect(atStop(shut, 1)).toBe(false);
    const open = turnValve(shut, turn * 3, data);
    expect(open.valve).toBe(1);
    expect(atStop(open, 1)).toBe(true);
    expect(atStop(open, -1)).toBe(false);
  });

  it('fills where the water lands in it, as fast as the valve is open, up to full', () => {
    const open = turnValve(atTrough(), Math.PI * 2 * water.valve.turns, data);
    const filled = pour(open, middle, 1, data);
    expect(filled.trough).toBeCloseTo(open.trough + water.fillPerS);
    expect(pour(open, middle, 100, data).trough).toBe(1);
    const half = turnValve(atTrough(), Math.PI * water.valve.turns, data);
    expect(pour(half, middle, 1, data).trough).toBeCloseTo(half.trough + water.fillPerS / 2);
  });

  it('does not fill from water landing on the grass, or with the valve shut', () => {
    const open = turnValve(atTrough(), Math.PI * 2, data);
    const grass = troughPoint(0, 1.2, data);
    expect(inTrough(grass, data)).toBe(false);
    expect(pour(open, grass, 1, data).trough).toBe(open.trough);
    expect(pour(atTrough(), middle, 1, data).trough).toBe(atTrough().trough);
    expect(pour(open, null, 1, data).trough).toBe(open.trough);
  });

  it('closes the valve when she leaves', () => {
    const left = leave(turnValve(atTrough(), Math.PI * 2, data), data);
    expect(left.watering).toBe(false);
    expect(left.valve).toBe(0);
  });
});

describe('thirst', () => {
  it('builds slowly, up to all the way', () => {
    const s = withUnicorn(atTrough(), { thirst: 0, goal: null, restS: 1e6 });
    const later = run(s, 10);
    expect(unicorn(later).thirst).toBeCloseTo(10 * water.thirst.perS, 2);
    expect(unicorn(run(withUnicorn(s, { thirst: 0.999 }), 5)).thirst).toBe(1);
  });

  it('has two places to drink side by side behind the trough, clear of it and on the ranch', () => {
    const spots = drinkSpots(data);
    expect(spots).toHaveLength(2);
    for (const spot of spots) expect(fits(spot.at, data.walk.unicorn.radius, data)).toBe(true);
    const [a, b] = spots.map((spot) => spot.at);
    expect(Math.hypot((a?.[0] ?? 0) - (b?.[0] ?? 0), (a?.[1] ?? 0) - (b?.[1] ?? 0))).toBeCloseTo(
      data.water.drink.spread * 2,
    );
  });

  it('sends a thirsty unicorn to the trough, where it drinks and gives a heart for a good drink', () => {
    let s = withUnicorn({ ...newGame(data), trough: 1 }, { thirst: 1, restS: 0 });
    s = step(s, frame, data);
    expect(unicorn(s).goal?.spot).toBe('trough');
    let drank = false;
    for (let t = 0; t < 30 && !drank; t += frame) {
      s = step(s, frame, data);
      drank = unicorn(s).drinking;
    }
    expect(drank).toBe(true);
    // At its spot behind the trough, not wherever it gave up walking.
    const [x, z] = unicorn(s).at;
    const off = Math.min(...drinkSpots(data).map(({ at }) => Math.hypot(x - at[0], z - at[1])));
    expect(off).toBeLessThan(0.3);
    const before = s.trough;
    s = run(s, 1 / water.drink.perS + 1);
    expect(unicorn(s).drinking).toBe(false);
    expect(unicorn(s).thirst).toBeLessThan(0.05);
    expect(s.trough).toBeCloseTo(before - water.drink.troughPerThirst * 1, 1);
    expect(unicorn(s).hearts).toBe(water.drink.hearts);
  });

  it('waits by a dry trough after a sip, and drinks on when she fills it', () => {
    let s = withUnicorn({ ...atTrough(), trough: 0.06 }, { thirst: 1, drinking: true, drunk: 0 });
    s = run(s, 3);
    expect(s.trough).toBe(0);
    expect(unicorn(s).drinking).toBe(true);
    expect(unicorn(s).hearts).toBe(0);
    s = run({ ...s, trough: 1 }, 1 / water.drink.perS + 1);
    expect(unicorn(s).drinking).toBe(false);
    expect(unicorn(s).hearts).toBe(water.drink.hearts);
  });

  it('drinks to full: dry part way through even a good drink, it waits for more', () => {
    const worth = water.drink.worth + 0.1;
    let s = withUnicorn(
      { ...atTrough(), trough: worth * water.drink.troughPerThirst },
      { thirst: 1, drinking: true, drunk: 0 },
    );
    s = run(s, worth / water.drink.perS + 1);
    expect(s.trough).toBe(0);
    expect(unicorn(s).drinking).toBe(true);
    expect(unicorn(s).hearts).toBe(0);
    s = run({ ...s, trough: 1 }, 1 / water.drink.perS + 1);
    expect(unicorn(s).thirst).toBeLessThan(0.05);
    expect(unicorn(s).hearts).toBe(water.drink.hearts);
  });

  it('is not thirsty again after a drink till it is back up past half way', () => {
    const drunk = withUnicorn({ ...newGame(data), trough: 0 }, { thirst: 0, restS: 1e6 });
    const before = (water.thirst.thirsty - 0.01) / water.thirst.perS;
    expect(isThirsty(unicorn(run(drunk, before)), data)).toBe(false);
    expect(isThirsty(unicorn(run(drunk, before + 5)), data)).toBe(true);
  });

  it('goes to wait by an empty trough when thirsty (so she can tell), but not when it is not', () => {
    const empty = step(
      withUnicorn({ ...newGame(data), trough: 0 }, { thirst: 1, restS: 0 }),
      frame,
      data,
    );
    expect(unicorn(empty).goal?.spot).toBe('trough');
    const fine = step(
      withUnicorn({ ...newGame(data), trough: 1 }, { thirst: 0, restS: 0 }),
      frame,
      data,
    );
    expect(unicorn(fine).goal?.spot).not.toBe('trough');
  });

  it('is as thirsty as can be after a salt lick (a ?debug tool)', () => {
    expect(unicorn(salt(withUnicorn(newGame(data), { thirst: 0 }), 0)).thirst).toBe(1);
  });

  it('stops drinking when she taps it (and the drink so far still counts)', () => {
    const s = withUnicorn({ ...newGame(data), trough: 1 }, { drinking: true, drunk: 0.5 });
    const tapped = touchUnicorn(s, 0, data);
    expect(unicorn(tapped).drinking).toBe(false);
    expect(unicorn(tapped).hearts).toBe(water.drink.hearts);
  });
});

describe('the save, with water', () => {
  it('keeps how full the trough is and how thirsty the unicorn is', () => {
    const played = withUnicorn(
      { ...newGame(data), trough: 0.42 },
      { thirst: 0.33, drinking: true },
    );
    const loaded = fromSave(toSave(played), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.trough).toBe(0.42);
    expect(unicorn(loaded.state).thirst).toBe(0.33);
    expect(unicorn(loaded.state).drinking).toBe(false);
    expect(loaded.state.watering).toBe(false);
  });
});

describe('water landing in the trough', () => {
  it('moves a point by the walls into the trough, and leaves one already in it alone', () => {
    const [length, , width] = data.ranch.spots.trough.size;
    for (const [x, z] of [
      [0, -width / 2 + 0.04],
      [-length / 2 + 0.04, 0.1],
      [length, width],
    ] as const) {
      expect(inTrough(intoTrough(troughPoint(x, z, data), data), data)).toBe(true);
    }
    const middle = troughPoint(0.1, 0.05, data);
    expect(intoTrough(middle, data)[0]).toBeCloseTo(middle[0], 9);
    expect(intoTrough(middle, data)[1]).toBeCloseTo(middle[1], 9);
  });
});
