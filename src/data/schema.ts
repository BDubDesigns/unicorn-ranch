import { z } from 'zod';
import { logsSchema, screens } from './logs';

const positive = z.number().positive();
const share = z.number().min(0).max(1);
/** A colour as a 0xRRGGBB number (sRGB). */
const colour = z.number().int().min(0).max(0xffffff);
/** A point or scale in 3D: x, y, z. */
const vec3 = z.tuple([z.number(), z.number(), z.number()]);
/** A colour by its name in the palette (checked against the palette at startup). */
const paletteKey = z.string().min(1);

/**
 * How much a camera shows, as angles (degrees), whatever the screen's shape: at least `verticalDeg`
 * up and down and `horizontalDeg` across. A phone held upright runs out of width first, a wide
 * screen out of height, and the view widens until both fit; so a tall wide screen (a tablet, a
 * laptop) keeps every subject the same share of its height and shows more of the world sideways.
 *
 * A short wide screen (a phone on its side) would draw everything about half the size that way, so
 * there the view narrows up and down instead, till a subject is as big (in the page's px) as on a
 * phone held upright `scene.page.shortPx` across, but never narrower than `sidewaysDeg` (the least
 * that still shows the view's subject whole, top to bottom, clear of the buttons): see
 * `core/fit.ts`.
 */
const fitShape = z.object({
  verticalDeg: z.number().min(10).max(120),
  horizontalDeg: z.number().min(10).max(120),
  sidewaysDeg: z.number().min(10).max(120),
});
export type Fit = z.infer<typeof fitShape>;
/** A name in one of the data's tables (checked against that table at startup). */
const name = z.string().min(1);

/** One pastel palette for the whole ranch: every material takes its colour from here, by name. */
export const paletteSchema = z.record(z.string(), colour);

/**
 * A horn's look, apart from its shape: a solid palette colour, or a rainbow. The rainbow's colours
 * run round the horn (`stripes` rainbows per turn round it) and up its length (`bands` rainbows from
 * base to tip), and drift by `speed` rainbows a second; the horn also spins on its own axis (`spin`
 * turns a second), so its twist seems to climb. `pastel` mixes in white and `glow` lets it shine a
 * little past the light it gets.
 */
export const hornLookSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('solid'), colour: paletteKey }),
  z.object({
    kind: z.literal('rainbow'),
    stripes: positive,
    bands: z.number().min(0),
    speed: z.number(),
    spin: z.number(),
    pastel: share,
    glow: z.number().min(0),
  }),
]);

/** One way of swinging: how far (radians) and how often (a second). */
const swingSchema = z.object({ amount: z.number().min(0), hz: positive });

/**
 * A hairstyle's colours, all optional: `ribbon` is its tie's colour (else the pink one), and
 * `tint` takes the puffs' colours (palette keys, 'hair' being her own) in turn, along each strand
 * (`by: 'puff'`, a rainbow tail) or from one strand to the next (`by: 'strand'`, a streak here and
 * there); with none, the puffs are her hair colour.
 */
const hairColoursSchema = {
  ribbon: paletteKey.optional(),
  tint: z.object({ keys: z.array(paletteKey).min(1), by: z.enum(['puff', 'strand']) }).optional(),
};

/**
 * A hairstyle, on top of the cap and bangs every style has.
 * - pigtails: one each side, from where it ties on (her left; the other mirrors it), its puffs from
 *   the tie outward (radii, m) and the gap between them, how far from straight down the first puff
 *   points (radians) and how much each next one curls back down, and the tie's size.
 * - loose: long hair down her back, as columns of puffs hanging from round the back of her head:
 *   each column's angle round from straight behind her (radians), how far out from the head's centre
 *   they hang and from what height, their puffs (radii, m, from the top down) and the gap between.
 * - braid: one braid down her back, from where it starts (`at`, behind her head): its puffs from
 *   the top down (radii, m) and the gap between them, each set `weave` m to one side and then the
 *   other and tipped `tilt` radians the same way (so they lock together like a braid's twists),
 *   leaning `lean` radians in toward her back; then a tie (its size) and a little tuft below it.
 *   (Not the loose style as one column: a straight column of round puffs read as a string of
 *   beads, Dec 9.)
 * - ponytail: one tail tied high on the back of her head (`at`): the tie (its size), then its puffs
 *   (radii, m) the gap between them apart, the first pointing `out` radians back from straight down
 *   (past level, so it springs up and back), each next one curling `curl` back down.
 * Each pigtail, column, braid or ponytail swings from its top, a beat behind her head.
 * A braid with `at` off her middle (x not 0) is a pair, one each side (`at` her left one, the other
 * mirrors it). Any style may also be coloured (`hairColoursSchema`).
 */
export const hairStyleSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('ponytail'),
    ...hairColoursSchema,
    at: vec3,
    puffs: z.array(positive).min(1),
    step: positive,
    out: z.number(),
    curl: z.number(),
    tie: positive,
    swing: swingSchema,
  }),
  z.object({
    kind: z.literal('pigtails'),
    ...hairColoursSchema,
    at: vec3,
    puffs: z.array(positive).min(1),
    step: positive,
    out: z.number(),
    curl: z.number(),
    tie: positive,
    swing: swingSchema,
  }),
  z.object({
    kind: z.literal('loose'),
    ...hairColoursSchema,
    columns: z.array(z.number()).min(1),
    ring: positive,
    top: z.number(),
    puffs: z.array(positive).min(1),
    step: positive,
    swing: swingSchema,
  }),
  z.object({
    kind: z.literal('braid'),
    ...hairColoursSchema,
    at: vec3,
    puffs: z.array(positive).min(1),
    step: positive,
    weave: z.number().min(0),
    tilt: z.number(),
    lean: z.number(),
    tie: positive,
    tuft: positive,
    swing: swingSchema,
  }),
]);

/**
 * A shirt: its colour (the sleeves too) and what's sewn on the front: her rainbow, nothing, a mark
 * (a shape from the marks, the same drawing the unicorns wear on their flanks) in a colour, or her
 * own name printed in a colour (`text: 'name'`: the hero's, from hero.ts).
 */
export const shirtLookSchema = z.object({
  /** Which set it's in (`wardrobe.sets.shirts`): the drawer it's kept in at her mirror. */
  set: name,
  colour: paletteKey,
  patch: z.union([
    z.enum(['rainbow', 'none']),
    // A mark sewn on in a colour, and for a holiday mark the colour of what's drawn over it (a
    // tree's star, a ghost's face).
    z.object({
      mark: name,
      colour: paletteKey,
      accent: paletteKey.optional(),
      // How big, as a share of the usual patch (hero.ts: `patch.size`).
      scale: z.number().min(0.5).max(1.6).optional(),
    }),
    // Lettering: her own name ('name': the hero's, from hero.ts) or a short word printed as it is.
    z.object({ text: z.string().trim().min(1).max(8), colour: paletteKey }),
  ]),
});

/** Everything that can be worn: the tables unlocks hand out from. Lists keep their order. */
/** The parts of a unicorn its traits colour (the model's materials name these, or a palette colour). */
export const lookParts = ['coat', 'coatLight', 'muzzle', 'hooves', 'mane'] as const;

/**
 * A unicorn's traits: its name; its coat (lighter underneath), muzzle and hooves; its mane and
 * tail, striped through these colours from its forehead back; its horn (in the wardrobe); its
 * sparkle colour (when it's full of love, levels up or is brushed); the mark on its flank (a shape
 * from the marks, in a colour); and its favourite apple. Colours are palette names.
 */
export const traitsSchema = z.object({
  /** Its name; none for one that's hers to name (her first: the naming card, `naming`). */
  name: z.string().min(1).optional(),
  coat: paletteKey,
  coatLight: paletteKey,
  muzzle: paletteKey,
  hooves: paletteKey,
  mane: z.array(paletteKey).min(1),
  horn: name,
  sparkle: paletteKey,
  /**
   * Sparkly hooves (Honeydrop, Brandon, Dec 12): a sparkle `size` m across, in `colour`, twinkles
   * `lift` m above one of its hooves every `everyS` and rises `rise` m, standing or walking, whether
   * or not it wears its level's sparkles. Its own: a foal doesn't take it from a parent.
   */
  hoofSparkle: z
    .object({
      everyS: positive,
      size: positive,
      colour: paletteKey,
      lift: z.number().min(0),
      rise: z.number().min(0),
    })
    .optional(),
  mark: z.object({ shape: name, colour: paletteKey }),
  favourite: name,
});

/** A unicorn's body colours: a foal blends some of these from its parents and takes the rest from one. */
export const bodyParts = ['coat', 'coatLight', 'muzzle', 'hooves'] as const;
export type BodyPart = (typeof bodyParts)[number];

/** The colour spaces a foal's colours can blend in (see src/core/colour.ts). */
export const blendSpaces = ['oklab', 'oklch'] as const;
export type BlendSpace = (typeof blendSpaces)[number];

/**
 * A foal's looks, mixed from its two parents' traits (queue 25; Brandon, Dec 9: "Yes to both").
 * See src/core/mixing.ts for the rules. The tuning:
 * - `blend`: the body colours that blend (the coat must; Claude's guess adds its underside and
 *   muzzle, which are shades of the coat); the other body colours come from one parent.
 * - `space`: what they blend in. `oklab` mixes in a straight line, which greys a pink and a blue;
 *   `oklch` keeps the mix as colourful as its parents, so pink + blue reads lilac.
 * - `share`: how much of one parent (picked at random) goes in, between `min` and `max`.
 * - `stripes`: how many stripes its mane has, between `min` and `max`, taken in turn from each
 *   parent's mane.
 * - `rerolls`: how many times a trait is switched to the other parent's, if the foal would be a
 *   straight copy of one.
 */
export const mixingSchema = z.object({
  blend: z.array(z.enum(bodyParts)),
  space: z.enum(blendSpaces),
  share: z.object({ min: share, max: share }),
  stripes: z.object({ min: z.int().min(2), max: z.int().min(2) }),
  rerolls: z.int().min(1),
});

/**
 * Foals (M4): how one looks, from its parents; how small it is (`small` of a grown one's size);
 * and how it follows the parent it's with (see src/data/foals.ts).
 */
export const foalsSchema = z.object({
  mixing: mixingSchema,
  small: z.number().positive().max(1),
  follow: z.object({
    side: positive,
    tight: positive,
    ahead: z.number(),
    herM: positive,
    footprint: positive,
    room: z.tuple([z.number().min(0), z.number().min(0)]),
    nose: positive,
    behind: z.number().min(0),
    catchUp: positive,
    step: positive,
    corner: z.object({ near: positive, maxS: positive, buildings: z.array(name).min(1) }),
  }),
  growth: z.object({
    grownS: positive,
    sizes: z.array(z.number().positive().max(1)).min(1),
    popS: positive,
    line: name,
  }),
  switchS: z.object({ min: positive, max: positive }),
  hop: z.object({ seconds: positive, height: positive }),
  tapPx: positive,
  squeak: z.lazy(() => chimeSchema),
});

/** A burst of little things (petals, hearts, sparkles): how many, how big, how high and long, how far out, in what colour. */
const burstSchema = z.object({
  count: z.int().min(1),
  size: positive,
  rise: z.number(),
  seconds: positive,
  spread: positive,
  colour: paletteKey,
});

/** One of the wedding camera's shots: where it is and looks, sideways, and on a phone upright. */
const weddingShot = z.object({
  eye: vec3,
  look: vec3,
  upright: z.object({ eye: vec3, look: vec3 }),
});

/**
 * The wedding (queue 24; Brandon, Dec 9). See src/data/wedding.ts: the owl's opening `joke` at
 * `every` wedding or her `first` only; the `lines` said (ids in the voice's lines); the picker
 * `card`; where everyone stands (`places`, in the arch's frame) and steps to (`beats`); the
 * `nuzzle`'s rubbing; how long each part plays; the garland, petals, hearts and pop; the camera's
 * shots through it and for the foal's reveal (`eye` and `look` in the arch's frame); and the
 * reveal card's `line` for a foal.
 */
export const weddingSchema = z.object({
  joke: z.enum(['every', 'first']),
  lines: z.object({
    ask: name,
    joke: name,
    plain: name,
    garland: name,
    nuzzle: name,
    parent: name,
    sibling: name,
    few: name,
    snap: name,
    married: name,
  }),
  card: z.object({
    framePx: positive,
    gapPx: positive,
    labelPx: positive,
    closePx: positive,
    archPx: positive,
    columns: z.object({ upright: z.int().min(2), sideways: z.int().min(2) }),
    picked: paletteKey,
    dim: paletteKey,
    dimShare: share,
    ink: paletteKey,
    familyS: positive,
    marriedShare: share,
    ringPx: positive,
    marriedS: positive,
  }),
  places: z.object({
    couple: positive,
    apart: positive,
    stump: z.number(),
    perch: positive,
    hero: z.tuple([z.number(), z.number()]),
    pace: positive,
    walkS: positive,
  }),
  beats: z.object({
    cheek: z.object({ apart: positive, side: z.number() }),
    pop: positive,
    stepS: positive,
    bornS: positive,
  }),
  nuzzle: z.object({
    afterS: z.number().min(0),
    rubs: positive,
    rubS: positive,
    slide: z.number().min(0),
    dipDeg: z.number().min(0),
    lean: z.number(),
  }),
  vowsS: positive,
  nuzzleS: positive,
  heartsS: positive,
  garland: z.object({
    count: z.int().min(3),
    flower: positive,
    small: share,
    thick: z.number().min(0),
    leaf: positive,
    radius: positive,
    colours: z.array(paletteKey).min(1),
    leafColour: paletteKey,
    wait: vec3,
    pulse: z.number().min(0),
    pulseS: positive,
    placeS: positive,
    target: positive,
    over: z.number().min(0),
    lift: z.number(),
    wide: positive,
    sag: z.number().min(0),
    both: positive,
  }),
  petals: burstSchema,
  hearts: burstSchema,
  pop: burstSchema,
  camera: z.object({ moveS: positive, wide: weddingShot, close: weddingShot, foal: weddingShot }),
  reveal: z.object({ eye: vec3, look: vec3 }),
  snap: z.object({
    apart: positive,
    turn: z.number(),
    lineUpS: positive,
    flashS: positive,
    flash: paletteKey,
    showS: positive,
    slideS: positive,
    shrink: share,
    cardPx: positive,
    sidewaysCardPx: positive,
    click: z.lazy(() => chimeSchema),
    shot: weddingShot,
  }),
  line: z.string().min(1),
});

/**
 * The family photo (Brandon, Dec 11). See src/data/photos.ts: the `picture` each is drawn into;
 * where it's taken (`studio`); how the family stands (`poses`, x, z and yaw for the first parent,
 * the second, then the foal); the photo wall in her room (`wall`, in the room's frame); the big
 * view a tap on one opens (`card`, in the page's px); and the name lines of unicorns named in the
 * herd (`names`, by their names there).
 */
export const photosSchema = z.object({
  picture: z.object({
    px: z.int().min(64).max(1024),
    aspect: positive,
    samples: z.int().min(0).max(8),
  }),
  studio: z.object({
    sky: paletteKey,
    grass: paletteKey,
    lawn: positive,
    archBack: positive,
    eye: vec3,
    look: vec3,
    fovDeg: positive,
  }),
  poses: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z]+$/),
        places: z.tuple([vec3, vec3, vec3]),
      }),
    )
    .min(1),
  wall: z.object({
    size: z.tuple([positive, positive]),
    frame: positive,
    depth: positive,
    frameColour: paletteKey,
    mat: paletteKey,
    matWidth: z.number().min(0),
    places: z.array(z.tuple([z.number(), positive])).min(1),
    more: positive,
    tapPx: positive,
  }),
  card: z.object({
    px: positive,
    sidewaysPx: positive,
    framePx: positive,
    frame: paletteKey,
    mat: paletteKey,
    namePx: positive,
    dim: paletteKey,
    dimShare: share,
    ink: paletteKey,
    nameGapS: z.number().min(0),
  }),
  names: z.record(z.string(), name),
});

/**
 * A frame for the portrait tabs (and the level-up card's big window: the same art, bigger): a
 * round window `windowPx` across (`window` colour behind the portrait), a `ring` round it
 * (`ringPx` wide; the unicorn's hearts toward its next level fill it in `meter`), and round that
 * `scallops.count` puffy scallops like beads (touching, out to the tab's edges), in turn through
 * `scallops.colours`, each with a little `shine` (a dot `shinePx` across), and an `edge` round the
 * lot, `edgePx` wide, like a sticker's. The tab is `size` px square; its level's number sits in a
 * `badge` star `badgePx` across at its bottom right, in `ink`: its box `badgeAt.right` of its size
 * in from the tab's right edge (less than 0: past it) and `badgeAt.bottom` up from its bottom, clear
 * of the name plate under it. Colours are palette names.
 */
export const frameSchema = z.object({
  size: positive,
  window: paletteKey,
  windowPx: positive,
  ring: paletteKey,
  ringPx: positive,
  meter: paletteKey,
  scallops: z.object({
    count: z.int().min(3),
    colours: z.array(paletteKey).min(1),
  }),
  shine: paletteKey,
  shinePx: z.number().min(0),
  edge: paletteKey,
  edgePx: z.number().min(0),
  badge: paletteKey,
  badgePx: positive,
  badgeAt: z.object({ right: z.number(), bottom: z.number() }),
  ink: paletteKey,
});

/**
 * A set: what goes together, kept in a drawer at her mirror (she can't read, so a drawer is a
 * picture on a coloured tab). `picture` is a mark, drawn white on the tab's `colour`. Every shirt
 * and umbrella names the one set it belongs to; a set she owns
 * nothing of has no tab.
 */
export const setSchema = z.object({ id: name, picture: name, colour: paletteKey });

/**
 * An umbrella design (Brandon, Dec 17: "she should be able to choose a few designs"). Its canopy is
 * `panels` wedges round; each takes the next of `colours` in turn (one makes it plain, two stripes,
 * six a rainbow), with a `trim` band at the rim, a `handle` (the stick and its hook) and a `tip`.
 * It may have `dots` (each ring puts one on every panel, `stagger`ing every other ring half a panel
 * round) and a `mark` (one on every panel: a shape from `view/umbrellaMarks.ts` or the marks, in a
 * colour, with an `accent` colour over it where it has one, `size` a share of the canopy's radius).
 * Colours are palette names.
 */
export const umbrellaLookSchema = z.object({
  /** The one set it's kept in (`wardrobe.sets.umbrellas`). */
  set: name,
  panels: z.int().min(4).max(12),
  colours: z.array(paletteKey).min(1),
  trim: paletteKey,
  handle: paletteKey,
  tip: paletteKey,
  dots: z
    .object({
      colour: paletteKey,
      rings: z.array(share).min(1),
      size: positive,
      stagger: z.boolean(),
    })
    .optional(),
  mark: z
    .object({
      shape: name,
      colour: paletteKey,
      accent: paletteKey.optional(),
      size: positive,
      at: share,
    })
    .optional(),
});

export const wardrobeSchema = z.object({
  /** Every horn there is. Each unicorn starts with its traits' horn. */
  horns: z.record(z.string(), hornLookSchema),
  /** Every hairstyle there is. */
  hair: z.record(z.string(), hairStyleSchema),
  /** Every shirt there is. */
  shirts: z.record(z.string(), shirtLookSchema),
  /** Every umbrella design there is (the ones nobody has given her yet are Design Lab drafts). */
  umbrellas: z.record(z.string(), umbrellaLookSchema),
  /** The sets things are kept in, in the order their tabs come: one list for each kind of thing. */
  sets: z.object({
    shirts: z.array(setSchema).min(1),
    umbrellas: z.array(setSchema).min(1),
  }),
  /** What's in her closet at a new game (and every saved one): never sticker prizes. */
  starters: z.object({
    hair: z.array(name).min(1),
    shirts: z.array(name).min(1),
    umbrellas: z.array(name).min(1),
  }),
});

/**
 * One of her doll's arms or legs, set at its joints (degrees), as she'd say it for her left side;
 * her right is its mirror image. From hanging straight down, it's swung `forward` (below 0, back),
 * then raised `out` to her side (90 is level with her shoulder or hip, 180 straight up; below 0 it
 * crosses toward her other side): so `forward` 0 is out to her side, and 90 straight out in front,
 * however high it's raised. `twist` turns it about its own length, which turns the way its elbow
 * or knee bends: an elbow bends forward at 0 (with the arm out to her side, 90 bends it up and −90
 * down, toward her), a knee back (90 bends it in, toward her other leg). `bend` is the elbow or
 * knee (0 straight).
 */
const limbSchema = z.object({
  out: z.number().min(-90).max(180),
  forward: z.number().min(-180).max(180),
  twist: z.number().min(-180).max(180),
  bend: z.number().min(0).max(160),
});

/** Both her arms and both her legs, each set at its joints (`limbSchema`), by her own left and right. */
const jointsSchema = z.object({
  arms: z.object({ left: limbSchema, right: limbSchema }),
  legs: z.object({ left: limbSchema, right: limbSchema }),
});

/** The hero: the child the game is made for, and the plush doll that plays her. */
export const heroSchema = z.object({
  /** Her name, as the game says and shows it. */
  name: z.string().trim().min(1).max(24),
  /** What she wears when a new game starts (names in the wardrobe), and her portrait tab's frame. */
  hair: name,
  shirt: name,
  umbrella: name,
  frame: name,
  doll: z.object({
    /** Her overall height scale (1 is about 1.05 m, a five-year-old). */
    scale: positive,
    breathe: z.object({ amount: z.number().min(0), hz: positive }),
    /**
     * Her walk: how far (m) she goes in one step with each foot, how far her legs and arms swing
     * (radians), and how high she bobs on each step (m).
     */
    walk: z.object({
      stride: positive,
      legSwing: z.number().min(0),
      armSwing: z.number().min(0),
      bob: z.number().min(0),
    }),
    blink: z.object({ everyS: positive, forS: positive }),
    /**
     * How her arms and legs hang when she isn't striking a pose (each side the other's mirror
     * image; see `limbSchema`): the walk swings them from here, at shoulder and hip only.
     */
    rest: z.object({ arm: limbSchema, leg: limbSchema }),
    /**
     * The rainbow patch on her shirt: its arcs from the outside in (palette keys), the outer arc's
     * radius, each arc's thickness and the height of its centre (m up from her feet).
     */
    rainbow: z.object({
      arcs: z.array(paletteKey).min(1),
      radius: positive,
      thickness: positive,
      centreY: positive,
    }),
    /**
     * A mark sewn on her shirt instead (a heart, a star…): how wide it is and the height of its
     * middle (m up from her feet).
     */
    patch: z.object({ size: positive, centreY: positive }),
    /** Her name printed on the front instead: its lettering's box (m) and the height of its middle. */
    name: z.object({ width: positive, height: positive, centreY: positive }),
  }),
});

/**
 * A stand-in sound made on the spot (a door's creak, its bump): a `wave` at `hz` sliding to `bend`
 * times that, its pitch wobbling `wobble` (a share of it) `wobbleHz` times a second, through a
 * low-pass filter at `filterHz` with resonance `q`; swelling in over `attackS` and dying away by
 * `lengthS`, at `volume`. With a `sample` (a name in `sounds.samples`), that recorded sound plays
 * instead, and this one only if it can't (not loaded yet, or failed).
 */
export const creakSchema = z.object({
  sample: z.string().min(1).optional(),
  wave: z.enum(['sine', 'triangle', 'sawtooth', 'square']),
  hz: positive,
  bend: positive,
  wobbleHz: positive,
  wobble: share,
  filterHz: positive,
  q: positive,
  attackS: positive,
  lengthS: positive,
  volume: share,
});

/** Where a character stands on the ranch, and its turn about y (radians). */
const placeSchema = z.object({ position: vec3, yaw: z.number() });
/** A point on the ground: x, z (m). */
const vec2 = z.tuple([z.number(), z.number()]);
/** A palette name for each part of something (checked against the palette at startup). */
const coloursSchema = z.record(z.string(), paletteKey);

/**
 * A toy building from rounded shapes, standing on its spot facing its yaw (radians; 0 faces the
 * camera, +z): its walls' width, height and depth (m), its roof's height above the walls, and a
 * palette name for each part.
 */
const buildingSchema = z.object({
  at: vec2,
  yaw: z.number(),
  size: vec3,
  roofHeight: positive,
  colours: coloursSchema,
});

/** A doorway in the middle of a building's front: `size` (width, height, m), `depth` m deep, dark inside. */
const doorwaySchema = z.object({ size: vec2, depth: positive });

/**
 * A horseshoe-shaped vent (Brandon, Dec 9: a true horseshoe, open end up): a U `width` m across and
 * `height` m tall, its band a constant `band` m wide, round the bottom in a half circle and its arms
 * straight up, each tip flaring out `flare` m in a little heel; the opening inside it, and `nails`
 * small nail holes along the band.
 */
export const ventSchema = z.object({
  width: positive,
  height: positive,
  band: positive,
  flare: z.number().min(0),
  nails: z.int().min(0).max(12),
});

/**
 * The stable: a barn (Brandon, Dec 9), a building with its gable to the front. Its doorway is
 * `doorway.size` (width, height, m) and `doorway.depth` m deep, dark inside, with two plank doors
 * that swing in on their outer hinges; white trim `trim` m wide on its corners and edges; and high
 * in the gable a horseshoe vent (`vent`), its middle `vent.rise` of the way up the roof.
 */
