import { describe, expect, it } from 'vitest';
import { mood, needs, thoughtAt, thoughts, thoughtShowing } from '../src/core/mood';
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

  it('is hungry when hay is its most urgent need, and shows the hay bar red', () => {
    const s = withUnicorn({ thirst: 0, hunger: 0.9 });
    expect(mood(s, 0, data)).toBe('hungry');
    expect(needs(s, 0, data)).toMatchObject({ hungry: true, thirsty: false });
    expect(needs(s, 0, data).food).toBeCloseTo(0.1);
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

  it('shows water full when it is not thirsty, and love as the opposite of loneliness', () => {
    const s = withUnicorn({ thirst: 0.25, loneliness: 0.3 });
    expect(needs(s, 0, data).water).toBeCloseTo(0.75);
    expect(needs(s, 0, data).love).toBeCloseTo(0.7);
    expect(needs(s, 0, data).lonely).toBe(false);
  });

  it('is lonely when she is its most urgent need, and shows the love bar red', () => {
    const s = withUnicorn({ thirst: 0, hunger: 0, loneliness: 0.9 });
    expect(mood(s, 0, data)).toBe('lonely');
    expect(needs(s, 0, data)).toMatchObject({ lonely: true, thirsty: false, hungry: false });
    expect(needs(s, 0, data).love).toBeCloseTo(0.1);
  });
});

describe('the thought bubble', () => {
  it('shows water while it is thirsty, even waiting by a dry trough, but not while it drinks', () => {
    const thirsty = withUnicorn({ thirst: 1, drinking: false });
    expect(thoughts(thirsty, 0, data)).toEqual(['water']);
    const waiting = { ...withUnicorn({ thirst: 1, drinking: true }), trough: 0 };
    expect(thoughts(waiting, 0, data)).toEqual(['water']);
    const drinking = { ...withUnicorn({ thirst: 1, drinking: true }), trough: 0.5 };
    expect(thoughts(drinking, 0, data)).toEqual([]);
    expect(thoughts(withUnicorn({ thirst: 0, hunger: 0 }), 0, data)).toEqual([]);
  });

  it('shows hay while it is hungry, and the hay it wants next while it drinks', () => {
    expect(thoughts(withUnicorn({ thirst: 0, hunger: 1 }), 0, data)).toEqual(['hay']);
    const drinking = { ...withUnicorn({ thirst: 1, hunger: 1, drinking: true }), trough: 0.5 };
    expect(thoughts(drinking, 0, data)).toEqual(['hay']);
  });

  it('shows her while it wants her, taking turns with its other needs, but not while she is with it', () => {
    const lonely = withUnicorn({ thirst: 0.9, hunger: 0, loneliness: 1 });
    expect(thoughts(lonely, 0, data)).toEqual(['attention', 'water']);
    expect(thoughts({ ...lonely, caring: 0 }, 0, data)).toEqual(['water']);
  });

  it('takes turns with two needs, a picture each time, most urgent first', () => {
    const { showS, hideS } = data.scene.thought;
    const round = showS + hideS;
    const both = ['hay', 'water'] as const;
    expect(thoughtAt(both, 0.1, data)).toBe('hay');
    expect(thoughtAt(both, showS + 0.1, data)).toBeNull();
    expect(thoughtAt(both, round + 0.1, data)).toBe('water');
    expect(thoughtAt(both, round * 2 + 0.1, data)).toBe('hay');
    expect(thoughtAt([], 0.1, data)).toBeNull();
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
