import type { GameDataInput } from './schema';

// The hero: the child the game is made for. Her name is this one line; the game reads it everywhere
// it says or shows her name. (It's Lara in this repo until launch; the public game gets a generic
// hero before it's linked anywhere.)
export const hero = {
  name: 'Lara',
  // What she wears when a new game starts (from the wardrobe); she unlocks more as she plays.
  hair: 'pigtails',
  shirt: 'rainbow',
  // The umbrella she opens when it rains: its design is chosen from her closet's umbrellas.
  umbrella: 'rainbow',
  frame: 'storybook',
  doll: {
    scale: 1,
    breathe: { amount: 0.02, hz: 0.4 },
    walk: { stride: 0.55, legSwing: 0.7, armSwing: 0.55, bob: 0.035 },
    blink: { everyS: 3.2, forS: 0.12 },
    // Her arms hang a little out from her sides (21.77° is the 0.38 radians they always had), legs
    // straight down.
    rest: {
      arm: { out: 21.77, forward: 0, twist: 0, bend: 0 },
      leg: { out: 0, forward: 0, twist: 0, bend: 0 },
    },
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
    // A mark sewn on instead (the hearts, stars and snowflake shirts): a guess, sized to read on a
    // phone from the ranch's camera.
    patch: { size: 0.14, centreY: 0.42 },
    // Her name printed on the front (the name tee): the lettering's box, `width` by `height` m, its
    // middle `centreY` up; the name shrinks to fit a long one.
    name: { width: 0.2, height: 0.088, centreY: 0.41 },
  },
} satisfies GameDataInput['hero'];
