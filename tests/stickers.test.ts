import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { fromSave, toSave } from '../src/core/save';
import {
  chooseSticker,
  closeBook,
  closePrize,
  giveSeed,
  hasSeed,
  leaveSchool,
  liftSticker,
  newGame,
  openBook,
  placeSticker,
  putStickerBack,
  startLesson,
  step,
  tapStar,
  type GameState,
} from '../src/core/state';
import {
  award,
  bookProblem,
  inRowNow,
  movable,
  moveSticker,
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
import {
  everydayPrizes,
  loadGameData,
  parseGameData,
  prizeKey,
  rawGameData,
  type Prize,
} from '../src/data';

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
    const { placed } = stick([], newCloset(data), 'apple', [0.25, 0.8], rng, data);
    expect(placed[0]?.at).toEqual([0.25, 0.8]);
    expect(Math.abs(placed[0]?.tilt ?? 99)).toBeLessThanOrEqual(data.stickers.look.tiltDeg);
    const edge = stick([], newCloset(data), 'apple', [-3, 4], rng, data).placed[0];
    expect(edge?.at).toEqual([0, 1]);
  });

  it('counts stars not yet stickers', () => {
    expect(toPlace(3, [at('apple')])).toBe(2);
    expect(toPlace(1, [at('apple'), at('owl')])).toBe(0);
  });
});

