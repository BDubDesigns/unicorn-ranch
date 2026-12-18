import type { GameDataInput } from './schema';

// The seasons (Brandon, Dec 17: "one more random polish I'm not expecting ... something really cool
// and special for her"): from Dec 15 to Jan 2 the ranch is dressed for Christmas by itself, so when
// Lara opens her game on Christmas morning it has already been done up for her. The rules are in
// core/seasons.ts (which season the date is in), the look in view/season.ts and view/snow.ts. Another
// holiday is another entry in `list` (Halloween's pumpkins: a window and its decor), no new code.
//
// Everything stands clear of her paths, the wander spots, the buildings and the orchard (a test
// walks the paths and checks); the tree is on the front lawn's left, where the yard's empty.
// All of it is a first guess to look at.
export const seasons = {
  // (The ground it makes solid: empty here, `withSeason` fills it in once a season's chosen.)
  dressing: [],
  list: [
    {
      id: 'christmas',
      from: [12, 15],
      to: [1, 2],
      decor: [
        // The tree, on the front lawn's left, with her presents in front of it.
        {
          kind: 'tree',
          at: [-5.0, 4.95],
          // Nobody walks through its trunk and heart; the hem of its lowest tier, to 1 m out, is brushed.
          solid: [0.6, 0.6],
          height: 3.3,
          radius: 1.0,
          tiers: 4,
          trunk: { radius: 0.13, height: 0.45 },
          colours: {
            leaf: 'xmasLeaf',
            leafLight: 'xmasLeafLight',
            trunk: 'xmasTrunk',
            star: 'xmasStar',
          },
          star: 0.2,
          baubles: {
            count: 22,
            size: 0.075,
            colours: ['xmasRed', 'xmasGold', 'xmasBlue', 'xmasPink', 'xmasSilver'],
            seed: 'christmas-tree',
          },
          lights: { bulbs: 46, turns: 4.5, out: 0.1 },
        },
        {
          kind: 'presents',
          at: [-3.75, 5.1],
          solid: [0.62, 0.4],
          ribbon: 0.05,
          boxes: [
            {
              at: [0, 0],
              size: [0.42, 0.3, 0.36],
              yaw: 0.3,
              colour: 'xmasRed',
              ribbon: 'xmasGold',
            },
            {
              at: [0.5, 0],
              size: [0.3, 0.26, 0.3],
              yaw: -0.4,
              colour: 'xmasBlue',
              ribbon: 'cloud',
            },
            {
              at: [-0.38, 0.05],
              size: [0.26, 0.2, 0.26],
              yaw: 0.7,
              colour: 'xmasMint',
              ribbon: 'xmasRedDeep',
            },
            {
              at: [0.1, -0.3],
              size: [0.22, 0.18, 0.22],
              yaw: 0.1,
              colour: 'xmasPurple',
              ribbon: 'xmasGold',
            },
          ],
        },
        // A snowman on the front lawn's right.
        {
          kind: 'snowman',
          at: [4.9, 5.1],
          yaw: -0.35,
          solid: [0.36, 0.36],
          height: 1.3,
          colours: {
            snow: 'xmasSnow',
            nose: 'rainbowOrange',
            coal: 'eyeDark',
            scarf: 'xmasRed',
            arms: 'xmasTrunk',
          },
        },
        // Wreaths: one either side of the barn's doors, and one over her house's and the
        // schoolhouse's.
        ...(['stable'] as const).flatMap((spot) =>
          ([-1.6, 1.6] as const).map((x) => ({
            kind: 'wreath' as const,
            spot,
            at: [x, 1.3] as [number, number],
            radius: 0.3,
            thickness: 0.09,
            colours: { wreath: 'xmasLeaf', bow: 'xmasRed', berries: 'xmasRed' },
          })),
        ),
        ...(['house', 'school'] as const).map((spot) => ({
          kind: 'wreath' as const,
          spot,
          at: [0, 1.68] as [number, number],
          radius: 0.2,
          thickness: 0.06,
          colours: { wreath: 'xmasLeaf', bow: 'xmasRed', berries: 'xmasRed' },
        })),
        // Fairy lights: along the barn's roof edge and over its doors, her house's roof edge, the
        // schoolhouse's eave, and swagged along the field's fence.
        {
          kind: 'lights',
          spot: 'stable',
          path: [
            [-2.3, 2.12, 1.85],
            [0, 3.62, 1.85],
            [2.3, 2.12, 1.85],
          ],
          bulbM: 0.24,
          scallopM: 0.6,
          sag: 0.07,
          out: 0.1,
        },
        {
          kind: 'lights',
          spot: 'stable',
          path: [
            [-2.1, 2.28, 1.56],
            [2.1, 2.28, 1.56],
          ],
          bulbM: 0.24,
          scallopM: 0.7,
          sag: 0.12,
          out: 0.1,
        },
        {
          kind: 'lights',
          spot: 'house',
          path: [
            [-1.4, 1.9, 1.42],
            [0, 3.15, 1.42],
            [1.4, 1.9, 1.42],
          ],
          bulbM: 0.24,
          scallopM: 0.55,
          sag: 0.06,
          out: 0.1,
        },
        {
          kind: 'lights',
          spot: 'school',
          path: [
            [-1.5, 2.0, 1.45],
            [1.5, 2.0, 1.45],
          ],
          bulbM: 0.24,
          scallopM: 0.75,
          sag: 0.13,
          out: 0.1,
        },
        // The greenhouse in the orchard: lights along its glass roof's front.
        {
          kind: 'lights',
          spot: 'greenhouse',
          path: [
            [-0.78, 1.3, 0.78],
            [0, 1.96, 0.78],
            [0.78, 1.3, 0.78],
          ],
          bulbM: 0.22,
          scallopM: 0.5,
          sag: 0.05,
          out: 0.1,
        },
        {
          kind: 'lights',
          spot: null,
          path: [
            [-9.0, 0.56, 6.32],
            [9.0, 0.56, 6.32],
          ],
          bulbM: 0.26,
          scallopM: 1.8,
          sag: 0.16,
          out: 0,
        },
        // Snow on the barn's, her house's and the schoolhouse's roofs.
        {
          kind: 'roofSnow',
          spot: 'stable',
          ridge: 'depth',
          across: 2.1,
          apexY: 3.8,
          eaveY: 2.4,
          lift: 0.14,
          along: 3.25,
          thick: 0.1,
          cover: 0.8,
          colour: 'xmasSnow',
        },
        {
          kind: 'roofSnow',
          spot: 'house',
          ridge: 'depth',
          across: 1.45,
          apexY: 3.28,
          eaveY: 1.98,
          lift: 0.08,
          along: 2.4,
          thick: 0.09,
          cover: 0.78,
          colour: 'xmasSnow',
        },
        {
          kind: 'roofSnow',
          spot: 'school',
          ridge: 'width',
          across: 1.35,
          apexY: 3.28,
          eaveY: 2.08,
          lift: 0.08,
          along: 2.8,
          thick: 0.09,
          cover: 0.78,
          colour: 'xmasSnow',
        },
        // Patches of snow on the grass, round the edges, clear of every path.
        { kind: 'drift', at: [-8.6, 4.4], radius: [1.5, 0.8], yaw: 0.3, colour: 'xmasSnow' },
        { kind: 'drift', at: [8.2, 5.0], radius: [1.7, 0.9], yaw: -0.2, colour: 'xmasSnow' },
        { kind: 'drift', at: [-7.9, -1.0], radius: [1.1, 0.7], yaw: 0.6, colour: 'xmasSnow' },
        { kind: 'drift', at: [8.8, -3.8], radius: [1.3, 0.8], yaw: -0.5, colour: 'xmasSnow' },
        { kind: 'drift', at: [-3.2, -7.0], radius: [1.2, 0.7], yaw: 0.2, colour: 'xmasSnow' },
        { kind: 'drift', at: [19.0, 4.7], radius: [1.3, 0.7], yaw: 0.2, colour: 'xmasSnow' },
        { kind: 'drift', at: [21.8, 5.1], radius: [1.1, 0.65], yaw: -0.3, colour: 'xmasSnow' },
        { kind: 'drift', at: [3.4, 5.4], radius: [0.9, 0.5], yaw: 0.1, colour: 'xmasSnow' },
      ],
      // Snowing lightly all the time, with a thicker flurry for about 45 s every 4 minutes of play.
      snow: { light: 0.35, heavy: 0.9, cycleS: 240, heavyS: 45, easeS: 8 },
      greeting: { line: 'Merry Christmas', icons: ['🎄', '⭐'] },
    },
  ],
  look: {
    lights: {
      colours: ['bulbGold', 'bulbRed', 'bulbGold', 'bulbGreen', 'bulbGold', 'bulbBlue', 'bulbPink'],
      bulbM: 0.05,
      glowM: 0.15,
      glow: 0.55,
      twinkle: { hz: [0.25, 0.7], depth: 0.35 },
    },
    snow: {
      flakes: 700,
      box: [18, 11, 18],
      fall: 0.9,
      sway: 0.35,
      swayHz: 0.35,
      size: 0.035,
      minShare: 0.003,
      near: 3,
      colour: 'cloud',
      opacity: 0.9,
    },
    driftLift: 0.03,
    // Tap the tree and its lights go off or on, like a switch (Brandon, Dec 17: "tapping it should
    // make some lights on it turn on or off"); the strings along the buildings keep shining.
    tree: {
      tapPad: 0.3,
      fadeS: 0.25,
      flash: 0.8,
      flashS: 0.5,
      dim: 0.4,
      // On, a bright little run up (the star sample); off, a soft click down.
      chimes: {
        on: {
          sample: 'star',
          wave: 'sine',
          notes: [1319, 1760],
          noteS: 0.08,
          attackS: 0.008,
          ringS: 0.4,
          bend: 1,
          volume: 0.2,
        },
        off: {
          sample: 'cameraClick',
          wave: 'triangle',
          notes: [988],
          noteS: 0.05,
          attackS: 0.004,
          ringS: 0.1,
          bend: 0.9,
          volume: 0.18,
        },
      },
    },
  },
  card: {
    widthPx: 300,
    iconPx: 96,
    textPx: 44,
    tickPx: 76,
    dim: 'xmasNight',
    dimShare: 0.55,
    paper: 'xmasSnow',
    ink: 'xmasRedDeep',
    trim: ['xmasRed', 'xmasLeaf'],
    tick: 'xmasLeaf',
  },
} satisfies GameDataInput['seasons'];
