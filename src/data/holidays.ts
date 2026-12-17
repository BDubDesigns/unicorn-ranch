import type { GameDataInput } from './schema';

// The holidays whose shirts unlock by themselves (Brandon, Dec 17: "she will unlock them if she
// plays again after those holidays happen": she plays in December, comes back in November, and
// Halloween and Thanksgiving are waiting in her closet). Each is a date rule and the shirts (names
// in the wardrobe) it hands over, unboxed like a sticker book prize the next time she opens the
// game after the day has passed (the rules are in core/holidays.ts).
//
// Each also lists the umbrellas it unlocks (ids: the umbrella feature defines the designs and
// gives them their own unboxing; till then they just go in her closet). The shirt lists are empty till Brandon picks the winners from the holiday shirt designs: an empty
// list unlocks nothing (and no box comes), so picking one is a one-line change here (plus its look
// in wardrobe.ts). Christmas stays in the table, empty: its shirts are in her starting wardrobe, so
// next Christmas needs nothing more.
//
// Date rules: `fixed` is a month and day every year; `nth` is the nth weekday of a month (weekday 0
// is Sunday, 4 is Thursday); `easter` is Easter Sunday by the Gregorian rule (the computus).
export const holidays = [
  { id: 'newyears', when: { rule: 'fixed', month: 1, day: 1 }, shirts: [], umbrellas: [] },
  { id: 'valentines', when: { rule: 'fixed', month: 2, day: 14 }, shirts: [], umbrellas: [] },
  { id: 'stpatricks', when: { rule: 'fixed', month: 3, day: 17 }, shirts: [], umbrellas: [] },
  { id: 'easter', when: { rule: 'easter' }, shirts: [], umbrellas: [] },
  { id: 'july4', when: { rule: 'fixed', month: 7, day: 4 }, shirts: [], umbrellas: [] },
  { id: 'halloween', when: { rule: 'fixed', month: 10, day: 31 }, shirts: [], umbrellas: [] },
  // Thanksgiving: the 4th Thursday of November.
  {
    id: 'thanksgiving',
    when: { rule: 'nth', month: 11, weekday: 4, nth: 4 },
    shirts: [],
    umbrellas: [],
  },
  { id: 'christmas', when: { rule: 'fixed', month: 12, day: 25 }, shirts: [], umbrellas: [] },
] satisfies GameDataInput['holidays'];
