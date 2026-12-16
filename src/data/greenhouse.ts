import { growS } from './growing';
import type { GameDataInput } from './schema';

// Crops (queue 34; Brandon, Dec 12: "Yeah those are all good"): treats grown in the greenhouse's
// beds, as apples are on the trees. Each is a treat too (its name goes in her basket, a unicorn's
// favourite and what brings a wild one). A new crop is one more entry here and a bed for it below.
// Each grows to ready a minute after its watering, as everything that grows (src/data/growing.ts).
export const crops = {
  carrot: {
    // Its pictures and its plush look: an orange root, feathery green tops, a pale seed.
    model: 'carrot',
    colours: { fruit: 'carrot', deep: 'carrotDeep', leaf: 'carrotLeaf', light: 'carrotLeafLight' },
    seed: 'carrotSeed',
    // A minute of growing on one watering (Brandon, Dec 12: "only require watering once per
    // growth cycle. Lara is gonna get annoyed having to come back twice to water"; Dec 13: "1
    // minute grow times everywhere"). The first drop from the can waters it all the way (Brandon,
    // Dec 12: "autoswitch to fully water once any water at all hits it").
    growS,
    // Its stages, as shares of `growS` grown: a sprout soon after its water, then leaves halfway;
    // ready at the end (a stage of its own). Each pops in.
    stages: [
      { id: 'sprout', at: 0.08 },
      { id: 'leaves', at: 0.5 },
    ],
    // Carrots are tugged up by their leaves, one to a spot (strawberries are tapped off the bush,
    // pumpkins will be swiped).
    pick: 'tug',
    picks: 1,
  },
  // Strawberries (queue 35; Brandon, Dec 12: "So yeah strawberries it is after all"): a low bush
  // of three-lobed leaves, white flowers, then plump red berries with cream seeds, tapped off one
  // at a time into her basket; three berries a bush. The bush stays (Brandon, Dec 12: "they just
  // need water not to be replanted the bush stays after growing"): picked bare, it's back to its
  // leaves, thirsty, and one watering brings flowers, then berries again: a minute from a seed, and
  // a minute again from its leaves (a watering grows a crop to ready in `growS`, wherever it was).
  strawberry: {
    model: 'strawberry',
    colours: {
      fruit: 'strawberry',
      deep: 'strawberryDeep',
      leaf: 'strawberryLeaf',
      light: 'strawberryLeafLight',
      flower: 'strawberryFlower',
      speck: 'strawberrySpeck',
    },
    seed: 'strawberrySeed',
    growS,
    // A sprout, then the bush's leaves halfway, then flowers; ready, its berries.
    stages: [
      { id: 'sprout', at: 0.08 },
      { id: 'leaves', at: 0.5 },
      { id: 'flowers', at: 0.78 },
    ],
    pick: 'tap',
    picks: 3,
    regrows: 'leaves',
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
  // Its camera looks down at the beds, about 45° (the top of the screen is still 17° below the
  // horizon), so no sky would ever show through the glass: the skyline's tipped down to it, its
  // hills behind the hedge and its sky and clouds in the panes above (a guess, from screenshots).
  skyTiltDeg: 40,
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
  // the ranch path's cream stepping stones from the door: up to her crates in front of the beds,
  // and round the bed's left end to the bench by the seed baskets.
  floor: {
    grass: 'ground',
    stones: [
      { from: [0, 2.6], to: [0, 1.38] },
      { from: [-0.3, 1.3], to: [-1.3, 0.95] },
      { from: [-1.3, 0.95], to: [-1.3, -0.6] },
    ],
  },
  // The potting bench along the back wall: its middle `at` (x, z), its top `size` (width, height,
  // depth); each bed's seed basket (`seeds` its size), each behind its bed, and the watering can
  // wait on it (x along it).
  bench: { at: [0, -1.1], size: [2.6, 0.74, 0.55] },
  seeds: { radius: 0.2, height: 0.16 },
  // A couple of pots of flowers along the bench between them, for the look.
  pots: [-0.15, 0.1],
  // Her crates (queue 47; they were her basket): one for each crop, carrots on the left, side by
  // side on the floor in front of the beds, right of where the stones end, clear of the stones,
  // the carrot bed and the jars, and narrow enough that both show on a phone held upright. Picked
  // crops land in their own crate (Brandon, Dec 14: picking one shouldn't move the others round),
  // and each shows how many she has now. Guesses.
  crates: {
    at: [0.5, 0.98],
    yaw: 0,
    kinds: ['carrot', 'strawberry'],
    apart: 0.04,
    count: 1,
    gap: 0,
    size: [0.42, 0.13, 0.24],
    slats: 2,
    cols: 4,
    rows: 2,
    item: 0.72,
    stack: 0,
  },
  // The beds: each grows one crop, `cols` × `rows` of them `apart` m apart round its middle `at`
  // (x, z), each row further forward `stagger` m further right, `height` m tall: a raised wooden
  // bed, or a strawberry jar each. Its seed basket's on the
  // bench at `seeds`. The carrots' six spots in a wooden bed on the left; on the right, two raised
  // strawberry jars, a bush in each (Brandon, Dec 12: "keep just the 1 6 spot carrot planter and
  // then on the right ... its just 2 strawberry planters in raised pots"; a bush gives three
  // berries, so six spots of them felt like too many). She plants each jar once, from its seed
  // basket (Brandon, Dec 13: "Lara plants it once"; `planted: true` instead: a bush in each at a new
  // game, and no basket). The jars are big and stand in from the right edge, the back one left of
  // the front one, so a pocket's berry is a fair target for a small finger at 360 × 640 and neither
  // jar hides the other's (Dec 13). Pumpkins later, one more bed here.
  beds: [
    {
      crop: 'carrot',
      look: 'bed',
      at: [-0.58, 0.18],
      planted: false,
      seeds: -0.62,
      cols: 3,
      rows: 2,
      apart: 0.38,
      stagger: 0,
      height: 0.3,
    },
    {
      crop: 'strawberry',
      look: 'jar',
      at: [0.52, 0.14],
      planted: false,
      seeds: 0.42,
      cols: 1,
      rows: 2,
      apart: 0.72,
      stagger: 0.26,
      height: 0.62,
    },
  ],
  // The strawberry jar (queue 35; a real kind of pot, tall terracotta with cupped pockets round
  // its sides, so the bushes read apart from the carrots' wooden bed: Brandon, Dec 12, "some sort
  // of something to differentiate"): a belly `radius` round. Two pockets, a strawberry plant in
  // each, one up on its left and one low on its right (`deg` round from facing the camera, + to
  // the right; `up` a share of its height), each turned three-quarters toward the camera (Brandon,
  // Dec 13: "One on each side and one on top"; "don't put the pockets straight on and parallel with
  // each other, they can be moved toward the center a bit without being centered"). Guesses,
  // checked on screenshots.
  jar: {
    radius: 0.23,
    foot: 0.16,
    mouth: 0.165,
    lip: 0.03,
    soil: 0.035,
    pocket: 0.12,
    pockets: [
      { deg: -44, up: 0.66 },
      { deg: 46, up: 0.36 },
    ],
    // Every other row of jars from the front mirrored (its pockets up on the right and low on the
    // left), so the low pocket of the jar behind faces the open side, never hidden by the one in
    // front.
    mirrorRows: true,
    colour: 'terracotta',
    deep: 'terracottaDeep',
  },
  // The watering can (a pastel can with a rose on its spout): `size` across its body, waiting on
  // the bench at `x`. Picked up, it rides `lift` m over the soil under her finger (aimed where
  // things land, settings.aim, so her finger never hides the pour); over a bed it tips `tipDeg` over
  // `tipS` and pours from its rose (`drops` falling), watering the crop under it (within `reach` m):
  // a thirsty one at its first drop, with a `burst` of sparkles, and a sparkle every `sparkleS` as
  // it pours on over a growing one. Let go, it goes back to the bench over `homeS`.
  can: {
    x: 0.82,
    size: 0.27,
    lift: 0.42,
    tipDeg: 55,
    tipS: 0.18,
    reach: 0.22,
    homeS: 0.35,
    drops: 18,
    sparkleS: 0.18,
    burst: 5,
  },
  // A seed carried from a basket rides where things land above her finger (settings.aim), `lift` m
  // over the soil; let go over an empty spot in its crop's bed (within `reach` m of it), it's planted there.
  seed: { size: 0.05, lift: 0.08, reach: 0.24 },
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
  // wobbling as it goes. Out, it pops up and arcs into her basket over `flyS`, `arc` m up at the top.
  tug: { grabPx: 64, pullShare: 0.14, rise: 0.14, wobbleDeg: 9, flyS: 0.55, arc: 0.45 },
  // Tapping a strawberry off its plant (queue 35): a tap picks the nearest ripe berry of the jar
  // nearest it, within `grabPx` (CSS px: well over a 5-year-old's fingertip; Brandon, Dec 13: "a
  // decently oversized hit box"), never one from the other jar. It swells `popScale` over `popS` with a `burst` of sparkles and a soft
  // `pop` (a bright little plip, a stand-in made on the spot), then arcs into her basket over
  // `flyS` (the tug's arc). First guesses for Brandon's feel test.
  tap: {
    grabPx: 72,
    popS: 0.12,
    popScale: 1.45,
    burst: 4,
    flyS: 0.55,
    pop: {
      wave: 'sine',
      notes: [1175, 1760],
      noteS: 0.05,
      attackS: 0.004,
      ringS: 0.1,
      bend: 1.3,
      volume: 0.2,
    },
  },
  // The crops as drawn: a seed's mound, each stage `size` tall (a share of `ready`'s), a pop as
  // each stage comes (`popS`), the water drop over a thirsty one, sparkles where water lands.
  plant: {
    mound: 0.09,
    ready: 0.36,
    carrot: 0.2,
    root: 0.075,
    sprout: 0.3,
    leaves: 0.65,
    // A strawberry plant (Brandon, Dec 13: the tight rosette looked "like a ring around a leaf ...
    // Just not realistic looking yet"): a loose clump `size` m across grown, of `leaves` leaves,
    // each three rounded leaflets `leaflet` m long with `teeth` teeth down each side, on its own
    // stem `stem` m long, fanning out and flopping `droopDeg` over the jar's lip. White flowers
    // `flower` across stand up on stalks of their own. Ripe, a berry `berry` m long hangs on a thin
    // stalk `stalk` m long: the top plant's over the lip `topDeg` round from facing the camera, each
    // pocket's out of its pocket, lolling `lollDeg` out so its red face shows from above. A pocket's
    // plant is `pocket` the top one's size.
    bush: {
      size: 0.4,
      leaves: 7,
      stem: 0.15,
      leaflet: 0.1,
      teeth: 5,
      droopDeg: 40,
      flower: 0.05,
      berry: 0.115,
      stalk: 0.08,
      topDeg: 18,
      pocket: 0.66,
      lollDeg: 40,
    },
    popS: 0.35,
    drop: { size: 0.16, above: 0.2, bob: 0.02 },
    sparkles: { count: 6, size: 0.035, s: 0.6 },
  },
  // ?quickgrow (a test hook) grows crops at this share of their times.
  quick: 0.05,
  camera: {
    // From inside the front, a little above: the bench and its seed basket and can at the back, the
    // bed in front of them, her basket by it. Held upright, closer and steeper.
    // (Sideways a little closer than for two side-by-side beds: the carrot bed, the jars and her
    // basket in front of them; upright as it was, the jars filling its right side.)
    inside: {
      eye: [0.05, 2.78, 2.55],
      look: [0.05, 0.2, -0.25],
      upright: { eye: [-0.14, 2.7, 2.2], look: [-0.14, 0.2, -0.3] },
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
  // The 🥕 or 🍓 bubble over its roof on the ranch while anything's ready (the trees' and unicorns'
  // bubble), this far over the ridge; bigger than a unicorn's (`size` of it following her, `mapSize`
  // on the map, twice as far off), so it reads from across the orchard. With both ready, it shows
  // each in turn for `turnS`.
  bubble: { above: 0.35, size: 1.4, mapSize: 2.2, turnS: 2.5 },
} satisfies GameDataInput['greenhouse'];
