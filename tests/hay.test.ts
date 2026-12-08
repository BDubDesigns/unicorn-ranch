import { describe, expect, it } from 'vitest';
import { fits } from '../src/core/care';
import { eatSpots, inManger, mangerPoint, pilePoint } from '../src/core/hay';
import { fromSave, toSave } from '../src/core/save';
import {
  chooseNeed,
  isHungry,
  jobDone,
  leave,
  newGame,
  sendToSpot,
  step,
  tossHay,
  wants,
  type GameState,
  type UnicornState,
} from '../src/core/state';
import { spotAt, standPoint } from '../src/core/walk';
import { loadGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;
const { hay, water } = data;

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

function withUnicorn(s: GameState, change: Partial<UnicornState>): GameState {
  return { ...s, unicorns: s.unicorns.map((u, i) => (i === 0 ? { ...u, ...change } : u)) };
}

/** A game with Lara at the manger, in the hay view. */
function atManger(): GameState {
  const start = newGame(data);
  return { ...start, hero: { ...start.hero, at: standPoint('feed', data) }, haying: true };
}

describe('the manger and forking hay', () => {
  it('starts empty, with a unicorn not hungry yet: water comes first', () => {
    const s = newGame(data);
    expect(s.manger).toBe(hay.start.level);
    expect(isHungry(unicorn(s), data)).toBe(false);
  });

  it('takes her to the hay view when she walks to it, and back when she leaves', () => {
    let s = sendToSpot(newGame(data), 'feed', data);
    for (let t = 0; t < 20 && !s.haying; t += frame) s = step(s, frame, data);
    expect(s.haying).toBe(true);
    expect(leave(s, data).haying).toBe(false);
  });

  it('fills a forkful for each one dropped in the manger, up to full', () => {
    let s = tossHay(atManger(), mangerPoint(0.2, 0, data), data);
    expect(s.manger).toBeCloseTo(hay.forkful);
    for (let i = 0; i < 20; i++) s = tossHay(s, mangerPoint(0, 0, data), data);
    expect(s.manger).toBe(1);
  });

  it('does not fill from hay dropped on the grass or on its wall, nor away from the manger', () => {
    const [length] = data.ranch.spots.feed.size;
    const s = atManger();
    expect(tossHay(s, mangerPoint(0, 1, data), data).manger).toBe(0);
    expect(tossHay(s, mangerPoint(length / 2, 0, data), data).manger).toBe(0);
    expect(tossHay(s, null, data).manger).toBe(0);
    expect(tossHay({ ...s, haying: false }, mangerPoint(0, 0, data), data).manger).toBe(0);
  });

  it('has the pile beside the manger, inside its footprint (a tap on it goes there) but not in it', () => {
    expect(spotAt(pilePoint(data), data)).toBe('feed');
    expect(inManger(pilePoint(data), data)).toBe(false);
  });

  it('has two places to eat, one at each end of the manger, clear of it, the stable and the pile', () => {
    const spots = eatSpots(data);
    expect(spots).toHaveLength(2);
    for (const spot of spots) expect(fits(spot.at, data.walk.unicorn.radius, data)).toBe(true);
  });
});

describe('hunger and eating', () => {
  it('builds slowly, up to all the way', () => {
    const s = withUnicorn(newGame(data), { hunger: 0, restS: 1e6 });
    expect(unicorn(run(s, 10)).hunger).toBeCloseTo(10 * hay.hunger.perS, 2);
  });

  it('sends a hungry unicorn to the manger, where it eats and gives a heart for a good meal', () => {
    let s = withUnicorn({ ...newGame(data), manger: 1 }, { hunger: 1, thirst: 0, restS: 0 });
    s = step(s, frame, data);
    expect(unicorn(s).goal?.spot).toBe('feed');
    let eating = false;
    for (let t = 0; t < 40 && !eating; t += frame) {
      s = step(s, frame, data);
      eating = unicorn(s).eating;
    }
    expect(eating).toBe(true);
    // At its spot by the manger, not wherever it gave up walking.
    const [x, z] = unicorn(s).at;
    const off = Math.min(...eatSpots(data).map(({ at }) => Math.hypot(x - at[0], z - at[1])));
    expect(off).toBeLessThan(0.3);
    const before = s.manger;
    s = run(s, 1 / hay.eat.perS + 1);
    expect(unicorn(s).eating).toBe(false);
    expect(unicorn(s).hunger).toBeLessThan(0.05);
    expect(s.manger).toBeCloseTo(before - hay.eat.mangerPerHunger * 1, 1);
    expect(unicorn(s).hearts).toBe(hay.eat.hearts);
  });

  it('eats to full: if the manger runs out part way, it waits by it for more', () => {
    let s = withUnicorn({ ...atManger(), manger: 0.1 }, { hunger: 1, thirst: 0, eating: true });
    s = run(s, 3);
    expect(s.manger).toBe(0);
    expect(unicorn(s).eating).toBe(true);
    s = run({ ...s, manger: 1 }, 1 / hay.eat.perS + 1);
    expect(unicorn(s).eating).toBe(false);
    expect(unicorn(s).hearts).toBe(hay.eat.hearts);
  });

  it('keeps how full the manger is and how hungry the unicorn is', () => {
    const s = withUnicorn({ ...newGame(data), manger: 0.4 }, { hunger: 0.7 });
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.manger).toBeCloseTo(0.4);
    expect(unicorn(loaded.state).hunger).toBeCloseTo(0.7);
  });
});

