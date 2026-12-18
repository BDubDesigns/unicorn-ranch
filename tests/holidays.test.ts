import { describe, expect, it } from 'vitest';
import { giftDue, openGift } from '../src/core/gifts';
import { holidayDate, openedOn, passed, withHolidayShirts } from '../src/core/holidays';
import { fromSave, saveVersion, toSave } from '../src/core/save';
import { moments, newVoice, pickLine } from '../src/core/voice';
import { closePrize, newGame, step, untiePrize, type GameState } from '../src/core/state';
import { isDateKey, localToday, todayOf } from '../src/core/today';
import { loadGameData, parseGameData, rawGameData, type HolidayWhen } from '../src/data';

// The holidays' shirts (Brandon, Dec 17: "she will unlock them if she plays again after those
// holidays happen"): each holiday's date rule over many years, and the window of days since she last
// played. The table's shirt lists are empty till he picks, so the unlocking is tried with test lists.

const real = loadGameData();
const rule = (id: string): HolidayWhen => {
  const holiday = real.holidays.find((h) => h.id === id);
  if (!holiday) throw new Error(`No holiday ${id}`);
  if (holiday.arrives.kind !== 'date') throw new Error(`${id} has no day`);
  return holiday.arrives.when;
};
/** A holiday's box, waiting: its shirts in the order given. */
const box = (holiday: string, ...shirts: string[]) => ({
  holiday,
  items: shirts.map((shirt) => ({ kind: 'shirt' as const, shirt })),
});
/** The table with shirts handed out: Halloween and Thanksgiving two and one, July 4 one. */
const data = withHolidayShirts(
  real,
  'halloween:sunny,halloween:stars,thanksgiving:hearts,july4:snowflake',
);
const fresh = (lastOpened: string | null) => ({ ...newGame(data), lastOpened });

describe('the holidays table', () => {
  it('has every holiday once, and a shirt list may be empty', () => {
    expect(real.holidays.map((h) => h.id).sort()).toEqual(
      [
        'christmas',
        'easter',
        'halloween',
        'july4',
        'newyears',
        'stpatricks',
        'thanksgiving',
        'valentines',
      ].sort(),
    );
  });

  it('is checked: a day the month hasn’t got, an unknown shirt, a shirt she starts with', () => {
    const table = (holidays: unknown) => parseGameData({ ...rawGameData, holidays });
    const day = { kind: 'date', when: { rule: 'fixed', month: 2, day: 30 } };
    expect(() => table([{ id: 'a', arrives: day, shirts: [], umbrellas: [] }])).toThrow(
      /no day 30/,
    );
    const arrives = { kind: 'date', when: { rule: 'fixed', month: 10, day: 31 } };
    expect(() => table([{ id: 'a', arrives, shirts: ['nope'], umbrellas: [] }])).toThrow(
      /No shirt called "nope"/,
    );
    const starter = real.wardrobe.starters.shirts[0] ?? '';
    expect(() => table([{ id: 'a', arrives, shirts: [starter], umbrellas: [] }])).toThrow(
      /starter or sticker prize/,
    );
    expect(() =>
      table([
        { id: 'a', arrives, shirts: [], umbrellas: [] },
        { id: 'a', arrives, shirts: [], umbrellas: [] },
      ]),
    ).toThrow(/Two holidays called "a"/);
    expect(() => table([{ id: 'a', arrives, shirts: [], umbrellas: [] }])).not.toThrow();
  });
});

