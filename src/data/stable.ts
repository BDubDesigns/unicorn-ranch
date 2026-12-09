import type { GameDataInput } from './schema';

// Inside the stable: a small barn room with two stalls on the left and the big mirror in the back
// right-hand corner (Brandon, Dec 8). The room is built 30 m under the ranch, where the ground hides
// it; the camera only goes there through the door's fade. Places are in the room's own frame
// (x to the right as the camera looks in, z toward the camera, from the middle of its floor).
// First guesses for Brandon's feel test.
export const stable = {
  at: [0, -30, 0],
  fadeS: 0.35,
  size: [5, 3.2, 5],
  colours: {
    floor: 'wood',
    wall: 'stableWall',
    beam: 'woodDark',
    stall: 'woodDark',
    hay: 'hay',
  },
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
    at: [1.75, 1.35, -1.65],
    yaw: -Math.PI / 4,
    size: [1.4, 2],
    frame: 0.14,
    frameColour: 'horn',
    glass: 'mirrorGlass',
    depth: 1.1,
    fov: 52,
    px: 256,
  },
  camera: {
    // The whole room: stalls left, mirror right.
    inside: { eye: [0.25, 2.4, 6.6], look: [0.25, 1, -0.5] },
    // At the mirror: off to its side, the glass in front and the unicorn beside it.
    mirror: { eye: [2.1, 2, 2.2], look: [1.5, 1.1, -1.4] },
  },
} satisfies GameDataInput['stable'];