const barnSchema = buildingSchema.extend({
  doorway: doorwaySchema,
  trim: positive,
  vent: ventSchema.extend({ rise: share }),
});

/**
 * The schoolhouse: a building with its roof's slope to the front, and a door that swings in on
 * its left-hand hinge, in a doorway `doorway.size` (width, height, m) and `doorway.depth` m deep,
 * dark inside.
 */
const schoolHouseSchema = buildingSchema.extend({
  doorway: doorwaySchema,
});

/**
 * Lara's house: a cottage with its gable to the front, and a door in the middle of it that swings
 * in on its left-hand hinge (as the schoolhouse's), in a doorway `doorway.size` (width, height, m)
 * and `doorway.depth` m deep, dark inside; a window either side of it.
 */
const houseSchema = buildingSchema.extend({
  doorway: doorwaySchema,
});

/** A thing on its spot (a trough, a feed bin): its size (m) and a palette name for each part. */
/**
 * Her crates for what she's picked (queue 47; Brandon, Dec 14: "replace the basket(s) with more
 * crates that fill one after another as she collects more", showing "what she has now", "solid
 * and not in the way"; then, trying it: crates out in the yard "so it looked less empty", and
 * nothing reshuffling as she picks). A column of `count` crates for each of its `kinds` (in order,
 * left to right, `apart` m between columns), each column's crates `gap` m apart front to back; the
 * group's middle `at` (x, z) in its owner's frame (the world's, or the greenhouse's), turned `yaw`
 * (radians, as three.js turns things: 0 lines the columns up along x, facing +z). Each crate is
 * `size` m (across, tall, front to back), its sides of `slats` boards, and holds `cols` × `rows`
 * (across, front to back), what's in it drawn `item` of its size. A kind's crates fill one after
 * another, the front one first, each full before the next; past the last, they stay full. At the
 * right end, `stack` spare crates stand empty, piled one on another (a column of their own, for
 * the look of a working orchard; none in the greenhouse).
 */
export const cratesSchema = z.object({
  at: z.tuple([z.number(), z.number()]),
  yaw: z.number(),
  kinds: z.array(name).min(1),
  apart: z.number().min(0),
  count: z.int().min(1),
  gap: z.number().min(0),
  size: vec3,
  slats: z.int().min(1),
  cols: z.int().min(1),
  rows: z.int().min(1),
  item: positive,
  stack: z.int().min(0),
});

const fixtureSchema = z.object({
  at: vec2,
  yaw: z.number(),
  size: vec3,
  colours: coloursSchema,
});

/** A model from the nature kit, set on the ground: which, where, turned how far, and how big. */
const sceneryItemSchema = z.object({
  model: name,
  at: vec2,
  yaw: z.number(),
  scale: positive,
});

/**
 * The world's layout: the ranch (one screen, its spots round the yard) and, through the grove at
 * its right edge, the orchard. Where the hero and the unicorn start, each spot's building or
 * fixture, the field's fence, the orchard's plots, stepping-stone paths, and the trees, bushes and
 * flowers.
 */
export const ranchSchema = z.object({
  hero: placeSchema,
  unicorn: placeSchema,
  spots: z.object({
    stable: barnSchema,
    house: houseSchema,
    school: schoolHouseSchema,
    /**
     * The greenhouse (queue 34), on the orchard's lawn: white posts and glass panes over a low
     * base, a glass roof with its ridge `roofHeight` above the walls, and a glass door that swings in
     * as her house's does.
     */
    greenhouse: houseSchema,
    trough: fixtureSchema,
    /**
     * The manger by the stable door, where hay goes, with the hay pile beside it: `pile.at` along
     * its length from its middle (m, + toward its right as you face it), `radius` across and
     * `height` tall.
     */
    feed: fixtureSchema.extend({
      pile: z.object({ at: z.number(), radius: positive, height: positive }),
    }),
    /**
     * Her red apple tree, planted in one of the orchard's plots: `size` is its footprint (m,
     * across, up, front to back) for walking round it and where she stands; a `trunk` this thick
     * and tall under a round `canopy` (its radius, and how high its middle is: a big middle puff
     * `middle` of its radius, and a ring of `ring.count` smaller puffs, each `ring.size` of its
     * radius, `ring.out` of it out from the middle, taking turns going up or down by the `ring.up`
     * shares of it); the soil round its foot, `roots` m across from its middle, is where the hose
     * waters it. It grows `apple` apples (a name in the apples); she keeps them in the orchard's
     * crates (`appleCrates`).
     */
    tree: fixtureSchema.extend({
      trunk: z.object({ radius: positive, height: positive }),
      canopy: z.object({
        radius: positive,
        at: positive,
        middle: positive,
        ring: z.object({
          count: z.int().min(0),
          out: z.number().min(0),
          size: positive,
          up: z.array(z.number()).min(1),
        }),
      }),
      roots: positive,
      apple: name,
    }),
    /**
     * The grove: a big cluster of trees at the ranch's right edge, the way to the orchard. The lane
     * runs through a gap in it (`at`, its middle). A tap on any of its `trees` (nature models, set
     * on the ground like the scenery) walks her out to the orchard.
     */
    grove: z.object({ at: vec2, trees: z.array(sceneryItemSchema).min(1) }),
    /**
     * The orchard's tap: a valve on a post, with its own hose, working like the trough's (its front,
     * +z, faces where she stands; `size` is its footprint).
     */
    tap: fixtureSchema,
    /**
     * The way home, at the orchard's edge toward the ranch: a big signpost, `size` its board's width
     * and height and its posts' depth (m), the board `height` m up, pointing home (toward -x) with a
     * little picture of the stable on it. A tap on it walks her back to the ranch.
     */
    sign: fixtureSchema.extend({ height: positive }),
    /**
     * The wedding arch in the orchard (queue 24): two posts `post` m thick and a round top, `size`
     * its width, height and depth (m), twined with `flowers` (palette names, in turns), and the
     * owl's little stump in front (`colours.stump`, its top `colours.stumpTop`). A tap on it walks
     * her to stand in front of it, and the picker comes up.
     */
    arch: fixtureSchema.extend({ post: positive, flowers: z.array(paletteKey).min(1) }),
    /**
     * The field: the open grass at the front of the ranch (toward the camera), beyond one long
     * fence across its whole width, where wild unicorns come. Its middle `at`, its width and depth
     * (m, running on past the ranch's edge); the fence runs along its yard side (-z), its whole
     * width, with no gate: Lara stays on the yard side. The fence is the nature kit's model, at
     * this scale.
     */
    field: z.object({
      at: vec2,
      size: vec2,
      fence: z.object({ model: name, scale: positive }),
    }),
  }),
  /**
   * The orchard's plots, side by side: tilled beds of soil (`size` m across, x and z), each with
   * `furrows` ridges along it and a wooden edge, waiting for a tree. One has her red apple tree in
   * it (the tree's spot stands in it); the others wait for seeds.
   */
  plots: z.object({
    at: z.array(vec2).min(1),
    size: vec2,
    furrows: z.int().min(0),
    colours: coloursSchema,
  }),
  /**
   * Stepping stones from the yard to each spot: stones this big, this far apart, this colour, and
   * their look (uneven outlines, a bevel, a little shade between stones, a soft speckle).
   */
  paths: z.object({
    routes: z.array(z.object({ from: vec2, to: vec2 })),
    radius: positive,
    gap: positive,
    colour: paletteKey,
    look: z.object({
      lumps: z.number().min(0).max(0.3),
      bevel: z.number().gt(0).max(1),
      shade: z.number().min(0).max(0.3),
      speckle: z.object({
        px: z.number().int().min(16).max(512),
        dots: z.number().int().min(0),
        strength: z.number().min(0).max(1),
        /** The biggest dot's radius, a share of the tile. */
        size: z.number().gt(0).max(0.1),
        colour: paletteKey,
        metres: positive,
      }),
    }),
  }),
  /**
   * The nature kit (Kenney's, CC0): the models shipped (in public/<folder>), the palette colour each
   * of its materials takes, and the angle (radians) under which its facets' shading is smoothed into
   * one soft surface (sharper corners stay sharp). The `solid` ones (big stones, big bushes,
   * stumps, logs) are in the way, so she walks round them: each its footprint's half width and half
   * depth (m, x and z, at a scale of 1, measured from the model), grown with its scale and turned
   * with it. Trees, small bushes and flowers aren't.
   */
  nature: z.object({
    folder: z.string().min(1),
    models: z.array(name).min(1),
    materials: coloursSchema,
    crease: positive,
    solid: z.record(z.string(), vec2),
  }),
  scenery: z.array(sceneryItemSchema),
  /**
   * A low fence round the orchard: sections of the nature kit's `model` at this `scale`, in a ring
   * `radius` m from the orchard's middle (just outside where she can walk), with a gap `gap` m wide
   * facing `toward` (where the lane comes in).
   */
  orchardFence: z.object({
    model: name,
    scale: positive,
    radius: positive,
    gap: positive,
    toward: vec2,
  }),
  /**
   * The orchard's apple crates (queue 47), out on its lawn in the world's frame: a column for each
   * colour of apple (`kinds`, every one in the apples), each showing the apples of that colour she
   * has, in `colours.wood` with `colours.dark` corner posts. Solid: she and the unicorns walk round
   * them.
   */
  appleCrates: cratesSchema.extend({
    colours: z.object({ wood: paletteKey, dark: paletteKey }),
  }),
  /**
   * The gate she first came in by (queue 31): across the lane at `at`, facing in by `yaw` (it
   * swings open that way), `width` m across its opening and `height` m tall. One leaf of `rails`
   * rails and an X brace, hung on the post at its `hinge` end (-1 its left, 1 its right, as it
   * faces), swinging `openRad` round to open, between two posts `post.size` m square and
   * `post.height` m tall. The kit's fence `fence.model` at `fence.scale` runs on from each post
   * along each of `fence.lines` (points on the ground, from the post outward). A tap on it shut
   * rattles it (`rattle.rad` back and forth `rattle.hz` times a second for `rattle.s`). Its sounds:
   * a creak opening and a softer one shutting, a bump as it meets its post, and a rattle.
   */
  gate: z.object({
    at: vec2,
    yaw: z.number(),
    width: positive,
    height: positive,
    hinge: z.union([z.literal(-1), z.literal(1)]),
    openRad: positive,
    rails: z.int().min(2),
    post: z.object({ size: positive, height: positive }),
    colours: z.object({ wood: paletteKey, post: paletteKey }),
    fence: z.object({
      model: name,
      scale: positive,
      lines: z.array(z.array(vec2).min(2)),
    }),
    rattle: z.object({ rad: positive, hz: positive, s: positive }),
    sounds: z.object({
      open: creakSchema,
      shut: creakSchema,
      bump: creakSchema,
      rattle: creakSchema,
    }),
  }),
});

/**
 * The opening, first game only (queue 31, src/data/opening.ts): she walks in by the gate and her
 * first unicorn greets her; she pets it, names it and does one care job, each step waiting for her
 * (and nudging), Dad saying what to do and praising her.
 * - `walk.points`: where she starts (out on the lane), the points she walks through, and where
 *   she stops inside (at walk.hero.speed), setting off `afterS` after Play and waiting at point
 *   `wait` (on the lane's side of the gate, clear of it) till it's open. The gate is on her way,
 *   and her stop clear of its swing (`gateSwing`, and `gate.clearM` more).
 * - `unicorn`: where her first unicorn grazes as she comes in, facing `yaw`.
 * - `gate`: it starts to open `waitS` after she's at it (the camera's flight down has landed),
 *   opens over `openS`, and once she's past it and `clearM` clear of its swing, shuts over `closeS`.
 * - `greet`: her unicorn looks up for `lookS`, then trots over; with her (and the gate shut), it
 *   says hello (`lines.hello`, then `lines.ranch` `ranchAfterS` in), and `holdS` after, the pet is
 *   asked for.
 * - `surprise`: as it says hello she turns to it, her hands to her cheeks (her arms easing into
 *   `pose` over `inS`, held `holdS`, out over `outS`); a "!" pops over her head (`pop`, m and s;
 *   `fill` and `edge` are palette colours).
 * - `pet.lovedS`: once it's full of love (Dad's praise is full-of-love's line), this long before
 *   the naming card.
 * - `care`: it's `thirst` thirsty (its bubble shows) and she walks along with it to `walkTo`
 *   (where the trough's on the screen); Dad says what to do `sayAfterS` later; once
 *   the trough's full, Dad's praise `praiseAfterS` later, and the opening is over `praiseS` after.
 * - `nudge`: waiting for her, Dad's nudge after `afterS` (and every `againS` after that), the cue
 *   glowing stronger from the first.
 * - `cue`: the green ring of the shared glow round her unicorn's feet (`radius` m across, `width`
 *   m thick, `top` m up), at `strength` of the glow's full, `nudged` once she's been nudged.
 * - `lines`: the opening's lines (ids in voice.lines, each said on 'opening'): her unicorn's
 *   hello (`hello`, `ranch`), then Dad's.
 */
export const openingSchema = z.object({
  walk: z.object({
    afterS: z.number().min(0),
    wait: z.number().int().min(1),
    points: z.array(vec2).min(3),
  }),
  unicorn: z.object({ at: vec2, yaw: z.number() }),
  gate: z.object({
    waitS: z.number().min(0),
    openS: positive,
    clearM: z.number().min(0),
    closeS: positive,
  }),
  greet: z.object({ lookS: z.number().min(0), ranchAfterS: positive, holdS: positive }),
  surprise: z.object({
    pose: jointsSchema,
    inS: positive,
    holdS: z.number().min(0),
    outS: positive,
    pop: z.object({
      size: positive,
      y: positive,
      rise: z.number().min(0),
      inS: positive,
      overshoot: z.number().min(0),
      holdS: z.number().min(0),
      outS: positive,
      fill: name,
      edge: name,
    }),
  }),
  pet: z.object({ lovedS: positive }),
  care: z.object({
    thirst: share,
    walkTo: vec2,
    sayAfterS: z.number().min(0),
    praiseAfterS: z.number().min(0),
    praiseS: positive,
  }),
  nudge: z.object({ afterS: positive, againS: positive }),
  cue: z.object({
    radius: positive,
    width: positive,
    top: z.number().min(0),
    strength: share,
    nudged: share,
  }),
  lines: z.object({
    hello: name,
    ranch: name,
    tap: name,
    tapNudge: name,
    pet: name,
    petNudge: name,
    keep: name,
    care: name,
    careNudge: name,
    wheel: name,
    fill: name,
    praise: name,
  }),
});

/** The needs a first-time guide teaches (queue 39), in the order they can come (`guides.order`). */
export const needIds = ['hay', 'brush'] as const;
export type NeedId = (typeof needIds)[number];

/**
 * The places (and their firsts) a first-time guide teaches (queue 40): each the first time she's
 * there (or it first comes up), whatever the order. Brandon, Dec 13: places teach themselves the
 * first time she walks in.
 */
export const placeIds = [
  'orchard',
  'treeWater',
  'plant',
  'greenhouse',
  'carrot',
  'strawberry',
  'house',
  'book',
  'prize',
] as const;
export type PlaceId = (typeof placeIds)[number];

/**
 * The buildings that invite her over till she's been in (Brandon, Dec 13: "I like it calling her
 * over if she hasn't visited yet"), in the order they take turns.
 */
export const inviteIds = ['school', 'house', 'greenhouse'] as const;
export type InviteId = (typeof inviteIds)[number];

/** What `taught` keeps for an invite: she's been in that building (so it stops inviting her). */
export const visitIds = ['schoolVisit', 'houseVisit', 'greenhouseVisit'] as const;
export type VisitId = (typeof visitIds)[number];

/** Every first-time guide: the needs', the places' and the buildings' invites. */
export const guideIds = [...needIds, ...placeIds, ...visitIds] as const;
export type GuideId = (typeof guideIds)[number];

/** A place guide's line for one of its parts, and the nudge if she waits there (none: no nudge). */
const placeLine = z.object({ say: name, nudge: name.optional() });

/**
 * A place's guide: `sayAfterS` from its start to Dad's first line, its parts' lines (each said
 * once, as she gets to it), and its `praise` once it's done (none: it ends quietly).
 */
function placeGuide<T extends z.ZodRawShape>(lines: T) {
  return z.object({
    sayAfterS: z.number().min(0),
    lines: z.object(lines),
    praise: name.optional(),
  });
}

/**
 * First-time guides (queue 39, src/data/guides.ts): each need after the opening's taught the first
 * time it comes up, one lesson at a time.
 * - `order`: the needs, in the order they come (each once).
 * - `gapS`: free play after a lesson before the next need comes up.
 * - `hay.hunger`, `brush.tangles`: how hungry or tangled the guided unicorn becomes as its guide
 *   starts (past wanting); `sayAfterS`: how long before Dad's first line.
 * - `praiseS`: from done (Dad's praise) to the guide's end.
 * - `nudge`: Dad's nudge after `afterS` waiting, then every `againS`.
 * - `cue`: the green cue's strength, and once nudged; the apples' swell as they're cued.
 * - `places`: each place's guide (queue 40): its parts' lines and nudges, and its praise.
 * - `lines`: Dad's lines for each step and its nudge (ids in voice.lines).
 */
export const guidesSchema = z.object({
  order: z.array(z.enum(needIds)).min(1),
  gapS: z.number().min(0),
  hay: z.object({ hunger: share, sayAfterS: z.number().min(0) }),
  brush: z.object({ tangles: share, sayAfterS: z.number().min(0) }),
  praiseS: positive,
  nudge: z.object({ afterS: positive, againS: positive }),
  cue: z.object({
    strength: share,
    nudged: share,
    // The apples on her tree swell this much bigger and back (a share), every `pulseS` (s).
    swell: z.number().min(0).max(0.5),
    pulseS: positive,
    // The ring round the orchard's tap's foot (m across its middle), and how high (m).
    tap: z.object({ radius: positive, top: z.number().min(0) }),
    // The ring on her room's floor at her mirror's feet.
    mirror: z.object({ radius: positive, top: z.number().min(0) }),
  }),
  // The buildings' invites (queue 40): each glows and Dad calls her over till she's been in.
  invites: z.object({
    order: z.array(z.enum(inviteIds)).min(1),
    // Free play before the first invite (after a lesson, or a building's turn coming).
    afterS: z.number().min(0),
    // Ignored, it comes again this long after it was shown.
    againS: positive,
    // How long a building glows for, once it's invited her.
    showS: positive,
    // The glow round the building's foot: this far out from its walls (m), this high.
    margin: z.number().min(0),
    top: z.number().min(0),
    lines: z.object({ school: placeLine, house: placeLine, greenhouse: placeLine }),
  }),
  // The places' guides (queue 40): each part's line, said once as she gets to it.
  places: z.object({
    orchard: placeGuide({ tree: placeLine, apples: placeLine }),
    treeWater: placeGuide({ tap: placeLine, hose: placeLine }),
    plant: placeGuide({
      plot: placeLine,
      dig: placeLine,
      seed: placeLine,
      cover: placeLine,
      water: placeLine,
    }),
    greenhouse: placeGuide({ seeds: placeLine, can: placeLine }),
    // A crop's first ready one (`crop`: which, a name in the crops).
    carrot: placeGuide({ pull: placeLine }).extend({ crop: name }),
    strawberry: placeGuide({ berry: placeLine }).extend({ crop: name }),
    house: placeGuide({ mirror: placeLine, wear: placeLine }),
    book: placeGuide({ pick: placeLine, stick: placeLine }),
    prize: placeGuide({ ribbon: placeLine }),
  }),
  lines: z.object({
    hay: z.object({
      ask: name,
      askNudge: name,
      scoop: name,
      scoopNudge: name,
      drop: name,
      dropNudge: name,
      more: name,
      praise: name,
    }),
    brush: z.object({
      ask: name,
      askNudge: name,
      pick: name,
      pickNudge: name,
      rub: name,
      rubNudge: name,
      praise: name,
    }),
  }),
});

/**
 * The unicorn: Quaternius's CC0 white horse, given a horn, the palette and plush proportions. All
 * lengths here are shares of something the model measures (its height, its head), so they fit any
 * size it's drawn at.
 */
export const unicornSchema = z.object({
  /** The model's path under public/. */
  model: z.string().min(1),
  /** Height from hoof to ear tip, in metres (a pony is about 1.2 m at the shoulder). */
  height: positive,
  /** The clips it uses (cozy ones only); the first is its resting pose. */
  clips: z.array(z.string().min(1)).min(1),
  /**
   * Its walk: the clip, and how fast (m/s) it goes over the ground when that clip plays at normal
   * speed. Walking faster or slower plays it faster or slower, so the hooves don't slide.
   */
  gait: z.object({
    clip: z.string().min(1),
    speed: positive,
    /**
     * It holds its head up by `liftDeg` while it walks, easing in and out over `easeS` (the clip's
     * own head carriage, on the plush legs, has its nose near the grass).
     */
    liftDeg: z.number().min(0).max(60),
    easeS: positive,
  }),
  /**
   * While she cares for it, it leans its head to her: its neck and head (these bones, the turn
   * shared between them) turn toward her, at most `turnDeg`, and dip `dipDeg`. It eases in and out
   * over `easeS`, and holds for `holdS` after each stroke, so more strokes keep it there rather
   * than starting it over.
   */
  nuzzle: z.object({
    bones: z.array(z.string().min(1)).min(1),
    turnDeg: z.number().min(0).max(90),
    dipDeg: z.number().min(0).max(60),
    easeS: positive,
    holdS: positive,
  }),
  /**
   * Its happy closed eyes (^ ^) while she strokes it: an arc in `colour` over each eye, this wide
   * and thick (shares of the eye's height), raised this much (share of its height), turned
   * `forward` of facing straight out to the side (1 is halfway to its front), on lids of `lid`. They close after a stroke and open again `openS` after the last one.
   */
  eyes: z.object({
    width: positive,
    thickness: positive,
    raise: z.number(),
    forward: z.number().min(0),
    openS: positive,
    colour: paletteKey,
    lid: paletteKey,
  }),
  /**
   * Thirsty, it droops its head by `dipDeg`, easing down and up over `easeS`. Drinking, its head
   * goes down into the trough (easing over `drink.easeS`), starting at `drink.dipDeg` and then
   * aimed so its muzzle's `sink` m under the water: each second it bends `aim` degrees more for
   * every metre it's out, up to `reachDeg` at most. That bend is shared between the neck's bones
   * (`nuzzle.bones`) by `share`, mostly low down, so its neck reaches out and down rather than
   * curling (and its muzzle stays over the water). It bobs `bobDeg` either way `hz` times a second
   * as it laps.
   */
  droop: z.object({ dipDeg: z.number().min(0).max(60), easeS: positive }),
  drink: z.object({
    dipDeg: z.number().min(0).max(90),
    reachDeg: z.number().min(0).max(150),
    sink: z.number().min(0),
    aim: positive,
    share: z.array(share),
    bobDeg: z.number().min(0),
    hz: positive,
    easeS: positive,
  }),
  /**
   * Eating an apple off her desk in class (Brandon, Dec 9: "aim its head at the apples it's
   * eating"): as drinking, its neck bends down (easing over `easeS`) aimed by `drink.aim` till its
   * muzzle's at the apple's height, and also turns its head toward it, `turnAim` degrees a second
   * more for every metre the muzzle's off to the side (up to `turnDeg` either way), and leans its
   * weight forward or back `shiftAim` m a second for every metre it's short or past (up to
   * `shiftM` either way), so its muzzle lands on the apple, whichever one it is.
   */
  eat: z.object({
    easeS: positive,
    turnAim: positive,
    turnDeg: z.number().min(0).max(80),
    shiftAim: positive,
    shiftM: z.number().min(0).max(0.4),
  }),
  /** A happy toss of its head (when it steps out to meet her): up by `liftDeg`, over `seconds`. */
  toss: z.object({ liftDeg: z.number().min(0).max(60), seconds: positive }),
  /**
   * A little rear-up (it's gone up a level): its body tips nose up `liftDeg` about its hind hooves
   * (`hindShare` of its height behind its middle), up and back down over `seconds`, starting
   * `delayS` in.
   */
  rear: z.object({
    delayS: z.number().min(0),
    seconds: positive,
    liftDeg: z.number().min(0).max(60),
    hindShare: share,
  }),
  /**
   * A happy wiggle (fed its favourite apple): its body rocks side to side `rollDeg` and swings
   * `turnDeg` round, `hz` times a second, with a little hop `hop` m high each way, for `seconds`,
   * easing out.
   */
  /**
   * Politely declining a treat (it's just had one; a wild one, offered the wrong apple): it shakes
   * its head side to side `shakes` times (each a swing one way and the other, `shakeDeg` either
   * side at most) over `seconds`, swelling in and easing out. No nod: its head never dips.
   */
  decline: z.object({
    seconds: positive,
    shakes: z.int().min(1),
    shakeDeg: z.number().min(0).max(60),
  }),
  wiggle: z.object({
    seconds: positive,
    hz: positive,
    rollDeg: z.number().min(0).max(30),
    turnDeg: z.number().min(0).max(45),
    hop: z.number().min(0),
  }),
  /**
   * Hopping the fence: its body pitches nose up `pitchDeg` rising, and nose down coming down, its
   * legs going in `clip`.
   */
  hop: z.object({ pitchDeg: z.number().min(0).max(45), clip: z.string().min(1) }),
  /**
   * Its mark, on each side: `size` m across, its middle `along` of the way from its hind hooves to
   * its front ones and `up` of the way from its belly to its back, `out` m proud of its coat.
   */
  mark: z.object({ size: positive, along: share, up: share, out: z.number().min(0) }),
  /**
   * The model's materials (by their names in the pack) and what colours each: a part its traits
   * colour (`lookParts`; the mane takes its first colour), or a palette colour.
   */
  materials: z.record(z.string(), name),
  /** Her first unicorn's traits (a name in the herd). */
  start: name,
  /**
   * The horn: its length and base radius as shares of the head's length; its spiral groove (how many
   * times it winds round from base to tip, and how deep it cuts, as a share of the radius), drawn
   * with this many points round and rows up; and where it sits. It roots on the forehead (`at`: a
   * share of the way from the back of the skull to the nose) and stands square to the face's line
   * (from there to `face`), leaning back toward upright by `lean` (radians). `band` is how thin a
   * slice of the head (a share of its length) finds the forehead between the ears.
   */
  horn: z.object({
    length: positive,
    radius: positive,
    turns: z.number().min(0),
    groove: share,
    segments: z.int().min(3),
    rows: z.int().min(1),
    at: share,
    face: share,
    lean: z.number(),
    band: positive,
  }),
  /**
   * The plush proportions, as bone scales. The pack's lower legs and hooves hang off its IK bones,
   * outside the leg chain, so they stay planted: a bigger body grows down toward the ground and the
   * legs come out short. The head grows on top of the body's scale. `drop` is how far the body sits
   * lower than the pack's (a share of the unicorn's height).
   */
  plush: z.object({
    body: positive,
    head: positive,
    lowerLegs: positive,
    upperLegs: vec3,
    drop: share,
  }),
  /**
   * The shorter legs bring the head lower, so clips that put it down (eating, sniffing the grass)
   * would push the muzzle and horn into the ground. Those clips bend the neck less: each of these
   * bones' turn away from the resting pose shrinks by one amount for the whole clip, so the motion
   * keeps its shape and timing, the least that keeps the head this far (m) above the ground.
   * Measured at load from this many poses across each clip.
   */
  reach: z.object({
    bones: z.array(z.string().min(1)).min(1),
    clearance: z.number().min(0),
    samples: z.int().min(2),
  }),
  /**
   * The mane and tail: round puffs on these bones, each puff's radius a share of the head's length.
   * A mane puff sinks into the neck and sits back by shares of its radius. The head's sits
   * on top of it, in the middle, `poll` of the head's length back from its horn.
   */
  mane: z.object({
    bones: z.array(z.string().min(1)).min(1),
    radius: z.array(positive),
    drop: z.number(),
    back: z.number(),
    poll: share,
  }),
  tail: z.object({
    bones: z.array(z.string().min(1)).min(1),
    radius: z.array(positive),
  }),
});