describe('date rules', () => {
  it('puts the fixed holidays on their days, every year', () => {
    for (const year of [2026, 2027, 2028, 2031]) {
      expect(holidayDate(rule('halloween'), year)).toBe(`${String(year)}-10-31`);
      expect(holidayDate(rule('newyears'), year)).toBe(`${String(year)}-01-01`);
      expect(holidayDate(rule('valentines'), year)).toBe(`${String(year)}-02-14`);
      expect(holidayDate(rule('stpatricks'), year)).toBe(`${String(year)}-03-17`);
      expect(holidayDate(rule('july4'), year)).toBe(`${String(year)}-07-04`);
      expect(holidayDate({ rule: 'fixed', month: 12, day: 25 }, year)).toBe(
        `${String(year)}-12-25`,
      );
    }
  });

  it('puts Thanksgiving on the 4th Thursday of November', () => {
    const thanksgiving = rule('thanksgiving');
    expect(holidayDate(thanksgiving, 2026)).toBe('2026-11-26');
    expect(holidayDate(thanksgiving, 2027)).toBe('2027-11-25');
    expect(holidayDate(thanksgiving, 2028)).toBe('2028-11-23');
    expect(holidayDate(thanksgiving, 2029)).toBe('2029-11-22');
    // (Nov 1 on a Thursday, so the 4th is the 22nd; Nov 1 on a Friday, the 28th.)
    expect(holidayDate(thanksgiving, 2012)).toBe('2012-11-22');
    expect(holidayDate(thanksgiving, 2013)).toBe('2013-11-28');
  });

  it('puts Easter where the Gregorian computus does', () => {
    const easter = rule('easter');
    const known: [number, string][] = [
      [2024, '2024-03-31'],
      [2025, '2025-04-20'],
      [2026, '2026-04-05'],
      [2027, '2027-03-28'],
      [2028, '2028-04-16'],
      [2029, '2029-04-01'],
      [2030, '2030-04-21'],
      [2038, '2038-04-25'],
      [2285, '2285-03-22'],
    ];
    for (const [year, date] of known) expect(holidayDate(easter, year)).toBe(date);
  });

  it('has no Feb 29 in a year without one', () => {
    const leapDay = { rule: 'fixed', month: 2, day: 29 } as const;
    expect(holidayDate(leapDay, 2028)).toBe('2028-02-29');
    expect(holidayDate(leapDay, 2027)).toBeNull();
    expect(holidayDate(leapDay, 1900)).toBeNull();
    expect(holidayDate(leapDay, 2000)).toBe('2000-02-29');
  });
});

describe('the days since she last played', () => {
  const ids = (since: string, today: string) => passed(since, today, real).map((o) => o.holiday.id);

  it('counts a holiday after the day she played, up to and including today', () => {
    expect(ids('2027-10-30', '2027-10-31')).toEqual(['halloween']);
    expect(ids('2027-10-31', '2027-10-31')).toEqual([]);
    expect(ids('2027-10-31', '2027-11-01')).toEqual([]);
    expect(ids('2027-10-01', '2027-10-30')).toEqual([]);
    expect(ids('2026-12-17', '2027-11-01')).toEqual([
      'newyears',
      'valentines',
      'stpatricks',
      'easter',
      'july4',
      'halloween',
    ]);
  });

  it('puts them earliest first, and none when today isn’t after the day she played', () => {
    expect(ids('2027-10-30', '2027-12-31')).toEqual(['halloween', 'thanksgiving']);
    expect(ids('2027-11-02', '2027-11-01')).toEqual([]);
    expect(ids('2030-01-01', '2020-01-01')).toEqual([]);
  });

  it('checks every year of a long absence, and leap years', () => {
    const years = passed('2026-12-17', '2030-01-02', real);
    // Three whole years (2027, 2028, 2029) of the seven dated holidays, and New Year's 2030 (Christmas comes on her return, not on a day).
    expect(years).toHaveLength(7 * 3 + 1);
    expect(years.filter((o) => o.holiday.id === 'halloween').map((o) => o.date)).toEqual([
      '2027-10-31',
      '2028-10-31',
      '2029-10-31',
    ]);
    expect(ids('2028-02-28', '2028-03-01')).toEqual([]);
    expect(ids('2027-12-31', '2028-01-01')).toEqual(['newyears']);
  });

  it('is the same on the same days in the same order however it’s asked', () => {
    const dates = passed('2025-01-01', '2029-12-31', real).map((o) => o.date);
    expect([...dates].sort()).toEqual(dates);
  });
});

