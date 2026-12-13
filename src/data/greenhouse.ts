import type { GameDataInput } from './schema';

// Crops (queue 34; Brandon, Dec 12: "Yeah those are all good"): treats grown in the greenhouse's
// beds, as apples are on the trees. Each is a treat too (its name goes in her basket, a unicorn's
// favourite and what brings a wild one). A new crop is one more entry here and a bed for it below.
// Times are first guesses for Brandon's feel test ("over a couple of minutes of play").
export const crops = {
  carrot: {
    // Its pictures and its plush look: an orange root, feathery green tops, a pale seed.
    colours: { root: 'carrot', deep: 'carrotDeep', leaf: 'carrotLeaf', light: 'carrotLeafLight' },
    seed: 'carrotSeed',
    // Two minutes of growing (time passes only while she plays), watered twice: one watering
    // lasts a minute of it, so it's thirsty again halfway (with its water drop over it). The first
    // drop from the can waters it all the way (Brandon, Dec 12: "autoswitch to fully water once
    // any water at all hits it").
    growS: 120,
    drinkS: 60,
    // Its stages, as shares of `growS` grown: a sprout soon after its first water, then leaves
    // halfway; ready at the end (a stage of its own). Each pops in.
    stages: [
      { id: 'sprout', at: 0.08 },
      { id: 'leaves', at: 0.5 },
    ],
    // Carrots are tugged up by their leaves (strawberries will be picked, pumpkins swiped).
    pick: 'tug',
  },
} satisfies GameDataInput['crops'];

