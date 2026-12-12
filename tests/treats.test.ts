import { describe, expect, it } from 'vitest';
import { petSpots } from '../src/core/care';
import { fromSave, toSave } from '../src/core/save';
import { leaveCare, newGame, startCare, step, type GameState } from '../src/core/state';
import {
  treatsInBasket,
  atMouth,
  declines,
  feedTreat,
  fillBasket,
  holdTreat,
  holdHand,
  justHadTreat,
  loves,
  treatHearts,
} from '../src/core/treats';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const favourite = data.herd[data.unicorn.start]?.favourite ?? '';
const other = Object.keys(data.apples).find((apple) => apple !== favourite) ?? '';

/** Lara caring for her first unicorn, these apples in her basket. */
function caring(basket: Record<string, number>): GameState {
  const start = newGame(data);
  const unicorn = start.unicorns[0];
  if (!unicorn) throw new Error('No unicorn');
  const beside = { ...start, hero: { ...start.hero, at: petSpots(unicorn, data)[0] }, basket };
  return startCare(beside, 0, data);
}

/** The same game, once the last treat's long since had (`treats.cooldownS` on). */
const later = (s: GameState): GameState => ({ ...s, elapsedS: s.elapsedS + data.treats.cooldownS });

const first = (s: GameState): NonNullable<GameState['unicorns'][0]> => {
  const unicorn = s.unicorns[0];
  if (!unicorn) throw new Error('No unicorn');
  return unicorn;
};

describe('the tool tray', () => {
  it('starts with her bare hand', () => {
    expect(newGame(data).held).toEqual({ kind: 'hand' });
    expect(caring({}).held).toEqual({ kind: 'hand' });
  });

  it('puts an apple from her basket in her hand, and her hand back', () => {
    const holding = holdTreat(caring({ [favourite]: 2 }), favourite);
    expect(holding.held).toEqual({ kind: 'treat', treat: favourite });
    // Holding it doesn't use it up.
    expect(holding.basket[favourite]).toBe(2);
    expect(holdHand(holding).held).toEqual({ kind: 'hand' });
  });

  it("won't hold an apple she hasn't got, nor one away from the care view", () => {
    expect(holdTreat(caring({ [favourite]: 0 }), favourite).held).toEqual({ kind: 'hand' });
    expect(holdTreat(caring({}), other).held).toEqual({ kind: 'hand' });
    const away = { ...newGame(data), basket: { [favourite]: 1 } };
    expect(holdTreat(away, favourite).held).toEqual({ kind: 'hand' });
  });

  it('puts the apple back when she leaves the care view, and never saves it in her hand', () => {
    const holding = holdTreat(caring({ [favourite]: 1 }), favourite);
    expect(leaveCare(holding, data).held).toEqual({ kind: 'hand' });
    const loaded = fromSave(toSave(holding), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.held).toEqual({ kind: 'hand' });
    expect(loaded.state.basket[favourite]).toBe(1);
  });
});

describe('feeding an apple by hand', () => {
  it('uses it up: one fewer in her basket for each apple fed, and her hand empty again', () => {
    let s = caring({ [favourite]: 3 });
    for (let left = 2; left >= 0; left--) {
      s = feedTreat(holdTreat(later(s), favourite), data);
      expect(s.basket[favourite]).toBe(left);
      expect(s.held).toEqual({ kind: 'hand' });
    }
    expect(treatsInBasket(s)).toBe(0);
    // None left: nothing to hold, nothing to feed.
    expect(feedTreat(holdTreat(s, favourite), data)).toBe(holdTreat(s, favourite));
  });

  it('gives its favourite three hearts, any other apple one', () => {
    expect(data.treats.hearts).toEqual({ favourite: 3, other: 1 });
    const s = caring({ [favourite]: 1, [other]: 1 });
    expect(loves(first(s).look, favourite, data)).toBe(true);
    expect(loves(first(s).look, other, data)).toBe(false);
    expect(first(feedTreat(holdTreat(s, favourite), data)).hearts).toBe(3);
    expect(first(feedTreat(holdTreat(s, other), data)).hearts).toBe(1);
    expect(treatHearts(first(s).look, other, data)).toBe(data.treats.hearts.other);
  });

  it('gives hearts even when it is full of love (an apple she gives always counts)', () => {
    const s = caring({ [favourite]: 1 });
    const full = {
      ...s,
      unicorns: s.unicorns.map((u) => ({ ...u, fullUntilS: s.elapsedS + 60 })),
    };
    expect(first(feedTreat(holdTreat(full, favourite), data)).hearts).toBe(3);
  });

  it('fills a little of its belly per apple, never past full', () => {
    const s = caring({ [favourite]: 1 });
    const hungry = { ...s, unicorns: s.unicorns.map((u) => ({ ...u, hunger: 0.8 })) };
    const fed = feedTreat(holdTreat(hungry, favourite), data);
    expect(first(fed).hunger).toBeCloseTo(0.8 - data.treats.food, 9);
    const full = { ...s, unicorns: s.unicorns.map((u) => ({ ...u, hunger: 0.02 })) };
    expect(first(feedTreat(holdTreat(full, favourite), data)).hunger).toBe(0);
  });

  it("can't fill its belly with a whole harvest: hay is what fills it", () => {
    const harvest = data.orchard.harvest;
    let s = caring({ [favourite]: harvest });
    s = { ...s, unicorns: s.unicorns.map((u) => ({ ...u, hunger: 1 })) };
    for (let i = 0; i < harvest; i++) s = feedTreat(holdTreat(later(s), favourite), data);
    expect(s.basket[favourite]).toBe(0);
    expect(first(s).hunger).toBeGreaterThan(0.5);
    // And the data can't be set so that it could.
    const greedy = { ...rawGameData, treats: { ...rawGameData.treats, food: 0.4 } };
    expect(() => parseGameData(greedy)).toThrow(/would fill its belly/);
  });

  it('does nothing with a bare hand, or away from the care view', () => {
    const s = caring({ [favourite]: 1 });
    expect(feedTreat(s, data)).toBe(s);
    const holding = holdTreat(s, favourite);
    const away = { ...holding, caring: null };
    expect(feedTreat(away, data)).toBe(away);
  });

  it('keeps feeding apart from time: a step later, its hearts are still there', () => {
    const fed = feedTreat(holdTreat(caring({ [favourite]: 1 }), favourite), data);
    expect(first(step(fed, 1 / 60, data)).hearts).toBe(3);
  });
});

