import type { GameDataInput } from './schema';

// The ranch's layout: where everyone stands. (M1 grows this into the six spots.)
export const ranch = {
  // Facing the unicorn a little, and standing aside so its face shows.
  hero: { position: [-0.88, 0, -0.35], yaw: 0.45 },
  // Turned from facing +x: toward her, and toward us a little.
  unicorn: { position: [0.5, 0, -0.15], yaw: -2.25 },
} satisfies GameDataInput['ranch'];

// How the scene is drawn: camera, light and the plush shader. Looks only.
export const scene = {
  sky: 'sky',
  ground: 'ground',
  shadow: 'shadow',
  groundRadius: 8,
  cameraFovDeg: 38,
  camera: [0, 1.15, 3.9],
  target: [-0.1, 0.62, 0],
  portrait: { aspect: 1.2, maxWiden: 1.6 },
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
