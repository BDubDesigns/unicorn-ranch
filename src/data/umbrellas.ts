import type { GameDataInput } from './schema';

// Every umbrella design (Brandon, Dec 17: "she should be able to choose a few designs", some
// unlocked by holidays like the holiday shirts). 'rainbow' is the one she starts with (a starter, in
// wardrobe.ts, with hero.ts naming it hers), and the table below it is Design Lab's draft for
// Brandon to pick from: every other design, ids umbrella-<holiday|base>-<n>, is reachable only by
// the ?umbrellas=all test link until he says which are everyday ones (they become starters), which
// holiday gives which (holidays.ts: `umbrellas`), and which to drop. The ones that aren't picked
// can be deleted from here with nothing else to change.
//
// Each design is in one `set` (wardrobe.ts's `sets.umbrellas`: her mirror's drawers, a set for each
// holiday and the everyday ones), the same ids as the shirts' sets.
//
// A canopy's `panels` take their `colours` in turn; `dots` and `mark` go on every panel (see
// umbrellaLookSchema). Marks are drawn in view/umbrellaMarks.ts (pumpkin, leaf, clover, egg) or are
// the marks the unicorns and her shirts wear (heart, star, snowflake, flower).
export const umbrellaLooks = {
  // Everyday.
  rainbow: {
    set: 'everyday',
    panels: 6,
    colours: [
      'rainbowRed',
      'rainbowOrange',
      'rainbowYellow',
      'rainbowGreen',
      'rainbowBlue',
      'rainbowPurple',
    ],
    trim: 'snow',
    handle: 'wood',
    tip: 'horn',
  },
  'umbrella-base-1': {
    set: 'everyday',
    panels: 8,
    colours: ['rainbowBlue'],
    trim: 'snow',
    handle: 'snow',
    tip: 'snow',
    dots: { colour: 'snow', rings: [0.3, 0.62, 0.9], size: 0.045, stagger: true },
  },
  'umbrella-base-2': {
    set: 'everyday',
    panels: 8,
    colours: ['appleRed'],
    trim: 'umbInk',
    handle: 'umbInk',
    tip: 'umbInk',
    dots: { colour: 'umbInk', rings: [0.42, 0.78], size: 0.058, stagger: true },
  },
  // Christmas.
  'umbrella-christmas-1': {
    set: 'christmas',
    panels: 8,
    colours: ['appleRed', 'snow'],
    trim: 'umbPine',
    handle: 'umbPine',
    tip: 'patchGold',
  },
  'umbrella-christmas-2': {
    set: 'christmas',
    panels: 8,
    colours: ['umbPine'],
    trim: 'appleRed',
    handle: 'appleRed',
    tip: 'patchGold',
    mark: { shape: 'star', colour: 'patchGold', size: 0.2, at: 0.58 },
  },
  // Halloween.
  'umbrella-halloween-1': {
    set: 'halloween',
    panels: 8,
    colours: ['umbPlum'],
    trim: 'umbOrange',
    handle: 'umbInk',
    tip: 'umbOrange',
    mark: { shape: 'pumpkin', colour: 'umbOrange', accent: 'umbStem', size: 0.22, at: 0.58 },
  },
  'umbrella-halloween-2': {
    set: 'halloween',
    panels: 8,
    colours: ['umbOrange', 'umbInk'],
    trim: 'umbInk',
    handle: 'umbInk',
    tip: 'umbOrange',
  },
  // Thanksgiving.
  'umbrella-thanksgiving-1': {
    set: 'thanksgiving',
    panels: 8,
    colours: ['umbHarvest'],
    trim: 'umbBrown',
    handle: 'umbBrown',
    tip: 'umbRust',
    mark: { shape: 'leaf', colour: 'umbRust', accent: 'umbBrown', size: 0.27, at: 0.56 },
  },
  // New Year's.
  'umbrella-newyears-1': {
    set: 'newyears',
    panels: 8,
    colours: ['umbNight'],
    trim: 'patchGold',
    handle: 'patchGold',
    tip: 'patchGold',
    dots: { colour: 'snow', rings: [0.36, 0.8], size: 0.03, stagger: true },
    mark: { shape: 'star', colour: 'patchGold', size: 0.17, at: 0.58 },
  },
  // Valentine's.
  'umbrella-valentines-1': {
    set: 'valentines',
    panels: 8,
    colours: ['shirtPink'],
    trim: 'patchRose',
    handle: 'patchRose',
    tip: 'patchRose',
    mark: { shape: 'heart', colour: 'patchRose', size: 0.24, at: 0.56 },
  },
  // St. Patrick's.
  'umbrella-stpatricks-1': {
    set: 'stpatricks',
    panels: 8,
    colours: ['umbShamrock'],
    trim: 'snow',
    handle: 'umbPine',
    tip: 'patchGold',
    mark: { shape: 'clover', colour: 'snow', accent: 'umbShamrock', size: 0.26, at: 0.56 },
  },
  // Easter.
  'umbrella-easter-1': {
    set: 'easter',
    panels: 8,
    colours: ['shoes', 'rainbowYellow', 'rainbowGreen', 'rainbowBlue'],
    trim: 'snow',
    handle: 'snow',
    tip: 'snow',
    mark: { shape: 'egg', colour: 'snow', accent: 'rainbowPurple', size: 0.2, at: 0.56 },
  },
  // Fourth of July.
  'umbrella-july4-1': {
    set: 'july4',
    panels: 8,
    colours: ['umbBlue'],
    trim: 'appleRed',
    handle: 'appleRed',
    tip: 'snow',
    mark: { shape: 'star', colour: 'snow', size: 0.2, at: 0.58 },
  },
} satisfies GameDataInput['wardrobe']['umbrellas'];
