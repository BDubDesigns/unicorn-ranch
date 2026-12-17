import type { GameDataInput } from './schema';

// The holidays whose presents unlock by themselves (Brandon, Dec 17: "she will unlock them if she
// plays again after those holidays happen": she plays in December, comes back in November, and
// Halloween and Thanksgiving are waiting in her closet). Each says when it `arrives`, and the
// shirts (names in the wardrobe) it hands over, in ONE box, tied with its `mark` on the bow and
// unboxed like a sticker book prize the next time she opens the game (the rules are in
// core/holidays.ts; Brandon, Dec 17: "one little event" a holiday, not one a shirt).
//
// `arrives`: `date` is a rule for the day it falls on, her presents coming the next time she opens
// the game after that day; `return` is the next time she opens the game after her first play, the
// same day included (Christmas: "let's have the Christmas presents unlock the second time she
// opens the app, so she isn't overwhelmed"). Date rules: `fixed` is a month and day every year;
// `nth` is the nth weekday of a month (weekday 0 is Sunday, 4 is Thursday); `easter` is Easter
// Sunday by the Gregorian rule (the computus).
//
// `mark` is the picture on its box: a shape (one of the marks: herd.ts, drawn in view/markShape.ts
// and view/holidayMarks.ts; validate.ts checks it) and a palette colour. It's the same drawing as
// the holiday's tab on her mirror's shirt drawers (wardrobe.sets.shirts).
//
// Each also lists the umbrellas it unlocks (ids: the umbrella feature defines the designs and
// gives them their own unboxing; till then they just go in her closet). The shirt lists are the
// holiday shirts in the wardrobe (Brandon, Dec 17: "all of them pretty much"; each is in the
// wardrobe set named for its holiday). An empty list unlocks nothing (and no box comes). A holiday
// shirt is never one of her starters (a shirt she starts with is no present).
export const holidays = [
  {
    id: 'newyears',
    arrives: { kind: 'date', when: { rule: 'fixed', month: 1, day: 1 } },
    mark: { shape: 'firework', colour: 'sparkle' },
    shirts: ['newyears-1', 'newyears-2', 'newyears-3'],
    umbrellas: [],
  },
  {
    id: 'valentines',
    arrives: { kind: 'date', when: { rule: 'fixed', month: 2, day: 14 } },
    mark: { shape: 'heart', colour: 'heart' },
    shirts: ['valentines-1', 'valentines-2', 'valentines-3'],
    umbrellas: [],
  },
  {
    id: 'stpatricks',
    arrives: { kind: 'date', when: { rule: 'fixed', month: 3, day: 17 } },
    mark: { shape: 'shamrock', colour: 'leafDark' },
    shirts: ['stpatricks-1', 'stpatricks-2', 'stpatricks-3'],
    umbrellas: [],
  },
  {
    id: 'easter',
    arrives: { kind: 'date', when: { rule: 'easter' } },
    mark: { shape: 'egg', colour: 'rainbowPurple' },
    shirts: ['easter-1', 'easter-2', 'easter-3'],
    umbrellas: [],
  },
  {
    id: 'july4',
    arrives: { kind: 'date', when: { rule: 'fixed', month: 7, day: 4 } },
    mark: { shape: 'flag', colour: 'rainbowBlue' },
    shirts: ['july4-1', 'july4-2', 'july4-3'],
    umbrellas: [],
  },
  {
    id: 'halloween',
    arrives: { kind: 'date', when: { rule: 'fixed', month: 10, day: 31 } },
    mark: { shape: 'pumpkin', colour: 'rainbowOrange' },
    shirts: ['halloween-1', 'halloween-2', 'halloween-3', 'halloween-4'],
    umbrellas: [],
  },
  {
    // Thanksgiving: the 4th Thursday of November.
    id: 'thanksgiving',
    arrives: { kind: 'date', when: { rule: 'nth', month: 11, weekday: 4, nth: 4 } },
    mark: { shape: 'leaf', colour: 'hooves' },
    shirts: ['thanksgiving-1', 'thanksgiving-2', 'thanksgiving-3'],
    umbrellas: [],
  },
  {
    id: 'christmas',
    arrives: { kind: 'return' },
    mark: { shape: 'tree', colour: 'leafDark' },
    shirts: ['christmas-1', 'christmas-2', 'christmas-3', 'christmas-4', 'christmas-5'],
    umbrellas: [],
  },
] satisfies GameDataInput['holidays'];
