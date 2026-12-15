import type { GameDataInput } from './schema';

// The ranch: six spots round a grassy yard (x across, z toward the camera, metres), laid out
// taller than wide for a phone held upright, with room to walk between them. The stable is at the back, Lara's house and the
// schoolhouse angled in either side of it, the trough and the feed bin either side of the yard, and
// the fenced field across the front (no gate: she never goes in). Off its right edge, through the
// grove, a lane leads to the orchard: three plots in a row, her red apple tree in the first, its
// own tap, and the sign home. Off its left edge, the way she first came in: a lane through a gate
// in a short fence, shut behind her for good (queue 31, the opening).
export const ranch = {
  // Where they start: in the yard, facing each other (and us a little). A yaw of 0 faces the
  // camera (+z), for both.
  hero: { position: [-1.05, 0, 3.15], yaw: 0.45 },
  unicorn: { position: [1.05, 0, 2.7], yaw: -0.68 },
  spots: {
    stable: {
      at: [0, -6.9],
      yaw: 0,
      size: [4.2, 2.4, 3],
      roofHeight: 1.4,
      // A red barn with white trim, two brown plank doors (each with an X brace) and a horseshoe
      // vent upstairs (Brandon, Dec 9). The doorway is deep enough for the doors to swing into.
      colours: {
        wall: 'stableWall',
        roof: 'stableRoof',
        trim: 'trim',
        door: 'barnDoor',
        brace: 'trim',
        doorway: 'doorway',
      },
      doorway: { size: [2.1, 1.75], depth: 1.12 },
      trim: 0.1,
      vent: { rise: 0.4, width: 0.56, height: 0.62, band: 0.18, flare: 0.035, nails: 6 },
    },
    house: {
      at: [-5.1, -2.55],
      yaw: 0.7,
      size: [2.4, 2, 2.2],
      roofHeight: 1.3,
      colours: {
        wall: 'houseWall',
        roof: 'houseRoof',
        trim: 'trim',
        door: 'door',
        window: 'window',
        chimney: 'chimney',
        doorway: 'doorway',
        knob: 'brass',
      },
      // Her door's in the middle now, with a window either side, and swings in as the
      // schoolhouse's does (queue item 21), so the doorway's deep enough for it to.
      doorway: { size: [0.72, 1.3], depth: 0.75 },
    },
    school: {
      at: [5.1, -2.55],
      yaw: -0.7,
      size: [2.6, 2.1, 2.2],
      roofHeight: 1.2,
      colours: {
        wall: 'schoolWall',
        roof: 'schoolRoof',
        trim: 'trim',
        door: 'door',
        window: 'window',
        bell: 'bell',
        doorway: 'doorway',
        knob: 'brass',
      },
      // Its door swings in (Brandon, Dec 9), so the doorway's deep enough for it to.
      doorway: { size: [0.72, 1.3], depth: 0.75 },
    },
    trough: {
      at: [-3.9, 1.95],
      yaw: 0.5,
      size: [1.6, 0.5, 0.65],
      colours: {
        wood: 'wood',
        water: 'water',
        valve: 'valve',
        hub: 'valveHub',
        hose: 'hose',
        coupling: 'brass',
        post: 'woodDark',
        gauge: 'trim',
        hint: 'sparkle',
      },
    },
    // The manger, right of the stable door (clear of the path in), the hay pile on its right.
    feed: {
      at: [2.0, -3.6],
      yaw: 0,
      size: [1.3, 0.42, 0.7],
      colours: { wood: 'wood', hay: 'hay', hayDark: 'hayDark' },
      pile: { at: 1.15, radius: 0.45, height: 0.6 },
    },
    // Her red apple tree, in the orchard's first plot (the one nearest the tap and the way in).
    tree: {
      at: [18.0, -1.8],
      yaw: 0,
      size: [1.0, 2.6, 1.0],
      trunk: { radius: 0.13, height: 1.0 },
      // A big middle puff and a ring of seven round it, alternately up and down.
      canopy: {
        radius: 0.75,
        at: 1.55,
        middle: 0.8,
        ring: { count: 7, out: 0.55, size: 0.5, up: [0.25, -0.1] },
      },
      roots: 0.5,
      apple: 'red',
      colours: {
        bark: 'bark',
        leaf: 'leaf',
        soil: 'soil',
        soilWet: 'soilWet',
      },
    },
    // The open field (Brandon's Dec 8 playtest: no pen): the front quarter of the ranch, beyond a
    // fence across its whole width at z = 6.2, running on past its edge into the trees and fog.
    field: {
      at: [0, 9.1],
      size: [26, 5.8],
      fence: { model: 'fence_simple', scale: 1.8 },
    },
    // The way to the orchard: a big clump of trees at the ranch's right edge (where the yard was
    // empty), the lane through a gap in its middle.
    grove: {
      at: [6.4, 2.0],
      trees: [
        { model: 'tree_oak', at: [6.1, 0.45], yaw: 0.3, scale: 2.3 },
        { model: 'tree_fat', at: [7.2, 0.0], yaw: 1.2, scale: 2.6 },
        { model: 'tree_pineRoundA', at: [8.2, -0.7], yaw: 2.0, scale: 2.4 },
        { model: 'tree_fat', at: [6.1, 3.6], yaw: 2.4, scale: 2.3 },
        { model: 'tree_oak', at: [7.2, 4.1], yaw: 0.8, scale: 2.6 },
        { model: 'tree_default', at: [6.5, 5.1], yaw: 1.6, scale: 2.1 },
      ],
    },
    // The orchard's tap, by the head of the row of plots, facing back toward the way in: she stands
    // at it looking along them.
    tap: {
      at: [16.6, -0.5],
      yaw: -0.8,
      size: [0.4, 1.2, 0.4],
      colours: {
        valve: 'valve',
        hub: 'valveHub',
        hose: 'hose',
        coupling: 'brass',
        post: 'woodDark',
        gauge: 'trim',
        hint: 'sparkle',
        water: 'water',
      },
    },
    // The way home, beside where the lane comes in: a big sign pointing back, a little stable on it.
    sign: {
      at: [14.4, 0.1],
      yaw: 0.2,
      size: [1.4, 0.8, 0.14],
      height: 0.9,
      colours: {
        post: 'woodDark',
        board: 'sign',
        trim: 'trim',
        wall: 'stableWall',
        roof: 'stableRoof',
        door: 'opening',
        arrow: 'heart',
      },
    },
    // The greenhouse (queue 34; Brandon, Dec 12: crops grow "in a greenhouse in the orchard's open
    // space"), on the lawn's left corner below the sign (just inside the fence), its glass door
    // facing the arch and the camera: white posts and mint glass panes over a low pink base, a
    // glass roof. Its spot and look are guesses.
    greenhouse: {
      at: [16.55, 2.95],
      yaw: 0.9,
      size: [1.5, 1.3, 1.25],
      roofHeight: 0.65,
      colours: {
        wall: 'glass',
        roof: 'glass',
        trim: 'glassFrame',
        base: 'greenhouseBase',
        door: 'glassFrame',
        doorway: 'carrotLeaf',
        knob: 'brass',
        bed: 'wood',
        leaf: 'carrotLeaf',
        bench: 'bench',
      },
      doorway: { size: [0.62, 1.06], depth: 0.6 },
    },
    // The wedding arch (queue 24, Brandon's garden idea: "at the orchard's edge by the plots"),
    // on the lawn below the path, facing the way she comes in: white posts with a round top,
    // twined with flowers. A tap walks her to stand in front of it (`wedding.places.hero`), and the
    // picker comes up. Its look is a guess. Its spot: 0.9 m further from the greenhouse and 0.15 m
    // nearer the plots than it first stood (queue 46, Brandon's pick, Dec 14), so a unicorn and its
    // foal walking home fit side by side between it and the greenhouse (the foal was squeezed in
    // behind its parent there for about 3 s), with both of the couple's places still inside the
    // orchard.
    arch: {
      at: [20.7, 2.15],
      yaw: 0,
      size: [1.7, 2.2, 0.3],
      post: 0.07,
      colours: {
        wood: 'cloud',
        leaf: 'leaf',
        middle: 'rainbowYellow',
        stump: 'bark',
        stumpTop: 'wood',
      },
      flowers: ['stickerPink', 'rainbowYellow', 'stickerLilac', 'cloud'],
    },
  },
  // The orchard's three plots in a row: her red tree's, and two waiting for seeds from the school
  // store.
  plots: {
    at: [
      [18.0, -1.8],
      [20.1, -1.8],
      [22.2, -1.8],
    ],
    size: [1.6, 1.6],
    furrows: 4,
    colours: { soil: 'soil', furrow: 'furrow', edge: 'woodDark' },
  },
  paths: {
    routes: [
      // Straight through the yard, from the field's fence to the stable's door.
      { from: [0, 5.2], to: [0, -4.35] },
      { from: [-0.75, 1.65], to: [-3.45, -0.6] },
      { from: [0.75, 1.65], to: [3.45, -0.6] },
      { from: [-0.9, 3.9], to: [-2.7, 3] },
      // Off the stable path to the manger.
      { from: [0.6, -1.2], to: [1.95, -2.1] },
      // The lane she first came in by (queue 31): from the left, out in the trees and fog, through
      // the gate, to the yard by the trough.
      { from: [-18.5, 1.6], to: [-11.95, 1.6] },
      { from: [-11.95, 1.6], to: [-6.0, 2.2] },
      // To the orchard: from the yard (where the old feed-bin path began) to the grove, through it
      // along the lane (walk.lane), and inside the orchard past the tap and along the plots.
      { from: [0.9, 3.9], to: [5.3, 2.0] },
      { from: [5.3, 2.0], to: [9.4, 1.9] },
      { from: [9.4, 1.9], to: [12.6, 1.5] },
      { from: [12.6, 1.5], to: [15.0, 1.2] },
      { from: [15.0, 1.2], to: [17.4, -0.2] },
      { from: [17.4, -0.2], to: [22.4, -0.2] },
    ],
    radius: 0.22,
    gap: 0.58,
    colour: 'path',
    look: {
      // How far each stone's outline wanders in and out (a share of its radius), and its bevel.
      lumps: 0.08,
      bevel: 0.86,
      // Stones a little lighter or darker than each other (a share of the colour), and a soft
      // speckle over them all: dots on a small tile repeated every this many metres.
      shade: 0.07,
      speckle: {
        px: 128,
        dots: 360,
        strength: 0.1,
        size: 0.012,
        colour: 'pathSpeckle',
        metres: 0.7,
      },
    },
  },
  nature: {
    folder: 'models/nature',
    models: [
      'tree_oak',
      'tree_fat',
      'tree_default',
      'tree_pineRoundA',
      'plant_bush',
      'plant_bushLarge',
      'flower_purpleA',
      'flower_yellowA',
      'flower_redA',
      'fence_simple',
      'mushroom_red',
      'stone_largeA',
      'stump_round',
      'log',
      'mushroom_redGroup',
      'flower_purpleB',
      'flower_yellowB',
      'grass_large',
    ],
    materials: {
      leafsGreen: 'leaf',
      leafsDark: 'leafDark',
      woodBark: 'bark',
      woodBarkDark: 'bark',
      wood: 'wood',
      woodDark: 'woodDark',
      grass: 'bush',
      colorPurple: 'rainbowPurple',
      colorYellow: 'rainbowYellow',
      colorRed: 'rainbowRed',
      _defaultMat: 'coatLight',
      stone: 'stone',
      stoneDark: 'stone',
      woodInner: 'wood',
    },
    crease: 1.5,
    // In the way (she walks round them): their footprints at a scale of 1, measured from the
    // models (half width, half depth).
    solid: {
      // Trees by their trunks (the oak's by its roots, the pine's by its lowest branches, which
      // come down to her height); she walks under the leaves.
      tree_default: [0.12, 0.12],
      tree_fat: [0.12, 0.12],
      tree_oak: [0.2, 0.19],
      tree_pineRoundA: [0.25, 0.25],
      stone_largeA: [0.39, 0.51],
      plant_bushLarge: [0.19, 0.17],
      stump_round: [0.16, 0.19],
      log: [0.12, 0.36],
    },
  },
  scenery: [
    // Trees round the back, framing the stable (the fog softens the farthest).
    { model: 'tree_oak', at: [-4.5, -10.5], yaw: 0.4, scale: 3 },
    { model: 'tree_fat', at: [-1.8, -12], yaw: 1.1, scale: 3.2 },
    { model: 'tree_default', at: [2.4, -11.85], yaw: 2.3, scale: 2.8 },
    { model: 'tree_oak', at: [5.1, -10.35], yaw: 0.9, scale: 3.1 },
    { model: 'tree_pineRoundA', at: [-8.4, -7.8], yaw: 0.2, scale: 2.8 },
    { model: 'tree_fat', at: [8.4, -7.8], yaw: 2.6, scale: 2.8 },
    { model: 'tree_default', at: [-9.9, -12.9], yaw: 0.7, scale: 3 },
    { model: 'tree_pineRoundA', at: [9.6, -12.6], yaw: 1.4, scale: 2.8 },
    // Down the sides, behind the house and the school.
    // (Its twin on the left, at (-9.6, -2.4), is gone, Dec 13: it stood over the top of every
    // shot of the opening, a big faded canopy. Brandon: nothing in the opening see-through.)
    { model: 'tree_oak', at: [9.6, -2.1], yaw: 2.2, scale: 2.6 },
    // (The tree_fat that stood by the left edge is gone, Dec 13: it stood between the camera and
    // where she first comes in by the gate, and Brandon: "kill the tree just remove it. I'm worried
    // it's gonna end up in the way of the arrival of new friends".)
    // Out along the lane she first came in by (queue 31), beyond the gate: woods on its far side,
    // well back (Dec 13: nearer, at the top of the opening's shots, their canopies looked faded;
    // nothing in the opening see-through), and none on the near side, between her and the camera.
    { model: 'tree_oak', at: [-19.0, -11.6], yaw: 0.7, scale: 2.4 },
    { model: 'tree_pineRoundA', at: [-19.2, -4.2], yaw: 1.9, scale: 2.4 },
    { model: 'plant_bushLarge', at: [-13.0, -0.4], yaw: 0.4, scale: 2.2 },
    { model: 'tree_fat', at: [-20.0, -8.6], yaw: 2.8, scale: 2.6 },
    // Out in the open field past the fence, well back (a family note on the fence's view, Dec 15:
    // "Maybe bottom but w cpl trees"): either side of where a wild one waits at the rail, never
    // behind it, and behind the map's camera and her follow camera (so in neither's way).
    { model: 'tree_oak', at: [-3.0, 18.5], yaw: 1.3, scale: 2.7 },
    { model: 'tree_fat', at: [4.2, 19.0], yaw: 0.5, scale: 2.5 },
    // Bushes by the buildings.
    { model: 'plant_bushLarge', at: [-3.75, -6.3], yaw: 0, scale: 2.8 },
    { model: 'plant_bush', at: [3.75, -6.45], yaw: 1, scale: 2.8 },
    { model: 'plant_bushLarge', at: [-8.1, -0.3], yaw: 2, scale: 2.4 },
    // Flowers in front of Lara's house and round the yard.
    { model: 'flower_purpleA', at: [-2.4, -0.9], yaw: 0, scale: 2.2 },
    { model: 'flower_yellowA', at: [-1.8, -1.65], yaw: 1.2, scale: 2.2 },
    { model: 'flower_redA', at: [-2.85, -1.8], yaw: 2.1, scale: 2.2 },
    { model: 'flower_yellowA', at: [-5.4, 4.8], yaw: 0.6, scale: 2 },
    { model: 'flower_purpleA', at: [4.9, 4.9], yaw: 2.6, scale: 2 },
    { model: 'flower_redA', at: [1.2, -0.45], yaw: 1.5, scale: 2 },
    // Mushrooms and stones under the trees, and flowers out in the field.
    { model: 'mushroom_red', at: [-3.6, -9.3], yaw: 0.8, scale: 2.2 },
    { model: 'mushroom_red', at: [4.05, -9], yaw: 2, scale: 1.8 },
    { model: 'stone_largeA', at: [-7.2, 5.4], yaw: 0.6, scale: 1.4 },
    { model: 'stone_largeA', at: [8.0, 4.9], yaw: 2.1, scale: 1.2 },
    { model: 'flower_yellowA', at: [-2.7, 8.7], yaw: 0, scale: 2 },
    { model: 'flower_purpleA', at: [-2.1, 9.15], yaw: 1.9, scale: 2 },
    { model: 'flower_redA', at: [3, 7.5], yaw: 1.3, scale: 2 },
    { model: 'flower_yellowA', at: [3.6, 8.1], yaw: 0.4, scale: 2 },
    // Along the lane to the orchard (the trees on its near side well back, so they never come
    // between her and the camera following her).
    { model: 'tree_fat', at: [11.0, -0.6], yaw: 0.9, scale: 2.3 },
    { model: 'tree_oak', at: [11.4, 7.4], yaw: 2.2, scale: 2.4 },
    { model: 'plant_bush', at: [10.2, 3.6], yaw: 0.5, scale: 2.2 },
    { model: 'flower_purpleA', at: [13.2, -0.4], yaw: 1.1, scale: 2 },
    // Round the orchard's edge: trees behind the plots and down its far side, bushes and flowers.
    { model: 'tree_oak', at: [16.4, -4.8], yaw: 0.6, scale: 2.6 },
    { model: 'tree_fat', at: [19.4, -5.4], yaw: 1.8, scale: 2.8 },
    { model: 'tree_default', at: [22.4, -5.0], yaw: 0.2, scale: 2.6 },
    { model: 'tree_pineRoundA', at: [24.6, -2.8], yaw: 1.4, scale: 2.4 },
    { model: 'tree_oak', at: [24.9, 1.6], yaw: 2.5, scale: 2.4 },
    { model: 'tree_fat', at: [25.2, 6.0], yaw: 0.4, scale: 2.2 },
    { model: 'plant_bushLarge', at: [16.5, 5.0], yaw: 1.0, scale: 2.4 },
    { model: 'plant_bush', at: [14.4, -2.9], yaw: 2.1, scale: 2.2 },
    { model: 'mushroom_red', at: [17.6, -3.6], yaw: 1.2, scale: 2 },
    { model: 'flower_yellowA', at: [15.4, 3.0], yaw: 0.3, scale: 2 },
    { model: 'flower_redA', at: [13.5, 2.9], yaw: 1.7, scale: 2 },
    // The orchard's lawn, below and right of the plots (Dec 8 playtest: it was a big empty lawn),
    // clear of the plots, the path, the tap and the sign: an old stump, a log, a rock, mushrooms,
    // tufts of long grass and patches of flowers.
    // (The log and the big stone a little further out since the arch moved east, queue 46, clear
    // of where the couple stand.)
    { model: 'log', at: [23.5, 4.55], yaw: 1.3, scale: 2.0 },
    { model: 'stone_largeA', at: [23.4, 1.9], yaw: 0.8, scale: 1.3 },
    // (The greenhouse stands where an old stump, mushrooms and a tuft of grass were.)
    { model: 'mushroom_redGroup', at: [23.6, 2.6], yaw: 2.3, scale: 2 },
    { model: 'flower_purpleB', at: [18.2, 1.3], yaw: 0.5, scale: 2.2 },
    { model: 'flower_yellowB', at: [21.4, 1.3], yaw: 2.0, scale: 2.2 },
    { model: 'flower_purpleB', at: [21.9, 0.9], yaw: 1.4, scale: 2.2 },
    { model: 'flower_yellowB', at: [24.2, -2.0], yaw: 0.6, scale: 2.2 },
  ],
  // The gate she first came in by (queue 31, the opening; Brandon, Dec 12: "The gate opens and she
  // walks through and it closes behind."), across the lane at the ranch's left edge, facing in
  // (+x) so it swings open into the yard. One wide leaf of rails and an X brace, on the post at its
  // `hinge` end (-1: its left, as it faces in), between two taller posts; the kit's fence runs on
  // from each post along the edge into the trees (`fence`: lines of points). A tap on it shut:
  // it rattles (`rattle`: a shake of `rad` back and forth `hz` times a second, for `s`) and does
  // nothing. Its look and sounds are guesses: stand-ins made on the spot, as the barn doors'.
  gate: {
    at: [-11.95, 1.6],
    yaw: 1.571,
    width: 2.0,
    height: 1.05,
    hinge: -1,
    openRad: 1.7,
    rails: 3,
    post: { size: 0.16, height: 1.35 },
    colours: { wood: 'wood', post: 'woodDark' },
    fence: {
      model: 'fence_simple',
      scale: 1.8,
      // Just outside where she walks (walk.areas.ranch): up past the house's tree, and down to the
      // field fence's corner.
      lines: [
        [
          [-11.95, 0.6],
          [-11.9, -1.6],
          [-11.4, -3.9],
        ],
        [
          [-11.95, 2.6],
          [-11.75, 4.6],
          [-11.2, 6.2],
        ],
      ],
    },
    rattle: { rad: 0.05, hz: 9, s: 0.5 },
    sounds: {
      open: {
        wave: 'sawtooth',
        hz: 190,
        bend: 1.3,
        wobbleHz: 12,
        wobble: 0.08,
        filterHz: 1100,
        q: 7,
        attackS: 0.05,
        lengthS: 0.55,
        volume: 0.18,
      },
      shut: {
        wave: 'sawtooth',
        hz: 170,
        bend: 0.8,
        wobbleHz: 10,
        wobble: 0.07,
        filterHz: 800,
        q: 6,
        attackS: 0.05,
        lengthS: 0.45,
        volume: 0.12,
      },
      bump: {
        wave: 'sine',
        hz: 120,
        bend: 0.5,
        wobbleHz: 1,
        wobble: 0,
        filterHz: 600,
        q: 1,
        attackS: 0.005,
        lengthS: 0.15,
        volume: 0.35,
      },
      rattle: {
        wave: 'square',
        hz: 240,
        bend: 0.9,
        wobbleHz: 18,
        wobble: 0.3,
        filterHz: 900,
        q: 3,
        attackS: 0.005,
        lengthS: 0.35,
        volume: 0.16,
      },
    },
  },
  // A low fence round the orchard, just outside where she walks, open where the lane comes in.
  orchardFence: { model: 'fence_simple', scale: 1.3, radius: 5.5, gap: 2.6, toward: [13.9, 1.3] },
  // Her apple crates (queue 47), out on the orchard's lawn (Brandon, Dec 14, trying them at the
  // tree's foot: "I thought the whole point was to add apple crates around the yard so it looked
  // less empty not crowd the tree?"): a farm stand on the open grass behind the tap, beside the
  // sign home, where the orchard opens from the lane, turned along the fence. Off the wedding's
  // way in and home (the lawn in front of the arch is its stage, and between the path and the arch
  // a row this big turned the couple aside), and a step clear of every path, plot and trunk. One
  // big crate for each colour, golden, green and red toward the tap, nine apples each, so every
  // tree's apples have their own and picking one colour never moves another; and a stack of three
  // empty ones at the sign's end (it peeks over the sign), for the look of a working orchard,
  // tall enough to read from the map.
  // Its spot and sizes are guesses for Brandon to judge.
  appleCrates: {
    at: [15.45, -1.9],
    yaw: Math.PI + 0.45,
    kinds: ['red', 'green', 'golden'],
    apart: 0.08,
    count: 1,
    gap: 0.05,
    size: [0.56, 0.3, 0.5],
    slats: 3,
    cols: 3,
    rows: 3,
    item: 0.75,
    stack: 3,
    colours: { wood: 'wood', dark: 'woodDark' },
  },
} satisfies GameDataInput['ranch'];
