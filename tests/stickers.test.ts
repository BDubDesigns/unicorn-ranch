import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { fromSave, toSave } from '../src/core/save';
import {
  chooseSticker,
  closeBook,
  closePrize,
  leaveSchool,
  newGame,
  openBook,
  placeSticker,
  startLesson,
  step,
  tapStar,
  type GameState,
} from '../src/core/state';
import {
  award,
  bookProblem,
  inRowNow,
  newCloset,
  offerFor,
  prizeFor,
  rowNow,
  rowsOf,
  stick,
  toPlace,
  type Placed,
} from '../src/core/stickers';
import { standPoint } from '../src/core/walk';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const { perRow, choices, pool, prizes } = data.stickers;
const ids = pool.map((s) => s.id);

/** A sticker in the book, in the middle of its room. */
const at = (sticker: string): Placed => ({ sticker, at: [0.5, 0.5], tilt: 0 });

/** In class with this many stars to place (a lesson just started, past the door). */
function inClass(stars: number): GameState {
  const fresh = newGame(data);
  const hero = { ...fresh.hero, at: standPoint('school', data), goal: null };
  let state = startLesson({ ...fresh, hero }, data);
  state = { ...state, school: { ...state.school, stars } };
  // Through the door's fade, into the owl's hello.
  while (state.lesson?.phase === 'in') state = step(state, 0.05, data);
  return state;
}

/** Takes the first sticker offered and sticks it at the middle of the row. */
function placeOne(state: GameState): GameState {
  const first = state.book?.offer[0];
  if (!first) throw new Error('Nothing offered');
  return placeSticker(chooseSticker(state, first), [0.5, 0.5], data);
}

describe('the pick', () => {
  it('offers three different stickers from the pool, none already in the row, over many seeds', () => {
    for (let seed = 0; seed < 300; seed++) {
      const rng = new Rng(seed);
      // A row with 0 to perRow - 1 stickers in it already (after some full rows).
      const full = rng.int(0, 3) * perRow;
      const inRow = rng.int(0, perRow - 1);
      const placed: Placed[] = [];
      for (let i = 0; i < full + inRow; i++) {
        const row = inRowNow(placed, data).map((p) => p.sticker);
        placed.push(at(rng.pick(ids.filter((id) => !row.includes(id)))));
      }
      const offer = offerFor(placed, rng, data);
      expect(offer).toHaveLength(choices);
      expect(new Set(offer).size).toBe(choices);
      const row = inRowNow(placed, data).map((p) => p.sticker);
      expect(row).toHaveLength(inRow);
      for (const id of offer) {
        expect(ids).toContain(id);
        expect(row).not.toContain(id);
      }
    }
  });

  it('can offer one from an earlier row again on the next (stickers repeat across rows)', () => {
    const placed = ids.slice(0, perRow).map(at);
    let seen = false;
    for (let seed = 0; seed < 200 && !seen; seed++) {
      const offer = offerFor(placed, new Rng(seed), data);
      seen = offer.some((id) => ids.slice(0, perRow).includes(id));
    }
    expect(seen).toBe(true);
  });

  it('is the same pick from the same seed (it replays)', () => {
    const placed = [at('apple'), at('owl')];
    expect(offerFor(placed, new Rng(42), data)).toEqual(offerFor(placed, new Rng(42), data));
  });

  it('never offers a sticker already in the row, through a whole book in play', () => {
    let state = openBook(inClass(perRow * 3 + 2), data);
    while (state.book && state.book.offer.length > 0) {
      const row = inRowNow(state.stickers, data).map((p) => p.sticker);
      for (const id of state.book.offer) expect(row).not.toContain(id);
      state = placeOne(state);
      state = closePrize(state);
    }
    expect(state.stickers).toHaveLength(perRow * 3 + 2);
    expect(bookProblem(state.stickers, data)).toBeNull();
  });
});

