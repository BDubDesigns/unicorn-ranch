import { describe, expect, it } from 'vitest';
import {
  earned,
  heartsFor,
  keepReward,
  levelOf,
  meter,
  offering,
  putBack,
  rewardOf,
  stepLevels,
  swapped,
  topLevel,
  withHearts,
} from '../src/core/levels';
import { fromSave, toSave } from '../src/core/save';
import { newGame, step, type GameState, type UnicornState } from '../src/core/state';
import { moments, newVoice, pickLine } from '../src/core/voice';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const { ladder, celebration } = data.levels;
const own = data.herd[data.unicorn.start]?.horn ?? '';

/** Her first unicorn. */
function first(s: GameState): UnicornState {
  const unicorn = s.unicorns[0];
  if (!unicorn) throw new Error('No unicorn');
  return unicorn;
}

/** A new game with her first unicorn given this many hearts (its level as it was). */
function withGiven(hearts: number, s = newGame(data)): GameState {
  return { ...s, unicorns: s.unicorns.map((u, i) => (i === 0 ? { ...u, hearts } : u)) };
}

/** A new game with her first unicorn at this level (its hearts as they were). */
function withLevel(level: number, s = newGame(data)): GameState {
  return { ...s, unicorns: s.unicorns.map((u, i) => (i === 0 ? { ...u, level } : u)) };
}

/** Its level-up played on to the offer. */
const toOffer = (s: GameState): GameState => stepLevels(s, celebration.offerS, data);

/** The hearts a rung takes. */
const rung = (index: number): number => ladder[index]?.hearts ?? NaN;

describe('the level ladder', () => {
  it('starts at level 1, and each rung is the next level (5, 12, 22, 35 hearts to start)', () => {
    expect(levelOf(0, data)).toBe(1);
    expect(levelOf(rung(0) - 1, data)).toBe(1);
    expect(levelOf(rung(0), data)).toBe(2);
    expect(levelOf(rung(1), data)).toBe(3);
    expect(levelOf(rung(2), data)).toBe(4);
    expect(levelOf(rung(3), data)).toBe(5);
    expect(levelOf(10_000, data)).toBe(topLevel(data));
    expect(topLevel(data)).toBe(5);
    expect(heartsFor(1, data)).toBe(0);
    expect(heartsFor(3, data)).toBe(rung(1));
  });

  it('gives sparkles at 2, the gold horn at 3, the shimmer at 4 and the rainbow horn at 5', () => {
    expect(rewardOf(1, data)).toBeNull();
    expect(rewardOf(2, data)).toEqual({ kind: 'sparkles' });
    expect(rewardOf(3, data)).toEqual({ kind: 'horn', horn: 'gold' });
    expect(rewardOf(4, data)).toEqual({ kind: 'shimmer' });
    expect(rewardOf(5, data)).toEqual({ kind: 'horn', horn: 'rainbow' });
    // Only the rainbow horn's level bursts in a rainbow; the sparkle colour is its own otherwise.
    expect(ladder.map((r) => r.rainbow)).toEqual([false, false, false, true]);
  });

  it('fills its meter with its own hearts since its level, full at the top', () => {
    const at = (hearts: number, level: number): ReturnType<typeof meter> =>
      meter({ ...first(newGame(data)), hearts, level }, data);
    expect(at(0, 1)).toEqual({ level: 1, hearts: 0, need: rung(0), share: 0 });
    expect(at(rung(0) + 2, 2).hearts).toBe(2);
    expect(at(rung(0) + 2, 2).need).toBe(rung(1) - rung(0));
    expect(at(rung(3) + 50, 5).share).toBe(1);
    // Hearts past its next level, before its level-up plays: full, not more.
    expect(at(rung(1), 2).share).toBe(1);
  });

  it('refuses a ladder that goes down, or a horn that is not in the wardrobe', () => {
    const withLadder = (l: unknown[]): unknown =>
      parseGameData({ ...rawGameData, levels: { ...rawGameData.levels, ladder: l } });
    const [a, b] = rawGameData.levels.ladder;
    expect(() => withLadder([b, a])).toThrow(/more hearts than the one before/);
    const crystal = { hearts: 3, reward: { kind: 'horn', horn: 'crystal' }, ask: 'want-gold-horn' };
    expect(() => withLadder([crystal])).toThrow(/No horn called "crystal"/);
  });
});