/** How the scene is drawn. Looks only: none of it changes the rules. */
/** A camera on a unicorn for a portrait of it: see `scene.portrait`. */
const portraitSchema = z.object({
  from: vec3,
  fov: z.number().min(5).max(90),
  below: share,
  aim: vec3.default([0, 0, 0]),
  followS: positive,
  ride: share,
});

export const sceneSchema = z.object({
  /** Palette names for the sky, the ground and the soft shadows under characters. */
  sky: paletteKey,
  ground: paletteKey,
  shadow: paletteKey,
  /**
   * The ground disc's radius (m), and the fog that fades it into `colour` (from, to: m away): the
   * far grass's haze, which the skyline's hills stand in.
   */
  groundRadius: positive,
  fog: z.object({ near: positive, far: positive, colour: paletteKey }),
  /**
   * The camera shows at least this much of the ranch, as angles (degrees) up and down and across,
   * whatever the screen's shape: a phone held upright runs out of width first, a Chromebook's wide
   * screen out of height, and the view widens until both fit. So on a wide screen every view keeps
   * its subject the same share of the screen's height, and shows more of the world sideways. A
   * spot set as a share across the screen (the hose put down, the thought bubble while petting) is
   * where a phone held upright puts it: as far from the middle, by the subject, on any screen.
   */
  /**
   * Paused (the phone's back gesture or the ⏸ button): the game dimmed behind its ▶ by `dim` (a
   * palette colour) at `dimShare`. The ⏸ button (bottom left) hides on the screens in `hideOn`
   * (logs.ts's screens: core/events.ts's `screenOf`), where that corner holds the screen's own
   * buttons; and under every card, while paused, and on the title.
   */
  pause: z.object({
    dim: paletteKey,
    dimShare: share,
    hideOn: z.array(z.enum(screens)).refine((list) => new Set(list).size === list.length, {
      message: 'A screen listed twice',
    }),
  }),
  fit: fitShape,
  /**
   * The page's buttons and cards: every size of theirs is in px as drawn for a phone held upright
   * `shortPx` across (a 360 × 640 phone). Upright, on a screen whose short side is shorter than
   * that, or too short to hold `tallPx` (the tallest stack of them up and down, centred: the
   * level-up card, its star and its ✓ and ✗) they all shrink together to fit; never bigger, so a
   * phone held upright never changes, and on a Chromebook they're as big as on the phone.
   *
   * `wide`: a screen at least `aspect` times as wide as it is tall (a phone on its side, a tablet,
   * a laptop) is laid out sideways instead: the buttons, the tray and the cards move to the sides,
   * beside the subject, and keep their full size (Brandon, Dec 10: "The buttons don't have to be
   * half size we can make them the size on both") down to a screen `shortPx` tall and `longPx`
   * wide, the least the sideways layouts are drawn for (a small phone on its side with the
   * browser's bar showing); only under that do they shrink. On a roomier screen, what wants more
   * room (her mirror's buttons: Brandon, Dec 17, "the drawer is tiny") grows with it, as many times
   * its drawn size as the screen has height (or width) over those, up to `maxGrow` times.
   *
   * `turnMe`: the fallback if playing sideways doesn't work on a real phone (Brandon's call after
   * trying it), off unless `on`: a phone on its side (laid out wide, and under `belowPx` on its
   * short side, so never a tablet or a laptop) shows a picture asking her to turn it upright (a
   * phone turning, a unicorn peeking, no words) over the game, which waits, paused, behind it
   * (dimmed with the palette's `dim` at `dimShare`). The picture: a phone `phonePx` tall, tipping
   * from on its side to upright and back every `turnS`.
   */
  page: z.object({
    shortPx: positive,
    tallPx: positive,
    wide: z.object({
      aspect: z.number().min(1),
      shortPx: positive,
      longPx: positive,
      maxGrow: z.number().min(1),
    }),
    turnMe: z.object({
      on: z.boolean(),
      belowPx: positive,
      phonePx: positive,
      turnS: positive,
      dim: paletteKey,
      dimShare: share,
      colours: z.object({ phone: paletteKey, screen: paletteKey, arrow: paletteKey }),
    }),
  }),
  /** Cap on devicePixelRatio: cheap phones with 3x screens can't fill every pixel. */
  maxPixelRatio: z.number().min(1).max(4),
  /** Lights: the hemisphere's sky and ground colours and strength, and the sun's. */
  hemi: z.object({ sky: colour, ground: colour, strength: positive }),
  sun: z.object({ from: vec3, strength: positive }),
  /** The plush shader's light steps (0 to 255, darkest first) and its soft rim light. */
  plushSteps: z.array(z.int().min(0).max(255)).min(2),
  rim: z.object({ colour, strength: z.number().min(0), power: positive }),
  /** Soft round shadows under each character: radius (m) and darkness. */
  blobShadow: z.object({ unicorn: positive, hero: positive, opacity: share }),
  /**
   * The hearts that pop up from where she strokes a unicorn: how many, how big (m across; `care`
   * is the share of that in the care view, where they're close, and `full` the size of the one big
   * heart when it's full of love, in front of its face: `fullAbove` (m) up from its forehead and a
   * `fullToward` share of the way to her, floating up a `fullRise` share as high), how high they
   * float (m) and for how long (s).
   */
  hearts: z.object({
    count: z.int().min(1),
    size: positive,
    care: positive,
    full: positive,
    fullAbove: z.number(),
    fullToward: share,
    fullRise: z.number().min(0),
    rise: positive,
    seconds: positive,
    colour: paletteKey,
  }),
  /**
   * A thought bubble over a unicorn's head when it needs something (a picture inside, never words:
   * water when it's thirsty): shown `showS`, gone `hideS`, again while the need lasts. Two small
   * `puffs` (radii, m, the head end first) lead up from `start` m over its forehead (clear of its horn) to a big billowy `cloud` (its
   * middle puff's radius) `above` m up and `side` m to the side nearer the screen's middle, bobbing `bob` m `hz`
   * times a second. Each piece pops in after the one before by `staggerS`, over `popS`, and the
   * bubble follows its head, most of the way in `followS`. The picture is `icon` m across.
   */
  thought: z.object({
    showS: positive,
    hideS: positive,
    puffs: z.array(positive).min(1),
    start: z.number().min(0),
    cloud: positive,
    above: positive,
    side: z.number(),
    bob: z.number().min(0),
    hz: positive,
    popS: positive,
    staggerS: z.number().min(0),
    followS: positive,
    icon: positive,
    /**
     * The picture of Lara when it wants her attention: her doll straight on, from in front, `half`
     * m either side of `at` (x, y on her doll, m, before its scale), drawn `px` pixels square.
     */
    her: z.object({ px: z.int().min(16).max(512), at: vec2, half: positive }),
    /**
     * In the care view only (petting it, its head a metre from the camera, so anywhere above it is
     * off the screen; every other view puts the bubble over its head in the world): the cloud at a
     * set spot on the screen, `at` across and down it (shares), `depth` m in front of the camera;
     * the puffs from `start` m over its forehead, or, with its head off the screen (say behind
     * her, before it walks over), trailing `trail` m from the cloud toward it, flat to the screen;
     * `size` as big.
     */
    /**
     * In the other close-up views (watering, haying, the tree): still over its head in the world,
     * but `near.size` as big and `near.above` m up, so a unicorn standing right there keeps its
     * bubble on the screen.
     */
    near: z.object({ above: positive, size: positive }),
    close: z.object({
      at: z.tuple([share, share]),
      depth: positive,
      start: z.number().min(0),
      trail: positive,
      size: positive,
    }),
    colour: paletteKey,
    drop: paletteKey,
    hay: paletteKey,
    twine: paletteKey,
  }),
  /**
   * The brush (brushing it, in the care view): a plush paddle hairbrush in her hand, its handle in
   * her fist and its round head past her fingertips, `reach` m along her fingers from her hand's
   * middle, so she sees it over the coat: the head's `back` (palette colour)
   * `length` m along her fingers, `width` m across and `depth` m thick, with `bristles` (palette
   * colour) `bristle` m long on the side that touches. Its head's bristles are what touch the coat,
   * where her finger aims. The tray, its thought bubble and its card draw it the same colours.
   * While it's tangled, wisps of hair flick out from under the brush (`toward` m off the coat,
   * behind the brush and her hand, `edge` m past its head's far edge from her hand, flying on that
   * way fanned up to `fly.fan` radians either side and tipped `fly.out` out from the coat), in the colour
   * of the part it's on (see `tuftColour`):
   * `tufts.count` every `tufts.everyS` of brushing, each `size` m long, `wisp.strands` strands
   * `wisp.thick` of that across at the root (tapering), fanned `wisp.fan` radians apart and
   * curling `wisp.curl` of it to the side, `shade` darker than their colour (a share), tumbling `spread` m out and `fall` m down over
   * `seconds`. Once it's smooth, its sparkles (its sparkle colour) fly off
   * instead: `sparkles.count` every `sparkles.everyS` of brushing, `size` m across, flying
   * `rise` m up over `seconds`. Brushed to full, a shimmer of them sweeps through it, head to tail:
   * `shimmer.count` (`size` times as big) at the tip of its nose, then its forehead (where they are
   * as drawn: its head's turned to her), then each point of its `path` down its neck (along it and
   * up, m in its own frame), one after the other over `shimmer.seconds`.
   */
  brush: z.object({
    length: positive,
    width: positive,
    depth: positive,
    bristle: positive,
    reach: positive,
    back: paletteKey,
    bristles: paletteKey,
    tufts: z.object({
      count: z.int().min(1),
      size: positive,
      wisp: z.object({
        strands: z.int().min(1),
        thick: positive,
        fan: z.number().min(0),
        curl: z.number().min(0),
      }),
      shade: z.number().min(0).lt(1),
      fall: positive,
      spread: z.number().min(0),
      toward: z.number().min(0),
      edge: z.number(),
      fly: z.object({ fan: z.number().min(0), out: z.number().min(0) }),
      seconds: positive,
      everyS: positive,
    }),
    sparkles: z.object({
      count: z.int().min(1),
      size: positive,
      rise: positive,
      seconds: positive,
      everyS: positive,
    }),
    shimmer: z.object({
      seconds: positive,
      count: z.int().min(1),
      size: positive,
      path: z.array(vec2).min(1),
    }),
  }),
  /**
   * The unicorn's live portrait in the corner tab: a camera with a `fov` (degrees) mounted on its
   * body, `from` away (m, in its body's frame: x to its side, y up, z ahead) from the middle of its
   * face in its resting pose (`below` of the way from its forehead to its muzzle), looking at its
   * face, over its frame's `window` colour. It eases after its face (most of the way in `followS`), and
   * rides `ride` of the way with it when its head moves, so its head moves in the frame. With an
   * `aim` (m, in its body's frame), it looks that far from its face instead (to take in its body).
   */
  portrait: portraitSchema,
  /**
   * Hay in the manger: the heap stands `heap.over` m above the walls when full, its top lumpy by
   * `heap.lumps` m. A forkful landing kicks it into a squash (`bounce.kick`, in shares of its
   * height a second) that springs back past where it was and settles (`stiffness`, `damping`),
   * spreading `spread` as wide as it squashes. Loose strands puff out where a forkful lands and
   * where she scoops one (`puffs`, colour `straw`). A forkful is `forkful.size` m across (its
   * footprint, which goes in the manger by `hay.catch`) and falls at `forkful.fall` m/s². While
   * she carries one, a soft round shadow that size (`shadow` as dark as the others are
   * `blobShadow.opacity`) shows where it would land, on the grass and on the manger's top, and
   * while it'd go in (with room in the manger) its rim glows (the shared `glow`).
   */
  hay: z.object({
    heap: z.object({ over: z.number().min(0), lumps: z.number().min(0) }),
    bounce: z.object({ kick: positive, stiffness: positive, damping: positive, spread: share }),
    puffs: z.object({
      count: z.int().min(1),
      size: positive,
      rise: positive,
      seconds: positive,
      colour: paletteKey,
    }),
    forkful: z.object({ size: positive, fall: positive }),
    shadow: share,
  }),
  /**
   * The apple tree's looks: its apples `apple` m across. Each harvest they `grow` at fresh random
   * places on the front of its canopy (seeded by the harvest, so it replays): up to `across`
   * radians either side of its front and `up` radians above (or below) its middle, each `sink` of
   * its radius in the leaves (so it hangs on them), at least `apart` m between apples, the most
   * spread out of `tries` picks for each. Growing, they `ripen` from `size` of their size and
   * `saturation` of their colour's saturation to full. Bare and thirsty, a water drop (`thirsty`:
   * `size` m, `colour`) floats `above` m clear of its canopy, bobbing `bob` m `hz` times a second. A
   * picked apple flies off to the next place in its colour's crates out on the lawn
   * (`ranch.appleCrates`): over `fly.s`, its arc's top `fly.arc` of the way it goes above the line
   * there, and a bounce as it lands. Its soil darkens as it's watered. A tap within
   * `tapPx` (CSS px) of a ripe apple picks it: a big target for small fingers (picking isn't
   * aiming).
   */
  tree: z.object({
    tapPx: positive,
    apple: positive,
    grow: z.object({
      across: positive,
      up: z.tuple([z.number(), z.number()]),
      sink: share,
      apart: positive,
      tries: z.int().min(1),
    }),
    ripen: z.object({ size: share, saturation: share }),
    thirsty: z.object({
      size: positive,
      above: z.number().min(0),
      bob: z.number().min(0),
      hz: positive,
      colour: paletteKey,
    }),
    fly: z.object({ s: positive, arc: z.number().min(0) }),
    /**
     * Shaking it: her finger's travel across the screen (in shares of its shorter side) pushes its
     * crown over by `push` radians a second for each share, and a good shake kicks it `kick` more;
     * it sways back on a damped spring (`stiffness`, `damping`, like the hay heap's bounce), never
     * more than `most` radians over.
     */
    sway: z.object({
      push: positive,
      kick: z.number().min(0),
      stiffness: positive,
      damping: positive,
      most: positive,
    }),
    /**
     * An apple shaken loose falls to the grass (at `fall` m/s²) and bounces `bounces` times, each
     * time going back up at `bounce` of the speed it landed at, then flies off to its crates as a
     * picked one does (`fly`), from where it lies.
     */
    knock: z.object({
      fall: positive,
      bounce: share,
      bounces: z.int().min(0),
    }),
  }),
  /**
   * A seed plot as she plants it (see core/farm and core/hole), in its own frame (m: x across, y
   * up, z toward the path). Its `soil` is one grid of `segments` squares a side over the bed (see
   * view/soil), its top `top` above the grass, with crumbs `tilth` m high, dug dirt `lumps` lumpy
   * (0 smooth to 1), tilled `ridges` m high (one per furrow) that smooth out round the work, darker
   * down in the hole by up to `dark`, drawn catching up with the rules at `ease` a second, in its
   * `colours` (`dry` its top, `ridge` the ridges' tops, `dug` fresh dirt, `wet` watered). The
   * `hole`, `radius` across and `depth` deep dug all the way, starts `from` of its radius; its dirt
   * lies round the rim in `heaps` up to `height` m high, `width` of the hole's radius across. Its
   * `clods` (at most `most` at once, each `size` m across, from smallest to biggest): `count` fly
   * off the blade onto the heaps for every `every` of the hole dug, arcing `lift` m up and landing
   * after `flightS` s (shortest to longest), lying `restS` s before they fade; `pushCount` tumble in
   * ahead of her hand for every `pushEvery` of a heap pushed. The `seed` she drops in is `size` m
   * long, in its apple's colour; covered, a little `mound` (`radius`, `height`) rising over `riseS`.
   * While she has a seed and a plot is bare, a picture of a seed (`marker`) floats `above` m over
   * it, `size` m across, bobbing `bob` m `hz` times a second; a tap anywhere on the plot's square,
   * `pad` m past it or on that picture picks the plot. Growing: a `sprout` (a stem `height` m
   * tall with two leaves `leaf` m long, in `colour`), a `sapling` (a trunk `height` m tall under a
   * leafy puff `puff` m across) and then the tree, its crown growing from `tree.from` of its size to
   * full. Her `shovel`, in her fist as the brush is: a `blade` (width, length) past her fingertips
   * on a `handle` m long and `grip` m thick (its radius; the collar and knob are sized from it), in
   * its `colours`; its tip lands where things land (`settings.aim`), `bite` m into the
   * soil while she drags it. It points on from her `shoulder` (m in the camera's frame: right, up,
   * back), seen from above, tipped down `pitchDeg` (resting, digging), her sleeve leaving her
   * wrist tipped `sleeveTilt` back up toward her shoulder.
   */
  plot: z.object({
    soil: z.object({
      segments: z.int().min(8).max(160),
      top: positive,
      tilth: z.number().min(0),
      lumps: share,
      ridges: z.number().min(0),
      dark: share,
      ease: positive,
      colours: z.object({
        dry: paletteKey,
        ridge: paletteKey,
        dug: paletteKey,
        wet: paletteKey,
      }),
    }),
    hole: z.object({ radius: positive, depth: positive, from: share }),
    heaps: z.object({ height: positive, width: positive }),
    clods: z.object({
      most: z.int().min(1),
      every: positive,
      count: z.int().min(1),
      size: z.tuple([positive, positive]),
      lift: positive,
      flightS: z.tuple([positive, positive]),
      restS: positive,
      pushEvery: positive,
      pushCount: z.int().min(1),
    }),
    seed: z.object({ size: positive }),
    mound: z.object({ radius: positive, height: positive, riseS: positive }),
    pad: z.number().min(0),
    marker: z.object({
      size: positive,
      above: positive,
      bob: z.number().min(0),
      hz: positive,
    }),
    sprout: z.object({ height: positive, leaf: positive, colour: paletteKey }),
    sapling: z.object({ height: positive, puff: positive }),
    tree: z.object({ from: share }),
    shovel: z.object({
      blade: z.tuple([positive, positive]),
      handle: positive,
      grip: positive,
      colours: z.object({ blade: paletteKey, handle: paletteKey }),
      bite: positive,
      pitchDeg: z.tuple([z.number().min(0).max(60), z.number().min(0).max(60)]),
      shoulder: vec3,
      sleeveTilt: z.number().min(0),
    }),
  }),
  /**
   * An aiming target's "yes, it'll go in" glow (the manger's and the trough's rims): a `colour`
   * band `width` m wide and `opacity` see-through, unlit so it reads as a glow, pulsing `hz` times
   * a second. A yes, never a no: there's no red for a miss.
   */
  glow: z.object({ colour: paletteKey, opacity: share, width: positive, hz: positive }),
  /**
   * The hose's water: `drops` droplets `size` across, flowing `speed` (shares of the stream a
   * second) in an arc `arc` m high to where it lands, which splashes a burst every `splashS`. The
   * hose up to her hand droops `droop` m below a straight line.
   */
  stream: z.object({
    droop: z.number().min(0),
    drops: z.int().min(2),
    size: positive,
    speed: positive,
    arc: z.number().min(0),
    colour: paletteKey,
    splashS: positive,
  }),
  splash: z.object({
    count: z.int().min(1),
    size: positive,
    rise: positive,
    seconds: positive,
    colour: paletteKey,
  }),
  /**
   * Sparkles from where she strokes a unicorn that's full of love (it still enjoys it, but gives no
   * hearts): a burst every `everyS` of stroking, like the hearts otherwise.
   */
  sparkles: z.object({
    count: z.int().min(1),
    size: positive,
    rise: positive,
    seconds: positive,
    everyS: positive,
  }),
  /**
   * An apple carried from the tray in the care view: `apple` m across, with a `stem` and a `leaf`
   * (palette names). It rides where things land (`settings.aim`: a share of the screen's height
   * above her fingertip, so it feels the same on every phone; it rises there over the first
   * `riseShare` of that distance she drags, so it starts under her finger where she picked it), so
   * her finger never hides it or the mouth. Fed, it goes the last of the way into its mouth over `gulpS`, and hearts pop there:
   * `hearts.count` for each heart it gave, so the favourite's three show as more.
   */
  treat: z.object({
    apple: positive,
    stem: paletteKey,
    leaf: paletteKey,
    riseShare: positive,
    gulpS: positive,
  }),
  /**
   * The care view's tool tray along the bottom: big round buttons `button` CSS px across, `gap`
   * apart and `edge` from the screen's edges, clear of the ✓ (`clear` px kept free at the right):
   * her hand, and (once she has apples) the basket. The tool in use grows `held` as big and glows
   * (`colours.glow`). A tap on the basket slides her hand away and opens a row of the apple colours
   * she has, `row.chip` px across (smaller, down to `row.least`, if they don't all fit), each with
   * its count, centred along the bottom, over `row.slideS`; a tap on the basket again closes it and
   * brings her hand back. A tap on an apple lifts it `row.liftPx` with a bounce over `row.bounceS`
   * (drag me!), never feeding; dragged more than `dragPx`, it comes out of the row on her finger.
   */
  tray: z.object({
    button: positive,
    gap: z.number().min(0),
    edge: z.number().min(0),
    clear: z.number().min(0),
    held: z.number().min(1),
    dragPx: positive,
    row: z.object({
      chip: positive,
      least: positive,
      gap: z.number().min(0),
      slideS: positive,
      liftPx: z.number().min(0),
      bounceS: positive,
    }),
    colours: z.object({
      face: paletteKey,
      ring: paletteKey,
      glow: paletteKey,
      count: paletteKey,
      basket: paletteKey,
      weave: paletteKey,
    }),
  }),
});

/** How a character walks: its speed (m/s) and how wide it is (m), for walking round things. */
const walkerSchema = z.object({ speed: positive, radius: positive });
/** An area of the world: a round patch of ground, its middle and its radius (m). */
const areaSchema = z.object({ at: vec2, radius: positive });

/**
 * Walking (the rules; the view only draws it). Lara walks where she's sent: to a spot (where she
 * stands to use it: this far in front of it) or to a patch of grass, never off the ground: the
 * `areas` (the ranch and the orchard, each a round patch `radius` m across from its middle `at`)
 * and the `lane` between them. Buildings, the trough, the bin and the field are in the way, so
 * she slides round them. The unicorn wanders between its own points, resting at each for a while
 * (seconds, a seeded random time between the two). Anyone this close to where they're going has
 * arrived.
 */