describe('the rows', () => {
  it('fills perRow to a row, and always has a row to put the next in', () => {
    expect(rowsOf([], data)).toEqual([[]]);
    const placed = ids.slice(0, perRow + 1).map(at);
    expect(rowNow(placed, data)).toBe(1);
    expect(rowsOf(placed, data).map((r) => r.length)).toEqual([perRow, 1]);
    expect(rowsOf(placed.slice(0, perRow), data).map((r) => r.length)).toEqual([perRow, 0]);
  });

  it('keeps a sticker where she let go, inside its row, at a slight tilt', () => {
    const rng = new Rng(7);
    const { placed } = stick([], 'apple', [0.25, 0.8], rng, data);
    expect(placed[0]?.at).toEqual([0.25, 0.8]);
    expect(Math.abs(placed[0]?.tilt ?? 99)).toBeLessThanOrEqual(data.stickers.look.tiltDeg);
    const edge = stick([], 'apple', [-3, 4], rng, data).placed[0];
    expect(edge?.at).toEqual([0, 1]);
  });

  it('counts stars not yet stickers', () => {
    expect(toPlace(3, [at('apple')])).toBe(2);
    expect(toPlace(1, [at('apple'), at('owl')])).toBe(0);
  });
});

describe('the prizes', () => {
  it('are green seed, a hair style, a shirt, golden seed, in that order', () => {
    expect(prizes.map((p) => p.kind)).toEqual(['seed', 'hair', 'shirt', 'seed']);
    expect(prizes[0]).toEqual({ kind: 'seed', apple: 'green' });
    expect(prizes[3]).toEqual({ kind: 'seed', apple: 'golden' });
  });

  it('gives each full row the next prize, exactly once, and none past the end of the list', () => {
    let state = openBook(inClass(perRow * (prizes.length + 1)), data);
    const given: unknown[] = [];
    let stuck = 0;
    while (state.book && state.book.offer.length > 0) {
      state = placeOne(state);
      stuck++;
      if (state.book?.prize) given.push(state.book.prize);
      // Only the row's last sticker opens the box.
      expect(state.book?.prize !== null).toBe(
        stuck % perRow === 0 && stuck / perRow <= prizes.length,
      );
      state = closePrize(state);
    }
    expect(given).toEqual(prizes);
    expect(state.seeds).toEqual({ green: 1, golden: 1 });
    expect(state.closet.hair).toEqual([data.hero.hair, 'loose']);
    expect(state.closet.shirts).toEqual([data.hero.shirt, 'sunny']);
    // The row after the list ran out filled with stickers and gave nothing.
    expect(state.stickers).toHaveLength(perRow * (prizes.length + 1));
    expect(prizeFor(prizes.length, data)).toBeNull();
  });

  it('puts a seed in her seeds and unlocks clothes once, whatever comes again', () => {
    const closet = newCloset(data);
    const seed = award({}, closet, { kind: 'seed', apple: 'green' });
    expect(seed.seeds).toEqual({ green: 1 });
    const hair = award(seed.seeds, seed.closet, { kind: 'hair', hair: 'loose' });
    const again = award(hair.seeds, hair.closet, { kind: 'hair', hair: 'loose' });
    expect(again.closet.hair).toEqual([data.hero.hair, 'loose']);
    expect(award({}, closet, null)).toEqual({ seeds: {}, closet });
  });

  it('a prize given is never given again on a reload', () => {
    let state = openBook(inClass(perRow), data);
    for (let i = 0; i < perRow; i++) state = closePrize(placeOne(state));
    const loaded = fromSave(toSave(state), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.seeds).toEqual({ green: 1 });
    expect(loaded.state.stickers).toEqual(state.stickers);
    // Opened again with no stars left: just looking, nothing given.
    const again = openBook(inClass(perRow), data);
    expect(again.book?.offer.length).toBeGreaterThan(0);
    const looking = openBook({ ...loaded.state, lesson: again.lesson }, data);
    expect(looking.book?.offer).toEqual([]);
    expect(looking.seeds).toEqual({ green: 1 });
  });
});

