import { describe, expect, it } from 'vitest';
import { giftDue, openGift } from '../src/core/gifts';
import { enterHome, insideHome, lookInMirror, offered, wearAtHome } from '../src/core/home';
import { newReactions, stepReactions, type Reactions } from '../src/core/reactions';
import { award, withStarters, type Gift } from '../src/core/stickers';
import { closePrize, newGame, untiePrize } from '../src/core/state';
import {
  grantUmbrellas,
  heldAtMirror,
  stepUmbrella,
  umbrellaFrame,
  wantsUmbrella,
  type UmbrellaFrame,
} from '../src/core/umbrella';
import { loadGameData, parseGameData, rawGameData } from '../src/data';
import { umbrellaMark } from '../src/view/umbrellaMarks';
import { umbrellaPicture } from '../src/view/umbrellaPicture';

// Her umbrella (Brandon, Dec 17): the designs in the wardrobe and their checks, the rules that open
// it by itself in the rain, the unicorns' reactions to the rain, and choosing one at her mirror.

const data = loadGameData();
const { umbrellas } = data.wardrobe;
const ids = Object.keys(umbrellas);

describe('the umbrella designs', () => {
  it('are a dozen or so for Brandon to pick from, her first among them', () => {
    expect(ids.length).toBeGreaterThanOrEqual(12);
    expect(ids).toContain(data.hero.umbrella);
    expect(data.wardrobe.starters.umbrellas).toEqual([
      'rainbow',
      'umbrella-base-1',
      'umbrella-base-2',
    ]);
    // The drafts are named for the holiday (or "base", an everyday one) and a number.
    for (const id of ids.filter((i) => i !== 'rainbow')) {
      expect(id, id).toMatch(/^umbrella-(base|[a-z0-9]+)-\d+$/);
    }
    const holidays = new Set(data.holidays.map((h) => h.id));
    for (const holiday of holidays) {
      expect(
        ids.some((id) => id.startsWith(`umbrella-${holiday}-`)),
        holiday,
      ).toBe(true);
    }
  });

  it('have every colour in the palette, a drawn mark and dots that fit', () => {
    const marks = new Set([...data.marks, ...data.umbrella.marks]);
    for (const [id, look] of Object.entries(umbrellas)) {
      for (const key of [...look.colours, look.trim, look.handle, look.tip]) {
        expect(data.palette[key], `${id} ${key}`).toBeDefined();
      }
      if (look.mark) expect(marks.has(look.mark.shape), id).toBe(true);
    }
  });

  it('are none of them given twice, nor a starter, by the holidays (none yet: Brandon picks)', () => {
    const given = data.holidays.flatMap((h) => h.umbrellas);
    expect(new Set(given).size).toBe(given.length);
    for (const id of given) expect(data.wardrobe.starters.umbrellas).not.toContain(id);
  });

  it('draw every mark they use, as polygons', () => {
    for (const shape of [...data.umbrella.marks, 'heart', 'star', 'snowflake', 'flower']) {
      const { base } = umbrellaMark(shape, 1);
      expect(base.length, shape).toBeGreaterThan(0);
      for (const ring of base) expect(ring.length, shape).toBeGreaterThanOrEqual(3);
    }
    expect(() => umbrellaMark('dragon', 1)).toThrow(/No drawing/);
  });

  it('each have a picture for the mirror and the present box', () => {
    for (const [id, look] of Object.entries(umbrellas)) {
      const svg = umbrellaPicture(look, data.palette);
      expect(svg, id).toMatch(/^<svg viewBox="0 0 100 100"/);
      // Its first colour is somewhere in it.
      const first = data.palette[look.colours[0] ?? ''] ?? 0;
      expect(svg.toLowerCase(), id).toContain(`#${first.toString(16).padStart(6, '0')}`);
    }
  });
});