export const walkSchema = z.object({
  hero: walkerSchema,
  unicorn: walkerSchema.extend({ rest: z.tuple([z.number().min(0), z.number().min(0)]) }),
  arrive: positive,
  standGap: positive,
  /**
   * Held up by her unicorns for `heldS`, she walks through them until she gets where she's going
   * (or a tap sends her somewhere else); then they're solid again (Brandon, Dec 11: following
   * them home down the lane she got stuck, her head shaking; and the first fix, which counted
   * only frames with little headway and took time off for the rest, never added up as she
   * shuffled back and forth in real play). One within `touch` m of her starts the clock; fresh
   * ground toward her goal (nearer it than she's yet been) pays it back, a second for every
   * `headway` of a second's walk. One she's already `deep` m inside (it walked into her, or she
   * stopped in it) she walks out of, never pushed out. Only unicorns: everything else stays
   * solid; and only on a walk to a place, not up to a unicorn to care for it. Held up, she faces where she's going, not each way she's pushed.
   */
  ghost: z.object({
    heldS: positive,
    headway: z.number().positive().max(1),
    touch: positive,
    deep: positive,
  }),
  /**
   * Finding her way round what's in the way (Dec 11: she was trapped in the notch between the
   * school and the hay pile, and between the boulder and the field fence, sliding along one thing
   * into the other and back): the shortest way round, turning only at corners grown by her
   * radius and `margin` m more. A goal where she doesn't fit moves to the nearest place she does,
   * looked for in rings `step` m apart, out to `within` m.
   */
  route: z.object({ margin: positive, step: positive, within: positive }),
  areas: z.object({ ranch: areaSchema, orchard: areaSchema }),
  /**
   * The lane from the ranch to the orchard: a path through these `points`, from the ranch's side of
   * the grove to just inside the orchard, `width` m wide. Going from one area to the other, she
   * follows it (passing each point within `pass` m before heading for the next). A tap on the
   * grove sends her to its last point, in the orchard; a tap on the sign, to its first, home.
   */
  lane: z.object({ points: z.array(vec2).min(2), width: positive, pass: positive }),
  /** Where the unicorn likes to wander (x, z): by the trough, the bin, the field gate, the yard. */
  wander: z.array(vec2).min(2),
  /** The seed for the ranch's random choices, so a run replays the same way. */
  seed: z.string().min(1),
});

/**
 * Caring for the unicorns. A tap on one walks Lara to its side and into the care view. There, every
 * `everyS` seconds of stroking it (her hand moving on it; a finger that stopped more than `gapS`
 * ago isn't stroking) gives `hearts`. After `fill` lots it's full of love for `fullS` seconds:
 * stroking still pleases it, but gives no hearts (so rubbing the screen all day isn't the way to
 * play). It stays put while she's with it, and `restS` more once she leaves.
 */
export const careSchema = z.object({
  pet: z.object({
    hearts: z.int().min(1),
    everyS: positive,
    gapS: positive,
    fill: z.int().min(1),
    fullS: positive,
    restS: positive,
  }),
  /**
   * Where Lara stands to care for a unicorn, in its own frame (m): `side` out from its middle on its
   * left or right, `forward` toward its head, so she's at its shoulder; she faces the point on its
   * middle `neck` in front of its middle. Within `near` of a spot she's there. Of the spots she
   * fits in (not in a building, the trough or past the ranch's edge), she takes the nearer.
   */
  spots: z.object({
    side: positive,
    forward: z.number(),
    neck: z.number(),
    near: positive,
  }),
  /**
   * The unicorn's body on the ground, which she walks round rather than through: a rectangle in its
   * own frame, `half` its width and length (m), its middle `forward` of the unicorn's.
   */
  body: z.object({ half: vec2, forward: z.number() }),
  /**
   * When neither side is free, the unicorn comes to her: it steps out this far (m) into the open,
   * this many times its usual pace, with a happy toss of its head, only somewhere it can walk
   * straight to. Held up on the way for more than `heldS` (another unicorn wandered into its
   * way), it stops where it is and she comes to it there.
   */
  come: z.object({ distance: positive, pace: positive, heldS: positive }),
  /**
   * A side of a unicorn is free only if she can get there: she's walked there in the rules first,
   * as she'd walk, `stepS` at a time, for at most `withinS` seconds of walking.
   */
  reach: z.object({ stepS: positive, withinS: positive }),
});

/**
 * Water. A new game starts with the trough `start.level` full (0 to 1) and the unicorn
 * `start.thirst` thirsty, so she finds out what the trough is for straight away.
 *
 * At the trough, Lara turns the valve: anticlockwise opens it, clockwise closes it (as real taps
 * do), `valve.turns` full turns from shut to all the way open, with a stop at each end. Water runs
 * from the hose while it's open, and lands where she aims;
 * landing in the trough (inside its walls, less `inside` m) it rises by `fillPerS` a second at full
 * flow. Leaving, she closes the valve.
 *
 * Unicorns get thirsty by `thirst.perS` a second; past `thirst.thirsty` they droop a little and
 * walk round to the trough's back (`drink.gap` m out from it): they drink `drink.perS` of thirst a
 * second, using `drink.troughPerThirst` of the trough for each whole thirst, till they've no thirst
 * left (with the trough dry, they wait there for more), then give `drink.hearts`. They're not
 * thirsty again till they're back past `thirst.thirsty`, so they don't hang round the trough. Tapped
 * away part way, a good drink so far (at least `drink.worth` of thirst) still gives the hearts.
 * Nothing worse ever happens to a thirsty unicorn.
 */
/**
 * Hay, the everyday food: the manger starts `start.level` full and the first unicorn
 * `start.hunger` hungry. Each forkful she drops in fills it `forkful`. It goes in once `catch` of
 * its footprint (a square `scene.hay.forkful.size` across, under it) is over the manger's top,
 * inside its rim, and lands on the hay with all of it at least `inside` m in from the manger's
 * outside edges (moved in from where she let go, if it has to be). Hunger builds `hunger.perS` a second; at `hunger.hungry` it goes to
 * eat (or waits by an empty manger), standing `eat.gap` m behind it, eating `eat.perS` of hunger a
 * second (each takes `mangerPerHunger` of the manger) till it's full. A meal of `worth` or more
 * gives `hearts`.
 */
export const haySchema = z.object({
  start: z.object({ level: share, hunger: share }),
  forkful: positive,
  inside: z.number().min(0),
  catch: z.number().gt(0).max(1),
  hunger: z.object({ perS: positive, hungry: share }),
  eat: z.object({
    gap: z.number().min(0),
    /**
     * Its second eating spot (the first is at its far end from the pile): behind it, at the pile's
     * end, `back.along` m along it from its middle, `back.gap` m out from its back. Behind it is a
     * narrow way between it and the stable, open only at its far end from the pile: anyone going in
     * or coming out passes `back.way` first (in its frame, m).
     */
    back: z.object({ along: z.number(), gap: z.number().min(0), way: vec2 }),
    perS: positive,
    mangerPerHunger: positive,
    worth: share,
    hearts: z.int().min(0),
  }),
});

/**
 * Treats: apples she feeds by hand in the care view, dragged to its mouth. Let go with the apple
 * within `mouth` m of its muzzle's tip and it eats it (anywhere else, it stays in her hand). Each
 * apple fed leaves her basket, gives `hearts.favourite` hearts if it's the unicorn's favourite
 * colour (and a happy wiggle) or `hearts.other` if not, and fills `food` of a full belly: a small
 * boost (hay is the way to fill it), so a whole harvest can't fill it on its own. One treat at a
 * time: for `cooldownS` of play after one, that unicorn has just had a treat, and politely declines
 * another (the apple stays in her hand, not used up, and no hearts).
 */
export const treatsSchema = z.object({
  hearts: z.object({ favourite: z.int().min(1), other: z.int().min(0) }),
  food: share,
  mouth: positive,
  cooldownS: z.number().min(0),
});

/**
 * The apple tree: a new game starts with `start.apples` ripe on it and its roots `start.water`
 * watered. Picked bare, it needs watering: the hose on its roots waters it `fillPerS` a second
 * (all the way open). Watered, it grows for `growS` of play, its apples swelling and colouring,
 * into a harvest of `harvest` ripe apples to pick.
 */
export const orchardSchema = z.object({
  start: z.object({ apples: z.int().min(0), water: share }),
  fillPerS: positive,
  growS: positive,
  harvest: z.int().min(1),
  /**
   * A good shake (each knocks one ripe apple loose): her finger swiping across the screen turns
   * back after going at least `travel` one way, at `speed` or faster (travel in shares of the
   * screen's shorter side, so it feels the same on every phone; speed in those a second). A
   * wobble under `wobble` isn't a turn; a finger still for `gapS` starts over.
   */
  shake: z.object({
    travel: positive,
    speed: positive,
    wobble: positive,
    gapS: positive,
  }),
});

/**
 * Planting (see core/farm): the seeds she can plant (`seeds`, names in the apples: one tree of each,
 * each growing apples of its colour) in the orchard's bare plots. With the shovel in her hand, its
 * blade dragged toward her through the soil within `dig.reach` m of the hole's middle digs
 * `dig.perMetre` of the hole a metre (see core/hole); then she drops the seed in, and her hand
 * pushes the dug dirt back in: it lies round the rim in `cover.sectors` heaps, a stroke inward
 * (the part of it within `cover.reach` m of the middle) pushes `cover.pushPerMetre` heaps a metre
 * of the one it's over (and `cover.spread` of that from each beside it), covered once `cover.need` of it is in.
 * Its soil is watered by the hose landing within `roots` m of the plot's middle, `fillPerS` a second
 * all the way open. Watered, it grows for `growS` of play through its `stages` (sprout, sapling and
 * tree, each from that share of `growS` on), and is a grown tree, its first harvest growing as the
 * red tree's do.
 */
export const plantingSchema = z.object({
  seeds: z.array(name).min(1),
  dig: z.object({ perMetre: positive, reach: positive }),
  cover: z.object({
    sectors: z.int().min(3),
    pushPerMetre: positive,
    spread: share,
    need: share,
    reach: positive,
  }),
  fillPerS: positive,
  roots: positive,
  growS: positive,
  stages: z.array(z.object({ name: z.enum(['sprout', 'sapling', 'tree']), from: share })).length(3),
});

/**
 * Attention: it wants petting. A new game starts it `start.loneliness` lonely (0 to 1). Loneliness
 * builds `loneliness.perS` a second, except while she's caring for it or it's full of love; at
 * `loneliness.lonely` it wants her, and walks over to stand `near` m from her (middle to middle),
 * facing her; if she goes more than `far` m off, it follows. Each heart she strokes into it fills
 * an equal share of what's missing, so it stops being lonely the moment it's full of love.
 */
export const attentionSchema = z.object({
  start: z.object({ loneliness: share }),
  loneliness: z.object({ perS: positive, lonely: share }),
  near: positive,
  far: positive,
});

/**
 * Brushing: being brushed is a need too (Brandon, Dec 8: "add it as another need so it's less
 * empty"), the slowest and least urgent. A new game starts it `start.tangles` tangled (0 to 1).
 * Tangles build `tangles.perS` a second (not while she's with it), and at `tangles.messy` it wants
 * brushing: its bubble and card show it and it asks, but it never droops, walks anywhere or follows
 * her for it. In the care view, with the brush, she brushes it anywhere on it; what she sees is
 * what counts, so only strokes on the unicorn as drawn. It's timed as petting is (`care.pet`,
 * Brandon, Dec 13): a heart every `pet.everyS` her brush moves on it, and from `tangles.messy` to
 * smooth in `pet.fill` of them; once it's smooth, none.
 */
export const brushSchema = z.object({
  start: z.object({ tangles: share }),
  tangles: z.object({ perS: positive, messy: positive.max(1) }),
});

export const waterSchema = z.object({
  start: z.object({ level: share, thirst: share }),
  valve: z.object({ turns: positive }),
  fillPerS: positive,
  inside: z.number().min(0),
  thirst: z.object({ perS: positive, thirsty: share }),
  drink: z.object({
    gap: z.number().min(0),
    /** Its two drinking spots, side by side behind it: this far (m) each way along it from its middle. */
    spread: z.number().min(0),
    perS: positive,
    troughPerThirst: positive,
    worth: share,
    hearts: z.int().min(0),
  }),
});

/**
 * The school's subjects, each with its own ladder and its own step on it (saved per subject): story
 * sums, and words (first sounds, reading, spelling). Which come, in what turn, is `school.turns`.
 */
export const subjects = ['maths', 'words'] as const;
export type Subject = (typeof subjects)[number];

/**
 * The kinds of word question: first sounds (which picture starts with this sound?), reading (which
 * picture is this word?) and spelling (drag letter tiles into place under a picture).
 */
export const wordKinds = ['sound', 'read', 'spell'] as const;
export type WordKind = (typeof wordKinds)[number];

/**
 * The word pictures drawn in code (src/view/wordArt.ts), stand-ins where no emoji reads clearly,
 * till Brandon's felt-style art lands.
 */
export const drawnPictures = ['rug', 'wig', 'bun', 'mug'] as const;
export type DrawnPicture = (typeof drawnPictures)[number];

/**
 * Who says a line: Dad (the narrator: Lara's name in her dad's voice is part of the gift), the owl
 * (the school's teacher), or a unicorn (its happy sounds). Brandon records them all, and the voice
 * changer makes the characters.
 */
export const speakers = ['narrator', 'owl', 'unicorn'] as const;
export type Speaker = (typeof speakers)[number];

/**
 * The game moments a line can play on (src/core/voice.ts says exactly when each happens):
 * - petHeart: a stroke gives the unicorn she's caring for a heart
 * - treat: she feeds the unicorn she's caring for an apple from her hand
 * - fullOfLove: a unicorn becomes full of love
 * - unicornDrinks / unicornEats: a unicorn starts drinking from the trough / eating from the manger
 * - jobDone: the close-up job she's doing is done, the ✓ starting to pulse (`jobDone`'s rule)
 * - orchard: Lara gets to the orchard, at the end of the lane
 * - joins: a wild unicorn she's befriended lands in the yard, one of hers now
 * - wildArrives: a wild unicorn arrives at the fence, and its introduction begins
 * - prize: a sticker book row's prize is out of its box (`stickers.unbox.sayAfterS` after she
 *   pulled its ribbon loose, or as she shuts it if that's sooner): Dad names it
 * - levelUp: one of her unicorns goes up a level, its celebration beginning
 * - offer: a level-up's celebration is over, and its reward is offered (✓ keep, ✗ put back)
 * - nameAsk / name: the naming card has come up (said as soon as there's sound) / she taps a name
 *   on it (each name's own line, `naming.names`). The card says these straight away, cutting off
 *   any line still speaking, never waiting their turn.
 * - restAsk: the "who goes to rest?" card has come up (`rest.ask`), said straight away too.
 * - grownUp: a foal's grown up, the "All grown up!" card coming up (`foals.growth.line`).
 * - rainbow: the rain's cleared and the rainbow's coming out (`weather.rainbow.line`).
 * - photoName: a family photo opened big says the names under it, one after another, or she taps
 *   one: for a unicorn that came with its name (`photos.names`; the ones she named say `name`'s).
 * - weddingAsk / wedding: the wedding's picker has come up (Dad asks who's getting married) / the
 *   owl's lines through a wedding (`wedding.lines`), each said straight away as its part starts.
 * And the owl's lesson (`lessonTriggers`), in its script's order: lessonHello (she's sat down in
 * class), sumHave (the first apples of a story sum come), sumMore (more come, in an adding sum),
 * sumHungry (her unicorn's hungry, in a take-away), sumMunch (it eats them: said by her unicorn),
 * askAdd / askTake (the owl asks how many), sumRight (she tapped the right number); in a words
 * lesson askSound / askRead / askSpell (the owl asks which picture starts with a sound, which picture
 * a word is, or to spell a word) and wordRight (she's got it right); tryAgain (a wrong number,
 * picture or tile), goldStar (the lesson's gold star), tapStar (she hasn't tapped her star yet: the
 * owl nudges her, once), anotherAsk (the owl asks if she'd like another lesson, once her sticker book's
 * shut) and lessonBye (she's going out of the door). And letterSound: she touches a spelling tile,
 * and its letter's sound is said straight away (as a name she taps).
 * And a unicorn asking for what it needs (`askTriggers`), said by that unicorn. And opening: Dad's
 * lines through the opening, first game only (`opening.lines`), each said straight away as its step
 * comes (src/core/opening.ts).
 */
export const voiceTriggers = [
  'rainbow',
  'levelUp',
  'offer',
  'petHeart',
  'treat',
  'fullOfLove',
  'unicornDrinks',
  'unicornEats',
  'jobDone',
  'orchard',
  'joins',
  'wildArrives',
  'cropReady',
  'prize',
  'lessonHello',
  'sumHave',
  'sumMore',
  'sumHungry',
  'sumMunch',
  'askAdd',
  'askTake',
  'askSound',
  'askRead',
  'askSpell',
  'sumRight',
  'wordRight',
  'tryAgain',
  'goldStar',
  'tapStar',
  'anotherAsk',
  'lessonBye',
  'letterSound',
  'nameAsk',
  'name',
  'restAsk',
  'weddingAsk',
  'wedding',
  'grownUp',
  'photoName',
  'thirsty',
  'hungry',
  'lonely',
  'messy',
  'wantsApple',
  'opening',
  'guide',
] as const;
export type VoiceTrigger = (typeof voiceTriggers)[number];

/**
 * The moments a unicorn asks for what it needs, in its own voice: it's thirsty, hungry, lonely or
 * messy (wants brushing; one of her unicorns), or it wants its favourite apple (a wild one at the fence). It asks as the
 * need starts, and now and then while it lasts (`voice.asking`). A new need is one more here, its
 * lines, and the one rule line in src/core/voice.ts that says which need asks with which.
 */
export const askTriggers = [
  'thirsty',
  'hungry',
  'lonely',
  'messy',
  'wantsApple',
] as const satisfies readonly VoiceTrigger[];
export type AskTrigger = (typeof askTriggers)[number];

/**
 * The owl's lesson, said in its script's order as the lesson goes (src/core/lesson.ts): never held
 * back by the gap between lines (a scripted line always plays, cutting off whatever's playing), and
 * all by the owl but `sumMunch`, which her unicorn in class says. A sum's lines can fill in `{n}`,
 * the number of apples that line is about (`one` is the line's words for just one apple); a words
 * lesson's, `{word}` (the word it's about) or `{sound}` (a letter's sound: `school.words.sounds`).
 */
export const lessonTriggers = [
  'lessonHello',
  'sumHave',
  'sumMore',
  'sumHungry',
  'sumMunch',
  'askAdd',
  'askTake',
  'askSound',
  'askRead',
  'askSpell',
  'sumRight',
  'wordRight',
  'tryAgain',
  'goldStar',
  'tapStar',
  'anotherAsk',
  'lessonBye',
] as const satisfies readonly VoiceTrigger[];
export type LessonTrigger = (typeof lessonTriggers)[number];

/**
 * A speaker's placeholder, for a line with no recording yet: a short soft run of `notes` (Hz) in a
 * `wave`, one every `noteS`, each swelling in over `attackS`, sliding to `bend` times its pitch
 * over its first `noteS` and fading away over `ringS`, at `volume` (0 to 1).
 */
const placeholderSchema = z.object({
  wave: z.enum(['sine', 'triangle']),
  notes: z.array(positive).min(1),
  noteS: positive,
  attackS: positive,
  ringS: positive,
  bend: positive,
  volume: share,
});

/**
 * How a speaker sounds as the browser's own text-to-speech, the stand-in that says a line's words
 * till its recording lands: its `pitch` (0 to 2, 1 is the voice's own), `rate` (1 is normal
 * speed), `volume` (0 to 1), and the `voices` it would rather use, by name (matched, ignoring case,
 * within the names `speechSynthesis.getVoices()` gives; the first that's there wins). With none
 * of them on the device, it's the device's default voice. Voices differ by device and browser.
 */
const speechVoiceSchema = z.object({
  pitch: z.number().min(0).max(2),
  rate: z.number().min(0.1).max(10),
  volume: share,
  voices: z.array(z.string().trim().min(1)).default([]),
});

/**
 * One unicorn's own voice: the unicorn speaker's, with any of these changed (so each sounds like
 * itself; recordings of each come later).
 */
const unicornVoiceSchema = z.object({
  pitch: z.number().min(0).max(2).optional(),
  rate: z.number().min(0.1).max(10).optional(),
  volume: share.optional(),
  voices: z.array(z.string().trim().min(1)).optional(),
});

/**
 * Text-to-speech for lines with no recording yet (`enabled` false: the placeholder chimes
 * instead), in voices whose language starts with `lang` (a language code such as "en"), each
 * speaker in its own, and each unicorn in the herd in its own (`unicorns`, by name: its line
 * changes the unicorn speaker's voice). A spoken line counts as over after `longestS` (s) if the
 * browser never says it's done.
 */
const speechSchema = z.object({
  enabled: z.boolean(),
  lang: z.string().regex(/^[a-z]{2,3}$/, 'a language code, like "en"'),
  longestS: positive,
  speakers: z.record(z.enum(speakers), speechVoiceSchema),
  unicorns: z.record(z.string(), unicornVoiceSchema),
});

/**
 * One voice line: its `id` (also its recording's file name, so lower case, digits and dashes), who
 * says it, its `words` (what Brandon reads when recording, and the caption), the moment it plays
 * `on`, and how long (s of play) before it can play again (so petting doesn't chatter). `{name}`
 * in the words is the hero's name, filled in as it's said, and only ever first or last, set off by
 * a comma ("{name}, I'm thirsty!"), so a recorded name can be spliced on. A line that `likes` an
 * treat (an apple's colour, a crop) is said only by a unicorn whose favourite it is ("Do you have a red apple?"), and one
 * `about` a unicorn (a name in the herd) only of that one ("Look! It's Midnight!"). A story sum's
 * line (`lessonTriggers`) may have `{n}` in its words instead, the number of apples it's about, and
 * its words for just one apple in `one` ("You have one apple."); a words lesson's, `{word}` (the
 * word it's about: one recording per word) or `{sound}` (a letter's sound, one per letter). A line
 * for a lesson's moment with a `subject` is said only in that subject's lessons ("Shall we count
 * some apples?" only before sums).
 */
const lineSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lower case, digits and dashes'),
  who: z.enum(speakers),
  words: z.string().trim().min(1),
  one: z.string().trim().min(1).optional(),
  on: z.enum(voiceTriggers),
  cooldownS: z.number().min(0),
  likes: z.string().min(1).optional(),
  about: z.string().min(1).optional(),
  subject: z.enum(subjects).optional(),
  /** A `treat` line said only when what she fed was this treat ("Crunch! Yum, a carrot!"). */
  fed: z.string().min(1).optional(),
  /** A `cropReady` line said only when it's this crop that's ready ("The strawberries are ready!"). */
  crop: z.string().min(1).optional(),
  /**
   * A `prize` line said only for this prize: a kind ('hair': any hair style) or one prize of it
   * ('seed:green', 'crop:carrot'). Put one prize's line above its kind's.
   */
  prize: z
    .string()
    .regex(/^(seed|crop|hair|shirt|umbrella)(:[a-z0-9-]+)?$/, 'a prize kind, or kind:name')
    .optional(),
});

/**
 * How a unicorn asks for what it needs (`askTriggers`): as a need starts, and again every `againS`
 * (s of play) while it lasts (its cooldown: never sooner, even when the need goes and comes back);
 * one thing at a time, nothing more from the same unicorn for `quietS` after it asks; and only
 * where she'd hear it: within `nearM` (m) of her, or on the screen.
 */
const askingSchema = z.object({
  againS: positive,
  quietS: z.number().min(0),
  nearM: positive,
});

/**
 * Where the recordings are: each line's is `public/<dir>/<id>.<ext>`, shipped with the game, and a
 * line with the hero's name is that (said without the name) and the name in its speaker's voice,
 * `public/<dir>/<names>/<speaker>-<name>.<ext>` (the name in lower case, dashes for anything but
 * letters and digits), played `nameGapS` (s) apart. A words lesson's line ending in a word or a
 * letter's sound likewise: the word `<words>/<speaker>-<word>.<ext>`, the sound
 * `<sounds>/<speaker>-<letter>.<ext>`. Only the last `keepDecoded` files said stay
 * decoded (ready to play); the rest are kept as their small files. Each unicorn in `cast` (herd
 * names, not her first) has its own takes of the everyday lines; one without plays her first's,
 * `pitched` to it (see src/data/voice.ts).
 */
const recordingsSchema = z.object({
  dir: z.string().regex(/^[a-z0-9-]+$/, 'one folder: lower case, digits and dashes'),
  names: z.string().regex(/^[a-z0-9-]+$/, 'one folder: lower case, digits and dashes'),
  words: z.string().regex(/^[a-z0-9-]+$/, 'one folder: lower case, digits and dashes'),
  sounds: z.string().regex(/^[a-z0-9-]+$/, 'one folder: lower case, digits and dashes'),
  ext: z.string().regex(/^[a-z0-9]+$/),
  nameGapS: z.number().min(0),
  keepDecoded: z.int().min(1),
  loadAtOnce: z.int().min(1).max(16),
  cast: z.array(name),
  pitched: z.object({
    share: z.number().min(0).max(1),
    min: z.number().min(0.5).max(1),
    max: z.number().min(1).max(2),
    foal: z.number().min(0.5).max(2),
  }),
});

/**
 * The voice: every line the game says, and how. A line with a recorded file plays it (see
 * `recordings`); one without plays a stand-in instead (its words in text-to-speech, `speech`, or
 * with no speech on the device its speaker's placeholder chime), so a line never waits on
 * recording. When moments come together, the line earlier in the list wins; no line starts within
 * `gapS` (s) of the last, so they never talk over each other (one that would is left out, not
 * queued). `cast` names who says each speaker's lines and `moments` says when each moment comes,
 * in words, for the recording list (npm run voice:list).
 */
