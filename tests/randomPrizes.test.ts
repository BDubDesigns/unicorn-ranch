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
import { everydayPrizes, loadGameData, parseGameData, rawGameData } from '../src/data';

// The sticker book's random rows (Brandon, Dec 18: "a random cosmetic back and forth"): every row
// that has no fixed seed or crop prize gives a random everyday hair style, shirt or umbrella she
// hasn't got, if any are left.

const real = loadGameData();
const fixedRows = real.stickers.prizes.map((p) => p.row);

/**
 * The shipped data with a bigger wardrobe, to see the rule with every kind at work (today's pool
 * is all three kinds too, but the fakes are the ones it's sure of). Everyday and not starters or fixed prizes (so added to the
 * pool): two shirts, two umbrellas, a hair style. Not in it: an everyday shirt a holiday gives, a Christmas-set shirt and umbrella (a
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
const everythingReal = everydayPrizes(real).map(prizeKey);
const everythingFake = [
  ...everythingReal,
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

/**
 * Every random row in turn (the rows with no fixed prize), each prize given to the closet, until
 * none comes: what she wins, in order.
 */
function winAll(data: typeof fake): string[] {
  let closet = newCloset(data);
  const won: string[] = [];
  for (let row = 0; row < 100; row++) {
    if (data.stickers.prizes.some((p) => p.row === row + 1)) continue;
    const prize = prizeFor(row, closet, data);
    if (!prize) break;
    won.push(prizeKey(prize));
    closet = award(closet, prize);
  }
  return won;
}

describe('the random rows today (the shipped data)', () => {
  it('draw from the everyday hair styles, shirts and umbrellas: no starter, no holiday present, no fixed prize', () => {
    // Sticker prizes after Dec 18: the first seven are the book's original hair and shirts, the rest
    // Design Lab's new everyday designs (wardrobe.ts, umbrellas.ts), which Brandon picks from: drop
    // one by deleting it there and from this list.
    expect(prizePool(newCloset(real), real).map(prizeKey).sort()).toEqual([
      'hair:bob',
      'hair:braid',
      'hair:buns',
      'hair:loose',
      'hair:rainbow-tail',
      'hair:streaks',
      'hair:topknot',
      'hair:twin-braids',
      'shirt:butterfly',
      'shirt:cloud',
      'shirt:cupcake',
      'shirt:flower',
      'shirt:hearts',
      'shirt:moon',
      'shirt:snowflake',
      'shirt:stars',
      'shirt:sunny',
      'shirt:unicorn',
      'umbrella:umbrella-base-3',
      'umbrella:umbrella-base-4',
      'umbrella:umbrella-base-5',
      'umbrella:umbrella-base-6',
      'umbrella:umbrella-base-7',
    ]);
    // Listed once: nothing a fixed row gives is in the pool too.
    const fixed = real.stickers.prizes.map((p) => prizeKey(p.prize));
    for (const key of everythingReal) expect(fixed).not.toContain(key);
    for (const kind of ['hair', 'shirt', 'umbrella'] as const) {
      const starters = real.wardrobe.starters;
      for (const starter of starters[
        kind === 'hair' ? 'hair' : kind === 'shirt' ? 'shirts' : 'umbrellas'
      ]) {
        expect(everythingReal).not.toContain(`${kind}:${starter}`);
      }
    }
  });

  it('leave the fixed rows alone: 1, 2, 4 and 5 give the seeds and crops, whatever she has', () => {
    expect(fixedRows).toEqual([1, 2, 4, 5]);
    const full = closetOf(everythingReal);
    for (const { row, prize } of real.stickers.prizes) {
      expect(prizeFor(row - 1, newCloset(real), real)).toEqual(prize);
      expect(prizeFor(row - 1, full, real)).toEqual(prize);
    }
  });

  it('give rows 3 and 6 on one of each in the pool, exactly once, then no prize and no box', () => {
    const won = winAll(real);
    expect([...won].sort()).toEqual([...everythingReal].sort());
    expect(new Set(won).size).toBe(won.length);
    // A prized random row for each in the pool (row 3, then 6 on); the row after the last gives
    // nothing.
    expect(won).toHaveLength(everythingReal.length);
    const rows = fixedRows.length + won.length;
    const all = closetOf(won);
    expect(prizeFor(rows, all, real)).toBeNull();
    expect(prizeFor(rows + 40, all, real)).toBeNull();
    const { prize, placed } = stick(
      Array.from({ length: real.stickers.perRow * rows + real.stickers.perRow - 1 }, () => ({
        sticker: 'apple',
        at: [0.5, 0.5] as [number, number],
        tilt: 0,
      })),
      all,
      'owl',
      [0.5, 0.5],
      new Rng(1),
      real,
    );
    expect(placed).toHaveLength(real.stickers.perRow * (rows + 1));
    expect(prize).toBeNull();
  });

  it('are the same on every replay of the shipped game (seeded by the row)', () => {
    expect(winAll(real)).toEqual(winAll(real));
    // Row 3 of a new game: some hair style or shirt, and always that one.
    const third = prizeFor(2, newCloset(real), real);
    expect(third && prizeKey(third)).toMatch(/^(hair|shirt|umbrella):/);
    expect(prizeFor(2, newCloset(real), real)).toEqual(third);
  });
});

