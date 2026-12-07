import type { GameDataInput } from './schema';

// How the scene is drawn: camera, light and the plush shader. Looks only.
export const scene = {
  sky: 'sky',
  ground: 'ground',
  shadow: 'shadow',
  groundRadius: 40,
  fog: { near: 20, far: 48 },
  camera: [0, 11.5, 12.5],
  target: [0, 0, 0.2],
  fit: { verticalDeg: 54, horizontalDeg: 34 },
  maxPixelRatio: 2,
  hemi: { sky: 0xffffff, ground: 0xb7d99a, strength: 1.4 },
  sun: { from: [2.5, 5, 4], strength: 2.2 },
  plushSteps: [150, 215, 255],
  rim: { colour: 0xfff4fb, strength: 0.35, power: 2.5 },
  blobShadow: { unicorn: 0.75, hero: 0.32, opacity: 0.22 },
} satisfies GameDataInput['scene'];

export const timing = {
  maxStepS: 0.1,
} satisfies GameDataInput['timing'];
