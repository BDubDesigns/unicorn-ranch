import type { GameDataInput } from './schema';

// Lara's house (queue item 21; Brandon, Dec 9: "Definitely."): her room, with her wardrobe, her bed
// and a big mirror she stands at, where she puts on the hair and shirts she's earned. Built far off
// the ranch past its left edge, as the classroom is past the field: the camera sees 72 m at most
// (fog.far + 10), and the ranch's ground ends 55 m from its middle. Places are in the room's own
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
  fit: { verticalDeg: 58, horizontalDeg: 40 },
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
  twirlS: 0.7,
  picture: {
    px: 192,
    hair: { at: [0, 0.82], half: 0.36, yaw: 0.65 },
    shirt: { at: [0, 0.42], half: 0.26, yaw: 0 },
  },
  camera: {
    // The whole room from inside its front: the wardrobe and bed left, the mirror right with her
    // at it (her face in the glass), the window between.
    inside: { eye: [0.1, 1.45, 3.9], look: [0.15, 0.7, -0.9] },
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
