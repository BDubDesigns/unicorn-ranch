import type { GameDataInput } from './schema';
import { umbrellaLooks } from './umbrellas';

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
  },
  shirts: {
    rainbow: { colour: 'shirt', patch: 'rainbow' },
    // Two starters (Brandon, Dec 13: "a second and maybe third basic t shirt. Maybe one is just a
    // pink color or something and one says Lara on the front"): a plain bubblegum-pink tee (bolder
    // than the hearts prize's pale pink), and a mint one with her name on the front (the hero's
    // name, from hero.ts, so the generic game's shows its own).
    pink: { colour: 'shirtBubblegum', patch: 'none' },
    name: { colour: 'shirtMint', patch: { text: 'name', colour: 'patchRose' } },
    sunny: { colour: 'shirtSunny', patch: 'rainbow' },
    // The sticker book's shirts (rows 5, 7 and 9), each with a mark sewn on the front: the same
    // drawings the unicorns wear on their flanks.
    hearts: { colour: 'shirtPink', patch: { mark: 'heart', colour: 'patchRose' } },
    stars: { colour: 'shirtLilac', patch: { mark: 'star', colour: 'patchGold' } },
    snowflake: { colour: 'shirtIce', patch: { mark: 'snowflake', colour: 'patchSnow' } },
  },
  // Every umbrella design (umbrellas.ts: 'rainbow' hers, the rest Design Lab drafts to pick from).
  umbrellas: umbrellaLooks,
  // The sets (her mirror's drawers), in the order their tabs come: everyday first, then a set for
  // each holiday. `picture` is the holiday's own drawing (Design Lab's holiday marks), `colour` the
  // tab it's drawn on: the same ids and pictures as the shirts' sets (Design Lab's PR), so a holiday's
  // drawer looks alike whichever kind of thing is in it; the tab colours are umbrella palette
  // colours until the two are joined. The same shape for any kind of thing she'll sort.
  sets: {
    umbrellas: [
      { id: 'everyday', picture: 'star', colour: 'rainbowPurple' },
      { id: 'christmas', picture: 'tree', colour: 'rainbowRed' },
      { id: 'halloween', picture: 'pumpkin', colour: 'umbOrange' },
      { id: 'thanksgiving', picture: 'leaf', colour: 'umbBrown' },
      { id: 'newyears', picture: 'firework', colour: 'umbNight' },
      { id: 'valentines', picture: 'heart', colour: 'patchRose' },
      { id: 'stpatricks', picture: 'shamrock', colour: 'umbPine' },
      { id: 'easter', picture: 'egg', colour: 'rainbowBlue' },
      { id: 'july4', picture: 'flag', colour: 'umbBlue' },
    ],
  },
  // What's in her closet at a new game (and in every saved one), so she can change at her mirror
  // from the start: her own (hero.ts) first, then two more of each that are never sticker prizes.
  // 'rainbow' is the rainbow-striped umbrella she starts with.
  starters: {
    hair: ['pigtails', 'ponytail'],
    shirts: ['rainbow', 'pink', 'name'],
    umbrellas: ['rainbow'],
  },
} satisfies GameDataInput['wardrobe'];
