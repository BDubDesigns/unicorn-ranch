import type { GameDataInput } from './schema';
import { umbrellaLooks } from './umbrellas';

/** The drawers' tabs, in the order they come: everyday first, then a set for each holiday. */
const setTabs = [
  { id: 'everyday', picture: 'star', colour: 'patchLilac' },
  { id: 'christmas', picture: 'tree', colour: 'patchCherry' },
  { id: 'halloween', picture: 'pumpkin', colour: 'patchOrange' },
  { id: 'thanksgiving', picture: 'leaf', colour: 'patchBrown' },
  { id: 'newyears', picture: 'firework', colour: 'patchInk' },
  { id: 'valentines', picture: 'heart', colour: 'patchRose' },
  { id: 'stpatricks', picture: 'shamrock', colour: 'patchPine' },
  { id: 'easter', picture: 'egg', colour: 'shirtBlue' },
  { id: 'july4', picture: 'flag', colour: 'patchBlue' },
] satisfies GameDataInput['wardrobe']['sets']['shirts'];

// Everything that can be worn: the lists unlocks hand out from. Placeholders until the Christmas
// lists are picked (Owner's checklist).
export const wardrobe = {
  horns: {
    classic: { kind: 'solid', colour: 'hornPearl' },
    gold: { kind: 'solid', colour: 'horn' },
    rainbow: {
      kind: 'rainbow',
      stripes: 1,
      bands: 0.6,
      speed: 0.25,
      spin: 0.35,
      pastel: 0.3,
      glow: 0.25,
    },
  },
  hair: {
    pigtails: {
      kind: 'pigtails',
      at: [0.225, 0.11, -0.08],
      puffs: [0.07, 0.088, 0.086, 0.072, 0.052],
      step: 0.06,
      out: 1.12,
      curl: 0.27,
      tie: 0.036,
      swing: { amount: 0.12, hz: 0.75 },
    },
    loose: {
      kind: 'loose',
      columns: [-1.75, -1.15, -0.45, 0.45, 1.15, 1.75],
      ring: 0.2,
      top: -0.02,
      puffs: [0.11, 0.105, 0.095, 0.075],
      step: 0.085,
      swing: { amount: 0.05, hz: 0.6 },
    },
    // Space buns (sticker book row 6): the pigtails style tied high on her head and pointing up,
    // barely swinging. Each a big puff with a smaller one on top, so it looks coiled, over a big
    // pink tie: one round puff each, with the tie hidden under it, read as mouse ears (Dec 9).
    buns: {
      kind: 'pigtails',
      at: [0.155, 0.27, 0.01],
      puffs: [0.088, 0.056],
      step: 0.052,
      out: 2.7,
      curl: 0,
      tie: 0.044,
      swing: { amount: 0.03, hz: 0.75 },
    },
    // A ponytail (a starter: Brandon, Dec 13, "a second basic hair style unlocked"): tied high on
    // the back of her head with a pink tie, springing up and back before it falls, so it shows over
    // her head from the front and as a tail from behind; swinging as she walks.
    ponytail: {
      kind: 'ponytail',
      at: [0, 0.2, -0.17],
      puffs: [0.074, 0.084, 0.084, 0.078, 0.066, 0.05],
      step: 0.062,
      out: 2.05,
      curl: 0.42,
      tie: 0.036,
      swing: { amount: 0.1, hz: 0.7 },
    },
    // One long braid down her back (row 8), to the middle of her back, tied with a pink tie.
    braid: {
      kind: 'braid',
      at: [0, -0.02, -0.25],
      puffs: [0.07, 0.066, 0.064, 0.062, 0.06, 0.058, 0.055],
      step: 0.048,
      weave: 0.018,
      tilt: 0.5,
      lean: 0.22,
      tie: 0.03,
      tuft: 0.035,
      swing: { amount: 0.04, hz: 0.6 },
    },
    // More hair for the sticker book's later rows (Brandon, Dec 18: "make more designs"), Design
    // Lab's drafts for him to pick from. Each is one of the styles above set differently, or
    // coloured (`ribbon`, `tint`: see the schema).
    // A high ponytail striped in the rainbow, tied with a gold ribbon.
    'rainbow-tail': {
      kind: 'ponytail',
      at: [0, 0.25, -0.14],
      puffs: [0.074, 0.084, 0.084, 0.078, 0.07, 0.056],
      step: 0.064,
      out: 2.7,
      curl: 0.52,
      tie: 0.04,
      ribbon: 'patchGold',
      tint: {
        keys: [
          'rainbowRed',
          'rainbowOrange',
          'rainbowYellow',
          'rainbowGreen',
          'rainbowBlue',
          'rainbowPurple',
        ],
        by: 'puff',
      },
      swing: { amount: 0.12, hz: 0.7 },
    },
    // Two braids, one each side of her back, with lilac ribbons.
    'twin-braids': {
      kind: 'braid',
      at: [0.15, -0.02, -0.21],
      puffs: [0.06, 0.058, 0.056, 0.054, 0.052, 0.05],
      step: 0.043,
      weave: 0.015,
      tilt: 0.5,
      lean: 0.2,
      tie: 0.029,
      tuft: 0.032,
      ribbon: 'rainbowPurple',
      swing: { amount: 0.05, hz: 0.65 },
    },
    // A short bob: loose hair cut at her shoulders.
    bob: {
      kind: 'loose',
      columns: [-1.9, -1.35, -0.6, 0.6, 1.35, 1.9],
      ring: 0.2,
      top: -0.02,
      puffs: [0.11, 0.1, 0.09],
      step: 0.07,
      swing: { amount: 0.05, hz: 0.6 },
    },
    // A top knot: one big bun on the very top of her head, with a sky-blue tie.
    topknot: {
      kind: 'ponytail',
      at: [0, 0.3, -0.01],
      puffs: [0.1, 0.064],
      step: 0.06,
      out: 2.9,
      curl: 0,
      tie: 0.042,
      ribbon: 'rainbowBlue',
      swing: { amount: 0.03, hz: 0.75 },
    },
    // Her long hair with a few pastel streaks: a strand pink, lilac or blue here and there.
    streaks: {
      kind: 'loose',
      columns: [-1.75, -1.15, -0.45, 0.45, 1.15, 1.75],
      ring: 0.2,
      top: -0.02,
      puffs: [0.11, 0.105, 0.095, 0.075],
      step: 0.085,
      tint: {
        keys: ['hair', 'rainbowRed', 'hair', 'rainbowPurple', 'hair', 'rainbowBlue'],
        by: 'strand',
      },
      swing: { amount: 0.05, hz: 0.6 },
    },
  },
  shirts: {
    rainbow: { set: 'everyday', colour: 'shirt', patch: 'rainbow' },
    // Two starters (Brandon, Dec 13: "a second and maybe third basic t shirt. Maybe one is just a
    // pink color or something and one says Lara on the front"): a plain bubblegum-pink tee (bolder
    // than the hearts prize's pale pink), and a mint one with her name on the front (the hero's
    // name, from hero.ts, so the generic game's shows its own).
    pink: { set: 'everyday', colour: 'shirtBubblegum', patch: 'none' },
    name: { set: 'everyday', colour: 'shirtMint', patch: { text: 'name', colour: 'patchRose' } },
    sunny: { set: 'everyday', colour: 'shirtSunny', patch: 'rainbow' },
    // The sticker book's shirts (rows 5, 7 and 9), each with a mark sewn on the front: the same
    // drawings the unicorns wear on their flanks.
    hearts: { set: 'everyday', colour: 'shirtPink', patch: { mark: 'heart', colour: 'patchRose' } },
    stars: { set: 'everyday', colour: 'shirtLilac', patch: { mark: 'star', colour: 'patchGold' } },
    snowflake: {
      set: 'everyday',
      colour: 'shirtIce',
      patch: { mark: 'snowflake', colour: 'patchSnow' },
    },
    // More everyday tees for the sticker book's later rows (Brandon, Dec 18: "make more designs"):
    // pastel cloth with a mark sewn on, each mark drawn in view/holidayMarks.ts (or the flower).
    // Design Lab's drafts, for him to pick from. A white unicorn with a pink face.
    unicorn: {
      set: 'everyday',
      colour: 'shirtAqua',
      patch: { mark: 'unicorn', colour: 'patchSnow', accent: 'patchRose', scale: 1.35 },
    },
    // A white cloud with a pink heart on it.
    cloud: {
      set: 'everyday',
      colour: 'shirtBlue',
      patch: { mark: 'cloud', colour: 'patchSnow', accent: 'patchRose', scale: 1.35 },
    },
    // A gold crescent moon with a star in it.
    moon: {
      set: 'everyday',
      colour: 'shirtDusk',
      patch: { mark: 'crescent', colour: 'patchGold', accent: 'patchSnow', scale: 1.35 },
    },
    // A pink butterfly with lilac spots.
    butterfly: {
      set: 'everyday',
      colour: 'shirtButter',
      patch: { mark: 'butterfly', colour: 'patchRose', accent: 'patchLilac', scale: 1.35 },
    },
    // A pink-frosted cupcake with a gold cup.
    cupcake: {
      set: 'everyday',
      colour: 'shirtPeach',
      patch: { mark: 'cupcake', colour: 'patchRose', accent: 'patchGold', scale: 1.35 },
    },
    // A big pink flower.
    flower: {
      set: 'everyday',
      colour: 'shirtMint',
      patch: { mark: 'flower', colour: 'patchRose', scale: 1.35 },
    },
    // The holiday shirts (Design Lab, Dec 17; Brandon: "all of them pretty much", "more choice is
    // better"), named <holiday>-<n> after the holidays in holidays.ts, each in its holiday's set
    // (a drawer at her mirror). None is a starter: each waits in its set for its holiday's unlock
    // list (holidays.ts), or ?closet=all.
    // tree
    'christmas-1': {
      set: 'christmas',
      colour: 'shirtCream',
      patch: { mark: 'tree', colour: 'patchPine', accent: 'patchGold', scale: 1.35 },
    },
    // cane
    'christmas-2': {
      set: 'christmas',
      colour: 'shirtPine',
      patch: { mark: 'cane', colour: 'patchSnow', accent: 'patchCherry', scale: 1.35 },
    },
    // gift
    'christmas-3': {
      set: 'christmas',
      colour: 'shirtCherry',
      patch: { mark: 'gift', colour: 'patchGold', accent: 'patchPine', scale: 1.35 },
    },
    // santa
    'christmas-4': {
      set: 'christmas',
      colour: 'shirtIce',
      patch: { mark: 'santa', colour: 'patchCherry', accent: 'patchSnow', scale: 1.35 },
    },
    // snowman
    'christmas-5': {
      set: 'christmas',
      colour: 'shirtBlue',
      patch: { mark: 'snowman', colour: 'patchSnow', accent: 'patchInk', scale: 1.35 },
    },
    // ghost
    'halloween-1': {
      set: 'halloween',
      colour: 'shirtPlum',
      patch: { mark: 'ghost', colour: 'patchSnow', accent: 'patchInk', scale: 1.35 },
    },
    // pumpkin
    'halloween-2': {
      set: 'halloween',
      colour: 'shirtInk',
      patch: { mark: 'pumpkin', colour: 'patchOrange', accent: 'patchInk', scale: 1.35 },
    },
    // bat
    'halloween-3': {
      set: 'halloween',
      colour: 'shirtPumpkin',
      patch: { mark: 'bat', colour: 'patchInk', accent: 'patchSnow', scale: 1.35 },
    },
    // boo
    'halloween-4': {
      set: 'halloween',
      colour: 'shirtLime',
      patch: { text: 'BOO!', colour: 'patchInk' },
    },
    // turkey
    'thanksgiving-1': {
      set: 'thanksgiving',
      colour: 'shirtCream',
      patch: { mark: 'turkey', colour: 'patchOrange', accent: 'patchBrown', scale: 1.35 },
    },
    // leaf
    'thanksgiving-2': {
      set: 'thanksgiving',
      colour: 'shirtButter',
      patch: { mark: 'leaf', colour: 'patchCherry', accent: 'patchBrown', scale: 1.35 },
    },
    // acorn
    'thanksgiving-3': {
      set: 'thanksgiving',
      colour: 'shirtSage',
      patch: { mark: 'acorn', colour: 'patchAcorn', accent: 'patchBrown', scale: 1.35 },
    },
    // year
    'newyears-1': {
      set: 'newyears',
      colour: 'shirtNight',
      patch: { text: '2027', colour: 'patchGold' },
    },
    // firework
    'newyears-2': {
      set: 'newyears',
      colour: 'shirtPlum',
      patch: { mark: 'firework', colour: 'patchGold', accent: 'patchRose', scale: 1.35 },
    },
    // partyhat
    'newyears-3': {
      set: 'newyears',
      colour: 'shirtLilac',
      patch: { mark: 'partyhat', colour: 'patchRose', accent: 'patchGold', scale: 1.35 },
    },
    // xoxo
    'valentines-1': {
      set: 'valentines',
      colour: 'shirtCherry',
      patch: { text: 'XOXO', colour: 'patchSnow' },
    },
    // letter
    'valentines-2': {
      set: 'valentines',
      colour: 'shirtBubblegum',
      patch: { mark: 'envelope', colour: 'patchSnow', accent: 'patchCherry', scale: 1.35 },
    },
    // cupid
    'valentines-3': {
      set: 'valentines',
      colour: 'shirtCream',
      patch: { mark: 'cupid', colour: 'patchRose', accent: 'patchInk', scale: 1.35 },
    },
    // clover
    'stpatricks-1': {
      set: 'stpatricks',
      colour: 'shirtCream',
      patch: { mark: 'shamrock', colour: 'patchPine', scale: 1.35 },
    },
    // rainbow
    'stpatricks-2': { set: 'stpatricks', colour: 'shirtShamrock', patch: 'rainbow' },
    // hat
    'stpatricks-3': {
      set: 'stpatricks',
      colour: 'shirtPumpkin',
      patch: { mark: 'leprechaun', colour: 'patchPine', accent: 'patchGold', scale: 1.35 },
    },
    // egg
    'easter-1': {
      set: 'easter',
      colour: 'shirtButter',
      patch: { mark: 'egg', colour: 'patchLilac', accent: 'patchSnow', scale: 1.35 },
    },
    // bunny face
    'easter-2': {
      set: 'easter',
      colour: 'shirtBlue',
      patch: { mark: 'bunny', colour: 'patchSnow', accent: 'patchInk', scale: 1.35 },
    },
    // carrot
    'easter-3': {
      set: 'easter',
      colour: 'shirtMint',
      patch: { mark: 'carrot', colour: 'patchOrange', accent: 'patchPine', scale: 1.35 },
    },
    // flag
    'july4-1': {
      set: 'july4',
      colour: 'shirtCream',
      patch: { mark: 'flag', colour: 'patchCherry', accent: 'patchBlue', scale: 1.35 },
    },
    // usa
    'july4-2': { set: 'july4', colour: 'shirtCherry', patch: { text: 'USA', colour: 'patchSnow' } },
    // rocket
    'july4-3': {
      set: 'july4',
      colour: 'shirtBlue',
      patch: { mark: 'rocket', colour: 'patchSnow', accent: 'patchCherry', scale: 1.35 },
    },
  },
  // Sets: what goes together, a drawer at her mirror for each (a kind holds the ones she owns
  // something of), in this order. Each shirt and each umbrella names its set. `picture` is one of
  // the marks (she can't read: the holiday's own drawing), `colour` the tab it's drawn on. Shirts
  // and umbrellas share the one table, so a holiday's drawer looks the same whichever it holds;
  // the same shape for any kind of thing she'll sort this way (a kind may have a table of its own).
  sets: { shirts: setTabs, umbrellas: setTabs },
  // Every umbrella design (umbrellas.ts: 'rainbow' hers, the rest Design Lab drafts to pick from).
  umbrellas: umbrellaLooks,
  // What's in her closet at a new game (and in every saved one), so she can change at her mirror
  // from the start: her own (hero.ts) first, then two more of each that are never sticker prizes.
  // The holiday shirts are no starters (Brandon: her first session stays uncluttered): Christmas's
  // five arrive in a present box (holidays.ts), the rest after their holidays. No holiday's
  // umbrella is one either. Her umbrellas: 'rainbow' (the rainbow-striped one, hers) and the two
  // everyday ones (Brandon, Dec 18: "at least a couple basic umbrellas"; the mirror's shirts and
  // umbrellas switch shows only once she owns more than one).
  starters: {
    hair: ['pigtails', 'ponytail'],
    shirts: ['rainbow', 'pink', 'name'],
    umbrellas: ['rainbow', 'umbrella-base-1', 'umbrella-base-2'],
  },
} satisfies GameDataInput['wardrobe'];
