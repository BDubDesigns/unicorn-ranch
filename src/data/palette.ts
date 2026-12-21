import type { GameDataInput } from './schema';

// One pastel palette for the whole ranch (0xRRGGBB, sRGB). Everything else names its colours from
// here, so a recolour is one edit.
export const palette = {
  sky: 0xcfe9ff,
  // The skyline (data/skyline.ts): the sky overhead, deeper than at the horizon (`sky`, the fog's
  // colour); a cloud's faint lilac underside; the far hills' green, a little deeper and cooler than
  // the ranch's grass so the ranch stays the brightest thing; and the far peaks' pastels.
  skyHigh: 0x8cc4f4,
  // The far grass: the ground's green a little paler and cooler, as the fog fades it.
  haze: 0xb0dca4,
  cloudUnder: 0xe4def6,
  hill: 0x8ccf8e,
  peak: 0xb7b3e8,
  peakFar: 0xc3c9f3,
  snow: 0xffffff,
  // Rain (data/weather.ts): its streaks, and what the sky, the clouds and the far grass's haze ease
  // toward while it falls: soft grey-blues, never dark.
  rain: 0xeaf4ff,
  rainSky: 0xa9bfd3,
  rainCloud: 0xc3cedb,
  rainHaze: 0xa5c9ae,
  // The umbrella designs' own colours (data/umbrellas.ts): soft ink, the evergreen and shamrock
  // greens, pumpkin orange and its stem, a plum, the harvest golds and browns, a night blue and a
  // flag blue. Mid-tones, so a white or a gold mark reads on each.
  umbInk: 0x3f3550,
  umbPine: 0x2e9d57,
  umbShamrock: 0x59c26b,
  umbStem: 0x5c9e4a,
  umbOrange: 0xff9a3c,
  umbPlum: 0x6b55a8,
  umbHarvest: 0xe8a24f,
  umbRust: 0xc4572a,
  umbBrown: 0x84532f,
  umbNight: 0x4b5bb0,
  umbBlue: 0x3a5fc4,
  ground: 0xa8d98a,
  shadow: 0x2b4a2b,
  coat: 0xfdf6ee,
  coatLight: 0xffffff,
  muzzle: 0xf6cfd2,
  hooves: 0xe8c268,
  horn: 0xffe08a,
  hornPearl: 0xfffbf4,
  eyeDark: 0x2b2238,
  eyeLight: 0xffffff,
  skin: 0xf7d7c4,
  hair: 0x8f5f3e,
  eyeBrown: 0x3f2a20,
  shirt: 0xfff0f5,
  shirtSunny: 0xffe58f,
  // The sticker book's shirts (rows 5, 7 and 9): pink with a deep rose heart sewn on, lilac (pinker
  // and paler than her pants, so the two don't run together) with a gold star, and an icy blue
  // sweater with a white snowflake.
  shirtPink: 0xffc4dc,
  // The starter tees: a bolder pink than the prize's, and mint (her name on it in patchRose).
  shirtBubblegum: 0xff94c2,
  shirtMint: 0xc6f0dc,
  patchRose: 0xf2508a,
  shirtLilac: 0xe8d2ff,
  patchGold: 0xffd23d,
  shirtIce: 0xa9dcf5,
  // Pastels for the everyday tees later rows give (wardrobe.ts): peach, aqua and dusk lavender.
  shirtPeach: 0xffd3bd,
  shirtAqua: 0xa6e6dc,
  shirtDusk: 0xb7a6ee,
  patchSnow: 0xffffff,
  // The holiday shirts (wardrobe.ts, Design Lab drafts): cloth colours, mid-tones so a white or a
  // dark patch both read on them, and the patches' own colours.
  shirtCream: 0xfff6e0,
  shirtCherry: 0xf0626e,
  shirtPine: 0x5cb887,
  shirtNight: 0x4b5bb0,
  shirtPlum: 0x7a58b8,
  shirtInk: 0x5a4d80,
  shirtPumpkin: 0xffa04a,
  shirtLime: 0xb9e36f,
  shirtButter: 0xfff0a0,
  shirtSage: 0xb4d9a2,
  shirtBlue: 0x70a0f0,
  shirtShamrock: 0x7ed36f,
  patchPine: 0x2e9d57,
  patchCherry: 0xe03a4e,
  patchOrange: 0xff8a1f,
  patchBrown: 0x84532f,
  patchAcorn: 0xc98642,
  patchInk: 0x3e2f5e,
  patchBlue: 0x3558c0,
  patchLilac: 0xb48cf2,
  pants: 0xc9b6f2,
  shoes: 0xf28fb8,
  cheeks: 0xf7a1a1,
  rainbowRed: 0xff8f9c,
  rainbowOrange: 0xffbd7a,
  rainbowYellow: 0xffe577,
  rainbowGreen: 0x9fdf8f,
  rainbowBlue: 0x8cc8f5,
  rainbowPurple: 0xc19af0,
  // The home-screen icon's sky at its top, deeper than the ranch's so her white unicorn stands out
  // on a phone's home screen (it fades to the ranch's sky at the bottom).
  iconSkyTop: 0x8ec9f7,
  // The ranch.
  leaf: 0x8fd694,
  leafDark: 0x6cc08a,
  bush: 0x7fcf86,
  bark: 0xc99a74,
  wood: 0xebc39a,
  woodDark: 0xc9926b,
  stone: 0xdfe3ea,
  path: 0xf4e4c4,
  // The speckle's darker flecks on the path stones.
  pathSpeckle: 0xa08a70,
  water: 0x8fd3f5,
  trim: 0xffffff,
  door: 0xd29c78,
  window: 0xc4e8ff,
  opening: 0x9c7f72,
  // The stable (Brandon, Dec 9): a soft, warm barn red (not fire-engine red, so it sits with the
  // pastel ranch), white trim, a darker red-brown roof, brown plank doors and a dark doorway.
  stableWall: 0xd9705f,
  stableRoof: 0x94503f,
  barnDoor: 0xb07a52,
  doorway: 0x4a3026,
  houseWall: 0xfff4e2,
  houseRoof: 0xf6a5c0,
  chimney: 0xe6b8a2,
  schoolWall: 0xffc8b4,
  schoolRoof: 0x8cc8f5,
  bell: 0xffe08a,
  // The valve wheels (the trough's and the orchard tap's): a bubblegum pink from the house roof's
  // family, so it reads pink, not red, and belongs to the ranch (Brandon, Dec 13; was salmon
  // 0xff8f9c), with a deeper rose heart for its hub.
  valve: 0xf48cbc,
  valveHub: 0xe04f8c,
  hose: 0x9fdf8f,
  // The hose's nozzle and its coupling at the tap: brass, as real ones are.
  brass: 0xe2b85c,
  heart: 0xff7fb0,
  // Sparkles from a unicorn that's full of love: warm gold.
  sparkle: 0xffd86b,
  // Thought bubbles: a soft white cloud.
  cloud: 0xffffff,
  // Midnight, the wild unicorn: deep blue, lighter underneath and at its muzzle, and silver.
  midnightCoat: 0x3b4a8c,
  midnightLight: 0x55649f,
  midnightMuzzle: 0x6a78b3,
  silver: 0xd9e0ec,
  silverLight: 0xf3f5fa,
  // Cotton Candy: a soft pink coat, paler underneath, a rosier muzzle, a baby blue mane with a
  // paler stripe, pearly hooves and bright pink sparkles (to show against her coat).
  cottonCoat: 0xffc6df,
  cottonLight: 0xffdcec,
  cottonMuzzle: 0xffadd0,
  cottonBlue: 0x9fd4ff,
  cottonBlueLight: 0xd2ecff,
  pearl: 0xf4eef7,
  cottonSparkle: 0xff6fbf,
  // Honeydrop (Brandon, Dec 12): a honey-gold coat, paler underneath, a warmer muzzle, a cream mane
  // with a buttery stripe, gold hooves brighter than the coat (they sparkle bright gold: her
  // trait in the herd), a deep amber honey drop on her flank, and pale gold sparkles to show against her coat.
  honeyCoat: 0xf2bf4e,
  honeyLight: 0xf8d68a,
  honeyMuzzle: 0xe9a94a,
  honeyCream: 0xfff4dc,
  honeyCreamLight: 0xffe7b3,
  honeyHooves: 0xffd84a,
  honeyAmber: 0xc8740f,
  honeySparkle: 0xfff3a6,
  honeyGlint: 0xffd23d,
  // A wild unicorn's introduction card: light, bright bands behind her.
  cardViolet: 0xa08cff,
  cardPink: 0xff9fd6,
  cardSky: 0x9fdcff,
  cardSkyDeep: 0x6fb8f0,
  // Its ink (the stripe, and the outline of her name) and the gold of the line under it.
  cardInk: 0x3b2a7a,
  cardGold: 0xffd23d,
  // The apple tree's three colours (favourites).
  appleRed: 0xf0525a,
  appleGreen: 0xa6d86a,
  appleGolden: 0xf6c84c,
  // Hay: warm straw, and a deeper gold for its shadows and stray strands.
  hay: 0xf3d77e,
  hayDark: 0xd9b252,
  // The manger's rim glowing while a forkful is over it: a fresh green, apart from the hay and wood.
  glow: 0x52e07c,
  // The apple tree: the soil round its roots (darker once watered).
  soil: 0xc9a07e,
  soilWet: 0x8f6a50,
  // Freshly dug soil, round a hole and heaped by it: richer than the plot's dry top.
  soilDug: 0xa87a56,
  // The orchard's tilled plots: their ridges catch the light.
  furrow: 0xdbb795,
  // The sign home: a soft cream board.
  sign: 0xfff3d6,
  // The portrait tab's storybook frame: a cream ring round a warm window, a white sticker edge and
  // a white shine on each of its beads.
  frameRing: 0xfff8ee,
  frameWindow: 0xffe6c9,
  frameEdge: 0xffffff,
  frameShine: 0xffffff,
  // The stable's mirror: pale, silvery sky.
  mirrorGlass: 0xdcecfa,
  // Inside the stable: warm wooden planks, darker seams between them and on the rafters, boards
  // underfoot, the warm dark brown behind everything, and the light: the lantern's glow, the
  // daylight through the vent, and the warm bounce off the floor that lights things from below.
  barnPlank: 0xe0a978,
  barnPlankDark: 0xcf9767,
  barnSeam: 0x8a5a3c,
  barnFloor: 0xd19a6a,
  barnFloorDark: 0xc08a5c,
  barnDark: 0x3a2519,
  barnBounce: 0xe8b98a,
  lantern: 0xffd98a,
  daylight: 0xfff4d6,
  // The care view's tool tray: soft lilac buttons (like the map button) with white rings, and the
  // counts on its apples in a deep plum, easy to read.
  trayFace: 0xc9a8e8,
  trayCount: 0x6b2d4a,
  // The brush: a bright bubblegum pink, to stand out against a white coat and the lilac tray.
  brush: 0xff8fc8,
  // John Owliver, the owl teacher: soft cocoa feathers, darker round his face and on his wings and
  // ear tufts, a cream belly and face, an orange beak and feet, round dark glasses and a red bow
  // tie (the sticker sheet's owl).
  owlBody: 0xb88866,
  owlRim: 0x8f6248,
  owlMouth: 0x7a3340,
  owlBelly: 0xf8e6c8,
  owlFace: 0xfdf1de,
  owlBeak: 0xf5a944,
  owlGlasses: 0x4a3328,
  bowTie: 0xe2454f,
  // The classroom: warm cream walls, a honey board floor, a green chalkboard in a wooden frame,
  // chalk, and the warm brown behind everything instead of the sky.
  classWall: 0xfff0db,
  classFloor: 0xe0b487,
  classDado: 0xf7c9b0,
  chalkboard: 0x3f6f5a,
  chalk: 0xf7f3ea,
  deskTop: 0xf4d6ae,
  classDark: 0x6b4a36,
  // The sticker book: a cream page in a soft raspberry cover with faint ruled rows, the row she's
  // filling glowing butter yellow; pastel blobs behind the stand-in stickers (till the felt art);
  // the prize box a pink present with a gold ribbon, a crop's seed packet in it light brown paper.
  bookPage: 0xfffaf0,
  bookCover: 0xe58fb0,
  bookLine: 0xf1dcc8,
  bookGlow: 0xffe27a,
  stickerPink: 0xffd3e2,
  stickerLilac: 0xe3d4fb,
  stickerPeach: 0xffdcc2,
  stickerSky: 0xcdeafc,
  stickerMint: 0xcff2dc,
  stickerLemon: 0xfff2b8,
  prizeBox: 0xff9ec4,
  prizeRibbon: 0xffcf40,
  seedPacket: 0xf2dcae,
  // Lara's room: soft pink walls over cream painted planks, a honey board floor, a lilac wardrobe
  // with white trim, a pink quilt with pastel patches, a sky-blue rug, and the warm dusky rose
  // behind everything (it only shows past the window's frame, never as sky).
  roomWall: 0xffdbe6,
  roomPlank: 0xfff2e4,
  roomPlankDark: 0xf5e2cd,
  roomSeam: 0xd8b49a,
  roomFloor: 0xe6b386,
  roomFloorDark: 0xd6a274,
  roomCeiling: 0xfff4ec,
  roomDark: 0x5c3b40,
  roomBounce: 0xf3c9ae,
  roomCurtain: 0xc9a8e8,
  roomWardrobe: 0xd9c6f5,
  roomQuilt: 0xff9ec4,
  roomRug: 0xb9e1f6,
  roomDoor: 0xe8c6a0,
  // The greenhouse (queue 34): white-framed glass with a faint mint tint, a terracotta-and-cream
  // tiled floor, a honey potting bench, a pastel teal watering can, and the carrot bed's soil.
  glass: 0xd8f3ee,
  glassShine: 0xf4fffc,
  glassFrame: 0xfdfbf6,
  greenhouseBase: 0xe9b49a,
  greenhouseSky: 0xbfe8f2,
  greenhouseBounce: 0xf5e7cf,
  bench: 0xe2b07e,
  canBody: 0x7fd1c9,
  canDeep: 0x5bb7b0,
  pot: 0xe0866a,
  // Carrots: a plush orange root, feathery green tops, and a pale seed.
  carrot: 0xff9a3c,
  carrotDeep: 0xf07f2a,
  carrotLeaf: 0x6fcf6a,
  carrotLeafLight: 0x9fe08a,
  carrotSeed: 0xf3dfb4,
  // Sunnysnap (queue 34): a soft orange coat, a mane of light and dark leafy greens like a carrot's
  // top (Brandon, Dec 12), a sunny mark. The dark leaf is deeper and yellower than the cue's green,
  // the light one paler and brighter than the grass, so neither melts into either.
  sunnyCoat: 0xffc58f,
  sunnyLight: 0xffdcb8,
  sunnyMuzzle: 0xffb27a,
  sunnyLeaf: 0x4f9e3f,
  sunnyLeafLight: 0xb9ec82,
  sunnySparkle: 0xffb03a,
  // Strawberries (queue 35): a plump red berry, a deeper red, cream-yellow seeds, a soft green bush
  // with a lighter green, white flowers, and a warm yellow seed to plant.
  strawberry: 0xff4d68,
  strawberryDeep: 0xe0334f,
  strawberrySpeck: 0xfff0a0,
  strawberryLeaf: 0x5cc463,
  strawberryLeafLight: 0x98de80,
  strawberryFlower: 0xfffbf4,
  strawberrySeed: 0xf2cf6b,
  // The strawberry jars (queue 35): warm terracotta, a deeper shade in their pockets and mouth.
  terracotta: 0xe8916a,
  terracottaDeep: 0xb9603f,
  // Berrybelle (queue 35): a strawberry at a glance (as Sunnysnap is a carrot): a strawberry-red
  // coat, a pinker red underneath and a deeper muzzle, a mane of only greens, dark and light like a
  // strawberry's leafy top (a cooler, bluer green than Sunnysnap's carrot tops), a cream
  // strawberry on her flank, and sparkles the yellow of a strawberry's seeds.
  berryCoat: 0xf2546b,
  berryLight: 0xf8899a,
  berryMuzzle: 0xdc3f58,
  berryLeaf: 0x3d9a52,
  berryLeafLight: 0xa6e89a,
  berryCream: 0xfff3dc,
  berrySparkle: 0xffe680,
  // The seasons (data/seasons.ts): Christmas's fir greens, baubles, ribbons and the warm light of
  // the fairy bulbs (their glow reads on the bright pastel walls only when a strong colour), and
  // the night blue the greeting card dims the game with.
  xmasLeaf: 0x46a863,
  xmasLeafLight: 0x6cc57f,
  xmasTrunk: 0x8a5a44,
  xmasStar: 0xffd75e,
  xmasRed: 0xf0536b,
  xmasRedDeep: 0xc23a52,
  xmasGold: 0xffc94d,
  xmasBlue: 0x6cb8f0,
  xmasPink: 0xff9ec7,
  xmasMint: 0x8fe3c2,
  xmasPurple: 0xb99af0,
  xmasSilver: 0xe4ecf7,
  xmasSnow: 0xf4f9ff,
  xmasNight: 0x24324d,
  bulbGold: 0xffcf5c,
  bulbRed: 0xff6f84,
  bulbGreen: 0x7fe58f,
  bulbBlue: 0x7cc4ff,
  bulbPink: 0xffa3d1,
} satisfies GameDataInput['palette'];
