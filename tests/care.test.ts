import { describe, expect, it } from 'vitest';
import { bodyOf, freeSpot, inFrame, neckOf, petSpots } from '../src/core/care';
import { fromSave, toSave } from '../src/core/save';
import {
  isFull,
  leaveCare,
  newGame,
  sendToGround,
  startCare,
  step,
  stroke,
  touchUnicorn,
  type GameState,
} from '../src/core/state';
import { headingTo, pushOut, type Point } from '../src/core/walk';
import { loadGameData, type GameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;

function run(state: GameState, seconds: number, d: GameData = data): GameState {
  let s = state;
  for (let t = 0; t < seconds; t += frame) s = step(s, frame, d);
  return s;
}

/** A game with Lara standing at the unicorn's side. */
function atItsSide(): GameState {
  const start = newGame(data);
  const unicorn = start.unicorns[0];
  if (!unicorn) throw new Error('No unicorn');
  return { ...start, hero: { ...start.hero, at: petSpots(unicorn, data)[0] } };
}

/** A game with Lara caring for the unicorn. */
function caring(): GameState {
  return startCare(atItsSide(), 0, data);
}

const hearts = (s: GameState): number => s.unicorns[0]?.hearts ?? -1;
/** How far the unicorn's head reaches in front of its middle (m), for the clipping check. */
const headReach = 1;

describe('going to care for a unicorn', () => {
  it('starts caring at its side: she faces its neck, and it does not turn', () => {
    const start = atItsSide();
    const after = startCare(start, 0, data);
    expect(after.caring).toBe(0);
    expect(hearts(after)).toBe(0);
    const unicorn = after.unicorns[0];
    if (!unicorn) throw new Error('No unicorn');
    expect(unicorn.heading).toBe(start.unicorns[0]?.heading);
    expect(after.hero.heading).toBeCloseTo(headingTo(after.hero.at, neckOf(unicorn, data)), 5);
  });

  it('does not start caring from across the yard', () => {
    expect(startCare(newGame(data), 0, data).caring).toBeNull();
  });

  it('walks her to its side when she is away from it, and starts caring there', () => {
    const sent = touchUnicorn(newGame(data), 0, data);
    expect(sent.caring).toBeNull();
    expect(sent.hero.goal?.pet).toBe(0);
    const unicorn = sent.unicorns[0];
    if (!unicorn) throw new Error('No unicorn');
    expect(petSpots(unicorn, data)).toContainEqual(sent.hero.goal?.at);
    const after = run(sent, 6);
    expect(after.caring).toBe(0);
  });

  it('picks the side nearer her, so she never walks round it', () => {
    const unicorn = newGame(data).unicorns[0];
    if (!unicorn) throw new Error('No unicorn');
    for (const heading of [0, 1, 2, 3, 4, 5]) {
      const pose = { at: unicorn.at, heading };
      for (const spot of petSpots(pose, data)) {
        // From a step out past that side, that side is the one.
        const from: Point = [
          spot[0] + (spot[0] - pose.at[0]) * 2,
          spot[1] + (spot[1] - pose.at[1]) * 2,
        ];
        expect(freeSpot(pose, data, from)).toEqual(spot);
      }
    }
  });

  it('makes the unicorn wait for her while she walks over', () => {
    let s = run(newGame(data), data.walk.unicorn.rest[0] + 0.2);
    expect(s.unicorns[0]?.goal).not.toBeNull();
    s = touchUnicorn(s, 0, data);
    s = step(s, frame, data);
    expect(s.unicorns[0]?.goal).toBeNull();
  });

  it('never walks her through it, nor puts her head in its head, from whichever way she comes', () => {
    for (let i = 0; i < 8; i++) {
      const start = newGame(data);
      const unicorn = start.unicorns[0];
      if (!unicorn) throw new Error('No unicorn');
      const angle = (i / 8) * Math.PI * 2;
      const from: Point = [
        unicorn.at[0] + Math.sin(angle) * 3,
        unicorn.at[1] + Math.cos(angle) * 3,
      ];
      let s = touchUnicorn({ ...start, hero: { ...start.hero, at: from } }, 0, data);
      // Every frame of the walk: never inside its body (less a hair, for her settling against it).
      for (let t = 0; t < 8 && s.caring === null; t += frame) {
        s = step(s, frame, data);
        const u = s.unicorns[0];
        if (!u) throw new Error('No unicorn');
        const inside = pushOut(bodyOf(u, data), s.hero.at, data.walk.hero.radius - 0.02);
        expect(inside, `from ${String(i)} at ${t.toFixed(2)} s`).toBeNull();
      }
      expect(s.caring, `from ${String(i)}`).toBe(0);
      const u = s.unicorns[0];
      if (!u) throw new Error('No unicorn');
      const head = inFrame(u, 0, headReach);
      const apart = Math.hypot(s.hero.at[0] - head[0], s.hero.at[1] - head[1]);
      expect(apart, `from ${String(i)}`).toBeGreaterThan(0.6);
    }
  });

  it('steps out to meet her when both its sides are blocked, and she cares for it there', () => {
    // A small ranch, with the unicorn near its edge, facing out: neither shoulder fits.
    const areas = { ...data.walk.areas, ranch: { at: [0, 0] as [number, number], radius: 3.5 } };
    const tight: GameData = { ...data, walk: { ...data.walk, areas } };
    const start = newGame(tight);
    const unicorn = {
      ...start.unicorns[0],
      at: [0, 3.1] as const,
      heading: 0,
    } as GameState['unicorns'][0];
    expect(freeSpot(unicorn, tight, [0, 0])).toBeNull();
    const s: GameState = { ...start, hero: { ...start.hero, at: [0, 0] }, unicorns: [unicorn] };
    const touched = touchUnicorn(s, 0, tight);
    expect(touched.unicorns[0]?.goal).not.toBeNull();
    expect(touched.unicorns[0]?.pace).toBe(tight.care.come.pace);
    const after = run(touched, 8, tight);
    expect(after.caring).toBe(0);
    expect(after.unicorns[0]?.pace).toBe(1);
  });
});

describe('caring for a unicorn', () => {
  it('gives a heart for each second of stroking, however fast she rubs', () => {
    const { everyS, hearts: each } = data.care.pet;
    let s = caring();
    // Half a second of stroking, in many quick rubs: nothing yet.
    for (let i = 0; i < 30; i++) s = stroke(s, (everyS * 0.5) / 30, data);
    expect(hearts(s)).toBe(0);
    s = stroke(s, everyS * 0.5, data);
    expect(hearts(s)).toBe(each);
    // A long stroke in one go counts every second of it (short of full).
    s = stroke(s, everyS, data);
    expect(hearts(s)).toBe(each * 2);
  });

  it('is full of love after `fill` hearts, and gives none till it has had a rest', () => {
    const { everyS, fill, fullS, hearts: each } = data.care.pet;
    let s = caring();
    for (let i = 0; i < fill * 4; i++) s = stroke(s, everyS, data);
    expect(hearts(s)).toBe(each * fill);
    expect(isFull(s, 0)).toBe(true);
    s = run(s, fullS - 1);
    s = stroke(s, everyS * 5, data);
    expect(hearts(s)).toBe(each * fill);
    s = run(s, 1.5);
    expect(isFull(s, 0)).toBe(false);
    s = stroke(s, everyS, data);
    expect(hearts(s)).toBe(each * (fill + 1));
  });

  it('gives nothing for stroking on the ranch, away from the care view', () => {
    expect(hearts(stroke(atItsSide(), 10, data))).toBe(0);
  });

  it('keeps the unicorn still for as long as she is with it', () => {
    const after = run(caring(), data.walk.unicorn.rest[1] * 3);
    expect(after.caring).toBe(0);
    expect(after.unicorns[0]?.goal).toBeNull();
    expect(after.unicorns[0]?.at).toEqual(caring().unicorns[0]?.at);
  });

  it('a tap on it while caring changes nothing', () => {
    const s = caring();
    expect(touchUnicorn(s, 0, data)).toBe(s);
  });

  it('goes back to the ranch on leaving, and the unicorn stays a moment before wandering', () => {
    const left = leaveCare(caring(), data);
    expect(left.caring).toBeNull();
    expect(run(left, data.care.pet.restS - 0.5).unicorns[0]?.goal).toBeNull();
  });

  it('a tap on the grass leaves the care view too', () => {
    expect(sendToGround(caring(), [0, 0], data).caring).toBeNull();
  });
});

describe('the save', () => {
  it('saves and loads the game as it was, everyone standing, back on the ranch', () => {
    const { everyS, fill } = data.care.pet;
    const played = run(stroke(caring(), everyS * fill, data), 2);
    const loaded = fromSave(toSave(played), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(hearts(loaded.state)).toBe(hearts(played));
    expect(loaded.state.hero.at).toEqual(played.hero.at);
    expect(loaded.state.rng).toBe(played.rng);
    expect(loaded.state.hero.goal).toBeNull();
    expect(loaded.state.caring).toBeNull();
    // Still full of love, for as long as it was.
    expect(isFull(loaded.state, 0)).toBe(true);
    expect(loaded.state.unicorns[0]?.fullUntilS).toBe(played.unicorns[0]?.fullUntilS);
  });

  it('throws away a save that is not JSON, or the wrong shape', () => {
    expect(fromSave('{oops', data)).toHaveProperty('problem');
    expect(fromSave(JSON.stringify({ version: 99, state: {} }), data)).toHaveProperty('problem');
  });

  it('throws away a save whose clothes are no longer in the wardrobe', () => {
    const saved = JSON.parse(toSave(newGame(data))) as { state: { hero: { hair: string } } };
    saved.state.hero.hair = 'mohawk';
    expect(fromSave(JSON.stringify(saved), data)).toEqual({ problem: 'no hairstyle mohawk' });
  });

  it('throws away a save with someone standing where a building now is', () => {
    const saved = JSON.parse(toSave(newGame(data))) as { state: { hero: { at: number[] } } };
    saved.state.hero.at = [...data.ranch.spots.stable.at];
    expect(fromSave(JSON.stringify(saved), data)).toHaveProperty('problem');
  });
});