describe('opening the game', () => {
  it('gives nothing the first time, only noting the day', () => {
    const { state, unlocked } = openedOn(fresh(null), '2027-11-01', data);
    expect(unlocked).toEqual([]);
    expect(state.lastOpened).toBe('2027-11-01');
    expect(state.gifts).toEqual([]);
    expect(state.closet).toEqual(newGame(data).closet);
  });

  it('gives nothing again the same day, or a day with no holiday', () => {
    expect(openedOn(fresh('2027-11-01'), '2027-11-01', data).unlocked).toEqual([]);
    expect(openedOn(fresh('2027-11-01'), '2027-11-05', data).state.gifts).toEqual([]);
  });

  it('unlocks Halloween’s shirts for her closet and her presents, in the data’s order', () => {
    const { state, unlocked } = openedOn(fresh('2026-12-17'), '2027-11-01', data);
    expect(unlocked.map((u) => [u.holiday, u.date])).toEqual([
      ['july4', '2027-07-04'],
      ['halloween', '2027-10-31'],
    ]);
    expect(state.gifts).toEqual([box('july4', 'snowflake'), box('halloween', 'sunny', 'stars')]);
    expect(state.closet.shirts).toEqual([
      ...newGame(data).closet.shirts,
      'snowflake',
      'sunny',
      'stars',
    ]);
    expect(state.lastOpened).toBe('2027-11-01');
  });

  it('gives several holidays at once, and each shirt once (idempotent)', () => {
    const once = openedOn(fresh('2027-10-01'), '2027-12-31', data);
    expect(once.state.gifts).toEqual([
      box('halloween', 'sunny', 'stars'),
      box('thanksgiving', 'hearts'),
    ]);
    const again = openedOn({ ...once.state, gifts: [] }, '2027-12-31', data);
    expect(again.unlocked).toEqual([]);
    expect(again.state.closet).toEqual(once.state.closet);
    // A shirt she already owns (won in the sticker book, say) is skipped, not unboxed.
    const owned = {
      ...fresh('2027-10-01'),
      closet: { hair: [], shirts: ['sunny'], umbrellas: [] },
    };
    expect(openedOn(owned, '2027-11-01', data).state.gifts).toEqual([box('halloween', 'stars')]);
  });

  it('never moves the day back when the phone’s clock is behind it', () => {
    const { state, unlocked } = openedOn(fresh('2027-12-01'), '2027-06-01', data);
    expect(state.lastOpened).toBe('2027-12-01');
    expect(unlocked).toEqual([]);
    // ...and a holiday she'd missed is still given once the clock has caught up.
    expect(openedOn(state, '2028-07-05', data).state.gifts).toEqual([box('july4', 'snowflake')]);
  });

  it('gives an empty table nothing, and no box', () => {
    const empty = { ...real, holidays: real.holidays.map((h) => ({ ...h, shirts: [] })) };
    const { state } = openedOn(
      { ...newGame(empty), lastOpened: '2020-01-01' },
      '2030-01-01',
      empty,
    );
    expect(state.gifts).toEqual([]);
    expect(state.lastOpened).toBe('2030-01-01');
  });
});

