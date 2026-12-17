import { describe, expect, it } from 'vitest';
import { giftDue, openGift } from '../src/core/gifts';
import { holidayDate, openedOn, passed, withHolidayShirts } from '../src/core/holidays';
import { fromSave, saveVersion, toSave } from '../src/core/save';
import { closePrize, newGame, step, untiePrize } from '../src/core/state';
import { isDateKey, localToday, todayOf } from '../src/core/today';
import { loadGameData, parseGameData, rawGameData, type Holiday } from '../src/data';

/** The shirts among a queue of presents (by name), for readable expectations. */
const shirtsOf = (gifts: readonly { kind: string }[]): string[] =>
  gifts.flatMap((g) => ('shirt' in g ? [String(g.shirt)] : []));

// The holidays' shirts (Brandon, Dec 17: "she will unlock them if she plays again after those
// holidays happen"): each holiday's date rule over many years, and the window of days since she last
// played. The table's shirt lists are empty till he picks, so the unlocking is tried with test lists.

const real = loadGameData();
const rule = (id: string): Holiday['when'] => {
  const holiday = real.holidays.find((h) => h.id === id);
  if (!holiday) throw new Error(`No holiday ${id}`);
  return holiday.when;
};
/** The table with shirts handed out: Halloween and Thanksgiving two and one, July 4 one. */
const data = withHolidayShirts(
  real,
  'halloween:sunny,halloween:stars,thanksgiving:hearts,july4:snowflake',
);
const fresh = (lastOpened: string | null) => ({ ...newGame(data), lastOpened });

describe('the holidays table', () => {
  it('has every holiday once, and its shirt lists may all be empty', () => {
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
    const day = { rule: 'fixed', month: 2, day: 30 };
    expect(() => table([{ id: 'a', when: day, shirts: [], umbrellas: [] }])).toThrow(/no day 30/);
    const when = { rule: 'fixed', month: 10, day: 31 };
    expect(() => table([{ id: 'a', when, shirts: ['nope'], umbrellas: [] }])).toThrow(
      /No shirt called "nope"/,
    );
    const starter = real.wardrobe.starters.shirts[0] ?? '';
    expect(() => table([{ id: 'a', when, shirts: [starter], umbrellas: [] }])).toThrow(
      /starter or sticker prize/,
    );
    expect(() =>
      table([
        { id: 'a', when, shirts: [], umbrellas: [] },
        { id: 'a', when, shirts: [], umbrellas: [] },
      ]),
    ).toThrow(/Two holidays called "a"/);
    expect(() => table([{ id: 'a', when, shirts: [], umbrellas: [] }])).not.toThrow();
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
      expect(holidayDate(rule('christmas'), year)).toBe(`${String(year)}-12-25`);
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
      'christmas',
      'newyears',
      'valentines',
      'stpatricks',
      'easter',
      'july4',
      'halloween',
    ]);
  });

  it('puts them earliest first, and none when today isn’t after the day she played', () => {
    expect(ids('2027-10-30', '2027-12-31')).toEqual(['halloween', 'thanksgiving', 'christmas']);
    expect(ids('2027-11-02', '2027-11-01')).toEqual([]);
    expect(ids('2030-01-01', '2020-01-01')).toEqual([]);
  });

  it('checks every year of a long absence, and leap years', () => {
    const years = passed('2026-12-17', '2030-01-02', real);
    // Three whole years (2027, 2028, 2029) of seven dated holidays, Christmas 2026, New Year's 2030.
    expect(years).toHaveLength(8 * 3 + 1 + 1);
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
    expect(shirtsOf(state.gifts)).toEqual([]);
    expect(state.closet).toEqual(newGame(data).closet);
  });

  it('gives nothing again the same day, or a day with no holiday', () => {
    expect(openedOn(fresh('2027-11-01'), '2027-11-01', data).unlocked).toEqual([]);
    expect(shirtsOf(openedOn(fresh('2027-11-01'), '2027-11-05', data).state.gifts)).toEqual([]);
  });

  it('unlocks Halloween’s shirts for her closet and her presents, in the data’s order', () => {
    const { state, unlocked } = openedOn(fresh('2026-12-17'), '2027-11-01', data);
    expect(unlocked.map((u) => [u.holiday, u.date])).toEqual([
      ['july4', '2027-07-04'],
      ['halloween', '2027-10-31'],
    ]);
    expect(shirtsOf(state.gifts)).toEqual(['snowflake', 'sunny', 'stars']);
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
    expect(shirtsOf(once.state.gifts)).toEqual(['sunny', 'stars', 'hearts']);
    const again = openedOn({ ...once.state, gifts: [] }, '2027-12-31', data);
    expect(again.unlocked).toEqual([]);
    expect(again.state.closet).toEqual(once.state.closet);
    // A shirt she already owns (won in the sticker book, say) is skipped, not unboxed.
    const owned = {
      ...fresh('2027-10-01'),
      closet: { hair: [], shirts: ['sunny'], umbrellas: [] },
    };
    expect(shirtsOf(openedOn(owned, '2027-11-01', data).state.gifts)).toEqual(['stars']);
  });

  it('never moves the day back when the phone’s clock is behind it', () => {
    const { state, unlocked } = openedOn(fresh('2027-12-01'), '2027-06-01', data);
    expect(state.lastOpened).toBe('2027-12-01');
    expect(unlocked).toEqual([]);
    // ...and a holiday she'd missed is still given once the clock has caught up.
    expect(shirtsOf(openedOn(state, '2028-07-05', data).state.gifts)).toEqual(['snowflake']);
  });

  it('gives an empty table nothing, and no box', () => {
    const { state } = openedOn({ ...newGame(real), lastOpened: '2020-01-01' }, '2030-01-01', real);
    expect(shirtsOf(state.gifts)).toEqual([]);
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

  it('show one box at a time: the shirt in it, then the next, then the book shuts', () => {
    let state = step({ ...waiting, opened: true }, 0.05, data);
    expect(state.book).toMatchObject({ gift: true, prize: { kind: 'shirt', shirt: 'sunny' } });
    expect(shirtsOf(state.gifts)).toEqual(['stars', 'hearts']);
    // (Nothing else comes while it's open.)
    state = step(state, 0.05, data);
    expect(state.book?.prize).toEqual({ kind: 'shirt', shirt: 'sunny' });
    state = closePrize(untiePrize(state));
    expect(state.book).toMatchObject({ gift: true, prize: { shirt: 'stars' }, untiedS: null });
    state = closePrize(untiePrize(state));
    expect(state.book?.prize).toEqual({ kind: 'shirt', shirt: 'hearts' });
    state = closePrize(untiePrize(state));
    expect(state.book).toBeNull();
    expect(shirtsOf(state.gifts)).toEqual([]);
    expect(giftDue(step(state, 0.05, data), data)).toBe(false);
    expect(state.closet.shirts).toEqual(expect.arrayContaining(['sunny', 'stars', 'hearts']));
  });

  it('hand the box over untied only once, with nothing in the book’s page to place', () => {
    const { book } = openGift({ ...waiting, opened: true });
    expect(book).toMatchObject({ offer: [], chosen: null, moving: null, untiedS: null });
  });
});

