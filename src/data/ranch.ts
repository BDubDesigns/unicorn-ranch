import type { GameDataInput } from './schema';

// The ranch: six spots round a grassy yard (x across, z toward the camera, metres), laid out
// taller than wide for a phone held upright, with room to walk between them. The stable is at the back, Lara's house and the
// schoolhouse angled in either side of it, the trough and the feed bin either side of the yard, and
// the fenced field across the front, its gate facing the yard.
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
      colours: {
        wall: 'stableWall',
        roof: 'stableRoof',
        trim: 'trim',
        door: 'door',
        window: 'window',
        opening: 'opening',
      },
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
      },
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
      },
    },
    trough: {
      at: [-3.9, 1.95],
      yaw: 0.5,
      size: [1.6, 0.5, 0.65],
      colours: {
        wood: 'wood',
        water: 'water',
        valve: 'valve',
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
    // Her red apple tree, behind the trough and a little to its left, past where the unicorn
    // drinks: straight ahead in the water view, so she can aim the hose at its roots.
    tree: {
      at: [-6.32, 0.65],
      yaw: 0.5,
      size: [1.0, 2.6, 1.0],
      trunk: { radius: 0.13, height: 1.0 },
      canopy: { radius: 0.75, at: 1.55 },
      roots: 0.5,
      apple: 'red',
      colours: {
        bark: 'bark',
        leaf: 'leaf',
        soil: 'soil',
        soilWet: 'soilWet',
        blossom: 'blossom',
        unripe: 'unripe',
        basket: 'wood',
      },
    },
    field: {
      at: [0, 8.1],
      size: [8.8, 3.8],
      gate: 1.6,
      fence: { model: 'fence_simple', scale: 1.8 },
    },
  },
  paths: {
    routes: [
      { from: [0, 1.8], to: [0, -4.35] },
      { from: [-0.75, 1.65], to: [-3.45, -0.6] },
      { from: [0.75, 1.65], to: [3.45, -0.6] },
      { from: [-0.9, 3.9], to: [-2.7, 3] },
      // Off the stable path to the manger.
      { from: [0.6, -1.2], to: [1.95, -2.1] },
      { from: [0, 4.35], to: [0, 5.85] },
    ],
    radius: 0.22,
    gap: 0.58,
    colour: 'path',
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
    },
    crease: 1.5,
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
    { model: 'tree_oak', at: [-9.6, -2.4], yaw: 1.9, scale: 2.6 },
    { model: 'tree_oak', at: [9.6, -2.1], yaw: 2.2, scale: 2.6 },
    { model: 'tree_fat', at: [-8.7, 3.6], yaw: 0.3, scale: 2.2 },
    { model: 'tree_fat', at: [8.7, 3.9], yaw: 1.3, scale: 2.2 },
    // Bushes by the buildings.
    { model: 'plant_bushLarge', at: [-3.75, -6.3], yaw: 0, scale: 2.8 },
    { model: 'plant_bush', at: [3.75, -6.45], yaw: 1, scale: 2.8 },
    { model: 'plant_bushLarge', at: [-8.1, -0.3], yaw: 2, scale: 2.4 },
    { model: 'plant_bush', at: [6.9, 0.45], yaw: 0.5, scale: 2.4 },
    // Flowers in front of Lara's house and round the yard.
    { model: 'flower_purpleA', at: [-2.4, -0.9], yaw: 0, scale: 2.2 },
    { model: 'flower_yellowA', at: [-1.8, -1.65], yaw: 1.2, scale: 2.2 },
    { model: 'flower_redA', at: [-2.85, -1.8], yaw: 2.1, scale: 2.2 },
    { model: 'flower_yellowA', at: [-5.4, 4.8], yaw: 0.6, scale: 2 },
    { model: 'flower_purpleA', at: [5.55, 4.65], yaw: 2.6, scale: 2 },
    { model: 'flower_redA', at: [1.2, -0.45], yaw: 1.5, scale: 2 },
    // Mushrooms and stones under the trees, and flowers in the field.
    { model: 'mushroom_red', at: [-3.6, -9.3], yaw: 0.8, scale: 2.2 },
    { model: 'mushroom_red', at: [4.05, -9], yaw: 2, scale: 1.8 },
    { model: 'stone_largeA', at: [-7.2, 5.4], yaw: 0.6, scale: 1.4 },
    { model: 'stone_largeA', at: [7.35, 5.85], yaw: 2.1, scale: 1.2 },
    { model: 'flower_yellowA', at: [-2.7, 8.7], yaw: 0, scale: 2 },
    { model: 'flower_purpleA', at: [-2.1, 9.15], yaw: 1.9, scale: 2 },
    { model: 'flower_redA', at: [3, 7.5], yaw: 1.3, scale: 2 },
    { model: 'flower_yellowA', at: [3.6, 8.1], yaw: 0.4, scale: 2 },
  ],
} satisfies GameDataInput['ranch'];