describe('the umbrella sets (her mirror’s drawers)', () => {
  const sets = data.wardrobe.sets.umbrellas;
  const setIds = sets.map((s) => s.id);

  it('hold every design once, none empty, the everyday set first and the only one a starter is in', () => {
    expect(setIds[0]).toBe('everyday');
    expect(new Set(setIds).size).toBe(setIds.length);
    for (const id of ids) expect(setIds).toContain(umbrellas[id]?.set);
    for (const set of setIds) expect(ids.some((id) => umbrellas[id]?.set === set)).toBe(true);
    for (const id of data.wardrobe.starters.umbrellas) expect(umbrellas[id]?.set).toBe('everyday');
  });

  it('put a holiday’s designs in that holiday’s set (the ids are the holidays’)', () => {
    for (const id of ids) {
      const holiday = /^umbrella-([a-z0-9]+)-\d+$/.exec(id)?.[1];
      if (holiday && holiday !== 'base') expect(umbrellas[id]?.set).toBe(holiday);
    }
  });

  it('are checked in the data: a known set, a drawer that holds something, a starter that is everyday', () => {
    const parse = (change: (w: typeof rawGameData.wardrobe) => unknown): unknown =>
      parseGameData({ ...rawGameData, wardrobe: change(rawGameData.wardrobe) });
    const look = (id: string) => umbrellas[id];
    expect(() =>
      parse((w) => ({
        ...w,
        umbrellas: { ...w.umbrellas, rainbow: { ...look('rainbow'), set: 'nowhere' } },
      })),
    ).toThrow(/"nowhere" is not one of the umbrella sets/);
    expect(() =>
      parse((w) => ({
        ...w,
        sets: {
          ...w.sets,
          umbrellas: [...w.sets.umbrellas, { id: 'empty', picture: 'star', colour: 'rainbowRed' }],
        },
      })),
    ).toThrow(/No umbrella is in the "empty" set/);
    expect(() =>
      parse((w) => ({
        ...w,
        starters: { ...w.starters, umbrellas: ['rainbow', 'umbrella-christmas-1'] },
      })),
    ).toThrow(/a starter is an everyday one/);
  });
});

describe('the umbrella data checks', () => {
  const parse = (change: (raw: typeof rawGameData) => unknown): unknown =>
    parseGameData(change(rawGameData));

  it('refuse a starter, her own or a holiday’s umbrella that has no design', () => {
    expect(() =>
      parse((raw) => ({
        ...raw,
        wardrobe: {
          ...raw.wardrobe,
          starters: { ...raw.wardrobe.starters, umbrellas: ['rainbow', 'ghost'] },
        },
      })),
    ).toThrow(/No umbrella called "ghost"/);
    expect(() => parse((raw) => ({ ...raw, hero: { ...raw.hero, umbrella: 'ghost' } }))).toThrow(
      /No umbrella called "ghost"/,
    );
    const arrives = { kind: 'date', when: { rule: 'fixed', month: 10, day: 31 } };
    expect(() =>
      parse((raw) => ({
        ...raw,
        holidays: [{ id: 'halloween', arrives, shirts: [], umbrellas: ['ghost'] }],
      })),
    ).toThrow(/holidays\[0\]\.umbrellas\[0\]/);
  });

  it('refuse a design with a colour or a mark that does not exist, or a dot too big', () => {
    const design = (look: object): unknown =>
      parse((raw) => ({
        ...raw,
        wardrobe: {
          ...raw.wardrobe,
          umbrellas: { ...raw.wardrobe.umbrellas, odd: { ...umbrellas['rainbow'], ...look } },
        },
      }));
    expect(() => design({ trim: 'tartan' })).toThrow(/wardrobe\.umbrellas\.odd\.trim/);
    expect(() => design({ colours: ['rainbowRed', 'tartan'] })).toThrow(/odd\.colours\[1\]/);
    expect(() => design({ mark: { shape: 'dragon', colour: 'snow', size: 0.2, at: 0.5 } })).toThrow(
      /odd\.mark\.shape/,
    );
    expect(() =>
      design({ dots: { colour: 'snow', rings: [0.5], size: 0.3, stagger: false } }),
    ).toThrow(/Dots that big/);
    expect(() => design({ panels: 3 })).toThrow(/odd\.panels/);
  });

  it('check that it opens before the rain has gone, and the reactions’ ranges run the right way', () => {
    expect(() =>
      parse((raw) => ({
        ...raw,
        umbrella: { ...raw.umbrella, rain: { openAt: 0.1, closeBelow: 0.2 } },
      })),
    ).toThrow(/shut as soon as it opens/);
    const reactions = { ...rawGameData.weather.reactions, everyS: [20, 5] };
    expect(() => parse((raw) => ({ ...raw, weather: { ...raw.weather, reactions } }))).toThrow(
      /Its most is under its least/,
    );
  });
});

