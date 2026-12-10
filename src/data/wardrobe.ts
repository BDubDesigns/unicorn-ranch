import type { GameDataInput } from './schema';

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
    sunny: { colour: 'shirtSunny', patch: 'rainbow' },
    // The sticker book's shirts (rows 5, 7 and 9), each with a mark sewn on the front: the same
    // drawings the unicorns wear on their flanks.
    hearts: { colour: 'shirtPink', patch: { mark: 'heart', colour: 'patchRose' } },
    stars: { colour: 'shirtLilac', patch: { mark: 'star', colour: 'patchGold' } },
    snowflake: { colour: 'shirtIce', patch: { mark: 'snowflake', colour: 'patchSnow' } },
  },
} satisfies GameDataInput['wardrobe'];