export const voiceSchema = z.object({
  recordings: recordingsSchema,
  cast: z.record(z.enum(speakers), z.string().trim().min(1)),
  moments: z.record(z.enum(voiceTriggers), z.string().trim().min(1)),
  gapS: z.number().min(0),
  placeholders: z.record(z.enum(speakers), placeholderSchema),
  speech: speechSchema,
  asking: askingSchema,
  lines: z.array(lineSchema).min(1),
});

/**
 * The voice recorder (a tool: npm run voice:record): its local page on `port`; raw takes in `raw`
 * (from the main checkout's root), `takes` a line; who records a unicorn's lines (`firstUnicorn`,
 * the name of her first unicorn's voice); the level that's clipping (`clip`, of full scale), a take
 * too quiet (its loudest under `quietDb`), and the meter's floor (`floorDb`); and how a picked take is made the shipped file (`pick`: trimmed of
 * silence under `trimDb` but `keepS`, evened to `lufs` with peaks under `peakDb`, encoded at `kbps`
 * and `sampleRate`); and the AI voices (`ai`, npm run voice:ai): Kokoro's model and voices in `dir`
 * (from the main checkout's root), its takes in `raw`, the recorder's page on `port` to ship them,
 * each recorder voice's Kokoro `voice`, `speed` and `pitch` (`cast`), and lines said from
 * phonemes, not words (`phonemes`, by file); and lines that are a horse's own sound, not words
 * (`sampled`: a line's id to a cut, `startS` to `endS`, of a CC0 recording `from` the asset packs,
 * at each unicorn's whinny pitch).
 */
export const recorderSchema = z.object({
  port: z.int().min(1024).max(65535),
  raw: z.string().min(1),
  takes: z.int().min(1).max(5),
  firstUnicorn: z.string().trim().min(1),
  clip: z.number().gt(0).max(1),
  quietDb: z.number().max(-6),
  floorDb: z.number().max(-20),
  pick: z.object({
    trimDb: z.number().max(-20),
    keepS: z.number().min(0).max(1),
    lufs: z.number().min(-30).max(-10),
    peakDb: z.number().max(0),
    kbps: z.int().min(32).max(320),
    sampleRate: z.int().min(8000).max(48000),
  }),
  ai: z.object({
    dir: z.string().min(1),
    raw: z.string().min(1),
    model: z.string().min(1),
    voices: z.string().min(1),
    port: z.int().min(1024).max(65535),
    cast: z.record(
      z.string(),
      z.object({
        voice: z.string().regex(/^[ab][fm]_[a-z]+$/),
        speed: z.number().min(0.5).max(2),
        pitch: z.number().min(0.7).max(1.5),
      }),
    ),
    phonemes: z.record(z.string(), z.string().min(1)),
    sampled: z.record(
      z.string(),
      z.object({ from: z.string().min(1), startS: z.number().min(0), endS: z.number().gt(0) }),
    ),
  }),
});

/** The moments of hers that make a sound of their own (see `sounds.on`). */
export const soundMoments = [
  'pick',
  'shake',
  'toss',
  'brush',
  'dig',
  'sow',
  'cover',
  'plantSeed',
  'waterCrop',
  'harvest',
] as const;

/**
 * The game's recorded sounds (src/data/sounds.ts): each in `samples` (its `files`, in
 * public/<dir>/<file>.<ext>, played in turn; at `volume`; its pitch nudged by up to `vary` a
 * time), all under `master`. What plays at each of her moments (`on`), a stroke's every `strokeM`
 * m (brushing, digging, pushing dirt back); the hose's water by what it lands on, and the can's,
 * while they run (`loops`, fading `fadeS`, off once `holdS` passes with none; the trough's water
 * rising in pitch as it fills, `filling`); hooves (`hooves`); and the ranch's `music`.
 */
export const soundsSchema = z.object({
  dir: z.string().regex(/^[a-z0-9-]+$/, 'one folder: lower case, digits and dashes'),
  ext: z.string().regex(/^[a-z0-9]+$/),
  master: share,
  samples: z.record(
    z.string().regex(/^[a-zA-Z]+$/),
    z.object({
      files: z.array(z.string().regex(/^[a-z0-9-]+$/)).min(1),
      volume: share,
      vary: z.number().min(0).max(0.5),
    }),
  ),
  on: z.record(z.enum(soundMoments), z.string().min(1)),
  strokeM: positive,
  brushEveryS: positive,
  loops: z.object({
    hose: z.object({
      grass: z.string().min(1),
      water: z.string().min(1),
      full: z.string().min(1),
      soil: z.string().min(1),
    }),
    filling: z.object({ from: positive, to: positive, curve: positive }),
    overflow: z.string().min(1),
    pour: z.string().min(1),
    start: z.string().min(1),
    fadeS: positive,
    holdS: positive,
  }),
  hooves: z.object({ sample: z.string().min(1), strideM: positive, nearM: positive, foal: share }),
  /**
   * A unicorn's whinny (queue 45): see src/data/sounds.ts. `pitch` has every unicorn in the herd
   * (validated), each its own.
   */
  whinny: z.object({
    sample: z.string().min(1),
    nearM: positive,
    farM: positive,
    againS: positive,
    everyS: z.object({ min: positive, max: positive }),
    apartS: positive,
    waitS: z.number().min(0),
    pitch: z.record(z.string().min(1), z.number().min(0.5).max(2)),
    foal: z.number().min(0.5).max(2),
    toss: z.object({
      liftDeg: z.number().min(0).max(60),
      upS: positive,
      holdS: z.number().min(0),
      downS: positive,
      shakeDeg: z.number().min(0).max(30),
      shakes: z.int().min(0),
    }),
  }),
  music: z.object({
    file: z.string().regex(/^[a-z0-9-]+$/),
    volume: share,
    fadeS: positive,
    duck: share,
    duckS: positive,
  }),
});

/** The kinds of story sum: adding (more apples come) and taking away (her unicorn eats some). */
export const sumKinds = ['add', 'take'] as const;
export type SumKind = (typeof sumKinds)[number];

/**
/**
 * Going in and out of a building by its door (the stable's barn doors, the schoolhouse's door:
 * Brandon, Dec 9, "the door opening and fade we reuse"). At the door it swings in over `swingS`
 * (each leaf `openRad` round on its hinge) with a creak (`sounds.open`), she steps `stepM` in
 * over `stepS` (from where she stands at the door into its dark doorway), and through a quick fade
 * (`fadeS` out and `fadeS` back in) the camera's inside. Going out, it fades back to the ranch, she
 * steps back out from the fade's darkest, and the door swings shut behind her (`sounds.shut`,
 * then `sounds.bump` as it meets its frame).
 */
export const doorSchema = z.object({
  fadeS: positive,
  swingS: positive,
  openRad: z
    .number()
    .min(0.2)
    .max(Math.PI * 0.75),
  stepM: positive,
  stepS: positive,
  sounds: z.object({ open: creakSchema, shut: creakSchema, bump: creakSchema }),
});

/**
 * One step of the maths ladder: story sums of these `kinds` (one picked at random each time, from
 * the seeded random numbers), never more than `most` apples on the desk at once (an adding sum's
 * total, a take-away's apples to start with).
 */
const mathsRungSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lower case, digits and dashes'),
  kinds: z.array(z.enum(sumKinds)).min(1),
  most: z.int().min(2),
});

/**
 * The maths: its `ladder`, easiest first, and the rung a new pupil `start`s on. Every sum starts with at least `fewest` apples and adds
 * or takes at least `fewest`, and a take-away leaves at least `fewestLeft`. She answers by tapping
 * one of `choices` big number buttons, in order, the others never more than `near` from the
 * answer, never below 0 or above `highest`, and never the same twice.
 */
const mathsSchema = z.object({
  ladder: z.array(mathsRungSchema).min(1),
  start: z.int().min(0),
  fewest: z.int().min(1),
  fewestLeft: z.int().min(0),
  choices: z.int().min(2),
  near: z.int().min(1),
  highest: z.int().min(2),
});

/**
 * A synthesized sound, a short run of notes (a placeholder till a recording): each of `notes` (Hz)
 * `noteS` after the last, in a `wave`, swelling in over `attackS` and ringing away over `ringS`,
 * its pitch bending by `bend` (times) over the note; all at `volume`. With a `sample` (a name in
 * `sounds.samples`), that recorded sound plays instead, and this one only if it can't.
 */
export const chimeSchema = z.object({
  sample: z.string().min(1).optional(),
  wave: z.enum(['sine', 'triangle']),
  notes: z.array(positive).min(1),
  noteS: positive,
  attackS: positive,
  ringS: positive,
  bend: positive,
  volume: share,
});

/**
 * A synthesized rasp or pat (a placeholder till a recording): a burst of noise `seconds` long,
 * swelling in over `attackS`, through a filter that sweeps from `from` to `to` (Hz) with
 * sharpness `q`; at `volume`. With a `sample` (a name in `sounds.samples`), that recorded sound
 * plays instead, and this one only if it can't.
 */
export const noiseSchema = z.object({
  sample: z.string().min(1).optional(),
  seconds: positive,
  attackS: positive,
  from: positive,
  to: positive,
  q: positive,
  volume: share,
});

/** One step of the word ladder: questions of one `kind` (see `wordKinds`). */
const wordRungSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lower case, digits and dashes'),
  kind: z.enum(wordKinds),
});

/**
 * A word's picture, one field so the real art drops in by name: an `emoji` stand-in, one `drawn`
 * in code (where no emoji reads clearly), or the art's `file` in `public/<words.pictures>/`.
 */
const pictureSchema = z.union([
  z.object({ emoji: z.string().min(1) }),
  z.object({ drawn: z.enum(drawnPictures) }),
  z.object({ file: z.string().regex(/^[a-z0-9-]+\.(png|webp)$/, 'a png or webp file name') }),
]);

/**
 * A word to read and spell: plain lower case, its rhyming `family` (its ending: cat, hat and bat
 * are all "at"), its `picture`, and words never offered beside it (`notWith`) because their
 * pictures could be taken for its (a pup for a dog, a cap for a hat).
 */
const wordSchema = z.object({
  word: z.string().regex(/^[a-z]+$/, 'plain lower case letters'),
  family: z.string().regex(/^[a-z]+$/),
  picture: pictureSchema,
  notWith: z.array(z.string()).default([]),
});

/**
 * How a words lesson looks (the page's px, drawn for a 360 px wide phone): the `card` on her desk
 * (its width and padding) with a word's letters `letterPx` tall, a first sound's letter `soundPx`,
 * or spelling's picture `picturePx` across; the picture buttons to choose from (`choicePx` square,
 * the picture `choicePicturePx` in them); spelling's letter slots (`slotPx` square) and its tiles
 * (`tilePx` square, `tileGapPx` apart, their letters `tileLetterPx`), a tile held `aboveFingerPx`
 * above her fingertip so she sees it. A tile let go away from a slot floats back over `backS`; a
 * wrong one wobbles first, for `wobbleS`. `font` is the letters' CSS font family.
 */
const wordLookSchema = z.object({
  font: z.string().min(1),
  card: z.object({ width: positive, pad: positive }),
  letterPx: positive,
  soundPx: positive,
  picturePx: positive,
  /** Sideways, spelling's picture is this across instead, beside its slots (a shorter card). */
  sidewaysPicturePx: positive,
  choicePx: positive,
  choicePicturePx: positive,
  slotPx: positive,
  tilePx: positive,
  tileGapPx: z.number().min(0),
  tileLetterPx: positive,
  aboveFingerPx: z.number().min(0),
  backS: positive,
  wobbleS: positive,
});

/**
 * The words (reading and spelling, M3): its `ladder`, easiest first, and the rung a new pupil
 * `start`s on; the `list` of words. A first sound's or reading's question offers `choices`
 * pictures; spelling's tiles are the word's letters and `spares` others. `sounds` is each letter's
 * sound as said aloud (a tile touched says it, and the owl asks for a first sound with it), spelt
 * so text-to-speech says the sound, not the letter's name ("cuh", not "c"); every letter of every
 * word has one, and spare tiles come only from those. The real pictures are files in
 * `public/<pictures>/`. A tile dropping into its slot rings `placed`.
 */
const wordsSchema = z.object({
  ladder: z.array(wordRungSchema).min(1),
  start: z.int().min(0),
  list: z.array(wordSchema).min(3),
  choices: z.int().min(2),
  spares: z.int().min(0),
  sounds: z.record(z.string().regex(/^[a-z]$/, 'one lower case letter'), z.string().trim().min(1)),
  pictures: z.string().regex(/^[a-z0-9-]+$/, 'one folder: lower case, digits and dashes'),
  look: wordLookSchema,
  placed: chimeSchema,
});

/**
 * How a lesson's paced (s of play, so a pause stops it): the owl's hello; in a story sum, each
 * apple comes `appleS` after the last, the first `firstS` into its line, with `afterS` once the
 * last is there; a take-away's hungry line takes `hungryS`, then her unicorn eats them one at a
 * time (Brandon, Dec 9: "aim its head at the apples it's eating"): for each, its muzzle reaches
 * down to it (`munch.reachS`), it munches (`munch.chewS`) and the apple shrinks into its mouth
 * (`munch.gulpS`), then the next (`afterS` after the last); a right answer is cheered for
 * `rightS`, then the gold star (see `starSchema`). A words question's card pops onto her desk
 * as the owl asks, and the pictures or tiles to choose from come up `showS` later.
 */
const paceSchema = z.object({
  helloS: positive,
  firstS: z.number().min(0),
  appleS: positive,
  afterS: z.number().min(0),
  hungryS: positive,
  munch: z.object({ reachS: positive, chewS: positive, gulpS: positive }),
  rightS: positive,
  showS: positive,
});

/**
 * The gold star at the end of a lesson, hers to collect with a tap (Brandon, Dec 9: "Tapping the
 * screen should collect the gold star in a fun way"; it lands in her sticker book). It pops in
 * over `readyS` (a tap counts from then: anywhere on the screen, she's 5), then waits for her,
 * never going on by itself: if she hasn't tapped after `nudgeAfterS`, the owl nudges her
 * (`tapStar`), once only for that star (Brandon, Dec 9: no nagging; its pulse is the reminder after
 * that).
 *
 * Tapped, it swoops into the 📖: it squashes (`look.squash.wide` times as wide, `flat` as tall)
 * and spins over `squashS`, flies to the 📖 over `flyS` on an arc bowing up `look.arc` of the way
 * there (a share of the distance), turning `look.spinTurns` times and shrinking to `look.endScale`
 * of its size, leaving a trail of sparkles (one every `look.sparkles.everyS`, `px` across, each
 * fading over `lifeS`, in its `colours` in turn: palette); then the 📖 bounces (to `look.bounce` times its size) over `landS` and the
 * book opens. The rising `chime` rings as she taps.
 *
 * Waiting, it pulses (to `look.pulse` times its size) and wiggles (`look.wiggleDeg` either way),
 * once every `look.pulseS`. Sizes are the page's px.
 */
const starSchema = z.object({
  readyS: z.number().min(0),
  nudgeAfterS: positive,
  squashS: positive,
  flyS: positive,
  landS: positive,
  look: z.object({
    pulse: positive,
    wiggleDeg: z.number().min(0).max(45),
    pulseS: positive,
    squash: z.object({ wide: positive, flat: positive }),
    arc: z.number().min(0).max(2),
    spinTurns: z.number().min(0),
    endScale: share,
    bounce: positive,
    sparkles: z.object({
      everyS: positive,
      px: positive,
      lifeS: positive,
      colours: z.array(paletteKey).min(1),
    }),
  }),
  chime: chimeSchema,
});

/**
 * The classroom, built far off the ranch at `at` (x, z: past the camera's reach, so from inside
 * nothing of the ranch is drawn), its floor at the ground's height. In its own frame (m: x across,
 * z toward her seat at the back, the owl at the front): `size` is its width, height and depth.
 * The camera is at her eyes in her seat (`eye`, looking at `look`), seeing at least `fit` (degrees
 * up and down, and across: wider than the ranch's, so a phone held upright sees her unicorn whole
 * beside her desk). Her `desk` (its middle on the floor, its width, height and depth); the `board`
 * on the front wall (its middle, width and height); the teacher's `perch`, a stool the owl stands
 * on (its middle, height and radius); the `windows` down each side wall (how many, their width and
 * height, and how high their middles are). Her unicorn in class stands at `unicorn.at` facing
 * `unicorn.heading` (radians, 0 toward her), at the far end of her desk, so its muzzle reaches
 * down to the apples it eats. The apples on her desk: each `size` across, `apart` between middles,
 * in rows of `perRow[kind]` going back from `front[kind]` (z, on the desk top: a take-away's
 * nearer her unicorn, the ones it eats nearest of all), an adding sum's two lots
 * `gap` apart either side of the desk's middle; a new one pops up over `popS`, an eaten one shrinks
 * away over `popS`. `background` is behind everything (instead of the sky), and `bounce` the light
 * up from its floor.
 */
const roomSchema = z.object({
  at: vec2,
  size: vec3,
  eye: vec3,
  look: vec3,
  fit: fitShape,
  desk: z.object({ at: vec2, size: vec3 }),
  board: z.object({ at: vec3, size: vec2 }),
  perch: z.object({ at: vec2, height: positive, radius: positive }),
  windows: z.object({ count: z.int().min(0), size: vec2, at: positive }),
  unicorn: z.object({ at: vec2, heading: z.number() }),
  apples: z.object({
    size: positive,
    apart: positive,
    gap: z.number().min(0),
    front: z.record(z.enum(sumKinds), z.number()),
    perRow: z.record(z.enum(sumKinds), z.int().min(1)),
    popS: positive,
  }),
  colours: coloursSchema,
  background: paletteKey,
  bounce: paletteKey,
});

/**
 * John Owliver, the teacher, from round shapes: his body `radius` (m; everything else is in
 * proportion to it), bobbing `bob` m `bobHz` times a second as he stands; talking, his head nods
 * `nod` radians `nodHz` times a second; at a wrong answer his head tilts `tilt` radians, kindly;
 * at a right one or the gold star he flaps his wings `flap` radians `flapHz` times a second, for
 * `flapS`; he talks (nodding) for the first `talkS` of each of his lines. While one of his lines
 * is playing his `beak` goes: its bottom half swings open up to `gape` radians (its top half
 * lifting `lift` of that) and shut again `hz` times a second, each opening narrower by up to `vary`
 * of that (0 to 1) on a slower wave of `varyHz`, so no two are quite alike; when the line ends it
 * shuts within `shutS`. A palette name
 * for each part (`body`, the darker `rim` of his face, wings and ear tufts, `belly`, its feather
 * `marks`, `face`, `eye`, `pupil`, `beak`, inside his `mouth`, `glasses`, `tie`, `feet`).
 */
const owlSchema = z.object({
  radius: positive,
  bob: z.number().min(0),
  bobHz: positive,
  nod: z.number().min(0),
  nodHz: positive,
  tilt: z.number().min(0),
  flap: z.number().min(0),
  flapHz: positive,
  flapS: positive,
  talkS: positive,
  beak: z.object({
    gape: z
      .number()
      .min(0)
      .max(Math.PI / 2),
    lift: z.number().min(0).max(1),
    hz: positive,
    vary: z.number().min(0).max(1),
    varyHz: positive,
    shutS: positive,
  }),
  colours: coloursSchema,
});

/**
 * The owl's school: in through the schoolhouse door (`door`, as the stable's: see `doorSchema`), a
 * lesson is `questions` questions of one subject; the subjects take `turns`, in this order and
 * round again (she doesn't choose). Quietly adaptive: `upAfter` right in a row
 * (each first time) steps up the subject's ladder, a miss steps down one. Her unicorn in class, as
 * she comes back out, stands at `waits` on the ranch (x, z), beside the schoolhouse door.
 */
export const schoolSchema = z.object({
  door: doorSchema,
  questions: z.int().min(1),
  upAfter: z.int().min(1),
  turns: z.array(z.enum(subjects)).min(1),
  maths: mathsSchema,
  words: wordsSchema,
  pace: paceSchema,
  star: starSchema,
  room: roomSchema,
  owl: owlSchema,
  waits: vec2,
});

/**
 * The save on this device: its key in the browser's storage, and how often (s) it's written while
 * playing (it's also written whenever hearts change and when the game goes to the background).
 */
export const saveSchema = z.object({ key: z.string().min(1), everyS: positive });

/**
 * The ⚙️ Settings card (queue 43), kept on this device under `key`, apart from the save (so a save
 * reset or version bump never touches it). `aim`: every tool lands `share` of the screen's height
 * above her finger, times her setting, which runs 0 (off: direct tap, a `ring` round the spot
 * under her finger) to `most` in steps of `step`. `card`: its sizes (the page's px), colours
 * (palette names) and its live picture's fingertip and apple.
 */
export const settingsSchema = z.object({
  key: z.string().min(1),
  aim: z.object({
    share: z.number().positive().max(0.5),
    most: z.number().min(1).max(4),
    step: positive,
    ring: z.object({ px: positive, linePx: positive, colour: paletteKey, alpha: share }),
  }),
  /** Her volume sliders (queue 44): 0 to 1 in `step`s, heard as `level ** curve`. */
  volume: z.object({ step: z.number().positive().max(0.5), curve: z.number().min(1).max(4) }),
  /** The grown-ups' part (queue 44): opened by a press held `holdS`; a backup's file name. */
  grownUps: z.object({ holdS: z.number().min(1).max(10), file: z.string().regex(/^[a-z0-9-]+$/) }),
  card: z.object({
    widthPx: positive,
    buttonPx: positive,
    sliderPx: positive,
    volumePx: positive,
    thumbPx: positive,
    ink: paletteKey,
    fingerPx: positive,
    applePx: positive,
    ground: paletteKey,
    apple: paletteKey,
    leaf: paletteKey,
    finger: paletteKey,
  }),
});

/**
 * The camera. It follows Lara from a fixed angle (up and toward the camera from her, looking down
 * at her chest), easing after her (`ease`: how much of the way it closes in a second, 0 to 1). The
 * map view is the whole ranch, from the scene's camera; switching between them takes `swoopS`.
 */
/**
 * A view at a tap with a hose (the trough's, the orchard's): `eye` and `look` in the tap's spot's
 * own frame (see each). Put down (whenever her finger's off the screen, or on the valve wheel),
 * the hose lies on the grass at `lies` (shares across and down the screen), its nozzle tipped
 * `tiltDeg` up and pointing at `sprays`, where its water lands with the valve all the way open
 * (nearer it, opened less); the hose to it bows `curl` m to the side. Picking it up or putting it
 * down takes `pickS`.
 */
const hoseViewSchema = z.object({
  eye: vec3,
  look: vec3,
  hose: z.object({
    lies: z.tuple([share, share]),
    sprays: z.tuple([share, share]),
    tiltDeg: z.number().min(0).max(90),
    curl: z.number().min(0),
    pickS: positive,
  }),
});

/** Every view the camera has (the view's `CameraMode`). */
export const cameraModes = [
  'follow',
  'map',
  'care',
  'water',
  'hose',
  'hay',
  'tree',
  'plant',
  'intro',
  'stable',
  'mirror',
  'school',
  'home',
  'homeMirror',
  'wedding',
  'greenhouse',
] as const;