describe('opening it in the rain', () => {
  const { openAt, closeBelow } = data.umbrella.rain;

  it('wants it up once a shower is hard enough, keeps it up till the rain has nearly gone, never indoors', () => {
    expect(wantsUmbrella(0, false, false, data)).toBe(false);
    expect(wantsUmbrella(openAt - 0.01, false, false, data)).toBe(false);
    expect(wantsUmbrella(openAt, false, false, data)).toBe(true);
    // Up already: the shower's edges don't flap it.
    expect(wantsUmbrella(openAt - 0.01, false, true, data)).toBe(true);
    expect(wantsUmbrella(closeBelow - 0.01, false, true, data)).toBe(false);
    expect(wantsUmbrella(1, true, false, data)).toBe(false);
    expect(wantsUmbrella(1, true, true, data)).toBe(false);
  });

  it('holds it up at her mirror while an umbrella is the last thing she picked there, and only there', () => {
    expect(heldAtMirror('umbrella', true)).toBe(true);
    // A shirt or hair puts it away; so does nothing picked yet, or leaving the mirror.
    expect(heldAtMirror('shirt', true)).toBe(false);
    expect(heldAtMirror('hair', true)).toBe(false);
    expect(heldAtMirror(null, true)).toBe(false);
    expect(heldAtMirror('umbrella', false)).toBe(false);
    // Its own path: the rain's rule still keeps it shut indoors, mirror or not.
    expect(wantsUmbrella(1, true, false, data)).toBe(false);
  });

  it('opens over its time and shuts over its own, a hitch of a frame no jump', () => {
    const { openS, closeS } = data.umbrella.open;
    let share = 0;
    for (let t = 0; t < openS / 2; t += 0.1) share = stepUmbrella(share, true, 0.1, data);
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
    for (let t = 0; t < openS; t += 0.1) share = stepUmbrella(share, true, 0.1, data);
    expect(share).toBe(1);
    expect(stepUmbrella(1, true, 5, data)).toBe(1);
    for (let t = 0; t < closeS + 0.2; t += 0.1) share = stepUmbrella(share, false, 0.1, data);
    expect(share).toBe(0);
    // One huge step is clamped as every frame step is.
    expect(stepUmbrella(0, true, 100, data)).toBeLessThan(1);
    expect(stepUmbrella(0.5, true, -3, data)).toBe(0.5);
  });

  it('draws her arm up first, then springs the canopy open a little past full', () => {
    const out: UmbrellaFrame = { arm: 0, canopy: 0, scale: 0 };
    const { armEnd, popStart } = data.umbrella.open;
    expect(umbrellaFrame(0, false, data, out)).toEqual({ arm: 0, canopy: 0, scale: 0 });
    const arm = umbrellaFrame(armEnd, false, data, out);
    expect(arm.arm).toBe(1);
    expect(arm.canopy).toBeLessThan(1);
    const full = umbrellaFrame(1, false, data, out);
    expect(full).toEqual({ arm: 1, canopy: 1, scale: 1 });
    // Springing: past full somewhere on the way, never on the way shut.
    let most = 0;
    let mostShutting = 0;
    for (let share = popStart; share <= 1; share += 0.01) {
      most = Math.max(most, umbrellaFrame(share, false, data, out).canopy);
      mostShutting = Math.max(mostShutting, umbrellaFrame(share, true, data, out).canopy);
    }
    expect(most).toBeGreaterThan(1.02);
    expect(mostShutting).toBeLessThanOrEqual(1);
    // It writes into the object it's given, so a frame allocates nothing.
    expect(umbrellaFrame(0.5, false, data, out)).toBe(out);
  });
});

