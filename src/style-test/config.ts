// The style test's numbers, in one place. It's a spike to choose the game's look: once Brandon
// picks one, the real game moves what survives into src/data with a schema, and this folder goes.

/**
 * The three looks the test compares:
 * - pack: the horse as Quaternius made it (its colours, its faceted shading) and the default
 *   three.js material on everything, i.e. no shared shader or palette.
 * - shared: one soft "plush" shader and one pastel palette on everything, same proportions.
 * - plush: the shared look, plus chunkier proportions (bigger head, shorter, thicker legs).
 */
export const looks = ['pack', 'shared', 'plush'] as const;
export type Look = (typeof looks)[number];
export const defaultLook: Look = 'plush';

/** One pastel palette for the whole ranch (0xRRGGBB, sRGB). */
export const palette = {
  sky: 0xcfe9ff,
  ground: 0xa8d98a,
  shadow: 0x2b4a2b,
  coat: 0xfdf6ee,
  coatLight: 0xffffff,
  mane: 0xf3a6d6,
  muzzle: 0xf6cfd2,
  hooves: 0xe8c268,
  horn: 0xffe08a,
  hornPearl: 0xfffbf4,
  eyeDark: 0x2b2238,
  eyeLight: 0xffffff,
  skin: 0xf7d7c4,
  hair: 0x8f5f3e,
  eyeBrown: 0x3f2a20,
  shirt: 0xfff0f5,
  shirtSunny: 0xffe58f,
  pants: 0xc9b6f2,
  shoes: 0xf28fb8,
  cheeks: 0xf7a1a1,
  rainbowRed: 0xff8f9c,
  rainbowOrange: 0xffbd7a,
  rainbowYellow: 0xffe577,
  rainbowGreen: 0x9fdf8f,
  rainbowBlue: 0x8cc8f5,
  rainbowPurple: 0xc19af0,
} as const;
export type PaletteKey = keyof typeof palette;

/** The horse's materials (by their names in the pack) and the palette colour each takes. */
export const horseMaterials: Record<string, PaletteKey> = {
  Main: 'coat',
  Main_Light: 'coatLight',
  Hair: 'mane',
  Muzzle: 'muzzle',
  Hooves: 'hooves',
  Eye_Black: 'eyeDark',
  Eye_White: 'eyeLight',
};

export const unicorn = {
  url: `${import.meta.env.BASE_URL}models/horse/horse_white.glb`,
  /** Height from hoof to ear tip, in metres (a pony is about 1.2 m at the shoulder). */
  height: 1.75,
  /** Where it stands, and its turn about y from facing +x (radians): facing the girl, and us a little. */
  position: [0.5, 0, -0.15] as const,
  yaw: -2.25,
  /** The clips a tap on the screen cycles through (cozy ones only: no attacks, no death). */
  clips: ['Idle', 'Eating', 'Idle_Headlow', 'Idle_2', 'Walk', 'Gallop'] as const,
  /**
   * The horn: its length and base radius as shares of the head's length; its spiral groove (how many
   * times it winds round from base to tip, and how deep it cuts, as a share of the radius), drawn
   * with this many points round and rows up; and where it sits. It roots on the forehead (`at`: a share of the way from the back of the skull to
   * the nose) and stands square to the face's line (from there to `face`), leaning back toward
   * upright by `lean` (radians). `band` is how thin a slice of the head (a share of its length)
   * finds the forehead between the ears.
   */
  horn: {
    length: 0.75,
    radius: 0.16,
    turns: 4,
    groove: 0.32,
    segments: 24,
    rows: 64,
    at: 0.57,
    face: 0.9,
    lean: 0.2,
    band: 0.06,
  },
  /**
   * The plush look's proportions, as bone scales. The pack's lower legs and hooves hang off its IK
   * bones, outside the leg chain, so they stay planted: a bigger body grows down toward the ground
   * and the legs come out short. The head grows on top of the body's scale.
   */
  plush: {
    body: 1.22,
    head: 1.3,
    lowerLegs: 1.2,
    upperLegs: [1.1, 0.65, 1.1] as const,
    /** How far the body sits lower than the pack's (a share of the unicorn's height). */
    drop: 0.12,
  },
  /**
   * The plush look's mane and tail puffs: the bones they sit on, each puff's radius (a share of the
   * head's length), and how far a mane puff sinks into the neck and sits back (shares of its radius).
   */
  /**
   * The plush look's shorter legs bring the head lower, so clips that put it down (eating, sniffing
   * the grass) would push the muzzle and horn into the ground. Those clips bend the neck less: each
   * of these bones' turn away from the Idle pose shrinks by one amount for the whole clip, so the
   * motion keeps its shape and timing, the least that keeps the head this far (m) above the ground.
   * Measured at load from this many poses across each clip.
   */
  reach: {
    bones: ['Torso3', 'Neck1', 'Neck2', 'Neck3', 'Head'],
    clearance: 0.01,
    samples: 48,
  },
  mane: {
    bones: ['Torso3', 'Neck1', 'Neck2', 'Neck3', 'Head'],
    radius: [0.2, 0.25, 0.28, 0.28, 0.24],
    drop: 0.75,
    back: 0.15,
  },
  tail: {
    bones: ['Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6', 'Tail7'],
    radius: [0.14, 0.18, 0.22, 0.25, 0.27, 0.25],
  },
};