describe('the book in class', () => {
  it('opens as her tapped gold star lands, and the lesson waits on it', () => {
    let state = inClass(0);
    expect(state.book).toBeNull();
    // Skip to the gold star, just given.
    const lesson = state.lesson;
    if (!lesson) throw new Error('No lesson');
    state = {
      ...state,
      lesson: { ...lesson, phase: 'star', s: 0 },
      school: { ...state.school, stars: 1 },
    };
    // Untapped, it waits.
    for (let t = 0; t < 10; t += 0.1) state = step(state, 0.1, data);
    expect(state.lesson?.phase).toBe('star');
    expect(state.book).toBeNull();
    state = tapStar(state, data);
    while (state.lesson?.phase === 'swoop') state = step(state, 0.1, data);
    expect(state.lesson?.phase).toBe('book');
    expect(state.book?.offer).toHaveLength(choices);
    // While it's open the lesson holds still.
    const s = state.lesson?.s;
    state = step(state, 0.5, data);
    expect(state.lesson?.s).toBe(s);
    // Her sticker placed and the book shut, the owl asks about another lesson.
    state = closeBook(placeOne(state));
    expect(state.stickers).toHaveLength(1);
    expect(state.lesson?.phase).toBe('done');
  });

  it('opens from the 📖 any time in class, and shuts as she goes out', () => {
    let state = inClass(0);
    state = openBook(state, data);
    expect(state.book?.offer).toEqual([]);
    expect(leaveSchool(state, data).book).toBeNull();
    // After the lesson too, the owl's question up.
    const lesson = state.lesson;
    if (!lesson) throw new Error('No lesson');
    const done = openBook({ ...closeBook(state), lesson: { ...lesson, phase: 'done' } }, data);
    expect(done.book).not.toBeNull();
    expect(closeBook(done).lesson?.phase).toBe('done');
  });

  it("only opens in class, and a sticker she didn't take can't be placed", () => {
    expect(openBook(newGame(data), data).book).toBeNull();
    const state = openBook(inClass(1), data);
    const offered = state.book?.offer ?? [];
    const other = ids.find((id) => !offered.includes(id)) ?? '';
    expect(chooseSticker(state, other)).toBe(state);
    expect(placeSticker(state, [0.5, 0.5], data)).toBe(state);
    expect(closeBook(state).book).toBeNull();
  });
});

describe('the save', () => {
  it('keeps each sticker where she put it, her seeds and closet', () => {
    let state = openBook(inClass(2), data);
    state = placeSticker(chooseSticker(state, state.book?.offer[1] ?? ''), [0.1, 0.9], data);
    const loaded = fromSave(toSave(state), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.stickers).toEqual(state.stickers);
    expect(loaded.state.stickers[0]?.at).toEqual([0.1, 0.9]);
    expect(loaded.state.closet).toEqual(state.closet);
    expect(loaded.state.book).toBeNull();
  });

  it("throws away a book that doesn't fit: a sticker twice in a row, one not in the pool", () => {
    const state = { ...newGame(data), school: { ...newGame(data).school, stars: 4 } };
    const twice = { ...state, stickers: [at('apple'), at('apple')] };
    expect(fromSave(toSave(twice), data)).toHaveProperty('problem');
    const unknown = { ...state, stickers: [at('dragon')] };
    expect(fromSave(toSave(unknown), data)).toHaveProperty('problem');
    const more = { ...state, stickers: ids.slice(0, 5).map(at) };
    expect(fromSave(toSave(more), data)).toHaveProperty('problem');
    // Twice across rows is fine.
    const rows = { ...state, stickers: [...ids.slice(0, perRow), 'apple'].map(at) };
    const ok = { ...rows, school: { ...rows.school, stars: perRow + 1 } };
    expect(fromSave(toSave(ok), data)).toHaveProperty('state');
  });
});

describe('the data', () => {
  it('has the 16 agreed stickers, each with art that exists once it has a path', () => {
    expect(pool).toHaveLength(16);
    for (const sticker of pool) {
      if (sticker.art !== null) {
        expect(existsSync(join(import.meta.dirname, '..', 'public', sticker.art))).toBe(true);
      }
    }
  });

  it('refuses a pool too small to always offer three, and a prize that is not there', () => {
    const small = {
      ...rawGameData,
      stickers: { ...rawGameData.stickers, pool: rawGameData.stickers.pool.slice(0, 5) },
    };
    expect(() => parseGameData(small)).toThrow(/can't always offer/);
    const badPrize = {
      ...rawGameData,
      stickers: { ...rawGameData.stickers, prizes: [{ kind: 'shirt' as const, shirt: 'cape' }] },
    };
    expect(() => parseGameData(badPrize)).toThrow(/No shirt called "cape"/);
    const twice = {
      ...rawGameData,
      stickers: {
        ...rawGameData.stickers,
        pool: [...rawGameData.stickers.pool, rawGameData.stickers.pool[0]],
      },
    };
    expect(() => parseGameData(twice)).toThrow(/Two stickers called "apple"/);
  });
});