describe('the unicorns in the rain', () => {
  const unicorns = [{ look: 'moontwinkle' }, { look: 'midnight' }];
  const { firstS, everyS, minRain } = data.weather.reactions;
  /** Runs `seconds` of play at `rain`, returning what fired and when. */
  function run(seconds: number, rain: number, from: Reactions = newReactions(data)) {
    let reactions = from;
    const fired: { at: number; look: string; kind: string }[] = [];
    for (let t = 0; t < seconds; t += 0.05) {
      const next = stepReactions(reactions, rain, unicorns, 0.05, false, data);
      reactions = next.reactions;
      if (next.fired) fired.push({ at: t, ...next.fired });
    }
    return { reactions, fired };
  }

  it('wait for a hard shower, then the first comes within firstS and the rest every everyS', () => {
    expect(run(120, minRain - 0.01).fired).toEqual([]);
    const { fired } = run(120, 1);
    expect(fired.length).toBeGreaterThan(5);
    expect(fired[0]?.at).toBeGreaterThan(firstS[0] - 0.1);
    expect(fired[0]?.at).toBeLessThan(firstS[1] + 0.1);
    for (let i = 1; i < fired.length; i++) {
      const gap = (fired[i]?.at ?? 0) - (fired[i - 1]?.at ?? 0);
      expect(gap).toBeGreaterThan(everyS[0] - 0.1);
      expect(gap).toBeLessThan(everyS[1] + 0.1);
    }
  });

  it('pick any of the unicorns out and either kind, and are the same every run (seeded)', () => {
    const { fired } = run(600, 1);
    expect(new Set(fired.map((f) => f.look))).toEqual(new Set(['moontwinkle', 'midnight']));
    expect(new Set(fired.map((f) => f.kind))).toEqual(new Set(['shake', 'shiver']));
    expect(run(600, 1).fired).toEqual(fired);
  });

  it('start the wait afresh with each shower, and do nothing paused, with none out or the rain gone', () => {
    const mid = run(20, 1).reactions;
    // The rain stops: the wait is forgotten; the next shower's first comes within firstS again.
    const dry = stepReactions(mid, 0, unicorns, 0.05, false, data).reactions;
    expect(dry.waitS).toBeNull();
    const again = run(40, 1, dry).fired;
    expect(again[0]?.at).toBeGreaterThan(firstS[0] - 0.1);
    expect(again[0]?.at).toBeLessThan(firstS[1] + 0.1);
    // Paused, nothing runs down.
    const waiting = stepReactions(newReactions(data), 1, unicorns, 0.05, false, data).reactions;
    expect(stepReactions(waiting, 1, unicorns, 5, true, data).reactions).toBe(waiting);
    // None out on the ranch: nothing fires (and the next wait starts).
    let reactions = waiting;
    for (let t = 0; t < 60; t += 0.05) {
      const next = stepReactions(reactions, 1, [], 0.05, false, data);
      expect(next.fired).toBeNull();
      reactions = next.reactions;
    }
  });
});

describe('the two everyday umbrellas as starters', () => {
  it('are in a new game, and put into a game saved before they were (no save version bump)', () => {
    expect(newGame(data).closet.umbrellas).toEqual([
      'rainbow',
      'umbrella-base-1',
      'umbrella-base-2',
    ]);
    const old = { hair: [], shirts: [], umbrellas: ['rainbow', 'umbrella-christmas-1'] };
    expect(withStarters(old, data).umbrellas).toEqual([
      'rainbow',
      'umbrella-christmas-1',
      'umbrella-base-1',
      'umbrella-base-2',
    ]);
  });
});

