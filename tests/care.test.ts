import { describe, expect, it } from 'vitest';
import { fromSave, toSave } from '../src/core/save';
import { inReach, newGame, pet, step, touchUnicorn, type GameState } from '../src/core/state';
import { headingTo } from '../src/core/walk';
import { loadGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;

function run(state: GameState, seconds: number): GameState {
  let s = state;
  for (let t = 0; t < seconds; t += frame) s = step(s, frame, data);
  return s;
}

/** A game with Lara standing right beside the unicorn. */
function besideUnicorn(): GameState {
  const start = newGame(data);
  const unicorn = start.unicorns[0];
  if (!unicorn) throw new Error('No unicorn');
  return { ...start, hero: { ...start.hero, at: [unicorn.at[0] - 1, unicorn.at[1]] } };
}

const hearts = (s: GameState): number => s.unicorns[0]?.hearts ?? -1;

describe('petting', () => {
  it('gives hearts when she can reach the unicorn, and they turn to each other', () => {
    const start = besideUnicorn();
    const after = pet(start, 0, data);
    expect(hearts(after)).toBe(data.care.pet.hearts);
    const unicorn = after.unicorns[0];
    expect(unicorn?.heading).toBeCloseTo(headingTo(unicorn?.at ?? [0, 0], after.hero.at), 5);
    expect(after.hero.heading).toBeCloseTo(headingTo(after.hero.at, unicorn?.at ?? [0, 0]), 5);
  });

  it('gives no more than one lot of hearts per cooldown, however fast she taps', () => {
    let s = besideUnicorn();
    for (let i = 0; i < 10; i++) s = pet(s, 0, data);
    expect(hearts(s)).toBe(data.care.pet.hearts);
    s = run(s, data.care.pet.cooldownS + frame);
    s = pet(s, 0, data);
    expect(hearts(s)).toBe(data.care.pet.hearts * 2);
  });

  it('keeps the unicorn still a while after it is petted', () => {
    const after = run(pet(besideUnicorn(), 0, data), data.care.pet.restS - 0.5);
    expect(after.unicorns[0]?.goal).toBeNull();
  });

  it('walks her over when the unicorn is out of reach, and pets it when she gets there', () => {
    const start = newGame(data);
    expect(inReach(start, 0, data)).toBe(false);
    const sent = touchUnicorn(start, 0, data);
    expect(hearts(sent)).toBe(0);
    expect(sent.hero.goal?.pet).toBe(0);
    const after = run(sent, 5);
    expect(after.hero.goal).toBeNull();
    expect(hearts(after)).toBe(data.care.pet.hearts);
  });

  it('makes the unicorn wait for her while she walks over', () => {
    // Let it start wandering, then send her.
    let s = run(newGame(data), data.walk.unicorn.rest[0] + 0.2);
    expect(s.unicorns[0]?.goal).not.toBeNull();
    s = touchUnicorn(s, 0, data);
    s = step(s, frame, data);
    expect(s.unicorns[0]?.goal).toBeNull();
  });
});

describe('the save', () => {
  it('saves and loads the game as it was, everyone standing', () => {
    const played = run(pet(besideUnicorn(), 0, data), 2);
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