describe('going up a level', () => {
  it('goes up when its hearts reach the next level, in its old look till the swap', () => {
    const before = withGiven(rung(0) - 1);
    expect(stepLevels(before, 0.1, data).levelUp).toBeNull();
    const s = stepLevels(withGiven(rung(0)), 0.1, data);
    expect(s.levelUp).toEqual({
      index: 0,
      level: 2,
      s: 0,
      was: { horn: own, sparkles: false, shimmer: false },
    });
    expect(first(s).level).toBe(2);
    expect(first(s).sparkles).toBe(false);
    expect(swapped(s, data)).toBe(false);
    // Just short of the swap, still its old look; then the reward's on it, before the offer.
    const nearly = stepLevels(s, celebration.swapS - 0.01, data);
    expect(first(nearly).sparkles).toBe(false);
    const on = stepLevels(nearly, 0.02, data);
    expect(swapped(on, data)).toBe(true);
    expect(first(on).sparkles).toBe(true);
    expect(offering(on, data)).toBe(false);
    // The rules' step does it too.
    expect(step(withGiven(rung(0)), 0.1, data).levelUp?.level).toBe(2);
  });

  it('celebrates, then offers: ✓ and ✗ do nothing till the offer is up', () => {
    let s = stepLevels(withGiven(rung(0)), 0.1, data);
    expect(offering(s, data)).toBe(false);
    expect(keepReward(s, data)).toBe(s);
    expect(putBack(s, data)).toBe(s);
    s = toOffer(s);
    expect(offering(s, data)).toBe(true);
  });

  it('keeps the reward on with ✓', () => {
    const s = keepReward(toOffer(stepLevels(withGiven(rung(1)), 0.1, data)), data);
    expect(s.levelUp).toBeNull();
    expect(first(s).sparkles).toBe(true);
  });

  it('puts the old one back with ✗, keeping the level (and the reward, to wear at the mirror)', () => {
    let s = withHearts(first(newGame(data)), rung(1) - 1, data);
    s = { ...s, hearts: rung(1) };
    let game = stepLevels({ ...newGame(data), unicorns: [s] }, 0.1, data);
    expect(first(game).horn).toBe(own);
    game = stepLevels(game, celebration.swapS, data);
    expect(first(game).horn).toBe('gold');
    game = putBack(toOffer(game), data);
    expect(game.levelUp).toBeNull();
    expect(first(game).horn).toBe(own);
    expect(first(game).level).toBe(3);
    expect(earned(first(game), data).horns).toEqual([own, 'gold']);
  });

  it('goes up one level at a time, each with its own celebration', () => {
    let s = stepLevels(withGiven(rung(1)), 0.1, data);
    expect(s.levelUp?.level).toBe(2);
    // Still going on: no other starts.
    s = stepLevels(s, 0.5, data);
    expect(s.levelUp?.level).toBe(2);
    s = keepReward(toOffer(s), data);
    s = stepLevels(s, 0.1, data);
    expect(s.levelUp?.level).toBe(3);
    expect(first(stepLevels(s, celebration.swapS, data)).horn).toBe('gold');
  });

  it('waits for a wild one’s introduction to finish', () => {
    const s = { ...withGiven(rung(0)), intro: { look: data.wild.look, s: 0 } };
    expect(stepLevels(s, 0.1, data).levelUp).toBeNull();
  });

  it('says its whinny as it starts and asks as the offer comes', () => {
    const before = withGiven(rung(0));
    const up = stepLevels(before, 0.1, data);
    const on = (a: GameState, b: GameState) => moments(a, b, data).map((m) => m.on);
    expect(moments(before, up, data)).toContainEqual({ on: 'levelUp', by: first(before).look });
    const offer = toOffer(up);
    expect(on(up, offer)).toContain('offer');
    expect(on(offer, stepLevels(offer, 0.1, data))).not.toContain('offer');
  });

  it('offers each reward with its own yes or no question, naming it', () => {
    const asked = ladder.map((_, index) => {
      const up = stepLevels(withGiven(rung(index), withLevel(index + 1)), 0.1, data);
      const said = moments(up, toOffer(up), data);
      return pickLine(newVoice(), said, 0, data).line?.words;
    });
    expect(asked).toEqual([
      'Do you want sparkles?',
      'Do you want to wear the gold horn?',
      'Do you want a shiny mane?',
      'Do you want to wear the rainbow horn?',
    ]);
  });

  it('lists what it has earned: its own horn first, then each horn a level gave', () => {
    const base = first(newGame(data));
    expect(earned({ ...base, level: 1 }, data)).toEqual({
      horns: [own],
      sparkles: false,
      shimmer: false,
    });
    expect(earned({ ...base, level: 5 }, data)).toEqual({
      horns: [own, 'gold', 'rainbow'],
      sparkles: true,
      shimmer: true,
    });
  });

  it('refuses an offer with no line, or a line no level offers with', () => {
    const levelsWith = (ladder: unknown[]): unknown =>
      parseGameData({ ...rawGameData, levels: { ...rawGameData.levels, ladder } });
    const [a, b, c, d] = rawGameData.levels.ladder;
    expect(() => levelsWith([{ ...a, ask: 'nope' }, b, c, d])).toThrow(
      /No voice line called "nope"/,
    );
    expect(() => levelsWith([{ ...a, ask: 'level-up' }, b, c, d])).toThrow(
      /isn't said on an offer/,
    );
    expect(() => levelsWith([a, b, c])).toThrow(
      /No level offers its reward with "want-rainbow-horn"/,
    );
  });

  it('refuses a celebration out of order, or a star over the card’s window', () => {
    const withCard = (card: object, celebration: object = {}): unknown =>
      parseGameData({
        ...rawGameData,
        levels: {
          ...rawGameData.levels,
          card: { ...rawGameData.levels.card, ...card },
          celebration: { ...rawGameData.levels.celebration, ...celebration },
        },
      });
    expect(() => withCard({}, { swapS: 0.3 })).toThrow(/before the swap/);
    expect(() => withCard({}, { offerS: celebration.swapS + 0.1 })).toThrow(/a whole gleam/);
    expect(() => withCard({ star: { px: 84, at: [0.5, 0.1] } })).toThrow(/Its star covers/);
    const focus = { ...rawGameData.levels.card.focus };
    expect(() =>
      withCard({ focus: { ...focus, horn: { ...focus.horn, from: [0, 0, 0] } } }),
    ).toThrow(/A direction to look from/);
  });

  it('sets hearts for a link: at the level they reach, wearing all it has earned', () => {
    const u = withHearts(first(newGame(data)), rung(2), data);
    expect(u).toMatchObject({ level: 4, horn: 'gold', sparkles: true, shimmer: true });
    expect(withHearts(u, 0, data)).toMatchObject({ level: 1, horn: own, sparkles: false });
  });
});