describe('the umbrellas', () => {
  // Halloween gives two,
  // Thanksgiving one and a shirt, July 4 one.
  const withUmbrellas = {
    ...data,
    holidays: data.holidays.map((h) => ({
      ...h,
      umbrellas:
        h.id === 'halloween'
          ? ['umbrella-halloween-1', 'umbrella-halloween-2']
          : h.id === 'thanksgiving'
            ? ['umbrella-thanksgiving-1']
            : [],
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
      ['halloween', ['umbrella-halloween-1', 'umbrella-halloween-2']],
      ['thanksgiving', ['umbrella-thanksgiving-1']],
    ]);
    expect(state.closet.umbrellas).toEqual([
      ...starterUmbrellas,
      'umbrella-halloween-1',
      'umbrella-halloween-2',
      'umbrella-thanksgiving-1',
    ]);
    // Each comes as a present to unbox, a holiday's shirts then its umbrellas.
    expect(shirtsOf(state.gifts)).toEqual(['sunny', 'stars', 'hearts']);
    expect(state.gifts.map((g) => g.kind)).toEqual([
      'shirt',
      'shirt',
      'umbrella',
      'umbrella',
      'shirt',
      'umbrella',
    ]);
    const again = openedOn(state, '2027-12-31', withUmbrellas);
    expect(again.unlocked).toEqual([]);
    expect(again.state.closet).toEqual(state.closet);
    const owned = {
      ...fresh('2027-10-01'),
      closet: { hair: [], shirts: [], umbrellas: ['umbrella-halloween-1'] },
    };
    expect(openedOn(owned, '2027-11-01', withUmbrellas).state.closet.umbrellas).toEqual([
      'umbrella-halloween-1',
      'umbrella-halloween-2',
    ]);
  });

  it('with no shirts to give, are still a box of their own', () => {
    const only = {
      ...real,
      holidays: real.holidays.map((h) => ({
        ...h,
        umbrellas: h.id === 'july4' ? ['umbrella-july4-1'] : [],
      })),
    };
    const { state, unlocked } = openedOn(fresh('2027-06-01'), '2027-07-05', only);
    expect(unlocked).toEqual([
      { holiday: 'july4', date: '2027-07-04', shirts: [], umbrellas: ['umbrella-july4-1'] },
    ]);
    expect(state.closet.umbrellas).toContain('umbrella-july4-1');
    expect(state.gifts).toEqual([{ kind: 'umbrella', umbrella: 'umbrella-july4-1' }]);
    // The shipped table gives none yet.
    expect(openedOn(fresh('2027-01-01'), '2030-01-01', real).state.closet.umbrellas).toEqual(
      starterUmbrellas,
    );
  });

  it('are saved with her choice, and a save with an umbrella that isn’t hers is thrown out', () => {
    const state = openedOn(fresh('2027-10-01'), '2027-11-01', withUmbrellas).state;
    const chosen = { ...state, hero: { ...state.hero, umbrella: 'umbrella-halloween-2' } };
    const loaded = fromSave(toSave(chosen), withUmbrellas);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.hero.umbrella).toBe('umbrella-halloween-2');
    expect(loaded.state.closet.umbrellas).toEqual([
      ...starterUmbrellas,
      'umbrella-halloween-1',
      'umbrella-halloween-2',
    ]);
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
    const when = { rule: 'fixed', month: 10, day: 31 };
    const first = starterUmbrellas[0] ?? '';
    expect(() => table([{ id: 'a', when, shirts: [], umbrellas: [first] }])).toThrow(
      /is a starter, not a holiday present/,
    );
    expect(() =>
      table([
        { id: 'a', when, shirts: [], umbrellas: ['umbrella-easter-1'] },
        { id: 'b', when, shirts: [], umbrellas: ['umbrella-easter-1'] },
      ]),
    ).toThrow(/"umbrella-easter-1" is a's too/);
    expect(() =>
      table([
        { id: 'a', when, shirts: [], umbrellas: ['umbrella-easter-1', 'umbrella-valentines-1'] },
      ]),
    ).not.toThrow();
    const hero = { ...rawGameData.hero, umbrella: 'other' };
    expect(() => parseGameData({ ...rawGameData, hero })).toThrow(/Her own \(other\)/);
  });
});
