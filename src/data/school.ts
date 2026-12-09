import type { GameDataInput } from './schema';

// The owl's school (M3, queue item 18). A lesson is 3 quick story sums in John Owliver's voice; a
// wrong answer is a gentle wobble and "Hoo, try again!", never a fail; every lesson ends with a
// gold star (Brandon, Dec 6–7). Quietly adaptive: two right in a row steps up, a miss steps down,
// saved per subject (Dec 6). The timings, the room and the owl's look are first guesses, for
// Brandon's feel test of the pacing and the classroom.
export const school = {
  questions: 3,
  upAfter: 2,
  maths: {
    // Brandon, Dec 9 ("That's fantastic yes"): add within 5, add within 10, take away within 10,
    // then a mix. Lara adds and subtracts to 10 on her fingers.
    ladder: [
      { id: 'add-5', kinds: ['add'], most: 5 },
      { id: 'add-10', kinds: ['add'], most: 10 },
      { id: 'take-10', kinds: ['take'], most: 10 },
      { id: 'mixed-10', kinds: ['add', 'take'], most: 10 },
    ],
    // Never "you have no apples" or "you get none"; a take-away leaves at least one on the desk
    // (her unicorn never clears it: a guess, so "how many are left?" always has apples to count).
    fewest: 1,
    fewestLeft: 1,
    choices: 3,
    // The other buttons within 2 of the answer: close enough that she has to count, not guess.
    near: 2,
    highest: 10,
  },
  // A sum takes about 8 s to tell; a whole lesson about a minute.
  pace: {
    fadeS: 0.45,
    helloS: 4.2,
    firstS: 0.9,
    appleS: 0.45,
    afterS: 0.9,
    hungryS: 3.6,
    munchS: 0.7,
    rightS: 2.4,
    starS: 3.5,
  },
  room: {
    // Far off past the field: the camera sees 72 m at most (fog.far + 10), and the ranch's ground
    // ends 55 m from its middle.
    at: [0, 240],
    size: [5.2, 2.9, 4.8],
    eye: [0, 1.2, 2.15],
    look: [0, 0.68, 0.22],
    // Wider than the ranch's 34° across, so a phone held upright has room for her unicorn whole
    // beside the owl.
    fit: { verticalDeg: 58, horizontalDeg: 46 },
    desk: { at: [0, 1.15], size: [1.2, 0.56, 0.62] },
    board: { at: [-0.3, 1.45, -2.36], size: [2.2, 1.0] },
    perch: { at: [-0.45, -1.2], height: 0.5, radius: 0.3 },
    windows: { count: 2, size: [0.8, 0.9], at: 1.55 },
    // Beside her desk on the right, a step past it, facing her: whole on any screen, clear of the
    // owl, dipping its head low as it munches.
    unicorn: { at: [0.62, -0.75], heading: -0.15, munchY: 0.28 },
    apples: {
      size: 0.085,
      apart: 0.1,
      gap: 0.05,
      front: 1.3,
      perRow: { add: 3, take: 5 },
      popS: 0.25,
    },
    colours: {
      wall: 'classWall',
      dado: 'classDado',
      floor: 'classFloor',
      ceiling: 'trim',
      trim: 'trim',
      board: 'chalkboard',
      frame: 'woodDark',
      chalk: 'chalk',
      desk: 'wood',
      deskTop: 'deskTop',
      perch: 'woodDark',
      window: 'window',
      apple: 'appleRed',
      stem: 'bark',
      leaf: 'leaf',
    },
    background: 'classDark',
    bounce: 'classFloor',
  },
  owl: {
    radius: 0.27,
    bob: 0.012,
    bobHz: 0.6,
    nod: 0.09,
    nodHz: 2.6,
    tilt: 0.28,
    flap: 0.7,
    flapHz: 5,
    flapS: 1.2,
    talkS: 1.8,
    colours: {
      body: 'owlBody',
      belly: 'owlBelly',
      face: 'owlFace',
      eye: 'eyeLight',
      pupil: 'eyeDark',
      beak: 'owlBeak',
      glasses: 'owlGlasses',
      tie: 'bowTie',
      feet: 'owlBeak',
    },
  },
  // Beside the schoolhouse door, on her left as she comes out.
  waits: [2.6, -1.6],
} satisfies GameDataInput['school'];
