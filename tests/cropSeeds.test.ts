import { describe, expect, it } from 'vitest';
import { EventWatcher } from '../src/core/events';
import { hasCropSeeds, insideGreenhouse, plantSeed } from '../src/core/greenhouse';
import { seeing } from '../src/core/guides';
import { inviteCue, inviteLines } from '../src/core/invites';
import { placeStarts } from '../src/core/placeGuides';
import { fromSave, toSave } from '../src/core/save';
import {
  chooseSticker,
  closePrize,
  giveCropSeeds,
  newGame,
  openBook,
  placeSticker,
  startLesson,
  step,
  untiePrize,
  type GameState,
} from '../src/core/state';
import { moments } from '../src/core/voice';
import { standPoint } from '../src/core/walk';
import { guideIds, loadGameData, parseGameData, rawGameData } from '../src/data';

// Crop seeds are earned at school (queue 41; Brandon, Dec 14: "the carrots and strawberries where
// supposed to be earned from the school"): the greenhouse's bench starts bare, and a sticker book
// row's prize puts a crop's seed basket on it for good.

const data = loadGameData();
const { perRow, prizes } = data.stickers;
const frame = 1 / 60;
// (Rows from 0, as the rules count them: a fixed prize's `row` counts from 1.)
const cropRow = (crop: string): number => {
  const fixed = prizes.find((p) => p.prize.kind === 'crop' && p.prize.crop === crop);
  if (!fixed) throw new Error(`No row gives ${crop} seeds`);
  return fixed.row - 1;
};
const carrotRow = cropRow('carrot');
const strawberryRow = cropRow('strawberry');
const carrotBed = data.greenhouse.beds.findIndex((b) => b.crop === 'carrot');
const strawberryBed = data.greenhouse.beds.findIndex((b) => b.crop === 'strawberry');

/** In class with this many stars to place, its book open (a lesson just started). */
function inBook(stars: number): GameState {
  const fresh = newGame(data);
  const hero = { ...fresh.hero, at: standPoint('school', data), goal: null };
  let state = startLesson({ ...fresh, hero }, data);
  state = { ...state, school: { ...state.school, stars } };
  while (state.lesson?.phase === 'in') state = step(state, 0.05, data);
  return openBook(state, data);
}

/** Takes the first sticker offered and sticks it in the row. */
function placeOne(state: GameState): GameState {
  const first = state.book?.offer[0];
  if (!first) throw new Error('Nothing offered');
  return placeSticker(chooseSticker(state, first), [0.5, 0.5], data);
}

/** Fills rows (each prize box shut after it opens) till `rows` are full. */
function fillRows(rows: number): GameState {
  let state = inBook(rows * perRow);
  for (let i = 0; i < rows * perRow; i++) {
    state = placeOne(state);
    if (i < rows * perRow - 1) state = closePrize(state);
  }
  return state;
}

/** The moments said while stepping on `seconds` (or till `until`). */
function heard(state: GameState, seconds: number): { state: GameState; said: string[] } {
  let s = state;
  const said: string[] = [];
  for (let t = 0; t < seconds; t += frame) {
    const next = step(s, frame, data);
    said.push(...moments(s, next, data).map((m) => `${m.on}${m.prize ? `:${m.prize}` : ''}`));
    s = next;
  }
  return { state: s, said };
}

describe('crop seeds as sticker book prizes', () => {
  it('a fresh game has none: the bench is bare, and nothing can be planted', () => {
    const fresh = newGame(data);
    expect(fresh.cropSeeds).toEqual([]);
    expect(hasCropSeeds(fresh)).toBe(false);
    const inside = insideGreenhouse(fresh);
    expect(plantSeed(inside, carrotBed, 0, data)).toBe(inside);
    expect(plantSeed(inside, strawberryBed, 0, data)).toBe(inside);
  });

  it("row 2's prize is carrot seeds: planted in the carrot bed only, for good", () => {
    expect(carrotRow).toBe(1);
    const before = fillRows(carrotRow);
    expect(before.cropSeeds).toEqual([]);
    const won = fillRows(carrotRow + 1);
    expect(won.book?.prize).toEqual({ kind: 'crop', crop: 'carrot' });
    expect(won.cropSeeds).toEqual(['carrot']);
    // The closet's untouched: seeds aren't clothes.
    expect(won.closet).toEqual(before.closet);
    const inside = insideGreenhouse(won);
    expect(plantSeed(inside, carrotBed, 0, data).beds[carrotBed]?.[0]?.crop).toBe('carrot');
    expect(plantSeed(inside, strawberryBed, 0, data)).toBe(inside);
    // Once: winning them again (a test link on top) changes nothing.
    expect(giveCropSeeds(won, 'carrot', data)).toBe(won);
  });

  it("row 5's prize is strawberry seeds", () => {
    expect(strawberryRow).toBe(4);
    const won = fillRows(strawberryRow + 1);
    expect(won.book?.prize).toEqual({ kind: 'crop', crop: 'strawberry' });
    expect(won.cropSeeds).toEqual(['carrot', 'strawberry']);
    const inside = insideGreenhouse(won);
    expect(plantSeed(inside, strawberryBed, 0, data).beds[strawberryBed]?.[0]?.crop).toBe(
      'strawberry',
    );
  });

  it("Dad says it's carrot seeds once she's untied the box and they've risen, once", () => {
    const won = fillRows(carrotRow + 1);
    // Still tied: nothing, however long.
    expect(heard(won, 5).said).not.toContain('prize:crop:carrot');
    const untied = untiePrize(won);
    const early = heard(untied, data.stickers.unbox.sayAfterS - 0.1);
    expect(early.said).not.toContain('prize:crop:carrot');
    const then = heard(early.state, 0.3);
    expect(then.said.filter((s) => s.startsWith('prize'))).toEqual(['prize:crop:carrot']);
    expect(heard(then.state, 2).said).not.toContain('prize:crop:carrot');
  });

  it('and as she shuts the box, if she shuts it sooner', () => {
    const won = untiePrize(fillRows(strawberryRow + 1));
    const shut = closePrize(won);
    expect(moments(won, shut, data).map((m) => [m.on, m.prize])).toContainEqual([
      'prize',
      'crop:strawberry',
    ]);
  });

  it("logs a crop's seeds won", () => {
    const logged: { type: string; details: Record<string, unknown> }[] = [];
    const watcher = new EventWatcher(
      { log: (type, details) => logged.push({ type, details: { ...details } }) },
      data,
    );
    const a = newGame(data);
    const b = giveCropSeeds(a, 'carrot', data);
    watcher.watch(a, b);
    const won = logged.filter((l) => l.type === 'crop.seedsWon');
    expect(won).toHaveLength(1);
    expect(won[0]?.details).toMatchObject({ crop: 'carrot' });
  });

  it('keeps them in the save, and rejects seeds of a crop with no basket, or twice', () => {
    const s = giveCropSeeds(newGame(data), 'carrot', data);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.cropSeeds).toEqual(['carrot']);
    expect(fromSave(toSave({ ...s, cropSeeds: ['pumpkin'] }), data)).toHaveProperty('problem');
    expect(fromSave(toSave({ ...s, cropSeeds: ['carrot', 'carrot'] }), data)).toHaveProperty(
      'problem',
    );
  });
});