/**
 * A horn's look, apart from its shape: a solid palette colour, or a rainbow. The rainbow's colours
 * run round the horn's facets (`stripes` rainbows per turn round it) and up its length (`bands`
 * rainbows from base to tip), and drift by `speed` rainbows a second; the horn also spins on its own
 * axis (`spin` turns a second), so its twist seems to climb. `pastel` mixes in white (0 to 1) and
 * `glow` lets it shine a little past the light it gets.
 */
export type HornLook =
  | { kind: 'solid'; colour: PaletteKey }
  | {
      kind: 'rainbow';
      stripes: number;
      bands: number;
      speed: number;
      spin: number;
      pastel: number;
      glow: number;
    };

/** Every horn there is (the game will hand them out as rewards). The first is the one they start with. */
export const horns = {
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
} as const satisfies Record<string, HornLook>;
export type HornName = keyof typeof horns;
export const hornNames = Object.keys(horns) as HornName[];

/** One way of swinging: how far (radians) and how often (a second). */
interface Swing {
  amount: number;
  hz: number;
}

/**
 * A hairstyle, on top of the cap and bangs every style has.
 * - pigtails: one each side, from where it ties on (her left; the other mirrors it), its puffs from
 *   the tie outward (radii, m) and the gap between them, how far from straight down the first puff
 *   points (radians) and how much each next one curls back down, and the tie's size.
 * - loose: long hair down her back, as columns of puffs hanging from round the back of her head:
 *   each column's angle round from straight behind her (radians), how far out from the head's centre
 *   they hang and from what height, their puffs (radii, m, from the top down) and the gap between.
 * Each pigtail or column swings from its top, a beat behind her head.
 */
export type HairStyle =
  | {
      kind: 'pigtails';
      at: readonly [number, number, number];
      puffs: readonly number[];
      step: number;
      out: number;
      curl: number;
      tie: number;
      swing: Swing;
    }
  | {
      kind: 'loose';
      columns: readonly number[];
      ring: number;
      top: number;
      puffs: readonly number[];
      step: number;
      swing: Swing;
    };

/** Every hairstyle there is (she'll unlock more as she plays). */
export const hairStyles = {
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
} as const satisfies Record<string, HairStyle>;
export type HairName = keyof typeof hairStyles;
export const hairNames = Object.keys(hairStyles) as HairName[];

/**
 * A shirt: its colour (the sleeves too) and what's sewn on the front. The rainbow patch's arcs run
 * from the outside in (palette keys), with the outer arc's radius, each arc's thickness, and the
 * height of its centre (m up from her feet).
 */
export interface ShirtLook {
  colour: PaletteKey;
  patch: 'rainbow' | 'none';
}

/** Every shirt there is (she'll unlock more as she plays). */
export const shirts = {
  rainbow: { colour: 'shirt', patch: 'rainbow' },
  sunny: { colour: 'shirtSunny', patch: 'rainbow' },
} as const satisfies Record<string, ShirtLook>;
export type ShirtName = keyof typeof shirts;
export const shirtNames = Object.keys(shirts) as ShirtName[];

export const girl = {
  position: [-0.88, 0, -0.35] as const,
  /** Turn about y from facing the camera (radians; positive turns her toward the unicorn). */
  yaw: 0.45,
  /** Her overall height scale (1 is about 1.05 m, a five-year-old). */
  scale: 1,
  breathe: { amount: 0.02, hz: 0.4 },
  /** What she wears when the game starts. */
  hair: 'pigtails' as HairName,
  shirt: 'rainbow' as ShirtName,
  rainbow: {
    arcs: [
      'rainbowRed',
      'rainbowOrange',
      'rainbowYellow',
      'rainbowGreen',
      'rainbowBlue',
      'rainbowPurple',
    ] as const,
    radius: 0.092,
    thickness: 0.0135,
    centreY: 0.37,
  },
  blink: { everyS: 3.2, forS: 0.12 },
};

export const view = {
  fovDeg: 38,
  camera: [0, 1.15, 3.9] as const,
  target: [-0.1, 0.62, 0] as const,
  /** Cap on devicePixelRatio: the Kindle can't fill every pixel of its screen. */
  maxPixelRatio: 2,
  /** Lights: hemisphere (sky, ground, strength) and the sun's direction and strength. */
  hemi: [0xffffff, 0xb7d99a, 1.4] as const,
  sun: { from: [2.5, 5, 4] as const, strength: 2.2 },
  /** The shared look's shader: toon steps (0 to 255) and the soft rim light round the edges. */
  plushSteps: [150, 215, 255] as const,
  rim: { colour: 0xfff4fb, strength: 0.35, power: 2.5 },
  /** Soft round shadows under each character: radius (m) and darkness. */
  blobShadow: { unicorn: 0.75, girl: 0.32, opacity: 0.22 },
};
