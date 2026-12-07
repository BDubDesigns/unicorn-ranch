import { describe, expect, it } from 'vitest';
import { fits } from '../src/core/care';
import { fromSave, toSave } from '../src/core/save';
import {
  isThirsty,
  leave,
  newGame,
  pour,
  sendToSpot,
  step,
  touchUnicorn,
  turnValve,
  type GameState,
  type UnicornState,
} from '../src/core/state';
import { drinkSpot, inTrough, troughPoint } from '../src/core/water';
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
  it('starts low, with a thirsty unicorn, so she finds out what it is for', () => {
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

  it('opens the valve as she turns the wheel, either way round, all the way in one turn', () => {
    let s = turnValve(atTrough(), Math.PI, data);
    expect(s.valve).toBeCloseTo(0.5 / water.valve.turns);
    s = turnValve(s, -Math.PI * 4, data);
    expect(s.valve).toBe(1);
    expect(turnValve(newGame(data), Math.PI, data).valve).toBe(0);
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

  it('has somewhere to drink behind the trough, clear of it and on the ranch', () => {
    const spot = drinkSpot(data);
    expect(fits(spot.at, data.walk.unicorn.radius, data)).toBe(true);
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
    const before = s.trough;
    s = run(s, 1 / water.drink.perS + 1);
    expect(unicorn(s).drinking).toBe(false);
    expect(unicorn(s).thirst).toBeLessThan(0.05);
    expect(s.trough).toBeCloseTo(before - water.drink.troughPerThirst * 1, 1);
    expect(unicorn(s).hearts).toBe(water.drink.hearts);
  });

  it('stops when the trough runs dry, with no heart for a sip', () => {
    let s = withUnicorn({ ...atTrough(), trough: 0.06 }, { thirst: 1, drinking: true, drunk: 0 });
    s = run(s, 3);
    expect(s.trough).toBe(0);
    expect(unicorn(s).drinking).toBe(false);
    expect(unicorn(s).hearts).toBe(0);
    expect(isThirsty(unicorn(s), data)).toBe(true);
  });

  it('does not go to an empty trough, nor when it is not thirsty', () => {
    const empty = step(
      withUnicorn({ ...newGame(data), trough: 0 }, { thirst: 1, restS: 0 }),
      frame,
      data,
    );
    expect(unicorn(empty).goal?.spot).not.toBe('trough');
    const fine = step(
      withUnicorn({ ...newGame(data), trough: 1 }, { thirst: 0, restS: 0 }),
      frame,
      data,
    );
    expect(unicorn(fine).goal?.spot).not.toBe('trough');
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
