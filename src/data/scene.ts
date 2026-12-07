import type { GameDataInput } from './schema';

// How the scene is drawn: camera, light and the plush shader. Looks only.
export const scene = {
  sky: 'sky',
  ground: 'ground',
  shadow: 'shadow',
  groundRadius: 55,
  fog: { near: 30, far: 62 },
  camera: [0, 17, 18.5],
  target: [0, 0, 0.4],
  fit: { verticalDeg: 54, horizontalDeg: 34 },
  maxPixelRatio: 2,
  hemi: { sky: 0xffffff, ground: 0xb7d99a, strength: 1.4 },
  sun: { from: [2.5, 5, 4], strength: 2.2 },
  plushSteps: [150, 215, 255],
  rim: { colour: 0xfff4fb, strength: 0.35, power: 2.5 },
  blobShadow: { unicorn: 0.75, hero: 0.32, opacity: 0.22 },
  hearts: {
    count: 3,
    size: 0.22,
    care: 0.45,
    full: 0.8,
    fullAbove: 0.05,
    fullToward: 0.15,
    fullRise: 0.15,
    rise: 0.9,
    seconds: 1.1,
    colour: 'heart',
  },
  // Three-quarters round from the front (35° off its nose, 1.35 m away), a little lazy after its face.
  portrait: {
    from: [0.77, 0.15, 1.1],
    fov: 36,
    below: 0.4,
    followS: 0.35,
    ride: 0.5,
    background: 'portrait',
  },
  stream: {
    droop: 0.25,
    drops: 26,
    size: 0.045,
    speed: 1.6,
    arc: 0.35,
    colour: 'water',
    splashS: 0.18,
  },
  splash: { count: 3, size: 0.06, rise: 0.18, seconds: 0.5, colour: 'water' },
  sparkles: { count: 4, size: 0.07, rise: 0.35, seconds: 0.8, colour: 'sparkle', everyS: 0.35 },
} satisfies GameDataInput['scene'];

export const timing = {
  maxStepS: 0.1,
} satisfies GameDataInput['timing'];
