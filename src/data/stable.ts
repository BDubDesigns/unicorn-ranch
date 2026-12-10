import type { GameDataInput } from './schema';

// Inside the stable: a barn room with two stalls on the left and the big mirror in the back
// right-hand corner (Brandon, Dec 8). The room is built 30 m under the ranch, where the ground hides
// it; the camera only goes there through the door's fade. Places are in the room's own frame
// (x to the right as the camera looks in, z toward the camera, from the middle of its floor).
// Brandon, Dec 9 ("Great love all those"): the camera stands inside the barn, so every way it looks
// is barn: planked walls, rafters under a pitched roof, a hayloft, a lantern and the vent's beam.
// First guesses for Brandon's feel test.
export const stable = {
  at: [0, -30, 0],
  // The room: 5 m across, its walls 2.9 m to the eaves, its back wall 2.5 m behind the middle; the
  // floor, walls and roof run on to 6.4 m in front of it, past the camera. The roof rises 1.5 m.
  size: [5, 2.9, 5],
  front: 6.4,
  roofRise: 1.5,
  colours: {
    floor: 'barnFloor',
    floorDark: 'barnFloorDark',
    wall: 'barnPlank',
    wallDark: 'barnPlankDark',
    seam: 'barnSeam',
    beam: 'woodDark',
    stall: 'woodDark',
    hay: 'hay',
    hayDark: 'hayDark',
    background: 'barnDark',
    bounce: 'barnBounce',
    vent: 'barnSeam',
    nails: 'barnPlank',
    daylight: 'daylight',
    lantern: 'lantern',
  },
  // Vertical planks on the walls and boards on the floor, a dark seam between each (m).
  planks: { wall: 0.34, floor: 0.4, seam: 0.025 },
  // A tie beam across the room at each of these (z, m), with a rafter up each slope to the ridge:
  // spaced so none crosses in front of the vent from where the camera stands.
  rafters: { at: [-2.1, 0, 4.1], size: 0.16 },
  // The hayloft: a ledge along the back wall over the stalls, `height` up, `depth` deep, from the
  // left wall to `to`; bales on it (x along it, and how many stacked), and a ladder up beside its
  // end, against the back wall, clear of the stalls' partitions (Brandon, Dec 9: it was cutting
  // through one).
  loft: {
    height: 2.05,
    depth: 1.05,
    to: 0.45,
    bales: [
      [-1.9, 2],
      [-1.0, 1],
      [-0.2, 1],
    ],
    ladder: { x: 0.8, foot: -2.05, top: -2.4, width: 0.48, rungs: 6 },
  },
  // A hanging lantern: its glowing middle (no real light, so it costs nothing), with a soft halo.
  lantern: { at: [-0.9, 2.0, 0], size: 0.2, halo: 0.75 },
  // The horseshoe vent high in the back gable, from inside, with daylight in it, and its soft beam
  // falling into the room (additive, `strength` at the vent fading to nothing on the floor at `to`).
  vent: { y: 3.65, width: 0.66, height: 0.74, band: 0.21, flare: 0.04, nails: 6 },
  beam: { to: [-0.3, -0.1], spread: 0.75, strength: 0.08 },
  // Straw scattered on the floor (a seeded scatter, the same every time), and a bale framing a
  // front corner of the view.
  straw: { count: 70, seed: 'straw', from: [-2.2, -1.2], to: [2.2, 4.8], length: 0.22 },
  bale: { at: [-0.95, 2.85], size: [1.05, 0.55, 0.62], yaw: 0.35 },
  // Two stalls along the back wall, each between two low partitions.
  stalls: { at: [-1.85, -0.65], partition: [1.9, 1.05, 0.1], z: -1.5 },
  // The one at the mirror faces it; the other stands in the nearer stall facing out.
  spots: {
    mirror: { at: [0.75, -0.6], yaw: (Math.PI * 3) / 4 },
    stalls: [
      { at: [-0.65, -1.35], yaw: 0 },
      { at: [-1.85, -1.35], yaw: 0 },
    ],
  },
  // A tall mirror, gold framed, across the back right-hand corner, facing the front left: from the
  // door it's in plain sight, and the unicorn at it shows its face in it.
  mirror: {
    // Shorter than at first, with a flatter arch (Brandon, Dec 9: a rafter ran into it), still
    // well over the unicorn's horn.
    at: [1.75, 1.15, -1.65],
    yaw: -Math.PI / 4,
    size: [1.4, 1.65],
    arch: 1.9,
    frame: 0.14,
    frameColour: 'horn',
    glass: 'mirrorGlass',
    depth: 1.1,
    fov: 52,
    px: 256,
    tilt: 0,
  },
  camera: {
    // The whole room from inside its front: stalls left, mirror right, the loft and rafters above.
    inside: { eye: [0.2, 2.4, 5.5], look: [0.2, 1.2, -0.8] },
    // At the mirror: off to its side, the glass in front and the unicorn beside it.
    mirror: { eye: [2.1, 2, 2.2], look: [1.5, 1.1, -1.4] },
  },
  // Going in and out by the barn's doors (Brandon, Dec 9). In: the doors swing in on their outer
  // hinges over `swingS` (each `openRad` round), then she steps `stepM` in over `stepS`, into the
  // dark doorway, and the fade. Out: from the fade's darkest she steps back out, and the doors
  // swing shut behind her. Stand-in sounds, made on the spot, till Brandon records real ones: a
  // creak as the doors open (a wobbling, filtered low tone), a softer one as they shut, and a
  // wooden bump as they meet.
  door: {
    fadeS: 0.35,
    swingS: 0.6,
    openRad: 1.55,
    stepM: 1.45,
    stepS: 0.75,
    sounds: {
      open: {
        wave: 'sawtooth',
        hz: 150,
        bend: 1.35,
        wobbleHz: 11,
        wobble: 0.09,
        filterHz: 950,
        q: 7,
        attackS: 0.05,
        lengthS: 0.5,
        volume: 0.22,
      },
      shut: {
        wave: 'sawtooth',
        hz: 135,
        bend: 0.8,
        wobbleHz: 9,
        wobble: 0.07,
        filterHz: 700,
        q: 6,
        attackS: 0.05,
        lengthS: 0.42,
        volume: 0.12,
      },
      bump: {
        wave: 'sine',
        hz: 95,
        bend: 0.5,
        wobbleHz: 1,
        wobble: 0,
        filterHz: 500,
        q: 1,
        attackS: 0.005,
        lengthS: 0.18,
        volume: 0.4,
      },
    },
  },
} satisfies GameDataInput['stable'];
