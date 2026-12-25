import type { GameDataInput } from './schema';

// The unicorn: Quaternius's CC0 white horse (public/models/horse), made plush. See the schema for
// what each number means.
export const unicorn = {
  model: 'models/horse/horse_white.glb',
  height: 1.75,
  clips: ['Idle', 'Eating', 'Idle_Headlow', 'Idle_2', 'Walk', 'Gallop'],
  gait: { clip: 'Walk', speed: 0.9, liftDeg: 8, easeS: 0.5 },
  nuzzle: {
    bones: ['Neck1', 'Neck2', 'Neck3', 'Head'],
    turnDeg: 40,
    dipDeg: 6,
    easeS: 0.45,
    holdS: 2.5,
  },
  eyes: {
    width: 1.6,
    thickness: 0.3,
    raise: 0.05,
    forward: 1.2,
    openS: 1.2,
    colour: 'eyeDark',
    lid: 'coat',
  },
  toss: { liftDeg: 22, seconds: 0.7 },
  // Gone up a level: a little rear-up, about its hind hooves, just after the card pops in (a first
  // guess, for Brandon's feel test).
  rear: { delayS: 0.25, seconds: 1.4, liftDeg: 34, hindShare: 0.3 },
  // Fed its favourite: a happy wiggle, rocking side to side three times a second for a second and
  // a bit, with little hops (a first guess, for Brandon's feel test).
  wiggle: { seconds: 1.3, hz: 3, rollDeg: 7, turnDeg: 9, hop: 0.05 },
  // Politely declining a treat: it shakes its head side to side, twice (Brandon, Dec 10, trying
  // Cotton Candy: "It should not nod, it should only shake its head a couple times": the old
  // sniff, its nose down to the apple and back, read as a nod). A wild one offered the wrong apple
  // does the same. The swing and the time are guesses, for his feel test.
  decline: { seconds: 1.2, shakes: 2, shakeDeg: 28 },
  // Hopping the fence: nose up going up, nose down coming down.
  hop: { pitchDeg: 18, clip: 'Gallop' },
  // Its mark on each side, in the middle of its barrel (Brandon, Dec 24): a flat shape just proud of
  // its coat.
  mark: { size: 0.17, along: 0.5, up: 0.5, out: 0.004 },
  droop: { dipDeg: 18, easeS: 1.2 },
  // Its neck reaches out and down to drink, bending mostly at its base (a share for each nuzzle bone).
  drink: {
    dipDeg: 45,
    reachDeg: 120,
    sink: 0.03,
    aim: 600,
    share: [0.5, 0.3, 0.15, 0.05],
    bobDeg: 4,
    hz: 1.6,
    easeS: 0.8,
  },
  // In class it eats the apples off her desk, one at a time, its head turning and its neck
  // reaching till its muzzle's on each (first guesses, for Brandon's feel test).
  eat: { easeS: 0.35, turnAim: 1400, turnDeg: 50, shiftAim: 8, shiftM: 0.25 },
  // What colours each of the model's materials: a part its traits colour, or a palette colour.
  materials: {
    Main: 'coat',
    Main_Light: 'coatLight',
    Hair: 'mane',
    Muzzle: 'muzzle',
    Hooves: 'hooves',
    Eye_Black: 'eyeDark',
    Eye_White: 'eyeLight',
  },
  // Her first unicorn's traits, in the herd.
  start: 'first',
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
  plush: {
    body: 1.22,
    head: 1.3,
    lowerLegs: 1.2,
    upperLegs: [1.1, 0.65, 1.1],
    drop: 0.12,
  },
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
    poll: 0.2,
  },
  tail: {
    bones: ['Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6', 'Tail7'],
    radius: [0.14, 0.18, 0.22, 0.25, 0.27, 0.25],
  },
} satisfies GameDataInput['unicorn'];
