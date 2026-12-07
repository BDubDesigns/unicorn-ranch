import { describe, expect, it } from 'vitest';
import { mood, needs, thought, thoughtShowing } from '../src/core/mood';
import { newGame, startCare, stroke, type GameState, type UnicornState } from '../src/core/state';
import { petSpots } from '../src/core/care';
import { loadGameData } from '../src/data';

const data = loadGameData();

function withUnicorn(change: Partial<UnicornState>): GameState {
  const s = newGame(data);
  return { ...s, unicorns: s.unicorns.map((u, i) => (i === 0 ? { ...u, ...change } : u)) };
}

describe("the unicorn's card", () => {
  it('is thirsty past the thirsty mark, and happy below it', () => {
    expect(mood(withUnicorn({ thirst: data.water.thirst.thirsty }), 0, data)).toBe('thirsty');
    expect(mood(withUnicorn({ thirst: 0 }), 0, data)).toBe('happy');
  });

  it('is full of love once she has stroked it full, thirsty or not', () => {
    let s = withUnicorn({ thirst: 1 });
    const unicorn = s.unicorns[0];
    if (!unicorn) throw new Error('No unicorn');
    s = startCare({ ...s, hero: { ...s.hero, at: petSpots(unicorn, data)[0] } }, 0, data);
    s = stroke(s, data.care.pet.everyS * data.care.pet.fill, data);
    expect(mood(s, 0, data)).toBe('full');
    expect(needs(s, 0, data).love).toBe(1);
  });

  it('shows water full when it is not thirsty, and love by the hearts toward full', () => {
    const s = withUnicorn({ thirst: 0.25, given: 1 });
    expect(needs(s, 0, data).water).toBeCloseTo(0.75);
    expect(needs(s, 0, data).love).toBeCloseTo(1 / data.care.pet.fill);
  });
});

describe('the thought bubble', () => {
  it('shows water while it is thirsty, even waiting by a dry trough, but not while it drinks', () => {
    const thirsty = withUnicorn({ thirst: 1, drinking: false });
    expect(thought(thirsty, 0, data)).toBe('water');
    const waiting = { ...withUnicorn({ thirst: 1, drinking: true }), trough: 0 };
    expect(thought(waiting, 0, data)).toBe('water');
    const drinking = { ...withUnicorn({ thirst: 1, drinking: true }), trough: 0.5 };
    expect(thought(drinking, 0, data)).toBeNull();
    expect(thought(withUnicorn({ thirst: 0 }), 0, data)).toBeNull();
  });

  it('shows for a few seconds, then is gone a while, and round again', () => {
    const { showS, hideS } = data.scene.thought;
    expect(thoughtShowing(0, data)).toBe(true);
    expect(thoughtShowing(showS - 0.01, data)).toBe(true);
    expect(thoughtShowing(showS + 0.01, data)).toBe(false);
    expect(thoughtShowing(showS + hideS - 0.01, data)).toBe(false);
    expect(thoughtShowing(showS + hideS + 0.01, data)).toBe(true);
  });
});