describe('choosing one at her mirror', () => {
  const closet = grantUmbrellas(newGame(data).closet, ['umbrella-christmas-1'], data).closet;
  const atMirror = lookInMirror(insideHome({ ...newGame(data), closet }));

  it('offers the ones in her closet, in the order she got them, none she has not earned', () => {
    expect(offered(closet, data).umbrellas).toEqual([
      ...data.wardrobe.starters.umbrellas,
      'umbrella-christmas-1',
    ]);
    const odd = { ...closet, umbrellas: ['umbrella-christmas-1', 'umbrella-christmas-1', 'ghost'] };
    expect(offered(odd, data).umbrellas).toEqual(['umbrella-christmas-1']);
  });

  it('chooses it at the mirror only: the one she has chosen is the one she opens in the rain', () => {
    const chosen = wearAtHome(
      atMirror,
      { kind: 'umbrella', umbrella: 'umbrella-christmas-1' },
      data,
    );
    expect(chosen.hero.umbrella).toBe('umbrella-christmas-1');
    // Not one she hasn't got, not away from the mirror, and no change to her hair or shirt.
    expect(
      wearAtHome(atMirror, { kind: 'umbrella', umbrella: 'umbrella-july4-1' }, data).hero.umbrella,
    ).toBe('rainbow');
    const room = insideHome({ ...newGame(data), closet });
    expect(wearAtHome(room, { kind: 'umbrella', umbrella: 'umbrella-christmas-1' }, data)).toBe(
      room,
    );
    expect(chosen.hero.hair).toBe(atMirror.hero.hair);
    expect(chosen.hero.shirt).toBe(atMirror.hero.shirt);
    // (Her house door: entering isn't being inside.)
    expect(enterHome(newGame(data)).home?.mirror).toBe(false);
  });

  it('grants designs from a test link: all of them, or by name, leaving out what is not there', () => {
    const start = newGame(data).closet;
    expect(grantUmbrellas(start, ['all'], data).closet.umbrellas).toEqual(ids);
    const some = grantUmbrellas(start, ['umbrella-july4-1', 'ghost', 'rainbow'], data);
    expect(some.closet.umbrellas).toEqual([
      ...data.wardrobe.starters.umbrellas,
      'umbrella-july4-1',
    ]);
    expect(some.unknown).toEqual(['ghost']);
  });
});

describe('an umbrella in a holiday’s box', () => {
  const present = { kind: 'umbrella', umbrella: 'umbrella-christmas-2' } as const;
  const box = { holiday: 'christmas', items: [present] };
  const waiting = { ...newGame(data), opened: true, gifts: [box] };

  it('comes tied in its holiday’s box, with the umbrella in it, and its ✓ takes it', () => {
    expect(giftDue(waiting, data)).toBe(true);
    const { book, gifts } = openGift(waiting);
    expect(gifts).toEqual([]);
    expect(book).toMatchObject({
      // (Dad's line is a shirt's: none over an umbrella.)
      gift: { ...box, say: false },
      prize: present,
      untiedS: null,
    });
    const opened = closePrize(untiePrize(openGift(waiting)));
    expect(opened.book).toBeNull();
  });

  it('rides with a holiday’s shirts in the one box, after them, and Dad’s line is for a shirt', () => {
    const both: Gift = {
      holiday: 'christmas',
      items: [{ kind: 'shirt', shirt: 'sunny' }, present],
    };
    const first = openGift({ ...waiting, gifts: [both, box] });
    expect(first.book?.prize).toEqual({ kind: 'shirt', shirt: 'sunny' });
    expect(first.book?.gift?.say).toBe(true);
    // An umbrella-only box first leaves his line for a shirt's box after it.
    const umbrellaFirst = openGift({ ...waiting, gifts: [box, both] });
    expect(umbrellaFirst.book?.gift?.say).toBe(false);
    expect(umbrellaFirst.giftSaid).toBe(false);
    const next = openGift({ ...umbrellaFirst, book: null });
    expect(next.book?.gift?.say).toBe(true);
  });

  it('goes in her closet by the sticker book’s rule too, once', () => {
    const closet = award(newGame(data).closet, present);
    expect(closet.umbrellas).toEqual([...data.wardrobe.starters.umbrellas, 'umbrella-christmas-2']);
    expect(award(closet, present)).toEqual(closet);
  });

  it('has no line of Dad’s to say: nothing new is recorded (a row can’t give one)', () => {
    const lines = data.voice.lines.filter((l) => l.on === 'prize');
    expect(lines.some((l) => l.prize === 'umbrella' || l.prize?.startsWith('umbrella:'))).toBe(
      false,
    );
    const row = {
      ...rawGameData,
      stickers: {
        ...rawGameData.stickers,
        prizes: [{ kind: 'umbrella' as const, umbrella: 'umbrella-base-1' }],
      },
    };
    expect(() => parseGameData(row)).toThrow(/No prize line for umbrella:umbrella-base-1/);
  });
});
