import type { GameDataInput } from './schema';

// The skyline: the world past the ranch's edges (Brandon, Dec 15: "The sky is boring now and the
// space outside the farm. The farm is now filled enough that it's noticeable how weird the skyline
// is... We need prolly clouds and prolly mountains and/or trees in the background outside the
// farm."). A cosy, finished-looking world round the ranch that frames it and never competes with
// it: everything out here is paler and plainer than anything on the ranch. All of it is a first
// guess from screenshots, for Brandon to pick from: two versions, `?skyline=hills` and
// `?skyline=mountains`.
export const skyline = {
  version: 'hills',
  // The backdrop is drawn within 60 m of the camera (inside its far plane, scene.fog.far + 10).
  fit: 60,
  // Pale at the horizon (the fog's own colour, so the far ground melts into it), deeper overhead.
  sky: { high: 'skyHigh', horizon: 'sky', topDeg: 42, curve: 0.6 },
  // A handful of chunky clouds, low enough that the eye-level views get some and high enough to
  // sit on blue (down at the pale horizon white clouds don't show), drifting once round in half
  // an hour.
  clouds: {
    seed: 'clouds',
    count: 15,
    distance: [420, 760],
    height: [130, 360],
    size: [170, 300],
    puffs: [4, 6],
    squash: 0.62,
    colours: { top: 'cloud', under: 'cloudUnder' },
    underShare: 0.45,
    driftDegS: 0.2,
  },
  // Three rings of rolling hills: each farther one taller (so it shows over the last) and closer
  // to the sky's colour.
  hills: [
    { seed: 'near', distance: 120, height: [7, 15], waves: 5, colour: 'hill', haze: 0.12 },
    { seed: 'mid', distance: 210, height: [20, 38], waves: 4, colour: 'hill', haze: 0.38 },
    { seed: 'far', distance: 380, height: [48, 86], waves: 3, colour: 'hill', haze: 0.62 },
  ],
  // Trees round the ranch in clumps, with gaps the hills show through: an oval a little wider
  // than deep, as the ranch and its orchard are, well outside where she walks (walk.areas) and
  // inside the ground's edge (scene.groundRadius). None by the lane she first came in by (ranch.ts
  // scenery, Dec 13: nothing between the camera and her way in, nothing see-through over the
  // opening's shots).
  treeline: {
    seed: 'treeline',
    at: [3, -1],
    radii: [38, 29],
    clumps: 30,
    trees: [2, 4],
    spread: 3.2,
    models: ['tree_oak', 'tree_fat', 'tree_default', 'tree_pineRoundA'],
    scale: [2.6, 3.6],
    sectors: 6,
    clear: [{ at: [-24, 3], radius: 12 }],
  },
  versions: {
    // A: the hills alone.
    hills: { peaks: [] },
    // B: the same hills, and three big rounded peaks far behind them with snow on top (a Christmas
    // present), the biggest left of the barn and the others well apart.
    mountains: {
      peaks: [
        {
          bearingDeg: -24,
          widthDeg: 46,
          distance: 900,
          height: 300,
          colour: 'peak',
          haze: 0.3,
          snow: 'snow',
          snowShare: 0.3,
        },
        {
          bearingDeg: 22,
          widthDeg: 36,
          distance: 1000,
          height: 235,
          colour: 'peakFar',
          haze: 0.4,
          snow: 'snow',
          snowShare: 0.26,
        },
        {
          bearingDeg: 150,
          widthDeg: 50,
          distance: 950,
          height: 270,
          colour: 'peak',
          haze: 0.35,
          snow: 'snow',
          snowShare: 0.28,
        },
      ],
    },
  },
} satisfies GameDataInput['skyline'];