describe('levels in the save', () => {
  it('keeps each unicorn’s level and what it has on', () => {
    const s = keepReward(toOffer(stepLevels(withGiven(rung(0)), 0.1, data)), data);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(first(loaded.state)).toMatchObject({ level: 2, sparkles: true, shimmer: false });
    expect(loaded.state.levelUp).toBeNull();
  });

  it('keeps the reward of one saved mid-offer (as if kept)', () => {
    const s = toOffer(stepLevels(withGiven(rung(1) - 1, withGiven(rung(0))), 0.1, data));
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(first(loaded.state)).toMatchObject({ level: 2, sparkles: true });
  });

  it('throws away a save whose level its hearts don’t reach, or that wears what it hasn’t earned', () => {
    const tooHigh = { ...newGame(data) };
    tooHigh.unicorns = [{ ...first(tooHigh), level: 3, hearts: rung(0) }];
    expect(fromSave(toSave(tooHigh), data)).toEqual({
      problem: `level 3 with ${String(rung(0))} hearts`,
    });
    const unearned = { ...newGame(data) };
    unearned.unicorns = [{ ...first(unearned), shimmer: true, level: 2, hearts: rung(0) }];
    expect(fromSave(toSave(unearned), data)).toHaveProperty('problem');
  });

  it('throws away a save from before levels (version 10)', () => {
    const old = JSON.parse(toSave(newGame(data))) as { version: number };
    old.version = 10;
    expect(fromSave(JSON.stringify(old), data)).toHaveProperty('problem');
  });
});
