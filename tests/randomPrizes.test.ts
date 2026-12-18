import { describe, expect, it } from 'vitest';
import {
  chooseSticker,
  closePrize,
  newGame,
  openBook,
  placeSticker,
  startLesson,
  step,
  type GameState,
} from '../src/core/state';
import { standPoint } from '../src/core/walk';
import { award, newCloset, prizeFor, prizeKey, prizePool, stick } from '../src/core/stickers';
import { Rng } from '../src/core/rng';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

// The sticker book after its list of prizes (Brandon, Dec 18): a full row gives a random everyday
// hair style, shirt or umbrella she hasn't got, if any are left.

const real = loadGameData();
const rows = real.stickers.prizes.length;

/**
 * The shipped data with a bigger wardrobe, to see the rule at work: today nothing is left to give.
 * Everyday and not starters or fixed prizes (so in the pool): two shirts, two umbrellas, a hair
 * style. Not in it: an everyday shirt a holiday gives, a Christmas-set shirt and umbrella (a
 * holiday's own drawer), and the ones a row or a starter already gives.
 */
const { wardrobe } = rawGameData;
const fakeRaw = {
  ...rawGameData,
  wardrobe: {
    ...wardrobe,
    hair: { ...wardrobe.hair, fancy: wardrobe.hair.loose },
    shirts: {
      ...wardrobe.shirts,
      'fake-1': wardrobe.shirts.sunny,
      'fake-2': wardrobe.shirts.sunny,
      'fake-given': wardrobe.shirts.sunny,
      'fake-xmas': { ...wardrobe.shirts.sunny, set: 'christmas' },
    },
    umbrellas: {
      ...wardrobe.umbrellas,
      'fake-umbrella-1': wardrobe.umbrellas['umbrella-base-1'],
      'fake-umbrella-2': wardrobe.umbrellas['umbrella-base-1'],
      'fake-umbrella-xmas': wardrobe.umbrellas['umbrella-christmas-1'],
    },
  },
  holidays: rawGameData.holidays.map((h, i) =>
    i === 0 ? { ...h, shirts: [...h.shirts, 'fake-given'] } : h,
  ),
};
const fake = parseGameData(fakeRaw);
const everythingFake = [
  'hair:fancy',
  'shirt:fake-1',
  'shirt:fake-2',
  'umbrella:fake-umbrella-1',
  'umbrella:fake-umbrella-2',
];

/** In class with this many stars to place (a lesson just started, past the door). */
function inClass(stars: number): GameState {
  const fresh = newGame(fake);
  const hero = { ...fresh.hero, at: standPoint('school', fake), goal: null };
  let state = startLesson({ ...fresh, hero }, fake);
  state = { ...state, school: { ...state.school, stars } };
  while (state.lesson?.phase === 'in') state = step(state, 0.05, fake);
  return state;
}

/** Rows after the list, one at a time: each prize, given to the closet, until none comes. */
function winAll(data: typeof fake): string[] {
  let closet = newCloset(data);
  const won: string[] = [];
  for (let row = data.stickers.prizes.length; row < data.stickers.prizes.length + 50; row++) {
    const prize = prizeFor(row, closet, data);
    if (!prize) break;
    won.push(prizeKey(prize));
    closet = award(closet, prize);
  }
  return won;
}

describe('the pool today (the shipped data)', () => {
  it('is empty: every everyday hair style, shirt and umbrella is a starter or a fixed prize', () => {
    expect(prizePool(newCloset(real), real)).toEqual([]);
    // Even with nothing in her closet at all.
    expect(prizePool({ hair: [], shirts: [], umbrellas: [] }, real)).toEqual([]);
  });

  it('gives a full row past the list no prize and no box', () => {
    expect(prizeFor(rows, newCloset(real), real)).toBeNull();
    expect(prizeFor(rows + 40, newCloset(real), real)).toBeNull();
    const { prize, placed } = stick(
      Array.from({ length: real.stickers.perRow * rows + real.stickers.perRow - 1 }, () => ({
        sticker: 'apple',
        at: [0.5, 0.5] as [number, number],
        tilt: 0,
      })),
      newCloset(real),
      'owl',
      [0.5, 0.5],
      new Rng(1),
      real,
    );
    expect(placed).toHaveLength(real.stickers.perRow * (rows + 1));
    expect(prize).toBeNull();
  });
});

