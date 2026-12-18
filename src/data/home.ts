import type { GameDataInput } from './schema';

// Lara's house (queue item 21; Brandon, Dec 9: "Definitely."): her room, with her wardrobe, her bed
// and a big mirror she stands at, where she puts on the hair and shirts she's earned. Built far off
// the ranch past its left edge, as the classroom is past the field: the camera sees 106 m at most
// (fog.far + 10), and the ranch's ground ends 120 m from its middle. Places are in the room's own
// frame (x to the right as the camera looks in, z toward the camera, from the middle of its floor).
// The room's look is a first guess for Brandon's feel test: cosy, low-poly, the barn's family.
export const home = {
  at: [-240, 0, 0],
  // 4 m across, 2.4 m to the ceiling, the back wall 1.8 m behind the middle; the floor, walls and
  // ceiling run on to the front wall, 4.2 m in front of it (behind the camera: it shows in the
  // mirror, with her door in it).
  size: [4, 2.4, 3.6],
  front: 4.2,
  // Wider than the ranch's 34° across, so a phone held upright sees the room wall to wall.
  fit: { verticalDeg: 58, horizontalDeg: 40, sidewaysDeg: 44 },
  colours: {
    wall: 'roomWall',
    plank: 'roomPlank',
    plankDark: 'roomPlankDark',
    rail: 'trim',
    floor: 'roomFloor',
    floorDark: 'roomFloorDark',
    seam: 'roomSeam',
    ceiling: 'roomCeiling',
    beam: 'woodDark',
    background: 'roomDark',
    bounce: 'roomBounce',
    daylight: 'daylight',
    sill: 'trim',
    curtain: 'roomCurtain',
    wardrobe: 'roomWardrobe',
    wardrobeTrim: 'trim',
    knob: 'brass',
    heart: 'rainbowRed',
    bed: 'wood',
    quilt: 'roomQuilt',
    pillow: 'trim',
    lamp: 'lantern',
    door: 'roomDoor',
  },
  quiltPatches: ['stickerLemon', 'stickerMint', 'stickerSky', 'stickerLilac'],
  bunting: {
    y: 2.2,
    sag: 0.14,
    flags: 11,
    size: 0.18,
    colours: [
      'rainbowRed',
      'rainbowOrange',
      'rainbowYellow',
      'rainbowGreen',
      'rainbowBlue',
      'rainbowPurple',
    ],
  },
  planks: { wall: 0.2, floor: 0.3, seam: 0.02, wainscot: 0.9 },
  beams: { at: [-0.6, 1.3], size: 0.13 },
  window: { at: [0, 1.45], size: [0.9, 0.78], curtain: 0.3 },
  wardrobe: { at: [-1.25, -1.48], size: [1.05, 1.8, 0.56], heart: 0.2 },
  bed: { at: [-1.48, 0.6], size: [0.98, 0.42, 1.8] },
  table: { at: [-1.68, -0.78], size: [0.4, 0.55, 0.4] },
  lamp: { size: 0.24, halo: 0.7 },
  // A round rag rug: rings of colour from its edge in.
  rug: {
    at: [0.3, 0.6],
    radius: 0.8,
    rings: ['roomQuilt', 'trim', 'roomCurtain'],
  },
  // In the back right-hand corner, turned to the room: a tall gold-framed mirror on two feet, the
  // same storybook mirror as the stable's. Her face shows in it from the door.
  mirror: {
    at: [1.45, 0.78, -1.2],
    yaw: -0.75,
    size: [0.74, 1.2],
    arch: 2.2,
    frame: 0.1,
    frameColour: 'horn',
    glass: 'mirrorGlass',
    depth: 1.1,
    fov: 46,
    px: 256,
    tilt: 0.17,
  },
  stand: { apart: 0.62, foot: 0.4 },
  spot: [0.86, -0.5],
  // Her twirl at the mirror, about 1.75× as slow as it was (0.7 s), so a pose has time to show
  // (Brandon and Cassie, Dec 10). The pose's timings are first guesses for Brandon's feel test.
  twirlS: 1.2,
  pose: { inS: 0.3, holdS: 0.3, outS: 0.4, seed: 'twirl' },
  // Her dance poses (Brandon and Cassie, Dec 10, from photos of themselves; the words are the
  // spec): angles in degrees, for her left arm and leg and her right (see limbSchema in schema.ts).
  // First guesses, tuned from screenshots at a phone's size.
  poses: [
    {
      // "Her arms out straight and one leg up against the other": a tree pose, arms level with her
      // shoulders, her left foot tucked against the inside of her right leg.
      id: 'tree',
      arms: {
        left: { out: 90, forward: 0, twist: 90, bend: 10 },
        right: { out: 90, forward: 0, twist: 90, bend: 10 },
      },
      legs: {
        left: { out: 65, forward: 20, twist: 90, bend: 120 },
        right: { out: 0, forward: 0, twist: 0, bend: 0 },
      },
    },
    {
      // "Both hands rounded on the head making a circle": her elbows up and out, her hands on her
      // head. (Her arms are far shorter than her plush head is round, so they can't meet over it.)
      id: 'crown',
      arms: {
        left: { out: 140, forward: 25, twist: 90, bend: 45 },
        right: { out: 140, forward: 25, twist: 90, bend: 45 },
      },
      legs: {
        left: { out: 0, forward: 0, twist: 0, bend: 0 },
        right: { out: 0, forward: 0, twist: 0, bend: 0 },
      },
    },
    {
      // "One arm out in front curved around and the other around the back curled and one leg
      // raised": her left arm curved round in front at her chest, her right curled behind her
      // back, her left knee up.
      id: 'swirl',
      arms: {
        left: { out: 5, forward: 75, twist: -90, bend: 55 },
        right: { out: 25, forward: -45, twist: -90, bend: 90 },
      },
      legs: {
        left: { out: 10, forward: 75, twist: 0, bend: 100 },
        right: { out: 0, forward: 0, twist: 0, bend: 0 },
      },
    },
    {
      // "Both arms bowed out": elbows out to her sides, her hands on her hips, feet a little apart.
      id: 'bowed',
      arms: {
        left: { out: 55, forward: 10, twist: -90, bend: 90 },
        right: { out: 55, forward: 10, twist: -90, bend: 90 },
      },
      legs: {
        left: { out: 6, forward: 0, twist: 0, bend: 0 },
        right: { out: 6, forward: 0, twist: 0, bend: 0 },
      },
    },
  ],
  picture: {
    px: 192,
    hair: { at: [0, 0.82], half: 0.36, yaw: 0.65 },
    shirt: { at: [0, 0.42], half: 0.26, yaw: 0 },
  },
  // Her mirror's rows (hair, a tab for each drawer of shirts, the open drawer's shirts) are each a
  // rail to swipe along when it holds more than fits, with the stable's arrows (rest.arrows) but
  // `arrowPx` across (a row's buttons are 60 tall; sideways, on a roomier screen, buttons and arrows grow
  // with it: scene.page.wide.maxGrow). A drawer opens in `openMs` ms; a tab that gained
  // shirts since she last looked sparkles, a twinkle every `sparkleS` s.
  picks: { arrowPx: 40, openMs: 240, sparkleS: 1.8 },
  // While she shows off a pick (Brandon, Dec 17: "the drawer icons ... go 90 percent transparent ...
  // stay mostly fully transparent while she spins, and then slowly fade back in"): the rows dim to
  // 10% over a quarter second, and come back over a second and a half. First guesses for his feel test.
  fade: { opacity: 0.1, outS: 0.25, inS: 1.5 },
  camera: {
    // The whole room from inside its front: the wardrobe and bed left, the mirror right with her
    // at it (her face in the glass), the window between.
    inside: {
      eye: [0.1, 1.45, 3.9],
      look: [0.15, 0.7, -0.9],
      upright: { eye: [-0.15, 1.5, 3.95], look: [0.55, 0.78, -0.9] },
    },
    // At the mirror: over her head, looking down into the glass, her reflection in it, clear of
    // the buttons along the bottom.
    mirror: { eye: [-0.1, 1.95, 0.75], look: [1.42, 0.62, -1.15] },
  },
  // Her front door is a light painted door, as the schoolhouse's: a light, high creak as it swings
  // in, a soft one as it shuts, and a soft bump (stand-ins, made on the spot, till Brandon records
  // real ones).
  door: {
    fadeS: 0.35,
    swingS: 0.5,
    openRad: 1.45,
    stepM: 1.3,
    stepS: 0.7,
    sounds: {
      open: {
        sample: 'doorOpen',
        wave: 'sawtooth',
        hz: 230,
        bend: 1.3,
        wobbleHz: 13,
        wobble: 0.07,
        filterHz: 1300,
        q: 6,
        attackS: 0.04,
        lengthS: 0.38,
        volume: 0.16,
      },
      shut: {
        sample: 'doorShut',
        wave: 'sawtooth',
        hz: 205,
        bend: 0.8,
        wobbleHz: 10,
        wobble: 0.05,
        filterHz: 900,
        q: 5,
        attackS: 0.04,
        lengthS: 0.32,
        volume: 0.1,
      },
      bump: {
        sample: 'doorBump',
        wave: 'sine',
        hz: 120,
        bend: 0.55,
        wobbleHz: 1,
        wobble: 0,
        filterHz: 600,
        q: 1,
        attackS: 0.005,
        lengthS: 0.14,
        volume: 0.3,
      },
    },
  },
} satisfies GameDataInput['home'];