describe('the greenhouse before its seeds', () => {
  /** A first game past its opening, every lesson taught, the school and her house visited. */
  function untilGreenhouse(): GameState {
    const game = newGame(data);
    const taught = guideIds.filter((id) => id !== 'greenhouseVisit' && id !== 'greenhouse');
    const hero = { ...game.hero, at: standPoint('trough', data), goal: null };
    return seeing(
      { ...game, hero, taught, opened: true },
      { looks: [], forked: false, spots: ['greenhouse'], quiet: true },
    );
  }

  /** Steps on `seconds`, the invites' lines said on the way. */
  function wait(state: GameState, seconds: number): { state: GameState; said: string[] } {
    let s = state;
    const said: string[] = [];
    for (let t = 0; t < seconds && s.invites.on === null; t += frame) {
      const next = step(s, frame, data);
      said.push(...inviteLines(s, next, data));
      s = next;
    }
    return { state: s, said };
  }

  it("never invites her, however long she's free with it on the screen", () => {
    const { invites } = data.guides;
    const { state, said } = wait(untilGreenhouse(), invites.afterS + invites.againS + 5);
    expect(inviteCue(state)).toBeNull();
    expect(said).toEqual([]);
  });

  it('invites her once she has carrot seeds', () => {
    const won = giveCropSeeds(untilGreenhouse(), 'carrot', data);
    const { state, said } = wait(won, data.guides.invites.afterS + 2);
    expect(inviteCue(state)).toBe('greenhouse');
    expect(said).toEqual([data.guides.invites.lines.greenhouse.say]);
  });

  it("walked in anyway, it's only the room: no guide, and it isn't her visit", () => {
    const inside = insideGreenhouse(untilGreenhouse());
    expect(placeStarts(inside, 'greenhouse', data)).toBe(false);
    const after = heard(inside, 2).state;
    expect(after.guide).toBeNull();
    expect(after.taught).not.toContain('greenhouseVisit');
    expect(after.taught).not.toContain('greenhouse');
    // With seeds, its guide starts and it's her visit.
    const won = insideGreenhouse(giveCropSeeds(untilGreenhouse(), 'carrot', data));
    expect(placeStarts(won, 'greenhouse', data)).toBe(true);
    expect(step(won, frame, data).taught).toContain('greenhouseVisit');
  });
});

describe('the data', () => {
  it("every seed basket on the bench is some row's prize, with Dad's line for it", () => {
    const prizesWithout = rawGameData.stickers.prizes.filter((p) => p.prize.kind !== 'crop');
    const stickers = { ...rawGameData.stickers, prizes: prizesWithout };
    expect(() => parseGameData({ ...rawGameData, stickers })).toThrow(
      /No sticker book row gives carrot seeds/,
    );
    const lines = rawGameData.voice.lines.filter((l) => l.on !== 'prize');
    expect(() => parseGameData({ ...rawGameData, voice: { ...rawGameData.voice, lines } })).toThrow(
      /No prize line for crop:carrot/,
    );
    const pumpkin = [
      ...rawGameData.stickers.prizes,
      { row: 9, prize: { kind: 'crop', crop: 'pumpkin' } },
    ];
    expect(() =>
      parseGameData({ ...rawGameData, stickers: { ...rawGameData.stickers, prizes: pumpkin } }),
    ).toThrow(/pumpkin/);
    const unbox = { ...rawGameData.stickers.unbox, sayAfterS: 0.5 };
    expect(() =>
      parseGameData({ ...rawGameData, stickers: { ...rawGameData.stickers, unbox } }),
    ).toThrow(/Named before it rises/);
  });
});