export const cameraSchema = z.object({
  /**
   * Laid out sideways (a phone on its side, a tablet, a laptop: `scene.page.wide`), a view's own
   * framing where the shared rule (`scene.fit`, or its room's) doesn't suit it: `deg` instead of
   * the fit's `sidewaysDeg` (how narrow it gets up and down on a phone on its side: wider for a
   * tall subject), and its picture moved `right` and `up` on the screen (the page's px), so its
   * subject stands clear of the buttons down the left or along the bottom.
   */
  sideways: z.partialRecord(
    z.enum(cameraModes),
    z.object({
      deg: z.number().min(10).max(120).optional(),
      right: z.number().optional(),
      up: z.number().optional(),
    }),
  ),
  follow: z.object({ height: positive, back: positive, lookAt: z.number().min(0), ease: share }),
  /**
   * Following her, the camera leads: it looks `m` m ahead of her the way she's walking (`sidewaysM`
   * laid out sideways, where the screen's wider; `depth` of that toward or away from the camera),
   * so she sits behind the middle with open ground ahead to tap (Brandon, Dec 11). Its aim eases
   * there, in and out, over about `easeS`, never faster than `catchUp` times her pace (a turn round
   * swings smoothly back through her, never whips across); stopped for `holdS`, it eases back onto her over about `settleS`. See core/lead.ts.
   */
  lead: z.object({
    m: z.number().min(0),
    sidewaysM: z.number().min(0),
    depth: share,
    easeS: positive,
    catchUp: positive,
    holdS: z.number().min(0),
    settleS: positive,
  }),
  swoopS: positive,
  /** The map: the whole of the area she's in, from `eye` looking at `look` (in the world, m). */
  map: z.object({
    ranch: z.object({ eye: vec3, look: vec3 }),
    orchard: z.object({ eye: vec3, look: vec3 }),
  }),
  /**
   * The care view, about her eyes, a step back from where she stands: the camera at `eye` and
   * looking at `look`, both in the unicorn's own frame (m: x out to her side of it, y up, z toward
   * its head), so it feels like her view and its face shows. Her doll hides once the camera, on its
   * way down, is within `hideM` of there.
   */
  care: z.object({ eye: vec3, look: vec3, hideM: positive }),
  /**
   * The care view at the fence, feeding a wild unicorn over the rail: the camera at `eye`, looking
   * at `look`, in the rail's frame there (m: x along it, y up, z out from it toward the yard, where
   * she stands), so the rail is in front and it holds still as the wild one steps closer.
   */
  fence: z.object({ eye: vec3, look: vec3 }),
  /**
   * A wild unicorn's introduction, as it arrives: the camera at `eye`, looking at `look` (its face),
   * in the frame of the rail where it waits (as `fence`).
   */
  intro: z.object({ eye: vec3, look: vec3 }),
  /**
   * The hay view at the manger, likewise in the manger's frame (m: x along it, + toward the pile, y
   * up, z out its front). Her pitchfork is `fork.length` m from her hand to its tines; she carries
   * a forkful `fork.carry` m up, over where it would land: the spot on the ground where things land
   * (`settings.aim`), so her finger never hides where it'll land, nor the fork above it (with the
   * aim off, the tines still ride `carry` m above the spot under her finger). Put down, it stands in the pile, its handle leaning `fork.lean` (radians) toward her;
   * picking it up or putting it down takes `fork.pickS`.
   */
  hay: z.object({
    eye: vec3,
    look: vec3,
    fork: z.object({
      length: positive,
      carry: positive,
      lean: z.number(),
      pickS: positive,
    }),
  }),
  /** The tree view at the apple tree, in the tree's frame (m: x across, y up, z out its front). */
  tree: z.object({ eye: vec3, look: vec3 }),
  /** The planting view at a bare plot, from its middle (m: x across, y up, z toward the path). */
  plant: z.object({ eye: vec3, look: vec3 }),
  /**
   * The water view at the trough (see hoseViewSchema), in the trough's own frame (m: x along it
   * toward the valve, y up, z out its front, where she stands).
   */
  water: hoseViewSchema,
  /**
   * The hose view at the orchard's tap, likewise, in the tap's own frame (m: x across, y up, z out
   * its front, where she stands), the plots in view to water the trees in them.
   */
  hose: hoseViewSchema,
  /**
   * Her hand in the care view: a mitten `size` (m) across with a rainbow cuff and a stub of sleeve
   * `sleeve` sizes long, tipped `tilt` up off the coat, and no arm. It's drawn where things land
   * (`settings.aim`, above the finger) so the finger doesn't hide it, lying on the unicorn's coat there (squashed by `press`
   * while it strokes; turned `faceHer` of the way from flat on the coat to facing her, so the back
   * of her hand shows wherever it is); with no finger down it waits at `rest` (in the camera's frame, m). `ease` and
   * `turnEase` are how much of the way it moves and turns in a second.
   */
  hand: z.object({
    rest: vec3,
    /**
     * At the trough: where her hand holds the hose (camera frame, m), the nozzle `nozzle` m long
     * and `nozzleColour` (brass, like a real hose's). A finger landing within `wheelGrab` times the
     * valve wheel's radius as drawn (at least `wheelLeastPx` CSS px) of its middle turns it.
     */
    hold: vec3,
    nozzle: positive,
    nozzleColour: paletteKey,
    wheelGrab: z.number().min(1),
    wheelLeastPx: positive,
    size: positive,
    sleeve: positive,
    tilt: z.number(),
    press: share,
    faceHer: share,
    ease: share,
    turnEase: share,
  }),
});

export const timingSchema = z.object({
  /** Longest frame step the rules accept (s): a hitch or a backgrounded tab can't jump the game. */
  maxStepS: positive,
  /**
   * The ?quick test hook plays a lesson's pacing (`school.pace`, all but the cheer) at this share of its length,
   * so a test that plays lessons through for what happens, not how it's timed, isn't mostly
   * waiting. Never in the game itself; tests of the pacing leave it off.
   */
  quickLessons: z.number().positive().max(1),
});

/**
 * Wild unicorns at the fence, one at a time. Each of the `arrivals` (`look`, a name in the herd)
 * comes the first time she picks an apple that `brings` it (in the orchard), if nobody's waiting at
 * the fence, there's room in her herd and it isn't hers already (the first in the list, if several
 * are brought by that apple). It waits in the field by its yard-side rail, `fence.along` m along it
 * from the field's middle, facing the yard, its middle `fence.back.far` m back from the rail with
 * none of its favourite apples (its traits') eaten and `fence.back.near` with all but the last: a
 * step closer each, `befriend` of them befriending it. Lara feeds it standing `fence.stand.out` m
 * out from the rail, `fence.stand.along` along from it. With its `befriend`th it hops the fence,
 * `hop.waitS` later (she's back on the ranch to watch for the last `hop.watchS` of that):
 * `hop.seconds` through the air, `hop.height` m up at the top, landing at `hop.land` (in the rail's
 * frame: along it, out from it toward the yard), and joins her unicorns, as thirsty, hungry,
 * lonely and tangled as `start` says.
 *
 * Her coming is introduced: she's due at the fence from the first pick (in the orchard), and
 * arrives the next time Lara is on the ranch and free (not crossing, not up close), with the camera
 * swooping in on her (`camera.intro`) for `intro.seconds`, then her card: `card.bands` slide in
 * across the screen behind her (each from its side, `delayS` after the camera's there, taking
 * `card.slideS`; centred `at` of the screen's height above her, `height` of it tall, `slantDeg`
 * from level, a gradient between its `colours` from top to bottom, and halftone `dots` if any),
 * over a soft `card.glow`, and she stands in front of them all. "Her" there is the point `centre`
 * of the way from her forehead down to her hooves. Her name and `card.line` show over it, white and `gold`
 * outlined in `ink` (slapped down over `intro.fadeS`), her sparkles burst every `intro.sparkleEveryS`, and the bands slide out over
 * the last `card.outS`. Taps do nothing meanwhile; then the camera eases back.
 */
export const wildSchema = z.object({
  arrivals: z.array(z.object({ look: name, brings: name, befriend: z.int().min(1) })).min(1),
  fence: z.object({
    along: z.number(),
    back: z.object({ far: positive, near: positive }),
    stand: z.object({ out: positive, along: z.number() }),
  }),
  hop: z.object({
    waitS: z.number().min(0),
    watchS: z.number().min(0),
    seconds: positive,
    height: positive,
    land: vec2,
  }),
  intro: z.object({
    seconds: positive,
    sparkleEveryS: positive,
    fadeS: z.number().min(0),
    card: z.object({
      slideS: positive,
      outS: positive,
      centre: share,
      line: z.string().min(1),
      ink: paletteKey,
      gold: paletteKey,
      bands: z
        .array(
          z.object({
            colours: z.tuple([paletteKey, paletteKey]),
            height: share,
            at: z.number(),
            slantDeg: z.number(),
            from: z.enum(['left', 'right']),
            delayS: z.number().min(0),
            dots: z.object({ colour: paletteKey, px: positive, size: share }).optional(),
          }),
        )
        .min(1),
      glow: z.object({ colour: paletteKey, strength: share, size: positive, at: z.number() }),
    }),
  }),
  start: z.object({ thirst: share, hunger: share, loneliness: share, tangles: share }),
});

/** A reward a level gives: its sparkles, its mane's shimmer, or a horn (a name in the wardrobe). */
export const rewardSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('sparkles') }),
  z.object({ kind: z.literal('shimmer') }),
  z.object({ kind: z.literal('horn'), horn: name }),
]);

/**
 * Which part of a unicorn the level-up card's camera frames: its `head` (with the whole of its
 * horn), its `mane` (its neck and the whole of its mane, forehead to withers), or its whole `body`.
 */
export const focusParts = ['head', 'mane', 'body'] as const;

/**
 * How the level-up card frames a reward: the `part` of the unicorn it shows, centred in the window
 * and seen from `from` (a direction in the unicorn's own frame: +x its left, +y up, +z ahead), as
 * close as puts the farthest of that part `fill` of the way from the window's middle to its edge
 * (so all of it shows, with room round it), through a lens `fov` degrees across. The camera eases after it over
 * `followS` (the rear-up moves its head).
 */
const focusSchema = z.object({
  part: z.enum(focusParts),
  from: vec3,
  fill: z.number().gt(0).max(1),
  fov: z.number().min(5).max(90),
  followS: positive,
});

/**
 * Levels (Unicorns & Foals → Levels; Brandon, Dec 7 and 8). A unicorn's own hearts fill its meter:
 * it starts at level 1, and each rung of the `ladder` is the next level, reached at that many
 * hearts in all, with its `reward`, and `ask`, the voice line that offers it (a yes or no question
 * naming it, for ✓ and ✗). A rung with `rainbow` bursts in the `celebration.rainbow` colours
 * instead of its own sparkle colour (the rainbow horn's); its own colour comes back after.
 *
 * Levelling up (wherever she is, even mid-chore) plays a celebration over the game: a card pops in
 * over `card.popS` with the unicorn in a big window (the frame's art, `card.framePx` across),
 * framed on the new thing (`card.focus`, by the reward's kind), bursts of sparkles
 * (`celebration.burst`: `count` at a time, `scale` times their size, every `everyS`), a rear-up,
 * and its new level's number slamming in at `numberAtS` (no words) in a star `card.star.px`
 * across, its middle at `card.star.at` (shares of the frame across and down: at its edge, never
 * over the reward). It's still wearing what it had; at `swapS` a poof of sparkles (`swap`: `count`,
 * `scale` times their size) and the reward's on it (the horn swaps, its sparkles start, a gleam
 * sweeps its mane). At `offerS` the offer comes: a big ✓ keeps it and a ✗ puts back what it had.
 * The card dims the game behind it (`card.dim`, a palette colour, at `card.dimShare`), and a
 * `chime` (a placeholder sound, like the voice's) rings as it starts, with its whinny.
 *
 * Its `sparkles` (level 2): one drifts up off it every `everyS`, from along its back (`spread` m
 * either side of its middle, `up` m above it), `size` m across, rising `rise` m over `seconds`;
 * walking (only then), one twinkles at a hoof every `hoofEveryS` (at most `pool` at once). A few
 * at a time, small: seen from the ranch's camera, and not a blizzard in the care view up close.
 *
 * Its `shimmer` (level 4): every `everyS` a gleam sweeps through its mane, from its forehead to the
 * tip of its tail, over `sweepS`, about `width` puffs at a time. Colour only, never shape
 * (Brandon, Dec 8: a swelling mane looked like "a mole burrowing under its skin"): each puff in
 * the band turns its own hue at `saturation` and `lightness` (0 to 1, as HSL), and glows `glow` of
 * that colour from within, so it's brighter in the shade too.
 */
export const levelsSchema = z.object({
  ladder: z
    .array(
      z.object({
        hearts: z.int().min(1),
        reward: rewardSchema,
        ask: z.string().min(1),
        rainbow: z.boolean().default(false),
      }),
    )
    .min(1),
  celebration: z.object({
    swapS: positive,
    offerS: positive,
    numberAtS: z.number().min(0),
    burst: z.object({ everyS: positive, count: z.int().min(1), scale: positive }),
    swap: z.object({ count: z.int().min(1), scale: positive }),
    rainbow: z.array(paletteKey).min(2),
    chime: chimeSchema,
  }),
  card: z.object({
    popS: positive,
    framePx: positive,
    dim: paletteKey,
    dimShare: share,
    star: z.object({ px: positive, at: z.tuple([share, share]) }),
    focus: z.object({ sparkles: focusSchema, shimmer: focusSchema, horn: focusSchema }),
  }),
  sparkles: z.object({
    everyS: positive,
    hoofEveryS: positive,
    size: positive,
    rise: positive,
    seconds: positive,
    spread: z.number().min(0),
    up: z.number(),
    pool: z.int().min(1),
  }),
  shimmer: z.object({
    everyS: positive,
    sweepS: positive,
    width: positive,
    saturation: share,
    lightness: share,
    glow: share,
  }),
});

/**
 * A sticker in the book's pool: its `id`, its `art` (a transparent PNG's path under public/, or
 * null till the felt art lands) and its stand-in, drawn in code meanwhile: an `emoji` on a soft
 * blob of a palette `colour` with a white sticker edge, `filter` (CSS) tinting the emoji if need be.
 */
const stickerSchema = z.object({
  id: z.string().min(1),
  art: z.string().min(1).nullable(),
  stand: z.object({
    emoji: z.string().min(1),
    colour: paletteKey,
    filter: z.string().min(1).optional(),
  }),
});

/**
 * A full row's prize: an apple tree's seed (a name in the apples), a greenhouse crop's seeds (a
 * name in the crops: its seed basket goes on the bench for good, queue 41), a hair style or a
 * shirt.
 */
export const prizeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('seed'), apple: name }),
  z.object({ kind: z.literal('crop'), crop: name }),
  z.object({ kind: z.literal('hair'), hair: name }),
  z.object({ kind: z.literal('shirt'), shirt: name }),
  z.object({ kind: z.literal('umbrella'), umbrella: name }),
]);

/**
 * A prize fixed to a row (`row` counts from 1, the first row she fills): the seeds and crops she
 * unlocks wild unicorns with, so they stay in order (Brandon, Dec 18).
 */
export const fixedPrizeSchema = z.object({ row: z.int().min(1), prize: prizeSchema });

/**
 * What every other row gives (Brandon, Dec 18: "a random cosmetic back and forth", and the book
 * keeps rewarding her past the fixed rows): one at random (seeded by the row,
 * `core/stickers.ts`'s `prizeFor`) of the `random` kinds of clothes she doesn't have yet: an
 * everyday one, never a starter, a holiday's, one a fixed row gives or one already in her closet
 * (`prizePool`, from `everydayPrizes`). Nothing left, no prize and no box. Each kind needs its
 * Dad line (voice.ts, a prize line for the kind).
 */
export const prizesAfterSchema = z.object({
  random: z.array(z.enum(['hair', 'shirt', 'umbrella'])).min(1),
});

/**
 * The sticker book (queue item 9). Each gold star becomes a sticker: she picks 1 of `choices` from
 * the `pool` (never one already in the row she's filling) and drags it anywhere in that row;
 * `perRow` fill a row; a full row listed in `prizes` gives that prize, any other (`prizesAfter`) a
 * random everyday item of clothes she hasn't got, if any are left.
 *
 * Its `look` (in the page's px): a placed sticker `size` across, one to pick `pickSize`; a row
 * `rowHeight` tall on a page `pageWidth` wide, `rowsShown` rows tall (more scroll); each sticker
 * tilted at random up to `tiltDeg` either way; one held `lift` times bigger, `aboveFingerPx`
 * above her fingertip; palette colours for its parts; the game dimmed behind it by `dim` at
 * `dimShare`.
 *
 * Its `feel` (s): the three float up over `floatS`, `floatGapS` apart, then bob every `bobS`; one
 * let go in the row squishes (`squish.wide` times as wide, `flat` as tall) over `squishS`, one let
 * go elsewhere floats back over `backS`. A full row's prize box comes `prizeAfterS` after its last
 * sticker sticks.
 *
 * Its `unbox` (queue 42): the bow's loose end (`end.across` the page's px right of the middle,
 * down the box's front) pulled `pullPx` (the page's px) unties it (let go sooner, it springs back
 * over `backS`; waiting, it wiggles over `wiggleS`, `wiggleAfterS` after the box comes and every
 * `wiggleEveryS`); from then (s), the bow comes undone over `bowS`, the bands slide off at
 * `bandsAtS` over `bandsS`, the lid pops at `lidAtS` over `lidS`, the sides fall open at `sidesAtS`
 * over `sidesS`, the prize
 * rises at `riseAtS` over `riseS` with `sparkles` sparkles over `sparkleS`, Dad names it at
 * `sayAfterS`, and the ✓ comes at `takeAtS`. The box's `size` (the page's px) and the `tilt` it's
 * seen at (degrees).
 *
 * Its `sounds`: the `peel` as she takes one, the `squish` (a pat and a thud) as it sticks, and the
 * `prize` box's chime.
 */
export const stickersSchema = z.object({
  perRow: z.int().min(1),
  choices: z.int().min(1),
  pool: z.array(stickerSchema).min(1),
  prizes: z.array(fixedPrizeSchema),
  prizesAfter: prizesAfterSchema,
  look: z.object({
    size: positive,
    pickSize: positive,
    rowHeight: positive,
    pageWidth: positive,
    rowsShown: positive,
    tiltDeg: z.number().min(0).max(45),
    lift: positive,
    aboveFingerPx: z.number().min(0),
    colours: z.object({
      page: paletteKey,
      cover: paletteKey,
      line: paletteKey,
      edge: paletteKey,
      glow: paletteKey,
      box: paletteKey,
      ribbon: paletteKey,
      seed: paletteKey,
      packet: paletteKey,
      dim: paletteKey,
    }),
    dimShare: share,
  }),
  feel: z.object({
    floatS: positive,
    floatGapS: z.number().min(0),
    bobS: positive,
    squishS: positive,
    squish: z.object({ wide: positive, flat: positive }),
    backS: positive,
    prizeAfterS: z.number().min(0),
  }),
  unbox: z.object({
    pullPx: positive,
    backS: positive,
    wiggleAfterS: z.number().min(0),
    wiggleEveryS: positive,
    wiggleS: positive,
    end: z.object({ across: z.number() }),
    bowS: positive,
    bandsAtS: z.number().min(0),
    bandsS: positive,
    lidAtS: z.number().min(0),
    lidS: positive,
    sidesAtS: z.number().min(0),
    sidesS: positive,
    riseAtS: z.number().min(0),
    riseS: positive,
    itemGapS: z.number().min(0),
    sparkles: z.int().min(0),
    sparkleS: positive,
    sayAfterS: z.number().min(0),
    takeAtS: z.number().min(0),
    size: z.object({ across: positive, tall: positive, deep: positive }),
    tilt: z.object({ down: z.number().min(-60).max(60), turn: z.number().min(-60).max(60) }),
  }),
  sounds: z.object({
    peel: noiseSchema,
    squish: z.object({ noise: noiseSchema, thud: chimeSchema }),
    prize: chimeSchema,
  }),
});

/**
 * Naming a unicorn: her first (any in the herd without a name) is hers to name, on a card that
 * comes up after her first tap (sound's on by then). The card shows it up close, its head in a
 * window framed as its tab is (`card.framePx` across, the camera on it as `card.focus`), the game
 * dimmed behind (`card.dim`, `card.dimShare` of the way), the name she's tapped big and white
 * outlined in `card.ink`, and a grid of `names` under it, each a
 * button `card.buttonPx` square showing its `icon` (a picture: she can't read yet) big
 * (`card.iconPx`) on its `colour` (palette), with its name small under it (`card.labelPx`, for
 * the grown-ups), `card.gapPx` apart, `card.columns` across (upright, or the phone on its side).
 * A tap on a name says its `line` (a voice line said `on: 'name'`), the unicorn perks up, and
 * that one shows chosen; the ✓ (`card.keepPx` across) keeps the last one tapped. As the card comes
 * up Dad asks with the line `ask` (said `on: 'nameAsk'`). Every name's `id` is what the save
 * keeps. Sizes are the page's px.
 */
const nameSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lower case, digits and dashes'),
  name: z.string().trim().min(1),
  icon: z.string().trim().min(1),
  colour: paletteKey,
  line: name,
});
export const namingSchema = z.object({
  names: z.array(nameSchema).min(2),
  ask: name,
  card: z.object({
    framePx: positive,
    buttonPx: positive,
    iconPx: positive,
    labelPx: positive,
    gapPx: z.number().min(0),
    keepPx: positive,
    columns: z.object({ upright: z.int().min(1), sideways: z.int().min(1) }),
    sidewaysFramePx: positive,
    dim: paletteKey,
    dimShare: share,
    ink: paletteKey,
    focus: focusSchema,
  }),
});

/**
 * A big storybook mirror in a room (the stable's, and Lara's in her room: one piece serves both):
 * its glass `size` (width, height, m) with its middle at `at` (x, y, z in the room's frame),
 * facing `yaw` (radians, 0 toward the camera), tinted `glass`, in a frame `frame` m wide of
 * `frameColour`, an arc of `arch` radians over its top (π: a half circle; less: flatter). What's in
 * front of it shows in it, seen from `depth` m behind the glass with a `fov` camera into a `px`
 * wide picture, flipped as a reflection is, looking `tilt` radians down (so a face in front of it
 * sits higher in the glass).
 */
const mirrorSchema = z.object({
  at: vec3,
  yaw: z.number(),
  size: vec2,
  arch: z.number().min(0.2).max(Math.PI),
  frame: positive,
  frameColour: paletteKey,
  glass: paletteKey,
  depth: positive,
  fov: z.number().min(5).max(120),
  px: z.int().min(32).max(1024),
  tilt: z.number().min(0).max(1),
});

/** A place in a room's own frame: where (x, z: m, x to the right as the camera looks in, z toward it) and which way it faces (radians, 0 toward the camera). */
const roomSpotSchema = z.object({ at: vec2, yaw: z.number() });

/**
 * Inside the stable (Brandon, Dec 8: "Yes to all"; Dec 9: "Great love all those"): tap the barn and
 * she walks to its doors, and goes in through them (`door`: they swing in on their outer hinges,
 * see `doorSchema`); the camera's inside, fixed (`camera.inside`: `eye` and `look` in the room's
 * frame), with the stalls and the big mirror, and a big door button back out through them.
 *
 * The room is built `at` (x, y, z) in the world, under the ranch where the ground hides it: `size`
 * (width, height to the eaves, depth, m: the back wall is `depth / 2` behind its middle), its
 * floor, walls and roof running on to `front` m in front of the middle, past the camera, so every
 * way it looks is barn. The roof rises `roofRise` m over the eaves, with `rafters` (a tie beam
 * across at each `at` (z, m), a rafter up each slope, `size` m square). The walls are vertical planks
 * `planks.wall` m wide and the floor boards `planks.floor` wide, a `planks.seam` m dark seam
 * between. `colours` names each part's palette colour (`background` behind everything, `bounce` the
 * warm light from below while inside). Along the back over the stalls, the hayloft: `loft.height`
 * up, `loft.depth` deep, from the left wall to `loft.to`, with bales (x, and how many stacked) and
 * a ladder (`x`, the z of its foot and of its top, its `width` and `rungs`). A lantern hangs at `lantern.at`, glowing
 * (`size` m, a soft halo `halo` m across). The horseshoe vent is high in the back gable (`vent.y`)
 * with daylight in it, and its beam falls to the floor at `beam.to` (x, z), `spread` m wide there,
 * `strength` at the vent. Straw is scattered over the floor between `straw.from` and `straw.to`
 * (x, z), `count` strands `length` m long (the same scatter every time: `seed`), and a hay bale
 * (`bale`: x, z, its size and yaw) frames a front corner of the view.
 *
 * Down its left side, a lean-to aisle `wing` m wide (its roof `wingDrop` m lower at its outer
 * wall), open to the room between posts, for the stall row.
 *
 * `stalls` (queue 10): a stall for each unicorn resting in the barn, along the back wall at `z`,
 * the first at x `first` and each next `apart` m to its left; never fewer than `least` (empty ones
 * wait), at most `most`. Each has low wooden partitions (`partition`: length, height, thickness, m)
 * either side, and a half `door` across its front, hinged on its left post, swinging `openRad` out
 * when its unicorn steps forward, with a round `plate` on it showing that unicorn's portrait.
 * The unicorn at the mirror stands at `spots.mirror`; one resting stands in its stall
 * (`spots.stall`: z and facing), or `spots.forward` m out in front of it, easing there over
 * `spots.stepS`, once she's tapped it. `spots.door` (x, z) is the way out, behind the camera.
 * `camera.pan`: she swipes the stall row (a finger that's moved `swipePx` is a swipe, never a tap);
 * let go, it carries on `flickS` of its speed and, with `snap`, settles with a stall in the middle
 * (or back at the mirror), easing over `easeS`. A stall she taps slides to the middle too.
 *
 * The mirror stands across the back right-hand corner, facing `mirror.yaw` (radians, 0 toward the
 * camera), its glass `mirror.size` (width, height, m) with its middle at `mirror.at` (x, y, z),
 * tinted `mirror.glass`, in a frame `mirror.frame` m wide of `mirror.frameColour`, an arc of
 * `mirror.arch` radians over its top (π: a half circle; less: flatter). It shows the
 * unicorn at it, seen from `mirror.depth` m behind the glass with a `mirror.fov` camera into a
 * `mirror.px` square picture, flipped as a reflection is. Tapping it swoops the camera to
 * `camera.mirror`, where big buttons put on each horn and sparkle it has earned.
 */
