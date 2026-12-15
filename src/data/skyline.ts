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
    height: [105, 330],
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
    { seed: 'near', distance: 120, height: [5, 11], waves: 5, colour: 'hill', haze: 0.12 },
    { seed: 'mid', distance: 210, height: [14, 26], waves: 4, colour: 'hill', haze: 0.38 },
    { seed: 'far', distance: 380, height: [34, 56], waves: 3, colour: 'hill', haze: 0.62 },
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
    // A: the hills alone, and (Claude's own idea, to take or leave) a faint rainbow standing on
    // them behind the field (south), where the fence's view looks: a wild one comes to the fence
    // under it. Past the clouds,
    // so they drift across it.
    hills: {
      peaks: [],
      rainbow: {
        bearingDeg: 190,
        distance: 960,
        radius: 245,
        width: 34,
        colours: [
          'rainbowRed',
          'rainbowOrange',
          'rainbowYellow',
          'rainbowGreen',
          'rainbowBlue',
          'rainbowPurple',
        ],
        strength: 0.5,
      },
    },
    // B: the same hills, and three big rounded peaks far behind them with snow on top (a Christmas
    // present), one each way the close-up cameras look: behind the barn (north, as her apple tree's
    // view looks), past the orchard (east) and behind the field (south, as the fence's looks). Low
    // in the sky: most cameras look down, and show little above the horizon.
    mountains: {
      peaks: [
        {
          bearingDeg: 4,
          widthDeg: 50,
          distance: 900,
          height: 235,
          colour: 'peak',
          haze: 0.3,
          snow: 'snow',
          snowShare: 0.2,
        },
        {
          bearingDeg: 82,
          widthDeg: 44,
          distance: 1000,
          height: 215,
          colour: 'peakFar',
          haze: 0.4,
          snow: 'snow',
          snowShare: 0.18,
        },
        {
          bearingDeg: 186,
          widthDeg: 56,
          distance: 950,
          height: 215,
          colour: 'peak',
          haze: 0.35,
          snow: 'snow',
          snowShare: 0.19,
        },
      ],
    },
  },
} satisfies GameDataInput['skyline'];