describe('random prizes with a bigger wardrobe', () => {
  it('draw from the everyday hair, shirts and umbrellas that are no starter, holiday or fixed prize, and the real ones', () => {
    const pool = prizePool(newCloset(fake), fake).map(prizeKey);
    expect(pool.sort()).toEqual([...everythingFake].sort());
  });

  it('leave out what she has already', () => {
    const closet = award(newCloset(fake), { kind: 'shirt', shirt: 'fake-1' });
    expect(prizePool(closet, fake).map(prizeKey)).not.toContain('shirt:fake-1');
    expect(prizePool(closet, fake)).toHaveLength(everythingFake.length - 1);
  });

  it('follow the fixed list: its rows are the list, not a draw', () => {
    for (const { row, prize } of fake.stickers.prizes) {
      expect(prizeFor(row - 1, newCloset(fake), fake)).toEqual(prize);
    }
  });

  it('are random, none twice, none a holiday’s, and run out after the last one', () => {
    const won = winAll(fake);
    expect([...won].sort()).toEqual([...everythingFake].sort());
    expect(new Set(won).size).toBe(won.length);
    for (const key of won) expect(key).not.toMatch(/xmas|given/);
    // Random: not simply the wardrobe's order (a draw that always took the first would be that).
    expect(won).not.toEqual(everythingFake);
    expect(prizeFor(fixedRows.length + won.length, closetOf(won), fake)).toBeNull();
  });

  it('are the same on a replay, and another game’s seed draws another order', () => {
    expect(winAll(fake)).toEqual(winAll(fake));
    const other = parseGameData({ ...fakeRaw, walk: { ...fakeRaw.walk, seed: 'another-ranch' } });
    const again = winAll(other);
    expect([...again].sort()).toEqual([...everythingFake].sort());
    expect(again).not.toEqual(winAll(fake));
  });

  it('fill her closet through the book: a full row gives its prize at once, and a row with none left no box', () => {
    // Stars for every prized row (the fixed ones and each random one) and one more.
    const prized = fixedRows.length + everythingFake.length;
    const rowsToFill = prized + 1;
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
    // Each fixed row its own, each other a random one in turn, then a row with no box.
    for (const { row, prize } of fake.stickers.prizes) expect(boxes[row - 1]).toBe(prizeKey(prize));
    const random = boxes.filter((_, i) => !fixedRows.includes(i + 1));
    expect(random.slice(0, -1).sort()).toEqual([...everythingFake].sort());
    expect(random.at(-1)).toBeNull();
    expect(boxes.at(-1)).toBeNull();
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

  it('lets a line be for one prize a random row could give, and refuses one nothing gives', () => {
    const withLine = (prize: string): unknown => ({
      ...rawGameData,
      voice: {
        ...rawGameData.voice,
        lines: [
          ...rawGameData.voice.lines,
          {
            id: 'prize-snowflake-test',
            who: 'narrator',
            words: 'A snowflake sweater!',
            on: 'prize',
            prize,
            cooldownS: 0,
          },
        ],
      },
    });
    // A shirt only a random row gives still gets its own line.
    expect(() => parseGameData(withLine('shirt:snowflake'))).not.toThrow();
    // A starter, or a holiday's present, is no prize a row gives.
    expect(() => parseGameData(withLine('shirt:pink'))).toThrow(/No sticker book row gives/);
    expect(() => parseGameData(withLine('hair:mohawk'))).toThrow(/No sticker book row gives/);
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