describe('the day', () => {
  it('is the device’s local date, or the ?today link’s if it’s a real day', () => {
    expect(localToday(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
    expect(localToday(new Date(2027, 11, 31, 0, 0))).toBe('2027-12-31');
    const now = new Date(2026, 11, 17, 12);
    expect(todayOf(new URLSearchParams(''), now)).toBe('2026-12-17');
    expect(todayOf(new URLSearchParams('today=2027-11-01'), now)).toBe('2027-11-01');
    expect(todayOf(new URLSearchParams('today=2027-02-30'), now)).toBe('2026-12-17');
    expect(todayOf(new URLSearchParams('today=tomorrow'), now)).toBe('2026-12-17');
    expect(isDateKey('2028-02-29')).toBe(true);
    expect(isDateKey('2027-02-29')).toBe(false);
  });
});

describe('the save', () => {
  it('keeps the day she last played, and never the presents still to unbox', () => {
    expect(saveVersion).toBe(28);
    const opened = openedOn(fresh('2026-12-17'), '2027-11-01', data).state;
    expect(opened.gifts.length).toBeGreaterThan(0);
    const loaded = fromSave(toSave(opened), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.lastOpened).toBe('2027-11-01');
    expect(loaded.state.gifts).toEqual([]);
    expect(loaded.state.closet.shirts).toContain('sunny');
  });

  it('throws out a save without it, or with a day that isn’t one', () => {
    const text = toSave(fresh('2026-12-17'));
    const without = JSON.parse(text) as { state: Record<string, unknown> };
    delete without.state['lastOpened'];
    expect('problem' in fromSave(JSON.stringify(without), data)).toBe(true);
    const bad = JSON.parse(text) as { state: Record<string, unknown> };
    bad.state['lastOpened'] = '2026-02-30';
    expect('problem' in fromSave(JSON.stringify(bad), data)).toBe(true);
    const old = JSON.parse(text) as { version: number };
    old.version = 27;
    expect('problem' in fromSave(JSON.stringify(old), data)).toBe(true);
  });
});

describe('the presents', () => {
  const waiting = openedOn(fresh('2027-10-01'), '2027-12-31', data).state;

  it('come when she’s free on the ranch, and not while she’s busy', () => {
    expect(giftDue(waiting, data)).toBe(false);
    const open = { ...waiting, opened: true };
    expect(giftDue(open, data)).toBe(true);
    expect(giftDue({ ...open, caring: 0 }, data)).toBe(false);
    expect(giftDue({ ...open, paused: true }, data)).toBe(false);
    expect(giftDue({ ...open, watering: true }, data)).toBe(false);
    expect(giftDue({ ...open, hero: { ...open.hero, goal: { cross: true } as never } }, data)).toBe(
      false,
    );
    expect(giftDue({ ...open, gifts: [] }, data)).toBe(false);
  });

  /** Every prize line Dad says while a box is untied and stepped on past its naming. */
  function sayings(state: GameState): string[] {
    const heard: string[] = [];
    let s = untiePrize(state);
    for (let t = 0; t < real.stickers.unbox.sayAfterS + 1; t += 0.05) {
      const next = step(s, 0.05, data);
      const said = moments(s, next, data).filter((m) => m.on === 'prize');
      if (said.length > 0)
        heard.push(pickLine(newVoice(), said, next.elapsedS, data).line?.id ?? '');
      s = next;
    }
    return heard;
  }

  it('come a box a holiday, all its shirts in it, then the next holiday’s, then the book shuts', () => {
    let state = step({ ...waiting, opened: true }, 0.05, data);
    expect(state.book).toMatchObject({
      gift: { holiday: 'halloween', items: box('halloween', 'sunny', 'stars').items },
      prize: { kind: 'shirt', shirt: 'sunny' },
    });
    expect(state.gifts).toEqual([box('thanksgiving', 'hearts')]);
    // (Nothing else comes while it's open.)
    state = step(state, 0.05, data);
    expect(state.book?.prize).toEqual({ kind: 'shirt', shirt: 'sunny' });
    // One ribbon pulled, one ✓: both its shirts, then the next holiday's box.
    state = closePrize(untiePrize(state));
    expect(state.book).toMatchObject({
      gift: { holiday: 'thanksgiving' },
      prize: { shirt: 'hearts' },
      untiedS: null,
    });
    state = closePrize(untiePrize(state));
    expect(state.book).toBeNull();
    expect(state.gifts).toEqual([]);
    expect(giftDue(step(state, 0.05, data), data)).toBe(false);
    expect(state.closet.shirts).toEqual(expect.arrayContaining(['sunny', 'stars', 'hearts']));
  });

  it('have Dad say his line once: over the first box, never a later one, or a later game open', () => {
    const open = step({ ...waiting, opened: true }, 0.05, data);
    expect(open.book?.gift?.say).toBe(true);
    expect(sayings(open)).toEqual(['prize-shirt']);
    const next = closePrize(untiePrize(open));
    expect(next.book?.gift).toMatchObject({ holiday: 'thanksgiving', say: false });
    expect(sayings(next)).toEqual([]);
    // A sticker row's prize in class still names itself (it isn't a holiday's box).
    expect(openGift({ ...waiting, gifts: [], giftSaid: false }).book).toBeNull();
  });

  it('skip a box with nothing in it', () => {
    const empty = {
      ...waiting,
      opened: true,
      gifts: [{ holiday: 'july4', items: [] }, box('july4', 'sunny')],
    };
    expect(openGift(empty).book?.prize).toEqual({ kind: 'shirt', shirt: 'sunny' });
  });

  it('hand the box over untied only once, with nothing in the book’s page to place', () => {
    const { book } = openGift({ ...waiting, opened: true });
    expect(book).toMatchObject({ offer: [], chosen: null, moving: null, untiedS: null });
  });
});

describe('Christmas on her return', () => {
  // (Brandon, Dec 17: "let's have the Christmas presents unlock the second time she opens the app,
  // so she isn't overwhelmed.") The shipped Christmas shirts are still to be picked: test ones.
  const given = withHolidayShirts(real, 'christmas:sunny,christmas:stars,halloween:hearts');

  it('is a holiday that comes on her return, not on a day', () => {
    const christmas = real.holidays.find((h) => h.id === 'christmas');
    expect(christmas?.arrives).toEqual({ kind: 'return' });
    // No day to pass: never in the window of days.
    expect(passed('2020-01-01', '2030-01-01', real).map((o) => o.holiday.id)).not.toContain(
      'christmas',
    );
  });

  it('comes the next time she opens the game after her first, even the same day, in one box', () => {
    const second = openedOn({ ...newGame(given), lastOpened: '2026-12-17' }, '2026-12-17', given);
    expect(second.unlocked.map((u) => u.holiday)).toEqual(['christmas']);
    expect(second.state.gifts).toEqual([box('christmas', 'sunny', 'stars')]);
    expect(second.state.closet.shirts).toEqual(expect.arrayContaining(['sunny', 'stars']));
    expect(second.state.lastOpened).toBe('2026-12-17');
  });

  it('never comes on her first opening, and never again once she has the shirts', () => {
    const first = openedOn(fresh(null), '2026-12-17', given);
    expect(first.unlocked).toEqual([]);
    expect(first.state.gifts).toEqual([]);
    const opened = openedOn(first.state, '2026-12-18', given);
    expect(opened.state.gifts).toEqual([box('christmas', 'sunny', 'stars')]);
    const third = openedOn({ ...opened.state, gifts: [] }, '2026-12-19', given);
    expect(third.unlocked).toEqual([]);
    expect(third.state.gifts).toEqual([]);
    // A shirt she has some other way is skipped; the rest still come.
    const some = {
      ...opened.state,
      gifts: [],
      closet: { ...opened.state.closet, shirts: ['sunny'] },
    };
    expect(openedOn(some, '2026-12-19', given).state.gifts).toEqual([box('christmas', 'stars')]);
  });

  it('comes after the dated holidays, each in a box of its own', () => {
    const { state } = openedOn(
      { ...newGame(given), lastOpened: '2027-10-01' },
      '2027-11-01',
      given,
    );
    expect(state.gifts).toEqual([box('halloween', 'hearts'), box('christmas', 'sunny', 'stars')]);
  });

  it('a holiday’s shirts are never a starter (a present she already has is none)', () => {
    const table = (shirts: string[]) =>
      parseGameData({
        ...rawGameData,
        holidays: [{ id: 'christmas', arrives: { kind: 'return' }, shirts, umbrellas: [] }],
      });
    expect(() => table([real.wardrobe.starters.shirts[0] ?? ''])).toThrow(
      /starter or sticker prize/,
    );
    expect(() => table([])).not.toThrow();
  });
});

describe('the boxes’ marks', () => {
  it('give each holiday a picture on its bow, in a colour that is in the palette', () => {
    for (const holiday of real.holidays) {
      expect(holiday.mark?.shape, holiday.id).toBeTruthy();
      expect(real.palette).toHaveProperty([holiday.mark?.colour ?? '']);
    }
  });

  it('are optional, and a colour not in the palette fails loudly', () => {
    const table = (holidays: unknown) => parseGameData({ ...rawGameData, holidays });
    const arrives = { kind: 'return' };
    expect(() => table([{ id: 'a', arrives, shirts: [], umbrellas: [] }])).not.toThrow();
    expect(() =>
      table([
        { id: 'a', arrives, mark: { shape: 'tree', colour: 'plaid' }, shirts: [], umbrellas: [] },
      ]),
    ).toThrow(/No palette colour called "plaid"/);
  });
});

describe('the umbrellas', () => {
  // (The umbrella feature defines the designs: till then they're only ids.) Halloween gives two,
  // Thanksgiving one and a shirt, July 4 one.
  const withUmbrellas = {
    ...data,
    holidays: data.holidays.map((h) => ({
      ...h,
      umbrellas:
        h.id === 'halloween' ? ['bats', 'pumpkins'] : h.id === 'thanksgiving' ? ['leaves'] : [],
    })),
  };
  const starterUmbrellas = real.wardrobe.starters.umbrellas;

  it('start with her first umbrella, chosen, and the starters in the closet', () => {
    const state = newGame(real);
    expect(state.hero.umbrella).toBe(real.hero.umbrella);
    expect(state.closet.umbrellas).toEqual(starterUmbrellas);
    expect(starterUmbrellas).toContain(real.hero.umbrella);
  });

  it('unlock the same way as shirts: after the day she played, once, skipping the ones she has', () => {
    const { state, unlocked } = openedOn(fresh('2027-10-01'), '2027-12-31', withUmbrellas);
    expect(unlocked.map((u) => [u.holiday, u.umbrellas])).toEqual([
      ['halloween', ['bats', 'pumpkins']],
      ['thanksgiving', ['leaves']],
    ]);
    expect(state.closet.umbrellas).toEqual([...starterUmbrellas, 'bats', 'pumpkins', 'leaves']);
    // Each holiday's umbrellas ride in its one box, after its shirts.
    const umbrella = (id: string): { kind: 'umbrella'; umbrella: string } => ({
      kind: 'umbrella',
      umbrella: id,
    });
    expect(state.gifts).toEqual([
      {
        holiday: 'halloween',
        items: [
          ...box('halloween', 'sunny', 'stars').items,
          umbrella('bats'),
          umbrella('pumpkins'),
        ],
      },
      {
        holiday: 'thanksgiving',
        items: [...box('thanksgiving', 'hearts').items, umbrella('leaves')],
      },
    ]);
    const again = openedOn(state, '2027-12-31', withUmbrellas);
    expect(again.unlocked).toEqual([]);
    expect(again.state.closet).toEqual(state.closet);
    const owned = { ...fresh('2027-10-01'), closet: { hair: [], shirts: [], umbrellas: ['bats'] } };
    expect(openedOn(owned, '2027-11-01', withUmbrellas).state.closet.umbrellas).toEqual([
      'bats',
      'pumpkins',
    ]);
  });

  it('with no shirts to give, still come as a box of their own', () => {
    const only = {
      ...real,
      holidays: real.holidays.map((h) => ({
        ...h,
        shirts: [],
        umbrellas: h.id === 'july4' ? ['flags'] : [],
      })),
    };
    const { state, unlocked } = openedOn(fresh('2027-06-01'), '2027-07-05', only);
    expect(unlocked).toEqual([
      { holiday: 'july4', date: '2027-07-04', shirts: [], umbrellas: ['flags'] },
    ]);
    expect(state.closet.umbrellas).toContain('flags');
    expect(state.gifts).toEqual([
      { holiday: 'july4', items: [{ kind: 'umbrella', umbrella: 'flags' }] },
    ]);
    // The shipped table gives none yet.
    expect(openedOn(fresh('2027-01-01'), '2030-01-01', real).state.closet.umbrellas).toEqual(
      starterUmbrellas,
    );
  });

  it('are saved with her choice, and a save with an umbrella that isn’t hers is thrown out', () => {
    const state = openedOn(fresh('2027-10-01'), '2027-11-01', withUmbrellas).state;
    const chosen = { ...state, hero: { ...state.hero, umbrella: 'pumpkins' } };
    const loaded = fromSave(toSave(chosen), withUmbrellas);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.hero.umbrella).toBe('pumpkins');
    expect(loaded.state.closet.umbrellas).toEqual([...starterUmbrellas, 'bats', 'pumpkins']);
    const stranger = { ...state, hero: { ...state.hero, umbrella: 'dragons' } };
    const bad = fromSave(toSave(stranger), withUmbrellas);
    expect('problem' in bad && bad.problem).toMatch(/umbrella dragons/);
    // A save missing the new fields doesn't fit (no migration before launch).
    const text = JSON.parse(toSave(state)) as {
      state: { hero: Record<string, unknown>; closet: Record<string, unknown> };
    };
    delete text.state.hero['umbrella'];
    expect('problem' in fromSave(JSON.stringify(text), data)).toBe(true);
    delete text.state.closet['umbrellas'];
    expect('problem' in fromSave(JSON.stringify(text), data)).toBe(true);
  });

  it('are checked in the data: never a starter, never two holidays’, and her own is a starter', () => {
    const table = (holidays: unknown) => parseGameData({ ...rawGameData, holidays });
    const arrives = { kind: 'date', when: { rule: 'fixed', month: 10, day: 31 } };
    const first = starterUmbrellas[0] ?? '';
    expect(() => table([{ id: 'a', arrives, shirts: [], umbrellas: [first] }])).toThrow(
      /is a starter, not a holiday present/,
    );
    // (Real designs: the data refuses an umbrella that has none.)
    const [x = '', y = ''] = Object.keys(rawGameData.wardrobe.umbrellas).filter(
      (id) => !starterUmbrellas.includes(id),
    );
    expect(() =>
      table([
        { id: 'a', arrives, shirts: [], umbrellas: [x] },
        { id: 'b', arrives, shirts: [], umbrellas: [x] },
      ]),
    ).toThrow(new RegExp(`"${x}" is a's too`));
    expect(() => table([{ id: 'a', arrives, shirts: [], umbrellas: [x, y] }])).not.toThrow();
    const hero = { ...rawGameData.hero, umbrella: 'other' };
    expect(() => parseGameData({ ...rawGameData, hero })).toThrow(/Her own \(other\)/);
  });
});