// The greenhouse (queue 34): on the orchard's lawn, tapped to go in (its door as her house's), with
// beds of crops inside. Inside, built far off past the ranch's right edge (as her room is past its
// left), in its own frame: x to the right as the camera looks in, z toward the camera, from the
// middle of its floor. Its look and layout are first guesses for Brandon's feel test.
export const greenhouse = {
  at: [240, 0, 0],
  // 3.6 m across, 2.1 m to the eaves (the glass roof's ridge `roof` m above them), the back wall
  // 1.5 m behind the middle; its walls run on to the front wall 2.8 m in front of it, behind the
  // camera.
  size: [3.6, 2.1, 3.0],
  roof: 0.85,
  front: 2.8,
  fit: { verticalDeg: 56, horizontalDeg: 46, sidewaysDeg: 42 },
  colours: {
    glass: 'glass',
    shine: 'glassShine',
    frame: 'glassFrame',
    base: 'greenhouseBase',
    sky: 'greenhouseSky',
    background: 'greenhouseSky',
    bounce: 'greenhouseBounce',
    bench: 'bench',
    benchDark: 'woodDark',
    bed: 'wood',
    bedDark: 'woodDark',
    soil: 'soilDug',
    soilWet: 'soilWet',
    patch: 'soil',
    basket: 'wood',
    weave: 'woodDark',
    can: 'canBody',
    canDeep: 'canDeep',
    pot: 'pot',
    leaf: 'leaf',
    water: 'water',
    sparkle: 'sparkle',
    glow: 'sparkle',
  },
  // The glass walls: panes `pane` m wide between white posts, over a low brick-pink base `base` m
  // tall.
  pane: 0.6,
  base: 0.45,
  // How solid its glass looks, inside and out (0 clear, 1 solid).
  glass: 0.38,
  // Underfoot, grass as the ranch's (Brandon, Dec 12: "grass with stone for the floor yes"), with
  // the ranch path's cream stepping stones from the door: on to the bed, and round its left end to
  // the bench by the seed basket.
  floor: {
    grass: 'ground',
    stones: [
      { from: [0, 2.6], to: [0, 0.95] },
      { from: [-0.4, 0.98], to: [-1.12, 0.62] },
      { from: [-1.12, 0.62], to: [-1.05, -0.6] },
    ],
  },
  // The potting bench along the back wall: its middle `at` (x, z), its top `size` (width, height,
  // depth); the seed basket and the watering can wait on it (x along it).
  bench: { at: [0, -1.1], size: [2.6, 0.74, 0.55] },
  seeds: { x: -0.8, radius: 0.24, height: 0.17 },
  // A few pots of flowers along the bench between them, for the look.
  pots: [-0.3, 0.05, 0.4],
  // Her basket (the apple basket, holding treats), on the floor in front of the bench's right end:
  // where tugged carrots land (as many as she has drawn in it, up to `shown`).
  basket: { at: [1.0, -0.42], radius: 0.22, height: 0.2, shown: 8 },
  // The beds: each grows one crop, `cols` × `rows` of them `apart` m apart, in a raised wooden bed
  // `height` m tall round them (its middle `at`: x, z). One carrot bed now; strawberries come in
  // queue 35 and pumpkins later, each one more bed here.
  beds: [{ crop: 'carrot', at: [-0.12, 0.18], cols: 3, rows: 2, apart: 0.42, height: 0.3 }],
  // The watering can (a pastel can with a rose on its spout): `size` across its body, waiting on
  // the bench at `x`. Picked up, it rides `lift` m over the soil under her finger (aimed `aboveUp`
  // of the screen above it, so her finger never hides the pour); over a bed it tips `tipDeg` over
  // `tipS` and pours from its rose (`drops` falling), watering the crop under it (within `reach` m):
  // a thirsty one at its first drop, with a `burst` of sparkles, and a sparkle every `sparkleS` as
  // it pours on over a growing one. Let go, it goes back to the bench over `homeS`.
  can: {
    x: 0.72,
    size: 0.27,
    lift: 0.42,
    aboveUp: 0.1,
    tipDeg: 55,
    tipS: 0.18,
    reach: 0.22,
    homeS: 0.35,
    drops: 18,
    sparkleS: 0.18,
    burst: 5,
  },
  // A seed carried from the basket rides `aboveUp` of the screen above her finger, `lift` m over
  // the soil; let go over an empty spot in a bed (within `reach` m of it), it's planted there.
  seed: { size: 0.05, lift: 0.08, aboveUp: 0.08, reach: 0.24 },
  // What to touch next, always showing (Brandon, Dec 12: "nothing glows with the green pulse and
  // indicates what to do at all"), in her cues' own look: the shared green glow (`scene.glow`, as
  // round the manger's rim and a watered tree's roots) and the wedding garland's swell. With her
  // hands free, the seed basket swells `pulse` bigger every `pulseS`, a glow round its rim, while
  // there's an empty spot; the can the same while a crop's thirsty (and the thirsty spots glow); and
  // each ready carrot hops `hop` m up and back over `hopS`, every `hopEveryS` (one after another),
  // over a spot glowing full: tug me. Carrying a seed, the empty spots glow `faint` as strong, the one
  // it'll go in full; carrying the can, the thirsty ones faint, the one it's watering full. A spot's
  // glow is a ring `ring` of the way from its middle to the next spot.
  // The countdown round each growing spot (Brandon, Dec 12: "Emptying ring"): a quiet soft-white
  // ring, `opacity` see-through and `width` m wide, `radius` of the way from its middle to the next
  // spot (just outside its green glow), lying on the soil. It runs clockwise from the top (toward
  // the bench), and its end draws back round to the top as the wait to its next job runs out (the
  // next watering, or ready); then the spot's green cue takes over. No digits: she's 5. Drawn in
  // `segments` steps round.
  timer: { colour: 'cloud', opacity: 0.55, width: 0.022, radius: 0.48, segments: 48 },
  cues: { pulse: 0.1, pulseS: 1.2, faint: 0.45, ring: 0.42, hop: 0.05, hopS: 0.35, hopEveryS: 1.8 },
  // Tugging a carrot: her finger lands within `grabPx` (CSS px) of its leaves and pulls up; it
  // comes out once she's pulled `pullShare` of the screen's short side, rising `rise` m and
  // wobbling as it goes. Out, it pops up and arcs into her basket over `flyS`.
  tug: { grabPx: 64, pullShare: 0.14, rise: 0.14, wobbleDeg: 9, flyS: 0.55 },
  // The crops as drawn: a seed's mound, each stage `size` tall (a share of `ready`'s), a pop as
  // each stage comes (`popS`), the water drop over a thirsty one, sparkles where water lands.
  plant: {
    mound: 0.09,
    ready: 0.36,
    carrot: 0.2,
    root: 0.075,
    sprout: 0.3,
    leaves: 0.65,
    popS: 0.35,
    drop: { size: 0.16, above: 0.2, bob: 0.02 },
    sparkles: { count: 6, size: 0.035, s: 0.6 },
  },
  // ?quickgrow (a test hook) grows crops at this share of their times.
  quick: 0.05,
  camera: {
    // From inside the front, a little above: the bench and its seed basket and can at the back, the
    // bed in front of them, her basket by it. Held upright, closer and steeper.
    inside: {
      eye: [0, 1.95, 2.2],
      look: [0, 0.4, -0.45],
      upright: { eye: [-0.05, 2.45, 1.85], look: [-0.05, 0.25, -0.4] },
    },
  },
  // Its glass door, as her house's: a light, airy creak, a soft one as it shuts, and a soft bump
  // (stand-ins, made on the spot).
  door: {
    fadeS: 0.35,
    swingS: 0.5,
    openRad: 1.45,
    stepM: 1.1,
    stepS: 0.7,
    sounds: {
      open: {
        sample: 'glassOpen',
        wave: 'triangle',
        hz: 330,
        bend: 1.25,
        wobbleHz: 11,
        wobble: 0.05,
        filterHz: 1600,
        q: 5,
        attackS: 0.03,
        lengthS: 0.34,
        volume: 0.14,
      },
      shut: {
        sample: 'glassShut',
        wave: 'triangle',
        hz: 290,
        bend: 0.8,
        wobbleHz: 9,
        wobble: 0.04,
        filterHz: 1100,
        q: 4,
        attackS: 0.03,
        lengthS: 0.28,
        volume: 0.09,
      },
      bump: {
        sample: 'glassBump',
        wave: 'sine',
        hz: 120,
        bend: 0.7,
        wobbleHz: 1,
        wobble: 0,
        filterHz: 600,
        q: 1,
        attackS: 0.005,
        lengthS: 0.12,
        volume: 0.12,
      },
    },
  },
  // The 🥕 bubble over its roof on the ranch while anything's ready (the trees' and unicorns'
  // bubble), this far over the ridge; bigger than a unicorn's (`size` of it following her, `mapSize`
  // on the map, twice as far off), so it reads from across the orchard.
  bubble: { above: 0.35, size: 1.4, mapSize: 2.2 },
} satisfies GameDataInput['greenhouse'];
