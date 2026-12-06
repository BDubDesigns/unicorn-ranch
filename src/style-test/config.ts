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
  eyeDark: 0x2b2238,
  eyeLight: 0xffffff,
  skin: 0xf3c9a8,
  hair: 0x8a5a3c,
  shirt: 0xfff0f5,
  pants: 0xc9b6f2,
  shoes: 0xf28fb8,
  cheeks: 0xf7a1a1,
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
  /** The horn: length and base radius as shares of the head's length, its spiral and facets. */
  horn: { length: 0.75, radius: 0.16, turns: 1.5, sides: 6, tilt: 0.4, back: 0.2 },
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

export const girl = {
  position: [-0.88, 0, -0.35] as const,
  /** Turn about y from facing the camera (radians; positive turns her toward the unicorn). */
  yaw: 0.45,
  /** Her overall height scale (1 is about 1.05 m, a five-year-old). */
  scale: 1,
  breathe: { amount: 0.02, hz: 0.4 },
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
