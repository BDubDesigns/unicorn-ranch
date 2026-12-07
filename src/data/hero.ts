import type { GameDataInput } from './schema';

// The hero: the child the game is made for. Her name is this one line; the game reads it everywhere
// it says or shows her name. (It's Lara in this repo until launch; the public game gets a generic
// hero before it's linked anywhere.)
export const hero = {
  name: 'Lara',
  // What she wears when a new game starts (from the wardrobe); she unlocks more as she plays.
  hair: 'pigtails',
  shirt: 'rainbow',
  doll: {
    scale: 1,
    breathe: { amount: 0.02, hz: 0.4 },
    reach: { lift: 1.55, forward: 0.07, seconds: 0.6 },
    walk: { stride: 0.55, legSwing: 0.7, armSwing: 0.55, bob: 0.035 },
    blink: { everyS: 3.2, forS: 0.12 },
    rainbow: {
      arcs: [
        'rainbowRed',
        'rainbowOrange',
        'rainbowYellow',
        'rainbowGreen',
        'rainbowBlue',
        'rainbowPurple',
      ],
      radius: 0.092,
      thickness: 0.0135,
      centreY: 0.37,
    },
  },
} satisfies GameDataInput['hero'];