describe('random prizes with a bigger wardrobe', () => {
  it('draw from the everyday hair, shirts and umbrellas that are no starter, holiday or fixed prize', () => {
    const pool = prizePool(newCloset(fake), fake).map(prizeKey);
    expect(pool.sort()).toEqual([...everythingFake].sort());
  });

  it('leave out what she has already', () => {
    const closet = award(newCloset(fake), { kind: 'shirt', shirt: 'fake-1' });
    expect(prizePool(closet, fake).map(prizeKey)).not.toContain('shirt:fake-1');
    expect(prizePool(closet, fake)).toHaveLength(everythingFake.length - 1);
  });

  it('follow the fixed list: its rows are the list, not a draw', () => {
    for (const [row, prize] of fake.stickers.prizes.entries()) {
      expect(prizeFor(row, newCloset(fake), fake)).toEqual(prize);
    }
  });

  it('are random, none twice, none a holiday’s, and run out after the last one', () => {
    const won = winAll(fake);
    expect([...won].sort()).toEqual([...everythingFake].sort());
    expect(new Set(won).size).toBe(won.length);
    for (const key of won) expect(key).not.toMatch(/xmas|given/);
    // Random: not simply the wardrobe's order (a draw that always took the first would be that).
    expect(won).not.toEqual(everythingFake);
    expect(prizeFor(rows + won.length, closetOf(won), fake)).toBeNull();
  });

  it('are the same on a replay, and another game’s seed draws another order', () => {
    expect(winAll(fake)).toEqual(winAll(fake));
    const other = parseGameData({ ...fakeRaw, walk: { ...fakeRaw.walk, seed: 'another-ranch' } });
    const again = winAll(other);
    expect([...again].sort()).toEqual([...everythingFake].sort());
    expect(again).not.toEqual(winAll(fake));
  });

  it('fill her closet through the book: a full row gives its prize at once, and a row with none left no box', () => {
    // Stars for every row of the list, the five random ones and one more.
    const rowsToFill = rows + everythingFake.length + 1;
    let state = openBook(inClass(rowsToFill * fake.stickers.perRow), fake);
    const boxes: (string | null)[] = [];
    for (let i = 0; i < rowsToFill * fake.stickers.perRow; i++) {
      const first = state.book?.offer[0];
      if (!first) throw new Error('Nothing offered');
      state = placeSticker(chooseSticker(state, first), [0.5, 0.5], fake);
      if (i % fake.stickers.perRow === fake.stickers.perRow - 1) {
        const prize = state.book?.prize;
        boxes.push(prize ? prizeKey(prize) : null);
      } else {
        expect(state.book?.prize).toBeNull();
      }
      state = closePrize(state);
    }
    // The list's rows, then each random one in turn, then a row with no box.
    expect(boxes.slice(rows).filter((b) => b !== null)).toHaveLength(everythingFake.length);
    expect(boxes.at(-1)).toBeNull();
    expect(boxes.slice(0, rows)).toEqual(fake.stickers.prizes.map(prizeKey));
    for (const key of everythingFake) {
      const [kind, name] = key.split(':') as ['hair' | 'shirt' | 'umbrella', string];
      const list =
        state.closet[kind === 'hair' ? 'hair' : kind === 'shirt' ? 'shirts' : 'umbrellas'];
      expect(list, key).toContain(name);
    }
  });
});

describe('the random prizes’ data', () => {
  it('needs a line of Dad’s for each kind, and each kind once', () => {
    expect(() =>
      parseGameData({
        ...rawGameData,
        stickers: { ...rawGameData.stickers, prizesAfter: { random: ['hair', 'hair'] } },
      }),
    ).toThrow(/"hair" is listed twice/);
    expect(() =>
      parseGameData({
        ...rawGameData,
        stickers: { ...rawGameData.stickers, prizesAfter: { random: [] } },
      }),
    ).toThrow();
  });
});

/** A closet with these prizes ('kind:name') in it, as it is after winning them. */
function closetOf(keys: string[]): ReturnType<typeof newCloset> {
  let closet = newCloset(fake);
  for (const key of keys) {
    const [kind, name = ''] = key.split(':');
    const prize =
      kind === 'hair'
        ? ({ kind, hair: name } as const)
        : kind === 'shirt'
          ? ({ kind, shirt: name } as const)
          : ({ kind: 'umbrella', umbrella: name } as const);
    closet = award(closet, prize);
  }
  return closet;
}