export const stableSchema = z.object({
  at: vec3,
  size: vec3,
  front: positive,
  roofRise: positive,
  wing: z.number().min(0),
  wingDrop: z.number().min(0),
  colours: z.object({
    floor: paletteKey,
    floorDark: paletteKey,
    wall: paletteKey,
    wallDark: paletteKey,
    seam: paletteKey,
    beam: paletteKey,
    stall: paletteKey,
    hay: paletteKey,
    hayDark: paletteKey,
    background: paletteKey,
    bounce: paletteKey,
    vent: paletteKey,
    nails: paletteKey,
    daylight: paletteKey,
    lantern: paletteKey,
  }),
  planks: z.object({ wall: positive, floor: positive, seam: positive }),
  rafters: z.object({ at: z.array(z.number()).min(1), size: positive }),
  loft: z.object({
    height: positive,
    depth: positive,
    to: z.number(),
    bales: z.array(z.tuple([z.number(), z.int().min(1).max(4)])),
    ladder: z.object({
      x: z.number(),
      foot: z.number(),
      top: z.number(),
      width: positive,
      rungs: z.int().min(2).max(20),
    }),
  }),
  lantern: z.object({ at: vec3, size: positive, halo: positive }),
  vent: ventSchema.extend({ y: positive }),
  beam: z.object({ to: vec2, spread: positive, strength: share }),
  straw: z.object({
    count: z.int().min(0).max(400),
    seed: z.string().min(1),
    from: vec2,
    to: vec2,
    length: positive,
  }),
  bale: z.object({ at: vec2, size: vec3, yaw: z.number() }),
  stalls: z.object({
    first: z.number(),
    apart: positive,
    least: z.int().min(0),
    most: z.int().min(1).max(12),
    z: z.number(),
    partition: vec3,
    door: z.object({
      height: positive,
      thick: positive,
      openRad: positive,
      colour: paletteKey,
      board: paletteKey,
    }),
    plate: z.object({
      y: positive,
      radius: positive,
      rim: positive,
      px: z.int().min(32).max(512),
      rimColour: paletteKey,
    }),
  }),
  spots: z.object({
    mirror: roomSpotSchema,
    stall: z.object({ z: z.number(), yaw: z.number() }),
    forward: positive,
    stepS: positive,
    door: vec2,
  }),
  mirror: mirrorSchema,
  camera: z.object({
    inside: z.object({ eye: vec3, look: vec3 }),
    mirror: z.object({ eye: vec3, look: vec3 }),
    pan: z.object({
      easeS: positive,
      snap: z.boolean(),
      flickS: z.number().min(0),
      swipePx: positive,
    }),
  }),
  door: doorSchema,
});

/**
 * Who's out on the ranch (queue 10; Brandon, Dec 8: "2 is the max on screen at once"): at most
 * `out` grown unicorns, plus at most `foals` foal; the rest rest in the barn, their needs paused.
 * When more would be out (a new friend arrives, or she sends one outside from the barn), the "who
 * goes to rest?" `card` asks which of the grown ones out goes in: big framed portraits
 * `framePx` across, `gapPx` apart, names `labelPx` under them, a little barn `barnPx` over them, a
 * ✗ `closePx` (only from the barn), over the game dimmed with `dim` at `dimShare`, outlined in
 * `ink`; Dad asks with the line `ask` (said `on: 'restAsk'`), but not till `welcomeS` after a wild
 * one she's befriended lands (Dad says it's her friend first). In the barn the one going outside
 * trots out at `trot` times a unicorn's walk; on the ranch it stands `outside` (x along the barn's
 * front, z out from its doors, m) and wanders off, and one going in walks there at `pace` times its
 * walk, the doors swinging open for it and shut behind it (as hers do: `stable.door`). `arrows`:
 * see-through arrows `px` across at the stall row's edges while there's more of it that way,
 * `opacity`, pulsing `grow` bigger every `pulseS`. The step-forward buttons are `buttonPx` across.
 */
export const restSchema = z.object({
  out: z.int().min(1),
  foals: z.int().min(0),
  card: z.object({
    framePx: positive,
    gapPx: positive,
    labelPx: positive,
    closePx: positive,
    barnPx: positive,
    dim: paletteKey,
    dimShare: share,
    ink: paletteKey,
  }),
  ask: z.string().min(1),
  welcomeS: z.number().min(0),
  trot: positive,
  pace: positive,
  outside: vec2,
  buttonPx: positive,
  arrows: z.object({ px: positive, opacity: share, grow: z.number().min(0), pulseS: positive }),
});

/** A picture of her doll for the mirror's buttons: centred on `at` (x, y on her doll, m), `half` m to each edge, turned `yaw` (radians) so the camera sees her side. */
const dollShotSchema = z.object({ at: vec2, half: positive, yaw: z.number() });

/**
 * Lara's house (Brandon, Dec 9: "Definitely."): tap her house and she walks to its door, it swings
 * in (`door`, as the schoolhouse's: see `doorSchema`), the fade, and she's in her room: a cosy,
 * fixed view (`camera.inside`: `eye` and `look` in the room's frame) with her wardrobe, her bed and
 * the big mirror she stands at. A tap on the mirror (or on her) swoops the camera to `camera.mirror`,
 * over her shoulder, where big picture buttons put on any hair and shirt in her closet; a big door
 * button takes her back out.
 *
 * The room is built `at` (x, y, z) in the world, far off the ranch (the classroom's way): `size`
 * (width, height, depth, m: the back wall is `depth / 2` behind its middle), the floor, walls and
 * ceiling running on to the front wall `front` m in front of the middle, behind the camera (it
 * shows in the mirror). The camera fits the room as `fit` says (wider than the ranch's, as the
 * classroom's). Painted planks run round the bottom of the walls to `planks.wainscot` m up (each
 * `planks.wall` wide), under a rail, the wall plain above; the floor is boards `planks.floor` wide,
 * a `planks.seam` m seam between each. Ceiling beams across at each `beams.at` (z), `beams.size` m
 * square. A window in the back wall (`window.at`: x, its middle's height; `size`) with daylight in
 * it and a curtain `window.curtain` m wide either side; bunting across the back wall, `bunting.flags`
 * little flags `size` m tall, sagging `sag` m in the middle from `y`.
 *
 * Her wardrobe stands against the back wall (`wardrobe.at`: x, z; `size`: width, height, depth),
 * two doors with round knobs and a heart on top `heart` m across; her bed along the left wall
 * (`bed.at`: its middle; `size`: width, height, length); a little table by it (`table`) with a
 * lamp (`lamp`: its shade `size` m, glowing, with a soft `halo`); a round rag rug (`rug`) in the middle,
 * `radius` m, in even `rings` of colour from its edge in.
 *
 * The mirror (`mirror`, see `mirrorSchema`) stands on the floor on two feet (`stand`: how far apart
 * and how long, m), and she stands before it at `spot` (x, z), facing it. Each time she puts
 * something on she turns round once (`twirlS`) in a dance pose (`poses`, Brandon and Cassie, Dec
 * 10): one picked at random each twirl (never the one before), from the seeded randomness
 * (`pose.seed`). She eases into it over `pose.inS` as the turn starts, holds it through the turn
 * and `pose.holdS` after it, facing her mirror, then eases her arms and legs back over `pose.outS`.
 * The picker's pictures are her doll drawn `picture.px`
 * square: her head for a hair style (`picture.hair`), her shirt for a shirt (`picture.shirt`). Her
 * mirror's rows (hair, the tabs of her shirt drawers, the open drawer's shirts) are each one rail
 * that scrolls when it holds more than fits, with the stable's arrows `picks.arrowPx` across; a
 * drawer opens over `picks.openMs` ms, and a tab with shirts she hasn't seen twinkles every
 * `picks.sparkleS` s.
 *
 * So she can see what she's put on, front and back as she turns (Brandon, Dec 17), her mirror's rows
 * (all but the shirts / umbrellas switch) dim to `fade.opacity` over `fade.outS` s the moment she
 * picks a hair style, shirt or umbrella, stay dim through the twirl (or the umbrella's turn), then
 * come back over `fade.inS` s. Dim, not hidden: a tap on a dim button works at once.
 */
export const homeSchema = z.object({
  at: vec3,
  size: vec3,
  front: positive,
  fit: fitShape,
  colours: z.object({
    wall: paletteKey,
    plank: paletteKey,
    plankDark: paletteKey,
    rail: paletteKey,
    floor: paletteKey,
    floorDark: paletteKey,
    seam: paletteKey,
    ceiling: paletteKey,
    beam: paletteKey,
    background: paletteKey,
    bounce: paletteKey,
    daylight: paletteKey,
    sill: paletteKey,
    curtain: paletteKey,
    wardrobe: paletteKey,
    wardrobeTrim: paletteKey,
    knob: paletteKey,
    heart: paletteKey,
    bed: paletteKey,
    quilt: paletteKey,
    pillow: paletteKey,
    lamp: paletteKey,
    door: paletteKey,
  }),
  quiltPatches: z.array(paletteKey).min(1),
  bunting: z.object({
    y: positive,
    sag: z.number().min(0),
    flags: z.int().min(2).max(40),
    size: positive,
    colours: z.array(paletteKey).min(1),
  }),
  planks: z.object({ wall: positive, floor: positive, seam: positive, wainscot: positive }),
  beams: z.object({ at: z.array(z.number()), size: positive }),
  window: z.object({ at: vec2, size: vec2, curtain: positive }),
  wardrobe: z.object({ at: vec2, size: vec3, heart: positive }),
  bed: z.object({ at: vec2, size: vec3 }),
  table: z.object({ at: vec2, size: vec3 }),
  lamp: z.object({ size: positive, halo: positive }),
  rug: z.object({ at: vec2, radius: positive, rings: z.array(paletteKey).min(1) }),
  mirror: mirrorSchema,
  stand: z.object({ apart: positive, foot: positive }),
  spot: vec2,
  twirlS: positive,
  pose: z.object({
    inS: positive,
    holdS: z.number().min(0),
    outS: positive,
    seed: z.string().min(1),
  }),
  poses: z.array(jointsSchema.extend({ id: z.string().regex(/^[a-z]+$/) })).min(2),
  picture: z.object({
    px: z.int().min(32).max(512),
    hair: dollShotSchema,
    shirt: dollShotSchema,
  }),
  picks: z.object({ arrowPx: positive, openMs: positive, sparkleS: positive }),
  fade: z.object({
    opacity: z.number().min(0.02).max(1),
    outS: positive,
    inS: positive,
  }),
  camera: z.object({
    inside: z.object({ eye: vec3, look: vec3, upright: z.object({ eye: vec3, look: vec3 }) }),
    mirror: z.object({ eye: vec3, look: vec3 }),
  }),
  door: doorSchema,
});

/**
 * The home-screen app (queue 32, src/data/app.ts): the manifest's words and colours (palette names),
 * the icons' sizes and look, and the offline cache's rules. `name` may hold `{hero}`, her name.
 */
const folder = z.string().regex(/^[a-z0-9-]+$/, 'one folder: lower case, digits and dashes');
const iconPx = z.number().int().min(16).max(1024);
export const appSchema = z.object({
  name: z.string().min(1),
  shortName: z.string().min(1).max(15, 'home screens cut a label longer than about 15 letters'),
  description: z.string().min(1),
  display: z.enum(['fullscreen', 'standalone', 'minimal-ui', 'browser']),
  displayOverride: z.array(z.enum(['fullscreen', 'standalone', 'minimal-ui', 'browser'])),
  fullscreenOnTap: z.boolean(),
  orientation: z.enum(['any', 'natural', 'portrait', 'landscape']),
  themeColour: paletteKey,
  backgroundColour: paletteKey,
  icons: z.object({
    dir: folder,
    any: z.array(iconPx).min(1),
    maskable: z.array(iconPx).min(1),
    apple: iconPx,
    favicon: iconPx,
    look: z.object({
      unicorn: z.string().min(1),
      /** The sky, top to bottom. */
      sky: z.tuple([paletteKey, paletteKey]),
      bands: z.array(paletteKey).min(1),
      /** Past 0.5, the arc's ends run off the icon's sides. */
      arcRadius: z.number().positive().max(1),
      arcDrop: z.number().min(-0.5).max(0.5),
      bandShare: share,
      face: share,
      /** A launcher may cut a maskable icon to a circle 80% of its width across: keep inside it. */
      maskableFace: z.number().positive().max(0.8),
      faceDrop: z.number().min(-0.5).max(0.5),
      shadow: z.object({ colour: paletteKey, opacity: share, blurShare: share }),
      renderPx: z.number().int().min(256).max(2048),
    }),
  }),
  offline: z.object({
    networkTimeoutMs: positive,
    media: z.array(folder),
    network: z.array(folder).min(1),
    cachePrefix: folder,
  }),
});

/** A band of the spectrum (Hz): [lowest, highest]. */
const bandSchema = z.tuple([z.number().min(0), positive]);

/** How one band's onsets are found (core/beat.ts's OnsetTuning). */
const onsetSchema = z.object({
  band: bandSchema,
  averageS: positive,
  sensitivity: z.number().min(1),
  minRise: share,
  gapS: z.number().min(0),
  fullRatio: z.number().min(1),
});

/** Where a title tour stop is: out on the ranch, or inside one of the buildings. */
export const tourPlaces = ['ranch', 'stable', 'home', 'school'] as const;

/** A tour camera: where it is and what it looks at (the world's m, or a room's own frame inside). */
const tourShotSchema = z.object({ eye: vec3, look: vec3 });

/**
 * The title screen (queue 30): her logo in a frame over the sky, a real loading bar that turns into
 * the Play button, the song (streamed) with the logo bouncing to its beat, and a slow tour of the
 * ranch behind it. See src/data/title.ts.
 */
export const titleSchema = z.object({
  logo: z.object({
    /** The line over the name; `{name}` is the hero's. */
    owner: z.string().min(1),
    name: z.string().min(1),
    /** A frame in `frames`: its beads go round the logo. */
    frame: z.string().min(1),
    beads: z.number().int().min(8),
    /** Its size (the page's px: width, height). */
    size: z.tuple([positive, positive]),
  }),
  colours: z.object({ ink: paletteKey, gold: paletteKey, sky: paletteKey, skyHigh: paletteKey }),
  button: z.object({ word: z.string().min(1), picture: z.string().min(1), pulseS: positive }),
  song: z.object({
    /** Under public/: one swap for another song. */
    file: z.string().min(1),
    volume: share,
    fadeOutS: positive,
  }),
  loading: z.object({
    shares: z.object({
      code: share,
      models: share,
      build: share,
      compile: share,
      song: share,
    }),
    easeS: z.number().min(0),
  }),
  worldFadeS: positive,
  beat: z.object({
    fftSize: z.union([
      z.literal(256),
      z.literal(512),
      z.literal(1024),
      z.literal(2048),
      z.literal(4096),
    ]),
    smoothing: z.number().min(0).max(0.99),
    kick: onsetSchema,
    spring: z.object({
      least: z.number().min(0),
      most: z.number().min(0),
      cap: positive,
      stiffness: positive,
      damping: z.number().min(0),
    }),
    sparkle: onsetSchema,
    sparkles: z.number().int().min(0),
  }),
  tour: z.object({
    fadeS: positive,
    stops: z
      .array(
        z.object({
          id: z.string().min(1),
          place: z.enum(tourPlaces),
          holdS: positive,
          from: tourShotSchema,
          to: tourShotSchema,
        }),
      )
      .min(1),
  }),
  play: z.object({ flyS: positive }),
});

/**
 * A crop (queue 34): a treat grown in the greenhouse's beds (its name is a treat, as the apples'
 * are: in her basket, a unicorn's favourite, what brings a wild one). Planted (a seed, `seed` its
 * colour) it's thirsty; watered once (the can's first drop waters it all the way: Brandon, Dec 12,
 * "only require watering once per growth cycle"), it's ready `growS` of play later (wherever it was
 * watered: a bush back at its leaves fruits again in `growS` too; one time for all, Dec 13). Its
 * `stages` (ids, from `at` that share of `growS` grown, in order) pop in as it grows; grown all
 * the way it's ready, picked as `pick` says (carrots are tugged up by their leaves, strawberries
 * tapped off the bush: queue 35), `picks` times (a carrot once, a bush's berries one tap each).
 * Then its spot's empty again; or, with `regrows` (a stage's id: a strawberry bush stays, Brandon,
 * Dec 12), it goes back to that stage, thirsty, and a watering grows it on to ready again.
 * `model` is the plush model that draws it,
 * and `colours` its look's palette names: its `fruit` (a carrot's root, a berry) and a `deep`
 * shade of it, its `leaf` and a `light` green; a strawberry's `flower` and `speck` (its seeds).
 */
export const cropSchema = z.object({
  model: z.enum(['carrot', 'strawberry']),
  colours: z.object({
    fruit: paletteKey,
    deep: paletteKey,
    leaf: paletteKey,
    light: paletteKey,
    flower: paletteKey.optional(),
    speck: paletteKey.optional(),
  }),
  seed: paletteKey,
  growS: positive,
  stages: z
    .array(z.object({ id: z.string().regex(/^[a-z]+$/), at: z.number().min(0).lt(1) }))
    .min(1),
  pick: z.enum(['tug', 'tap']),
  picks: z.int().min(1).max(8),
  regrows: z
    .string()
    .regex(/^[a-z]+$/)
    .optional(),
});

/**
 * The greenhouse (queue 34): its outside is the ranch's `spots.greenhouse`; inside, built `at` (x,
 * y, z) far off the ranch, a glass room `size` (width, height to the eaves, depth: the back wall
 * `depth / 2` behind its middle), the roof's ridge `roof` over the eaves, its walls running on to
 * the front wall `front` in front of the middle (behind the camera), fitted as `fit` says. Glass
 * panes `pane` wide over a `base` tall (the glass `glass` solid, here and on the ranch). Underfoot
 * (`floor`) is grass in the `grass` colour, with the ranch path's stepping stones (`ranch.paths`:
 * their size, gap, colour and look) along each of `stones` (from, to: x, z).
 *
 * The potting bench along the back (`bench`: its middle, its top's size) holds a seed basket for
 * each bed (endless seeds, `seeds` their size; each bed's at `seeds` along the bench) and the
 * watering can (`can.x`). Her crates stand by the beds (`crates`), holding the crops she has. Each of the `beds` grows one
 * `crop` (a name in the crops), `cols` × `rows` spots `apart` m apart round its middle `at`: in a
 * raised wooden bed `height` tall (`look: 'bed'`), or each in a raised terracotta strawberry jar
 * that tall (`look: 'jar'`, queue 35: `jar` its shape). A `planted` bed has its crop in every spot
 * at a new game (at its `regrows` stage, thirsty) and no seed basket; otherwise she plants it from
 * its basket at `seeds` along the bench.
 *
 * Planting: a seed dragged from a basket rides `seed.lift` over the soil, where things land
 * (`settings.aim`) above her finger; let go within `seed.reach` of an empty spot of its crop's, it's planted
 * there.
 * Watering: the can, picked up, rides `can.lift` over the soil (where things land, above her finger);
 * over a bed it tips `tipDeg` over `tipS` and pours from its rose onto the crop within `reach`,
 * `drops` drops falling; let go, it's back on the bench over `homeS`. Tugging: a finger within
 * `tug.grabPx` of a ready carrot's leaves pulls it up; pulled `pullShare` of the screen's short
 * side, it's out (rising `rise` m and wobbling `wobbleDeg` till then), and it arcs into her basket
 * over `flyS`, `arc` m up at the top. Tapping (queue 35): a tap within `tap.grabPx` of a ripe
 * berry picks it: it swells `popScale` over `popS` with a `burst` of sparkles and a `pop` (a
 * stand-in chime), then arcs into her basket as a tugged carrot does. `plant` is how crops look
 * (sizes in m, a stage's share of `ready`, a ready root `carrot` long; `bush`: a strawberry bush's
 * leaves, flowers and berries), `quick` the share
 * of their times ?quickgrow grows them in, `camera.inside` the view (held upright, its own), `door`
 * its door, and `bubble.above` how far over its ridge the bubble floats on the ranch while a crop's
 * ready (`size` times a unicorn's following her, `mapSize` on the map; with more than one crop
 * ready, each crop's picture for `turnS` in turn).
 */
export const greenhouseSchema = z.object({
  at: vec3,
  size: vec3,
  roof: positive,
  front: positive,
  fit: fitShape,
  /**
   * Its camera looks down too steeply to see any sky through the glass, so the skyline's backdrop
   * is tipped this far (degrees) down toward it: the hills behind its hedge, sky and clouds in the
   * panes above.
   */
  skyTiltDeg: z.number().min(0).max(80),
  colours: z.object({
    glass: paletteKey,
    shine: paletteKey,
    frame: paletteKey,
    base: paletteKey,
    sky: paletteKey,
    background: paletteKey,
    bounce: paletteKey,
    bench: paletteKey,
    benchDark: paletteKey,
    bed: paletteKey,
    bedDark: paletteKey,
    soil: paletteKey,
    soilWet: paletteKey,
    patch: paletteKey,
    basket: paletteKey,
    weave: paletteKey,
    can: paletteKey,
    canDeep: paletteKey,
    pot: paletteKey,
    leaf: paletteKey,
    water: paletteKey,
    sparkle: paletteKey,
    glow: paletteKey,
  }),
  pane: positive,
  base: positive,
  glass: share,
  floor: z.object({
    grass: paletteKey,
    stones: z.array(z.object({ from: vec2, to: vec2 })).min(1),
  }),
  bench: z.object({ at: vec2, size: vec3 }),
  seeds: z.object({ radius: positive, height: positive }),
  pots: z.array(z.number()),
  crates: cratesSchema,
  beds: z
    .array(
      z.object({
        crop: name,
        look: z.enum(['bed', 'jar']),
        at: vec2,
        planted: z.boolean(),
        seeds: z.number().optional(),
        cols: z.int().min(1).max(6),
        rows: z.int().min(1).max(4),
        apart: positive,
        stagger: z.number(),
        height: positive,
      }),
    )
    .min(1),
  // A strawberry jar (queue 35): a tall terracotta pot `radius` round its belly (`foot` and
  // `mouth` round its foot and mouth, its lip `lip` thick, its soil `soil` below it), with `pockets` cupped pockets
  // `pocket` across round its sides (their heights shares of its height), in `colour` and a
  // `deep` shade inside its pockets and mouth.
  jar: z.object({
    radius: positive,
    foot: positive,
    mouth: positive,
    lip: positive,
    soil: positive,
    pocket: positive,
    pockets: z.array(z.object({ deg: z.number(), up: share })),
    mirrorRows: z.boolean(),
    colour: paletteKey,
    deep: paletteKey,
  }),
  can: z.object({
    x: z.number(),
    size: positive,
    lift: positive,
    tipDeg: z.number().min(10).max(90),
    tipS: positive,
    reach: positive,
    homeS: positive,
    drops: z.int().min(1).max(64),
    sparkleS: positive,
    burst: z.int().min(1).max(12),
  }),
  seed: z.object({ size: positive, lift: positive, reach: positive }),
  timer: z.object({
    colour: paletteKey,
    opacity: share,
    width: positive,
    radius: z.number().positive().max(0.5),
    segments: z.int().min(8).max(128),
  }),
  cues: z.object({
    pulse: share,
    pulseS: positive,
    faint: share,
    ring: z.number().positive().max(0.5),
    hop: positive,
    hopS: positive,
    hopEveryS: positive,
  }),
  tug: z.object({
    grabPx: positive,
    pullShare: share,
    rise: positive,
    wobbleDeg: z.number().min(0),
    flyS: positive,
    arc: z.number().min(0),
  }),
  tap: z.object({
    grabPx: positive,
    popS: positive,
    popScale: z.number().min(1),
    burst: z.int().min(0).max(12),
    flyS: positive,
    pop: z.lazy(() => chimeSchema),
  }),
  plant: z.object({
    mound: positive,
    ready: positive,
    carrot: positive,
    root: positive,
    sprout: share,
    leaves: share,
    bush: z.object({
      size: positive,
      leaves: z.int().min(2).max(9),
      stem: positive,
      leaflet: positive,
      teeth: z.int().min(0).max(12),
      droopDeg: z.number().min(0).max(80),
      flower: positive,
      berry: positive,
      stalk: positive,
      topDeg: z.number().min(-90).max(90),
      pocket: share,
      lollDeg: z.number().min(0).max(90),
    }),
    popS: positive,
    drop: z.object({ size: positive, above: positive, bob: z.number().min(0) }),
    sparkles: z.object({ count: z.int().min(0).max(24), size: positive, s: positive }),
  }),
  quick: z.number().positive().max(1),
  camera: z.object({
    inside: z.object({ eye: vec3, look: vec3, upright: z.object({ eye: vec3, look: vec3 }) }),
  }),
  door: doorSchema,
  bubble: z.object({ above: positive, size: positive, mapSize: positive, turnS: positive }),
});

/**
 * The skyline (Brandon, Dec 15: "The sky is boring now and the space outside the farm"): what's
 * past the ranch's edges, there to frame it and never to compete with it. Looks only. (He picked
 * the snowy peaks over the hills alone: "B. I like the rainbow tho".)
 *
 * The backdrop (the sky, the clouds, the hills and any peaks) is drawn behind everything, centred
 * on the camera: its sizes are metres as if it were really that far off, shrunk to `fit` m round
 * the camera. `sky` fades from `horizon` to `high` by `topDeg` above the horizon (`curve` under 1 keeps
 * more of the pale near the horizon). `clouds`: `count` of them from `seed`, each `puffs` squashed
 * blobs (`squash`: their height over their width) in a row `size` m long, `distance` m off and
 * `liftDeg` above the horizon (every other one in the lower half of that, so some are always low
 * enough for a camera that looks down), white on top and `under` beneath, all drifting round at `driftDegS`. `hills`:
 * rings of rolling hills from the nearest out, each `distance` m off, its crest between `height`'s
 * two (m) over `waves` rolls round the ring (from `seed`), its `colour` mixed `haze` of the way to
 * the horizon's (aerial perspective); the nearest stands in the far grass's haze (`scene.fog`'s
 * colour), so no paler stripe shows between the grass and the hills.
 * `treeline`: clumps of the nature kit's `models` on the ground round the ranch, on an oval
 * (`radii` m across and deep, about `at`), `clumps` of `trees` each within `spread` m, sized
 * `scale`, merged in `sectors` so the phone skips those off screen; none within `radius` of each
 * `clear` spot (the lane she first comes in by). `peaks`: big rounded mountains far behind the
 * hills, each at `bearingDeg` round from north (−z) toward east, `widthDeg` across and `height` m
 * tall at `distance`, `colour` with `snow` over the top `snowShare` of it. `rainbow`: a see-through
 * arc standing on the horizon at `bearingDeg`, `distance` m off past the clouds, `radius` m to its
 * outer edge and `width` m across its bands (`colours`, from the outside in), each `strength`
 * solid at the arc's top; `show` is how much of it shows (0 none, 1 all: the view fades it between).
 */
