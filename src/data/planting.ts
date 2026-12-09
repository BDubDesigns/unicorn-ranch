import type { GameDataInput } from './schema';

// Planting the green and golden trees (Brandon, Dec 9: "That's great."): a seed from the sticker
// book goes in one of the orchard's bare plots, one simple gesture per step, and nothing can go
// wrong. Every number here is a first guess, to tune from her playtest.
export const planting = {
  // One tree of each (Dec 7): green, then golden, both sticker-book row prizes.
  seeds: ['green', 'golden'],
  // A few downward swipes dig the hole, each at least a tenth of the screen (a small hand's
  // scrub; any speed counts); a few side-to-side swipes push the soil back, each a tenth of the
  // screen at a slow pace or quicker (anything but a creep counts).
  digs: 4,
  covers: 4,
  dig: { travel: 0.1, gapS: 0.6 },
  cover: { travel: 0.1, speed: 0.15, wobble: 0.025, gapS: 0.6 },
  // Watered like the red tree: four seconds of the hose all the way open on it, anywhere within
  // 0.6 m of the plot's middle (its soil; the plot is 1.6 m across).
  fillPerS: 0.25,
  roots: 0.6,
  // About five minutes of play from watered to ripe apples (Brandon: "about 5 minutes", a guess
  // in data): two and a half from seed to a grown tree, through these looks, then its first
  // harvest grows as the red tree's do (orchard.growS).
  growS: 150,
  stages: [
    { name: 'sprout', from: 0 },
    { name: 'sapling', from: 0.35 },
    { name: 'tree', from: 0.7 },
  ],
} satisfies GameDataInput['planting'];
