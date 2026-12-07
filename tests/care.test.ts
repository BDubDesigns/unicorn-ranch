import { describe, expect, it } from 'vitest';
import { freeSpot, inFrame, neckOf, petSpots } from '../src/core/care';
import { fromSave, toSave } from '../src/core/save';
import { newGame, pet, step, touchUnicorn, type GameState } from '../src/core/state';
import { headingTo } from '../src/core/walk';
import { loadGameData, type GameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;

function run(state: GameState, seconds: number, d: GameData = data): GameState {
  let s = state;
  for (let t = 0; t < seconds; t += frame) s = step(s, frame, d);
  return s;
}

/** A game with Lara standing at the unicorn's pet spot. */
function atPetSpot(): GameState {
  const start = newGame(data);
  const unicorn = start.unicorns[0];
  if (!unicorn) throw new Error('No unicorn');
  return { ...start, hero: { ...start.hero, at: petSpots(unicorn, data)[0] } };
}

const hearts = (s: GameState): number => s.unicorns[0]?.hearts ?? -1;
/** How far the unicorn's head reaches in front of its middle (m), for the clipping check. */
const headReach = 1;

describe('petting', () => {
  it('gives hearts at its shoulder; she faces its neck, and it does not turn', () => {
    const start = atPetSpot();
    const after = pet(start, 0, data);
    expect(hearts(after)).toBe(data.care.pet.hearts);
    const unicorn = after.unicorns[0];
    if (!unicorn) throw new Error('No unicorn');
    expect(unicorn.heading).toBe(start.unicorns[0]?.heading);
    expect(after.hero.heading).toBeCloseTo(headingTo(after.hero.at, neckOf(unicorn, data)), 5);
  });

  it('gives no more than one lot of hearts per cooldown, however fast she taps', () => {
    let s = atPetSpot();
    for (let i = 0; i < 10; i++) s = touchUnicorn(s, 0, data);
    expect(hearts(s)).toBe(data.care.pet.hearts);
    s = run(s, data.care.pet.cooldownS + frame);
    s = touchUnicorn(s, 0, data);
    expect(hearts(s)).toBe(data.care.pet.hearts * 2);
  });

  it('keeps the unicorn still a while after it is petted', () => {
    const after = run(pet(atPetSpot(), 0, data), data.care.pet.restS - 0.5);
    expect(after.unicorns[0]?.goal).toBeNull();
  });

  it('walks her to its shoulder when she is away from it, and pets it there', () => {
    const sent = touchUnicorn(newGame(data), 0, data);
    expect(hearts(sent)).toBe(0);
    expect(sent.hero.goal?.pet).toBe(0);
    const unicorn = sent.unicorns[0];
    if (!unicorn) throw new Error('No unicorn');
    expect(petSpots(unicorn, data)).toContainEqual(sent.hero.goal?.at);
    const after = run(sent, 6);
    expect(hearts(after)).toBe(data.care.pet.hearts);
  });

  it("picks the shoulder on the camera's side, so the unicorn never hides her", () => {
    const unicorn = newGame(data).unicorns[0];
    if (!unicorn) throw new Error('No unicorn');
    for (const heading of [0, 1, 2, 3, 4, 5]) {
      const pose = { at: unicorn.at, heading };
      const spot = freeSpot(pose, data);
      const other = petSpots(pose, data).find((p) => p !== spot);
      expect(spot?.[1]).toBeGreaterThanOrEqual(other?.[1] ?? -Infinity);
    }
  });

  it('makes the unicorn wait for her while she walks over', () => {
    let s = run(newGame(data), data.walk.unicorn.rest[0] + 0.2);
    expect(s.unicorns[0]?.goal).not.toBeNull();
    s = touchUnicorn(s, 0, data);
    s = step(s, frame, data);
    expect(s.unicorns[0]?.goal).toBeNull();
  });

  it('never puts her head in its head, from whichever way she comes', () => {
    for (let i = 0; i < 8; i++) {
      const start = newGame(data);
      const unicorn = start.unicorns[0];
      if (!unicorn) throw new Error('No unicorn');
      const angle = (i / 8) * Math.PI * 2;
      const from: [number, number] = [
        unicorn.at[0] + Math.sin(angle) * 3,
        unicorn.at[1] + Math.cos(angle) * 3,
      ];
      const after = run(touchUnicorn({ ...start, hero: { ...start.hero, at: from } }, 0, data), 8);
      const u = after.unicorns[0];
      if (!u) throw new Error('No unicorn');
      expect(hearts(after), `from ${String(i)}`).toBe(data.care.pet.hearts);
      const head = inFrame(u, 0, headReach);
      const apart = Math.hypot(after.hero.at[0] - head[0], after.hero.at[1] - head[1]);
      expect(apart, `from ${String(i)}`).toBeGreaterThan(0.6);
    }
  });

  it('steps out to meet her when both its sides are blocked, and she pets it there', () => {
    // A small ranch, with the unicorn near its edge, facing out: neither shoulder fits.
    const tight: GameData = { ...data, walk: { ...data.walk, bounds: 3.5 } };
    const start = newGame(tight);
    const unicorn = {
      ...start.unicorns[0],
      at: [0, 3.1] as const,
      heading: 0,
    } as GameState['unicorns'][0];
    expect(freeSpot(unicorn, tight)).toBeNull();
    const s: GameState = { ...start, hero: { ...start.hero, at: [0, 0] }, unicorns: [unicorn] };
    const touched = touchUnicorn(s, 0, tight);
    expect(touched.unicorns[0]?.goal).not.toBeNull();
    expect(touched.unicorns[0]?.pace).toBe(tight.care.come.pace);
    const after = run(touched, 8, tight);
    expect(hearts(after)).toBe(tight.care.pet.hearts);
    expect(after.unicorns[0]?.pace).toBe(1);
  });
});

describe('the save', () => {
  it('saves and loads the game as it was, everyone standing', () => {
    const played = run(pet(atPetSpot(), 0, data), 2);
    const loaded = fromSave(toSave(played), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(hearts(loaded.state)).toBe(hearts(played));
    expect(loaded.state.hero.at).toEqual(played.hero.at);
    expect(loaded.state.rng).toBe(played.rng);
    expect(loaded.state.hero.goal).toBeNull();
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