export const skylineSchema = z.object({
  fit: positive,
  sky: z.object({
    high: paletteKey,
    horizon: paletteKey,
    topDeg: positive.max(90),
    curve: positive,
  }),
  clouds: z.object({
    seed: z.string().min(1),
    count: z.number().int().min(0),
    distance: z.tuple([positive, positive]),
    liftDeg: z.tuple([positive, positive.max(89)]),
    size: z.tuple([positive, positive]),
    puffs: z.tuple([z.number().int().positive(), z.number().int().positive()]),
    squash: positive.max(1),
    colours: z.object({ top: paletteKey, under: paletteKey }),
    underShare: share,
    driftDegS: z.number().min(0),
  }),
  hills: z.array(
    z.object({
      seed: z.string().min(1),
      distance: positive,
      height: z.tuple([positive, positive]),
      waves: z.number().int().positive(),
      colour: paletteKey,
      haze: share,
    }),
  ),
  treeline: z.object({
    seed: z.string().min(1),
    at: vec2,
    radii: z.tuple([positive, positive]),
    clumps: z.number().int().min(0),
    trees: z.tuple([z.number().int().positive(), z.number().int().positive()]),
    spread: positive,
    models: z.array(name).min(1),
    scale: z.tuple([positive, positive]),
    sectors: z.number().int().positive(),
    clear: z.array(z.object({ at: vec2, radius: positive })),
  }),
  peaks: z.array(
    z.object({
      bearingDeg: z.number(),
      widthDeg: positive.max(180),
      distance: positive,
      height: positive,
      colour: paletteKey,
      haze: share,
      snow: paletteKey,
      snowShare: share,
    }),
  ),
  rainbow: z.object({
    show: share,
    bearingDeg: z.number(),
    distance: positive,
    radius: positive,
    width: positive,
    colours: z.array(paletteKey).min(2),
    strength: share,
  }),
});

/** The weather's little reactions (`weather.reactions`): see `weatherSchema`. */
const reactionsSchema = z.object({
  /** A shower must be at least this hard (0 to 1) for a unicorn to react. */
  minRain: share,
  /** Seconds after a shower's start to the first reaction (between the two), then between each. */
  firstS: z.tuple([positive, positive]),
  everyS: z.tuple([positive, positive]),
  /** The share of reactions that are a shake (the rest a shiver). */
  shakeShare: share,
  /** A wet-dog shake: its head swings side to side `shakes` times over `seconds`, `headDeg` each way, its body rolling `rollDeg`. */
  shake: z.object({
    seconds: positive,
    shakes: z.int().min(1),
    headDeg: z.number().min(0).max(60),
    rollDeg: z.number().min(0).max(20),
  }),
  /** A shiver: its body trembling at `hz` for `seconds` (`rollDeg` side to side, `turnDeg` round, a `hop` m up and down), fading out. */
  shiver: z.object({
    seconds: positive,
    hz: positive,
    rollDeg: z.number().min(0).max(10),
    turnDeg: z.number().min(0).max(10),
    hop: z.number().min(0).max(0.05),
  }),
});

/**
 * The weather (src/data/weather.ts, core/weather.ts): a shower every `everyS` (s of play, between
 * its two) lasting `rainS`, never before `firstAfterS` of a game's play; coming in and going over
 * `easeS`. `waters`: what the rain does (a thirsty tree or seed as her hose with its valve `valve`
 * open; the trough from empty to full in `troughS`). `rainbow`: after `clearS` it fades in over
 * `fadeInS`, holds `holdS` and fades out over `fadeOutS`; Dad's `line` is said `sayAtS` into its
 * fading in, and `lift` is the camera's look up at it (eased back `back` m and `down` m lower,
 * looking `lookUp` m higher, for `liftS`, `easeS` each way). `look` and `sound`: the view's.
 */
export const weatherSchema = z.object({
  seed: z.string().min(1),
  firstAfterS: z.number().min(0),
  everyS: z.tuple([positive, positive]),
  rainS: positive,
  easeS: positive,
  waters: z.object({ valve: share, troughS: positive }),
  rainbow: z.object({
    clearS: z.number().min(0),
    fadeInS: positive,
    holdS: positive,
    fadeOutS: positive,
    sayAtS: z.number().min(0),
    line: name,
    lift: z.object({
      liftS: positive,
      easeS: positive,
      back: z.number().min(0),
      down: z.number().min(0),
      lookUp: z.number().min(0),
    }),
  }),
  look: z.object({
    drops: z.number().int().positive(),
    box: vec3,
    fall: positive,
    slant: z.number(),
    length: positive,
    width: positive,
    near: z.number().min(0),
    reach: positive,
    colour: paletteKey,
    opacity: share,
    sky: paletteKey,
    cloud: paletteKey,
    haze: paletteKey,
    gloom: z.object({ sky: share, clouds: share, land: share, haze: share }),
    dim: share,
  }),
  reactions: reactionsSchema,
  sound: z.object({
    volume: share,
    lowHz: positive,
    highHz: positive,
    roof: z.object({
      volume: share,
      lowHz: positive,
      highHz: positive,
      rate: positive,
      glideS: positive,
    }),
  }),
});

/**
 * Her umbrella (src/data/umbrella.ts; the rules are in core/umbrella.ts): when it rains while she's
 * out of doors she opens the one she's chosen, and shuts it when it clears. `rain`: it opens as a
 * shower reaches `openAt` (0 to 1) and shuts when it falls below `closeBelow`. `shape` (m, in its own
 * frame: the grip at the origin, the shaft up y): the canopy `radius` at its rim and `rise` from its
 * rim's plane to its apex, `shaft` from the grip to the apex, the stick's and the tip's radii, its
 * `hook`, how far the rim's `scallop`s lift between the ribs (a share of the radius), the `trim`
 * band's share of the canopy's slope, and how finely the canopy is cut (`rings` down it, `across`
 * each panel). `hold`: how she holds it (`arm`, her left or right): the grip's place `at` her body
 * (x toward the arm's side, m) and where it starts `from` (down by her hand), the umbrella's `tilt`
 * toward her head and `lean` back (degrees), how far it's `pitched` forward while it comes up, and
 * the arm's `pose` while she holds it. `open`: opening takes `openS` and shutting `closeS`; the arm
 * rises over the first `armEnd` of it while the canopy springs open from `popStart` on (`furl`: its
 * width while shut, a share of full, `overshoot`: how far it springs past full).
 */
export const umbrellaSchema = z.object({
  /** The shapes only umbrellas wear (view/umbrellaMarks.ts draws each), besides the unicorns' marks. */
  marks: z.array(name),
  rain: z.object({ openAt: share, closeBelow: share }),
  shape: z.object({
    radius: positive,
    rise: positive,
    shaft: positive,
    stick: positive,
    tip: positive,
    hook: z.object({ radius: positive, thickness: positive }),
    scallop: share,
    trim: share,
    rings: z.int().min(2),
    across: z.int().min(1),
  }),
  hold: z.object({
    arm: z.enum(['left', 'right']),
    at: vec3,
    from: vec3,
    tiltDeg: z.number().min(-45).max(45),
    mirrorTiltDeg: z.number().min(-45).max(45),
    leanDeg: z.number().min(-45).max(45),
    pitchedDeg: z.number().min(-180).max(180),
    pose: limbSchema,
  }),
  open: z.object({
    openS: positive,
    closeS: positive,
    armEnd: share,
    popStart: share,
    furl: share,
    overshoot: z.number().min(0).max(4),
  }),
});

/**
 * The holidays whose presents unlock by themselves (src/data/holidays.ts; the rules are in
 * core/holidays.ts): each says when it `arrives` and what it hands over: shirts (names in the
 * wardrobe) and umbrellas (ids; the umbrella feature defines their designs); none is fine: nothing
 * to unlock. Its presents come in one box, with its `mark` (a picture, in a palette colour) on the
 * bow.
 *
 * `arrives` is either `date`, with its `when` (`fixed` is a month and day every year, `nth` the nth
 * weekday of a month (weekday 0 is Sunday), `easter` Easter Sunday by the Gregorian computus), or
 * `return`: the next time she opens the game after her first play, whatever the day (Brandon, Dec
 * 17: Christmas's come the second time she opens it, "so she isn't overwhelmed").
 */
const holidayWhenSchema = z.discriminatedUnion('rule', [
  z.object({
    rule: z.literal('fixed'),
    month: z.int().min(1).max(12),
    day: z.int().min(1).max(31),
  }),
  z.object({
    rule: z.literal('nth'),
    month: z.int().min(1).max(12),
    weekday: z.int().min(0).max(6),
    nth: z.int().min(1).max(4),
  }),
  z.object({ rule: z.literal('easter') }),
]);
export const holidaysSchema = z.array(
  z.object({
    id: name,
    arrives: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('date'), when: holidayWhenSchema }),
      z.object({ kind: z.literal('return') }),
    ]),
    /**
     * The picture on its box's bow: a shape (any text for now; one the drawings (view/markShape.ts)
     * haven't got gets a plain bow) and a colour (a palette name).
     */
    mark: z.object({ shape: z.string().min(1), colour: name }).optional(),
    shirts: z.array(name),
    umbrellas: z.array(name),
  }),
);

/**
 * The seasons (src/data/seasons.ts; the rules are in core/seasons.ts): a stretch of the calendar
 * in which the ranch is dressed up by itself (Christmas: a tree, fairy lights, wreaths, presents,
 * a snowman, snow falling). A season is a window (`from` and `to`, each [month, day], both days
 * inside it; one that runs over New Year has `to` before `from`), its `decor` (pieces, each its own
 * kind, built once and merged: see view/season.ts), its snowfall (null: none) and its greeting
 * card (null: none). Adding a season (Halloween's pumpkins) is adding data. `look` is how the lights
 * and the snow are drawn, and `card` the greeting card's.
 *
 * Positions: `at` is x, z on the ranch's ground (m); a piece on a building (`spot`) is measured
 * from the building's own middle in its own frame (x across its front, y up, z out of its front
 * from the middle of it: `out` m off its wall so the glow isn't cut by it). A piece with no `spot`
 * is in the world.
 */
const buildingSpot = z.enum(['stable', 'house', 'school', 'greenhouse']);
const monthDay = z.tuple([z.int().min(1).max(12), z.int().min(1).max(31)]);
const decorSchema = z.discriminatedUnion('kind', [
  // A fir of stacked cones with baubles hung over it, a star on top and a spiral of lights.
  z.object({
    kind: z.literal('tree'),
    at: vec2,
    // Its footprint on the ground (half its width and depth, m): what nobody walks through. Less
    // than the lowest tier's reach (`radius`): a hem of branches is brushed past, the trunk's solid.
    solid: vec2,
    height: positive,
    radius: positive,
    tiers: z.int().min(1).max(8),
    trunk: z.object({ radius: positive, height: positive }),
    colours: z.object({
      leaf: paletteKey,
      leafLight: paletteKey,
      trunk: paletteKey,
      star: paletteKey,
    }),
    star: positive,
    baubles: z.object({
      count: z.int().min(0),
      size: positive,
      colours: z.array(paletteKey).min(1),
      seed: z.string().min(1),
    }),
    lights: z.object({ bulbs: z.int().min(0), turns: positive, out: z.number().min(0) }),
  }),
  // Wrapped boxes in a heap: each at an offset from `at`, a size (w, h, d), turned `yaw`, with a
  // ribbon across it and a bow on top.
  z.object({
    kind: z.literal('presents'),
    at: vec2,
    // The heap's footprint (half its width and depth, m, about `at`): nobody walks through it.
    solid: vec2,
    ribbon: positive,
    boxes: z
      .array(
        z.object({
          at: vec2,
          size: vec3,
          yaw: z.number(),
          colour: paletteKey,
          ribbon: paletteKey,
        }),
      )
      .min(1),
  }),
  // A wreath with a bow, hung on a building's front.
  z.object({
    kind: z.literal('wreath'),
    spot: buildingSpot,
    at: vec2,
    radius: positive,
    thickness: positive,
    colours: z.object({ wreath: paletteKey, bow: paletteKey, berries: paletteKey }),
  }),
  // A string of lights along `path` (points joined in a row), each stretch between a scallop's
  // ends hanging `sag` m below the straight line, with a bulb about every `bulbM` m.
  z.object({
    kind: z.literal('lights'),
    spot: buildingSpot.nullable(),
    path: z.array(vec3).min(2),
    bulbM: positive,
    scallopM: positive,
    sag: z.number().min(0),
    out: z.number().min(0),
  }),
  // A snowman of three balls: a scarf, a carrot nose, coal eyes and buttons.
  z.object({
    kind: z.literal('snowman'),
    at: vec2,
    yaw: z.number(),
    // His footprint (half his width and depth, m): nobody walks through him.
    solid: vec2,
    height: positive,
    colours: z.object({
      snow: paletteKey,
      nose: paletteKey,
      coal: paletteKey,
      scarf: paletteKey,
      arms: paletteKey,
    }),
  }),
  // Snow lying on a pitched roof: on each of its two slopes (the line from the ridge, at `apexY`,
  // out `across` m to the eave, `eaveY` high: the roof's own lines, in the building's frame) a
  // slab `thick` thick, `lift` above that line, `along` m long (the ridge's length, less a margin)
  // and covering `cover` of the slope from the ridge down (so the eave's colour still shows).
  // `ridge` is the way the ridge runs: `depth` (a gable to the front: the barn, her house) or
  // `width` (a slope to the front: the schoolhouse).
  z.object({
    kind: z.literal('roofSnow'),
    spot: buildingSpot,
    ridge: z.enum(['depth', 'width']),
    across: positive,
    apexY: z.number(),
    eaveY: z.number(),
    lift: z.number().min(0),
    along: positive,
    thick: positive,
    cover: share,
    colour: paletteKey,
  }),
  // A flat patch of snow on the grass (an ellipse: `radius` across and along, turned `yaw`).
  z.object({
    kind: z.literal('drift'),
    at: vec2,
    radius: vec2,
    yaw: z.number(),
    colour: paletteKey,
  }),
]);
export const seasonsSchema = z.object({
  // The ground the dressed-up ranch has made solid (a box each: where, turned, half its width and
  // depth). Empty here: `withSeason` (core/seasons.ts) fills it with the season's footprints when
  // the game opens in one, so the walking rules (core/walk.ts) go round its tree and snowman.
  dressing: z.array(z.object({ at: vec2, yaw: z.number(), half: vec2 })),
  list: z.array(
    z.object({
      id: name,
      from: monthDay,
      to: monthDay,
      decor: z.array(decorSchema),
      // Snow: between `light` and `heavy` of a full fall (0 to 1), a flurry of `heavyS` s every
      // `cycleS` s of play, easing in and out over `easeS` (never saved: a game opens in light snow).
      snow: z
        .object({
          light: share,
          heavy: share,
          cycleS: positive,
          heavyS: positive,
          easeS: positive,
        })
        .nullable(),
      // The first greeting of the day: `line`, then her name and !, over `icon`s on a card.
      greeting: z
        .object({ line: z.string().min(1), icons: z.array(z.string().min(1)).min(1) })
        .nullable(),
    }),
  ),
  look: z.object({
    // The bulbs: a core `bulbM` across with a glow of `glowM` round it (m), `glow` bright (0 to 1),
    // twinkling `twinkle.hz` times a second (between the two, each bulb its own) by `twinkle.depth`
    // of its brightness; the colours (palette) go round the string in order.
    lights: z.object({
      colours: z.array(paletteKey).min(1),
      bulbM: positive,
      glowM: positive,
      glow: share,
      twinkle: z.object({ hz: z.tuple([positive, positive]), depth: share }),
    }),
    // The snow: `flakes` in a box (m: across, up, deep) ahead of the camera, falling `fall` m/s,
    // swaying `sway` m across about `swayHz` times a second, `size` m across (never under `minShare`
    // of its distance, so a far one still shows), none within `near` m of the camera, the colour and
    // its opacity.
    snow: z.object({
      flakes: z.int().min(1),
      box: vec3,
      fall: positive,
      sway: z.number().min(0),
      swayHz: positive,
      size: positive,
      minShare: z.number().min(0),
      near: z.number().min(0),
      colour: paletteKey,
      opacity: share,
    }),
    // How far above the ground the drifts lie (m), clear of the grass's own depth.
    driftLift: positive,
    // The tree's lights are a switch (a tap on it): its tap target is the tree grown by `tapPad` m,
    // its bulbs ease on and off over `fadeS`, flaring by `flash` (more of their glow, at once) that
    // dies away over `flashS` as they come on, and dimmed to `dim` of their colour when off; the
    // chime it makes either way (a recorded sample if it names one, else the notes).
    tree: z.object({
      tapPad: z.number().min(0),
      fadeS: positive,
      flash: z.number().min(0),
      flashS: positive,
      dim: share,
      chimes: z.object({ on: chimeSchema, off: chimeSchema }),
    }),
  }),
  // The greeting card: sizes (the page's px), colours (palette) and the pop's timing.
  card: z.object({
    widthPx: positive,
    iconPx: positive,
    textPx: positive,
    tickPx: positive,
    dim: paletteKey,
    dimShare: share,
    paper: paletteKey,
    ink: paletteKey,
    trim: z.array(paletteKey).min(2),
    tick: paletteKey,
  }),
});
export type Seasons = z.output<typeof seasonsSchema>;
export type Season = Seasons['list'][number];
export type Decor = Season['decor'][number];

export const gameDataShape = z.object({
  hero: heroSchema,
  palette: paletteSchema,
  wardrobe: wardrobeSchema,
  /** The holidays whose shirts unlock by themselves (src/data/holidays.ts). */
  holidays: holidaysSchema,
  /** The seasons that dress the ranch up by the calendar (src/data/seasons.ts). */
  seasons: seasonsSchema,
  /** Every unicorn's traits, by name. */
  herd: z.record(z.string(), traitsSchema),
  /** How a foal looks, from its parents. */
  foals: foalsSchema,
  wedding: weddingSchema,
  /** The family photos: drawn, hung on her wall, and opened big. */
  photos: photosSchema,
  /** The marks a unicorn can have on its flank. */
  marks: z.array(z.string().min(1)).min(1),
  /** The apples the tree grows, each its own colour. */
  apples: z.record(z.string(), z.object({ colour: paletteKey })),
  /** The crops grown in the greenhouse's beds (treats too, as the apples are). */
  crops: z.record(z.string(), cropSchema),
  greenhouse: greenhouseSchema,
  /** The portrait tab's frames. */
  frames: z.record(z.string(), frameSchema),
  levels: levelsSchema,
  stable: stableSchema,
  rest: restSchema,
  home: homeSchema,
  unicorn: unicornSchema,
  ranch: ranchSchema,
  walk: walkSchema,
  care: careSchema,
  water: waterSchema,
  hay: haySchema,
  treats: treatsSchema,
  orchard: orchardSchema,
  planting: plantingSchema,
  attention: attentionSchema,
  brush: brushSchema,
  wild: wildSchema,
  voice: voiceSchema,
  school: schoolSchema,
  naming: namingSchema,
  opening: openingSchema,
  guides: guidesSchema,
  stickers: stickersSchema,
  save: saveSchema,
  /** The ⚙️ Settings card and where every tool lands (src/data/settings.ts). */
  settings: settingsSchema,
  camera: cameraSchema,
  scene: sceneSchema,
  /** The sky, clouds, hills and treeline past the ranch's edges (src/data/skyline.ts). */
  skyline: skylineSchema,
  /** Rain now and then, and the rainbow after it (src/data/weather.ts). */
  weather: weatherSchema,
  /** Her umbrella, opened by herself when it rains outdoors (src/data/umbrella.ts). */
  umbrella: umbrellaSchema,
  timing: timingSchema,
  title: titleSchema,
  /** The playtest log, the grown-ups' menu and the ?perf tour (src/data/logs.ts). */
  logs: logsSchema,
  /** The home-screen app: its manifest, icons and offline cache (src/data/app.ts). */
  app: appSchema,
  /** The game's recorded sounds and the ranch's music (src/data/sounds.ts). */
  sounds: soundsSchema,
  /** The voice recorder tool (src/data/recorder.ts): never part of the game itself. */
  recorder: recorderSchema,
});

/** The data as written in src/data (before validation). */
export type GameDataInput = z.input<typeof gameDataShape>;
/** The validated data the game reads. */
export type GameData = z.output<typeof gameDataShape>;
export type Hero = GameData['hero'];
export type Palette = GameData['palette'];
export type Wardrobe = GameData['wardrobe'];
export type Holiday = GameData['holidays'][number];
export type HolidayDate = Extract<Holiday['arrives'], { kind: 'date' }>;
export type HolidayWhen = HolidayDate['when'];
export type HornLook = z.output<typeof hornLookSchema>;
export type HairStyle = z.output<typeof hairStyleSchema>;
export type ShirtLook = z.output<typeof shirtLookSchema>;
export type UmbrellaLook = z.output<typeof umbrellaLookSchema>;
export type UmbrellaData = GameData['umbrella'];
export type UnicornData = GameData['unicorn'];
export type Traits = GameData['herd'][string];
export type Mixing = GameData['foals']['mixing'];
export type Frame = GameData['frames'][string];
export type Levels = GameData['levels'];
export type Reward = z.output<typeof rewardSchema>;
export type FocusPart = (typeof focusParts)[number];
export type Focus = z.output<typeof focusSchema>;
export type Ranch = GameData['ranch'];
export type Walk = GameData['walk'];
export type Voice = GameData['voice'];
export type VoiceLine = Voice['lines'][number];
export type School = GameData['school'];
export type Door = School['door'];
export type Home = GameData['home'];
export type Crop = GameData['crops'][string];
export type Greenhouse = GameData['greenhouse'];
export type Bed = Greenhouse['beds'][number];
export type MirrorLook = z.output<typeof mirrorSchema>;
export type Limb = z.output<typeof limbSchema>;
export type Joints = z.output<typeof jointsSchema>;
export type Pose = Home['poses'][number];
export type MathsRung = School['maths']['ladder'][number];
export type WordRung = School['words']['ladder'][number];
export type Word = School['words']['list'][number];
export type Picture = Word['picture'];
export type Naming = GameData['naming'];
export type NameChoice = Naming['names'][number];
export type Stickers = GameData['stickers'];
export type Sticker = Stickers['pool'][number];
export type Prize = z.output<typeof prizeSchema>;
export type Chime = z.output<typeof chimeSchema>;
export type Noise = z.output<typeof noiseSchema>;
/** The ranch's spots, by name. */
export type SpotName = keyof Ranch['spots'];
export const spotNames = [
  'stable',
  'house',
  'school',
  'trough',
  'feed',
  'tree',
  'field',
  'grove',
  'tap',
  'sign',
  'arch',
  'greenhouse',
] as const satisfies readonly SpotName[];
/** The world's areas: the ranch, and the orchard through the grove at its right edge. */
export type Area = keyof Walk['areas'];
export const areaNames = ['ranch', 'orchard'] as const satisfies readonly Area[];
export type Scene = GameData['scene'];
export type Skyline = GameData['skyline'];
export type WeatherData = GameData['weather'];

/** Where a stall's middle is across the room (x, m): the first beside the ladder, each next to its left. */
export function stallX(stalls: GameData['stable']['stalls'], index: number): number {
  return stalls.first - stalls.apart * index;
}

/**
 * Where the stable's stall partitions stand across the room (x, m), for `count` stalls (all it can
 * hold, by default): one either side of each, halfway to the next (the view builds them here, and
 * the checks keep things clear of them).
 */
export function stallPartitions(
  stalls: GameData['stable']['stalls'],
  count = stalls.most,
): number[] {
  const edges: number[] = [];
  for (let i = 0; i <= count; i++) edges.push(stallX(stalls, i) + stalls.apart / 2);
  return edges;
}

/**
 * The gate's swing (queue 31): its hinge on the ground (x, z, m), at the post on its `hinge` side,
 * and how far round it its leaf reaches (its `width`). Somewhere farther than that from the hinge
 * is clear of it, however far it swings (the rules shut it once she is: core/opening.ts; the
 * checks keep her stop there).
 */
export function gateSwing(gate: GameData['ranch']['gate']): {
  hinge: readonly [number, number];
  radius: number;
} {
  const hx = (gate.hinge * gate.width) / 2;
  const cos = Math.cos(gate.yaw);
  const sin = Math.sin(gate.yaw);
  return { hinge: [gate.at[0] + hx * cos, gate.at[1] - hx * sin], radius: gate.width };
}
