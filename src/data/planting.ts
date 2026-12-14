import { growS } from './growing';
import type { GameDataInput } from './schema';

// Planting the green and golden trees (Brandon, Dec 9: "That's great."): a seed from the sticker
// book goes in one of the orchard's bare plots, one simple gesture per step, and nothing can go
// wrong. Every number here is a first guess, to tune from her playtest.
export const planting = {
  // One tree of each (Dec 7): green, then golden, both sticker-book row prizes.
  seeds: ['green', 'golden'],
  // Digging with the shovel (Brandon's Dec 9 playtest: "she selects the shovel and then swipes
  // down in the dirt to dig"): the blade dragged toward her through the soil anywhere on the plot
  // (within 1.15 m of the hole's middle: its corners too, Brandon's second Dec 9 note) digs it, 0.7
  // of the hole a metre, so about 1.4 m of strokes dig it all the way: three to five swipes.
  dig: { perMetre: 0.7, reach: 1.15 },
  // Covering it by hand, as Empty Your Warchest does (Brandon: "drag from the side with your
  // finger to pull the dirt in"): its dirt round the rim in 8 heaps; a stroke inward (from anywhere
  // on the plot, counting from 0.65 m of the middle in, where the dirt is) pushes 4 heaps' worth a
  // metre of the heap it's over in, and a third of that from each heap beside it; covered with 85%
  // of it in (three or four strokes).
  cover: { sectors: 8, pushPerMetre: 4, spread: 0.35, need: 0.85, reach: 0.65 },
  // Watered like the red tree: four seconds of the hose all the way open on it, anywhere within
  // 0.6 m of the plot's middle (its soil; the plot is 1.6 m across).
  fillPerS: 0.25,
  roots: 0.6,
  // From watered to a grown tree through these looks, a minute of play as everything that grows
  // (src/data/growing.ts; Brandon, Dec 13: "1 minute grow times everywhere"; it was two and a
  // half), then its first harvest grows as the red tree's do (orchard.growS).
  growS,
  stages: [
    { name: 'sprout', from: 0 },
    { name: 'sapling', from: 0.35 },
    { name: 'tree', from: 0.7 },
  ],
} satisfies GameDataInput['planting'];
