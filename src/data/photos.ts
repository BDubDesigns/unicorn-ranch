import type { GameDataInput } from './schema';

// The family photo (Brandon, Dec 11: "Your picks", Idea Inbox, "Show who's married: a wedding
// photo"). At the end of every wedding, after the foal is named, the new family is snapped under
// the arch, and the photo hangs on a wall in her room, one frame per wedding. It's frozen: the save
// keeps a copy of the three unicorns' looks (the horn each wore that day, the foal at its newborn
// size), their names and the pose, never a picture, and never reads the live unicorns again, so it
// stays as it was when the foal grows up or she changes their horns at the mirror. It's drawn once
// into a small picture when it comes on screen (as the barn's stall plates are) and costs nothing
// a frame after that. Every number here is a first guess for Brandon's feel test.
export const photos = {
  // The picture each photo is drawn into: `px` wide, `aspect` (width over height), smoothed with
  // `samples` (WebGL 2's multisampling; 0 for none). Big enough to fill the big view sharply on a
  // phone; a few hundred kB each, and there are only ever a few.
  picture: { px: 400, aspect: 1.25, samples: 4 },
  // Where it's taken, as drawn into the picture: the sky behind (`sky`), a round lawn `lawn` m
  // across (`grass`), the wedding arch `archBack` m behind them (the ranch's own arch), and the
  // camera at `eye` looking at `look` (m: x across, z toward the camera, from the middle of the
  // lawn), `fovDeg` up and down.
  studio: {
    sky: 'sky',
    grass: 'ground',
    lawn: 9,
    archBack: 0.9,
    eye: [0, 1.15, 5.5],
    look: [0, 0.7, 0],
    fovDeg: 30,
  },
  // How the family stands for it (one picked at random each wedding, from the seeded randomness):
  // where each stands and which way it faces (x, z, yaw in radians, 0 facing the camera), the
  // first parent, the second, then the foal (at its newborn size, `foals.small`).
  poses: [
    {
      // Side by side, turned in a little toward their foal in front of them.
      id: 'together',
      places: [
        [-0.95, -0.15, 0.75],
        [0.95, -0.15, -0.75],
        [0, 0.55, 0.15],
      ],
    },
    {
      // Facing each other across their foal, its face to the camera: a heart's shape.
      id: 'heart',
      places: [
        [-0.95, -0.05, 1.25],
        [0.95, -0.05, -1.25],
        [0, 0.45, 0],
      ],
    },
  ],
  // The photo wall (Brandon, Dec 11): her room's bare right-hand wall, in front of the mirror, one
  // frame per wedding, in the room's frame (m: x to the right as the camera looks in, z toward the
  // camera). Each frame's picture is `size` (w, h) m, on a white `mat` `matWidth` m wide, in a
  // `frame` m border of `frameColour` standing `depth` out from the wall. They hang at `places`
  // (z, and y up to the middle) in turn: a column beside the mirror first (the part of the wall a
  // phone held upright shows), then on along the wall; past the last, on again by `more` m. A tap
  // within `tapPx` (the page's px) of one's middle on the screen is on it (they're small up there).
  wall: {
    size: [0.48, 0.38],
    frame: 0.045,
    depth: 0.03,
    frameColour: 'horn',
    mat: 'trim',
    matWidth: 0.025,
    places: [
      [-0.62, 1.72],
      [-0.62, 1.16],
      [-0.02, 1.72],
      [-0.02, 1.16],
      [0.58, 1.72],
      [0.58, 1.16],
    ],
    more: 1.8,
    tapPx: 36,
  },
  // A tap on a photo on the wall opens it big (Brandon, Dec 11): over the room, dimmed, the photo
  // `px` wide (upright; `sidewaysPx` on a phone on its side) in its frame (`framePx` of the frame's
  // colour), the three names under it, each said by voice (their name clips) one after another,
  // `nameGapS` apart; a tap on a name says it again, and a tap anywhere else puts it back.
  card: {
    px: 300,
    sidewaysPx: 270,
    framePx: 12,
    frame: 'horn',
    mat: 'trim',
    namePx: 20,
    dim: 'cardInk',
    dimShare: 0.5,
    ink: 'cardInk',
    nameGapS: 0.35,
  },
  // The names said for her unicorns that came to her with a name of their own (not one she picked
  // on the naming card, which have their own lines): a voice line each, by its name in the herd.
  names: {
    midnight: 'name-midnight',
    cottonCandy: 'name-cotton-candy',
    honeydrop: 'name-honeydrop',
    sunnysnap: 'name-sunnysnap',
    berrybelle: 'name-berrybelle',
  },
} satisfies GameDataInput['photos'];
