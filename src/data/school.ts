import type { GameDataInput } from './schema';

// The owl's school (M3, queue item 18). A lesson is 3 quick story sums in John Owliver's voice; a
// wrong answer is a gentle wobble and "Hoo, try again!", never a fail; every lesson ends with a
// gold star (Brandon, Dec 6–7). Quietly adaptive: two right in a row steps up, a miss steps down,
// saved per subject (Dec 6). The timings, the room and the owl's look are first guesses, for
// Brandon's feel test of the pacing and the classroom.
export const school = {
  // In and out through the schoolhouse door, as the barn's (Brandon, Dec 9: "The school door should
  // open and creak and she should start walking in as it fades out and then fades in the school"):
  // its one door swings in on its left-hand hinge, she steps into the doorway, and the fade. A
  // lighter door than the barn's, so a lighter, higher creak and a softer bump (stand-ins, made on
  // the spot, till Brandon records real ones).
  door: {
    fadeS: 0.35,
    swingS: 0.5,
    openRad: 1.45,
    stepM: 1.3,
    stepS: 0.7,
    sounds: {
      open: {
        wave: 'sawtooth',
        hz: 210,
        bend: 1.3,
        wobbleHz: 13,
        wobble: 0.08,
        filterHz: 1200,
        q: 7,
        attackS: 0.04,
        lengthS: 0.42,
        volume: 0.18,
      },
      shut: {
        wave: 'sawtooth',
        hz: 190,
        bend: 0.8,
        wobbleHz: 10,
        wobble: 0.06,
        filterHz: 900,
        q: 6,
        attackS: 0.04,
        lengthS: 0.36,
        volume: 0.1,
      },
      bump: {
        wave: 'sine',
        hz: 130,
        bend: 0.5,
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
    helloS: 4.2,
    firstS: 0.9,
    appleS: 0.45,
    afterS: 0.9,
    hungryS: 3.6,
    // Each apple her unicorn eats: its muzzle down to it, a munch, and it's gone into its mouth.
    munch: { reachS: 0.45, chewS: 0.5, gulpS: 0.3 },
    rightS: 2.4,
  },
  // The gold star is hers to tap (Brandon, Dec 9: "Tapping the screen should collect the gold star
  // in a fun way"), and it swoops into her sticker book. First guesses for his feel test: the owl
  // nudges once, after 6 s of waiting, and never again for that star (Brandon, Dec 9: his pick; it
  // went on every 6 s); the swoop is about 1.4 s from her tap to the book opening.
  star: {
    readyS: 0.7,
    nudgeAfterS: 6,
    squashS: 0.22,
    flyS: 0.85,
    landS: 0.35,
    look: {
      pulse: 1.1,
      wiggleDeg: 7,
      pulseS: 1.1,
      squash: { wide: 1.3, flat: 0.72 },
      arc: 0.45,
      spinTurns: 1.25,
      endScale: 0.2,
      bounce: 1.35,
      // The star's own gold, a paler gold, and a bright pink, in turn.
      sparkles: { everyS: 0.03, px: 34, lifeS: 0.6, colours: ['cardGold', 'sparkle', 'heart'] },
    },
    // Up an arpeggio as it flies (G5, B5, D6, G6): a music box's sparkle.
    chime: {
      wave: 'triangle',
      notes: [784, 988, 1175, 1568],
      noteS: 0.12,
      attackS: 0.01,
      ringS: 0.45,
      bend: 1,
      volume: 0.22,
    },
  },
  room: {
    // Far off past the field: the camera sees 72 m at most (fog.far + 10), and the ranch's ground
    // ends 55 m from its middle.
    at: [0, 240],
    size: [5.2, 2.9, 4.8],
    eye: [0, 1.3, 2.15],
    look: [0, 0.8, 0.22],
    // Wider than the ranch's 34° across, so a phone held upright has room for her unicorn whole
    // beside the owl.
    fit: { verticalDeg: 58, horizontalDeg: 46 },
    desk: { at: [0, 1.15], size: [1.2, 0.56, 0.62] },
    board: { at: [-0.3, 1.45, -2.36], size: [2.2, 1.0] },
    perch: { at: [-0.45, -1.2], height: 0.5, radius: 0.3 },
    windows: { count: 2, size: [0.8, 0.9], at: 1.55 },
    // At the far end of her desk, on the right, facing her, clear of the owl (Brandon, Dec 9: "it
    // would be awesome if it could actually aim its head at the apples it's eating"): close
    // enough that its muzzle reaches down to the apples nearest it.
    unicorn: { at: [0.25, -0.12], heading: -0.1 },
    apples: {
      size: 0.085,
      apart: 0.1,
      gap: 0.05,
      // A take-away's rows nearer the far end of the desk, where her unicorn reaches them.
      front: { add: 1.3, take: 1.0 },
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
    // His beak while one of his lines plays (Brandon, Dec 9: "an actual mouth that moves while it
    // talks... could be cool"): about a word's pace, no lip-sync. First guesses.
    beak: { gape: 0.8, lift: 0.45, hz: 4.2, vary: 0.55, varyHz: 1.3, shutS: 0.12 },
    colours: {
      body: 'owlBody',
      rim: 'owlRim',
      belly: 'owlBelly',
      marks: 'owlBody',
      face: 'owlFace',
      eye: 'eyeLight',
      pupil: 'eyeDark',
      beak: 'owlBeak',
      mouth: 'owlMouth',
      glasses: 'owlGlasses',
      tie: 'bowTie',
      feet: 'owlBeak',
    },
  },
  // Beside the schoolhouse door, on her left as she comes out.
  waits: [2.6, -1.6],
} satisfies GameDataInput['school'];