describe('the prizes', () => {
  it('fixed rows: green seed, carrot seeds, then golden seed and strawberry seeds; 3 stickers a row', () => {
    expect(perRow).toBe(3);
    expect(prizes).toEqual([
      { row: 1, prize: { kind: 'seed', apple: 'green' } },
      { row: 2, prize: { kind: 'crop', crop: 'carrot' } },
      { row: 4, prize: { kind: 'seed', apple: 'golden' } },
      { row: 5, prize: { kind: 'crop', crop: 'strawberry' } },
    ]);
  });

  it('every other row gives a random everyday hair style, shirt or umbrella, each once: the book lasts as many rows as there are designs', () => {
    // (Brandon, Dec 18: the hair styles and shirts moved from fixed rows into a random pool.)
    const keys = everydayPrizes(data).map(prizeKey);
    expect(keys.sort()).toEqual([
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
    expect(keys).toHaveLength(23);
  });

  it('gives each full row its prize, exactly once, and none past the book’s last row', () => {
    const rows = prizes.length + everydayPrizes(data).length;
    let state = openBook(inClass(perRow * (rows + 1)), data);
    const given: Prize[] = [];
    let stuck = 0;
    while (state.book && state.book.offer.length > 0) {
      state = placeOne(state);
      stuck++;
      if (state.book?.prize) given.push(state.book.prize);
      // Only the row's last sticker opens the box.
      expect(state.book?.prize !== null).toBe(stuck % perRow === 0 && stuck / perRow <= rows);
      state = closePrize(state);
    }
    expect(given).toHaveLength(rows);
    // The fixed rows come as listed, wherever they sit.
    for (const { row, prize } of prizes) expect(given[row - 1]).toEqual(prize);
    // Every other row is a hair style or shirt, and across them every one in the pool exactly once.
    const random = given.filter((_, i) => !prizes.some((p) => p.row === i + 1));
    expect(random.every((p) => ['hair', 'shirt', 'umbrella'].includes(p.kind))).toBe(true);
    expect(random.map(prizeKey).sort()).toEqual(everydayPrizes(data).map(prizeKey).sort());
    expect(state.seeds).toEqual({ green: 1, golden: 1 });
    expect(state.cropSeeds).toEqual(['carrot', 'strawberry']);
    const { starters } = data.wardrobe;
    const won = random.map(prizeKey);
    const wonOf = (kind: string): string[] =>
      won.filter((k) => k.startsWith(`${kind}:`)).map((k) => k.slice(kind.length + 1));
    expect([...state.closet.hair].sort()).toEqual([...starters.hair, ...wonOf('hair')].sort());
    expect([...state.closet.shirts].sort()).toEqual([...starters.shirts, ...wonOf('shirt')].sort());
    expect([...state.closet.umbrellas].sort()).toEqual(
      [...starters.umbrellas, ...wonOf('umbrella')].sort(),
    );
    // The original three hair styles and four shirts are all in there.
    for (const hair of ['loose', 'buns', 'braid']) expect(state.closet.hair).toContain(hair);
    for (const shirt of ['sunny', 'hearts', 'stars', 'snowflake']) {
      expect(state.closet.shirts).toContain(shirt);
    }
    // The row after the last prize filled with stickers and gave nothing.
    expect(state.stickers).toHaveLength(perRow * (rows + 1));
    expect(prizeFor(rows, state.closet, data)).toBeNull();
  });

  it('unlocks clothes once, whatever comes again, and leaves seeds to planting', () => {
    const closet = newCloset(data);
    expect(award(closet, { kind: 'seed', apple: 'green' })).toBe(closet);
    expect(award(closet, { kind: 'crop', crop: 'carrot' })).toBe(closet);
    const hair = award(closet, { kind: 'hair', hair: 'loose' });
    const again = award(hair, { kind: 'hair', hair: 'loose' });
    expect(again.hair).toEqual([...data.wardrobe.starters.hair, 'loose']);
    expect(award(closet, null)).toBe(closet);
  });

  it("puts a seed prize in planting's seeds, by planting's rule (one of each)", () => {
    let state = openBook(inClass(perRow), data);
    for (let i = 0; i < perRow; i++) state = closePrize(placeOne(state));
    expect(state.seeds).toEqual({ green: 1 });
    expect(hasSeed(state)).toBe(true);
    // Already holding a green seed, another green seed prize wouldn't add a second.
    expect(giveSeed(state, 'green', data).seeds).toEqual({ green: 1 });
  });

  it('fills rows past the end of the list gracefully: stickers go in, no box, nothing given', () => {
    const given = prizes.length + everydayPrizes(data).length;
    const rows = given + 2;
    let state = openBook(inClass(perRow * rows), data);
    for (let i = 0; i < perRow * rows; i++) {
      state = placeOne(state);
      if (i >= perRow * given) expect(state.book?.prize).toBeNull();
      state = closePrize(state);
    }
    expect(state.stickers).toHaveLength(perRow * rows);
    expect(rowsOf(state.stickers, data)).toHaveLength(rows + 1);
    expect(state.book?.offer).toEqual([]);
    expect(bookProblem(state.stickers, data)).toBeNull();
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

describe('moving a sticker', () => {
  /** In class with stickers in her row (none in a full one), the book open and nothing to place. */
  function withRow(inRow: number, fullRows = 0): GameState {
    const stars = fullRows * perRow + inRow;
    let state = openBook(inClass(stars), data);
    for (let i = 0; i < stars; i++) state = closePrize(placeOne(state));
    return state;
  }

  it('picks up one in the row she is filling and presses it down somewhere else, at a new tilt', () => {
    let state = withRow(2);
    const before = state.stickers;
    state = liftSticker(state, 1, data);
    expect(state.book?.moving).toBe(1);
    expect(state.book?.chosen).toBeNull();
    state = placeSticker(state, [0.95, 0.1], data);
    expect(state.book?.moving).toBeNull();
    expect(state.stickers).toHaveLength(before.length);
    expect(state.stickers[1]?.sticker).toBe(before[1]?.sticker);
    expect(state.stickers[1]?.at).toEqual([0.95, 0.1]);
    expect(Math.abs(state.stickers[1]?.tilt ?? 99)).toBeLessThanOrEqual(data.stickers.look.tiltDeg);
    // The others stay exactly where they were.
    expect(state.stickers[0]).toEqual(before[0]);
    // Saved where she moved it.
    const loaded = fromSave(toSave(state), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.stickers[1]?.at).toEqual([0.95, 0.1]);
  });

  it('never moves one in a full row, nor while she holds a new one or a prize box is open', () => {
    // A full row (its prize given) and one sticker in the next.
    let state = withRow(1, 1);
    for (let i = 0; i < perRow; i++) expect(liftSticker(state, i, data)).toBe(state);
    expect(liftSticker(state, perRow, data).book?.moving).toBe(perRow);
    expect(liftSticker(state, perRow + 1, data)).toBe(state);
    expect(liftSticker(state, -1, data)).toBe(state);
    // Holding a new one.
    state = openBook(inClass(2), data);
    state = closePrize(placeOne(state));
    const holding = chooseSticker(state, state.book?.offer[0] ?? '');
    expect(liftSticker(holding, 0, data)).toBe(holding);
    // Moving one, she can't take a new one at the same time.
    const lifted = liftSticker(state, 0, data);
    expect(chooseSticker(lifted, lifted.book?.offer[0] ?? '')).toBe(lifted);
    // A row's last sticker in: its prize box is open, nothing moves till it's shut.
    let full = openBook(inClass(perRow), data);
    for (let i = 0; i < perRow; i++) full = placeOne(full);
    expect(full.book?.prize).not.toBeNull();
    expect(liftSticker(full, 0, data)).toBe(full);
  });

  it('never gives or takes away a prize, however often she moves them', () => {
    let state = withRow(perRow - 1, 1);
    const seeds = state.seeds;
    const closet = state.closet;
    for (let n = 0; n < 20; n++) {
      const index = perRow + (n % (perRow - 1));
      state = placeSticker(liftSticker(state, index, data), [(n % 5) / 4, 0.5], data);
      expect(state.book?.prize).toBeNull();
    }
    expect(state.stickers).toHaveLength(perRow * 2 - 1);
    expect(state.seeds).toEqual(seeds);
    expect(state.closet).toEqual(closet);
    expect(rowsOf(state.stickers, data).map((r) => r.length)).toEqual([perRow, perRow - 1]);
  });

  it('let go away from the row, it goes back where it was', () => {
    const state = withRow(2);
    const lifted = liftSticker(state, 0, data);
    const back = putStickerBack(lifted);
    expect(back.book?.moving).toBeNull();
    expect(back.stickers).toBe(state.stickers);
    expect(putStickerBack(state)).toBe(state);
  });

  it('keeps the rule apart: moveSticker leaves a full row as it is', () => {
    const placed = ids.slice(0, perRow + 1).map(at);
    expect(movable(placed, 0, data)).toBe(false);
    expect(movable(placed, perRow, data)).toBe(true);
    expect(moveSticker(placed, 0, [1, 1], new Rng(1), data)).toEqual(placed);
    const moved = moveSticker(placed, perRow, [0, 0], new Rng(1), data);
    expect(moved[perRow]?.at).toEqual([0, 0]);
    expect(moved.slice(0, perRow)).toEqual(placed.slice(0, perRow));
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
      // One too few to offer three with a row all but full.
      stickers: {
        ...rawGameData.stickers,
        pool: rawGameData.stickers.pool.slice(0, perRow - 1 + choices - 1),
      },
    };
    expect(() => parseGameData(small)).toThrow(/can't always offer/);
    const badPrize = {
      ...rawGameData,
      stickers: {
        ...rawGameData.stickers,
        prizes: [{ row: 1, prize: { kind: 'shirt' as const, shirt: 'cape' } }],
      },
    };
    expect(() => parseGameData(badPrize)).toThrow(/No shirt called "cape"/);
    // A seed prize is one the orchard grows (the red tree's apples aren't planted).
    const redSeed = {
      ...rawGameData,
      stickers: {
        ...rawGameData.stickers,
        prizes: [{ row: 1, prize: { kind: 'seed' as const, apple: 'red' } }],
      },
    };
    expect(() => parseGameData(redSeed)).toThrow(/no planting a red seed/);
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