describe('which need comes first', () => {
  const { thirsty } = water.thirst;
  const { hungry } = hay.hunger;
  const full = { water: 1, hay: 1, attention: 1 };

  it('wants the need it is furthest past, water first on a tie', () => {
    const u = unicorn(newGame(data));
    expect(wants({ ...u, thirst: thirsty + 0.1, hunger: hungry + 0.3 }, data)).toEqual([
      'hay',
      'water',
    ]);
    expect(wants({ ...u, thirst: thirsty + 0.2, hunger: hungry + 0.2 }, data)).toEqual([
      'water',
      'hay',
    ]);
    expect(wants({ ...u, thirst: 0, hunger: 0 }, data)).toEqual([]);
  });

  it('goes for the most urgent need that has something waiting, never an empty one first', () => {
    const u = { ...unicorn(newGame(data)), thirst: thirsty + 0.3, hunger: hungry + 0.1 };
    expect(chooseNeed(u, full, data)).toBe('water');
    expect(chooseNeed(u, { ...full, water: 0 }, data)).toBe('hay');
    // Neither has any: it waits by the most urgent.
    expect(chooseNeed(u, { ...full, water: 0, hay: 0 }, data)).toBe('water');
  });

  it('leaves a trough that runs dry for hay that is waiting, if it is hungry too', () => {
    const s = withUnicorn(
      { ...newGame(data), trough: 0, manger: 1 },
      { thirst: 1, hunger: 1, drinking: true, drunk: 0.4 },
    );
    const after = step(s, frame, data);
    expect(unicorn(after).drinking).toBe(false);
    expect(unicorn(after).goal?.spot).toBe('feed');
    // The drink it had still counts.
    expect(unicorn(after).hearts).toBe(water.drink.hearts);
  });

  it('waits by a dry trough when it is not hungry, or there is no hay either', () => {
    const notHungry = withUnicorn(
      { ...newGame(data), trough: 0, manger: 1 },
      { thirst: 1, hunger: 0, drinking: true },
    );
    expect(unicorn(step(notHungry, frame, data)).drinking).toBe(true);
    const noHay = withUnicorn(
      { ...newGame(data), trough: 0, manger: 0 },
      { thirst: 1, hunger: 1, drinking: true },
    );
    expect(unicorn(step(noHay, frame, data)).drinking).toBe(true);
  });
});

describe('the ✓ pulses when the job is done', () => {
  it('at the manger once it is full, at the trough once it is full, and not on the ranch', () => {
    expect(jobDone({ ...atManger(), manger: 0.8 })).toBe(false);
    expect(jobDone({ ...atManger(), manger: 1 })).toBe(true);
    const watering = { ...newGame(data), watering: true };
    expect(jobDone({ ...watering, trough: 0.5 })).toBe(false);
    expect(jobDone({ ...watering, trough: 1 })).toBe(true);
    expect(jobDone({ ...newGame(data), trough: 1, manger: 1 })).toBe(false);
  });
});
