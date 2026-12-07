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
  },
  shirts: {
    rainbow: { colour: 'shirt', patch: 'rainbow' },
    sunny: { colour: 'shirtSunny', patch: 'rainbow' },
  },
} satisfies GameDataInput['wardrobe'];
