import type { GameDataInput } from './schema';

// Walking round the ranch (speeds and sizes, where the unicorn likes to wander, the camera that
// follows Lara), caring for the unicorns, and the save. Tuning numbers: Brandon's playtests decide
// them.
export const walk = {
  hero: { speed: 1.8, radius: 0.3 },
  unicorn: { speed: 0.9, radius: 0.6, rest: [3, 8] },
  arrive: 0.12,
  standGap: 0.9,
  bounds: 11.5,
  wander: [
    [-5.4, 3.4],
    [5.4, 3.2],
    [-2.4, 4.9],
    [2.4, 4.9],
    [1.6, 2.4],
    [-1.8, -3.6],
    [2.2, -3.8],
  ],
  seed: 'ranch',
} satisfies GameDataInput['walk'];

export const camera = {
  follow: { height: 4.6, back: 5.4, lookAt: 0.7, ease: 0.95 },
  swoopS: 0.9,
} satisfies GameDataInput['camera'];

export const care = {
  pet: { hearts: 1, cooldownS: 0.3, restS: 4 },
  spots: { side: 0.95, forward: 0.2, neck: 0.6, near: 0.3, prefer: [0, 1] },
  come: { distance: 2.2, pace: 1.6 },
  rubPx: 40,
} satisfies GameDataInput['care'];

export const save = {
  key: 'unicorn-ranch.save',
  everyS: 5,
} satisfies GameDataInput['save'];