describe('one treat at a time', () => {
  it('politely declines another for a while: the apple stays in her hand, no hearts', () => {
    const one = feedTreat(holdTreat(caring({ [favourite]: 2 }), favourite), data);
    expect(justHadTreat(one, 0)).toBe(true);
    const offered = holdTreat(one, favourite);
    expect(declines(offered)).toBe(true);
    const declined = feedTreat(offered, data);
    expect(declined).toBe(offered);
    expect(declined.held).toEqual({ kind: 'treat', treat: favourite });
    expect(declined.basket[favourite]).toBe(1);
    expect(first(declined).hearts).toBe(3);
  });

  it('takes one again once `treats.cooldownS` of play has gone by, not a moment before', () => {
    expect(data.treats.cooldownS).toBe(120);
    const one = feedTreat(holdTreat(caring({ [favourite]: 2 }), favourite), data);
    const soon = { ...one, elapsedS: one.elapsedS + data.treats.cooldownS - 0.1 };
    expect(declines(holdTreat(soon, favourite))).toBe(true);
    let s = one;
    for (let t = 0; t < data.treats.cooldownS; t += 1 / 30) s = step(s, 1 / 30, data);
    s = { ...s, elapsedS: one.elapsedS + data.treats.cooldownS };
    const again = feedTreat(holdTreat(s, favourite), data);
    expect(first(again).hearts).toBe(6);
    expect(again.basket[favourite]).toBe(0);
  });

  it('is per unicorn: another one still takes an apple', () => {
    const one = feedTreat(holdTreat(caring({ [favourite]: 2 }), favourite), data);
    const twin = first(one);
    const two = { ...one, unicorns: [twin, { ...twin, treatUntilS: 0, hearts: 0 }], caring: 1 };
    expect(justHadTreat(two, 1)).toBe(false);
    const fed = feedTreat(holdTreat(two, favourite), data);
    expect(fed.unicorns[1]?.hearts).toBe(3);
    expect(fed.basket[favourite]).toBe(0);
  });

  it('remembers it through a save', () => {
    const one = feedTreat(holdTreat(caring({ [favourite]: 2 }), favourite), data);
    const loaded = fromSave(toSave(one), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(first(loaded.state).treatUntilS).toBe(first(one).treatUntilS);
    expect(justHadTreat(loaded.state, 0)).toBe(true);
  });
});

describe("the unicorn's mouth", () => {
  it('takes an apple let go within reach of the tip of its muzzle, not one farther off', () => {
    const mouth = [1, 1.2, 0.5] as const;
    const { mouth: reach } = data.treats;
    expect(atMouth(mouth, mouth, data)).toBe(true);
    expect(atMouth([1 + reach * 0.9, 1.2, 0.5], mouth, data)).toBe(true);
    expect(atMouth([1, 1.2 - reach * 1.1, 0.5], mouth, data)).toBe(false);
    expect(atMouth([1.3, 1.5, 0.5], mouth, data)).toBe(false);
  });
});

describe('the ?basket= link', () => {
  it('puts apples in her basket, leaving out ones that are not in the data', () => {
    const { state, unknown } = fillBasket(newGame(data), { [other]: 2, banana: 4 }, data);
    expect(state.basket).toEqual({ [other]: 2 });
    expect(unknown).toEqual(['banana']);
  });
});
