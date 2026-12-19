import { describe, expect, it } from 'vitest';
import {
  chooseSticker,
  closePrize,
  newGame,
  openBook,
  placeSticker,
  startLesson,
  step,
  untiePrize,
  type GameState,
} from '../src/core/state';
import { prizeKey } from '../src/core/stickers';
import { moments, newVoice, pickLine } from '../src/core/voice';
import { standPoint } from '../src/core/walk';
import { everydayPrizes, loadGameData, parseGameData, rawGameData } from '../src/data';

// Unboxing a prize (queue 42; Brandon, Dec 14: "Can we let her pull a ribbon to untie the box and it
// falls open and reveals the item inside?"): the box comes tied; pulled loose, it falls open, the
// prize rises and Dad names it ("it seems like she didn't earn anything": row 1's seed had no line).

const data = loadGameData();
const { perRow, prizes, unbox } = data.stickers;
const frame = 1 / 60;

/** In class with stars for `rows` rows, the book open, and those rows filled (each box shut). */
function fillRows(rows: number): GameState {
  const fresh = newGame(data);
  const hero = { ...fresh.hero, at: standPoint('school', data), goal: null };
  let state = startLesson({ ...fresh, hero }, data);
  state = { ...state, school: { ...state.school, stars: rows * perRow } };
  while (state.lesson?.phase === 'in') state = step(state, 0.05, data);
  state = openBook(state, data);
  for (let i = 0; i < rows * perRow; i++) {
    if (i > 0 && i % perRow === 0) state = closePrize(untiePrize(state));
    const first = state.book?.offer[0];
    if (!first) throw new Error('Nothing offered');
    state = placeSticker(chooseSticker(state, first), [0.5, 0.5], data);
  }
  return state;
}

/** The line Dad says for a prize box, untied, stepped on till it's named (or null). */
function named(state: GameState): string | null {
  let s = untiePrize(state);
  for (let t = 0; t < unbox.sayAfterS + 1; t += frame) {
    const next = step(s, frame, data);
    const said = moments(s, next, data).filter((m) => m.on === 'prize');
    if (said.length > 0) return pickLine(newVoice(), said, next.elapsedS, data).line?.id ?? null;
    s = next;
  }
  return null;
}

describe('unboxing a prize', () => {
  it('comes tied; pulled loose once, and only with a box to untie', () => {
    const won = fillRows(1);
    expect(won.book?.prize).toEqual(prizes[0]?.prize);
    expect(won.book?.untiedS).toBeNull();
    const untied = untiePrize(won);
    expect(untied.book?.untiedS).toBe(won.elapsedS);
    // Once: pulling again changes nothing; no box, nothing.
    expect(untiePrize(step(untied, frame, data))).toEqual(step(untied, frame, data));
    const shut = closePrize(untied);
    expect(shut.book?.untiedS).toBeNull();
    expect(untiePrize(shut)).toBe(shut);
  });

  it("Dad names every prize as it rises, by its own line or its kind's", () => {
    const expected: Record<string, string> = {
      'seed:green': 'prize-green-seed',
      'crop:carrot': 'prize-carrot-seeds',
      'seed:golden': 'prize-golden-seed',
      'crop:strawberry': 'prize-strawberry-seeds',
      hair: 'prize-hair',
      shirt: 'prize-shirt',
      umbrella: 'prize-umbrella',
    };
    // Every row up to the book's last gives a prize Dad names: a fixed row's by its own line, any
    // random one (a hair style, shirt or umbrella, whichever the seed picks) by its kind's.
    const rows = prizes.length + everydayPrizes(data).length;
    for (let row = 1; row <= rows; row++) {
      const won = fillRows(row);
      const prize = won.book?.prize;
      if (!prize) throw new Error(`No prize on row ${String(row)}`);
      const key = prizeKey(prize);
      expect(named(won), key).toBe(expected[key] ?? expected[prize.kind]);
    }
  });

  it('never names it while it is still tied', () => {
    let s = fillRows(1);
    for (let t = 0; t < unbox.sayAfterS + 5; t += frame) {
      const next = step(s, frame, data);
      expect(moments(s, next, data).some((m) => m.on === 'prize')).toBe(false);
      s = next;
    }
  });
});

describe('the unboxing data', () => {
  const withUnbox = (change: Record<string, number>): unknown => ({
    ...rawGameData,
    stickers: { ...rawGameData.stickers, unbox: { ...rawGameData.stickers.unbox, ...change } },
  });

  it('opens in order: the lid, the sides, the prize rising, then its name and its ✓', () => {
    expect(() => parseGameData(withUnbox({ lidAtS: 1, sidesAtS: 0.5 }))).toThrow(
      /The sides fall before the lid pops/,
    );
    // The ribbon's off before the box opens (round 2: "the ribbon unties, each edge of the box
    // falls open"), and its loose end lies along the band down the front.
    expect(() => parseGameData(withUnbox({ bandsS: 2 }))).toThrow(
      /The lid pops before the ribbon is off/,
    );
    expect(() =>
      parseGameData({
        ...rawGameData,
        stickers: {
          ...rawGameData.stickers,
          unbox: { ...rawGameData.stickers.unbox, end: { across: 40 } },
        },
      }),
    ).toThrow(/Not along the band down the box’s front/);
    expect(() => parseGameData(withUnbox({ riseAtS: 0.2 }))).toThrow(
      /It rises before the sides fall/,
    );
    expect(() => parseGameData(withUnbox({ takeAtS: 1 }))).toThrow(
      /The ✓ comes before the prize has risen/,
    );
  });

  it('a prize line names a prize a row gives, and only a prize line does; every prize has one', () => {
    const lines = (change: (l: (typeof rawGameData.voice.lines)[number]) => object): unknown => ({
      ...rawGameData,
      voice: { ...rawGameData.voice, lines: rawGameData.voice.lines.map(change) },
    });
    expect(() =>
      parseGameData(lines((l) => (l.id === 'prize-hair' ? { ...l, prize: 'hair:mohawk' } : l))),
    ).toThrow(/No sticker book row gives "hair:mohawk"/);
    expect(() =>
      parseGameData(lines((l) => (l.id === 'treat' ? { ...l, prize: 'hair' } : l))),
    ).toThrow(/Only a prize line is about a prize/);
    const noShirts = {
      ...rawGameData,
      voice: {
        ...rawGameData.voice,
        lines: rawGameData.voice.lines.filter((l) => l.id !== 'prize-shirt'),
      },
    };
    expect(() => parseGameData(noShirts)).toThrow(/No prize line for shirt/);
  });
});
