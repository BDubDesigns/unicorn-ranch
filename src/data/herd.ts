import type { GameDataInput } from './schema';

// Every unicorn's traits, by name: how it looks and what it loves. The first is hers from the
// start; the others are wild ones that come to the fence (Midnight in M2, Cotton Candy in M4,
// Honeydrop in M5).
// Colours are palette names; the horn, mark and favourite name things in the wardrobe's horns,
// the marks and the apples below. Locked with Brandon on Dec 7 (Unicorns & Foals in Notion).
export const herd = {
  first: {
    // No name: she names it on the naming card the first time the game opens (naming.ts).
    coat: 'coat',
    coatLight: 'coatLight',
    muzzle: 'muzzle',
    hooves: 'hooves',
    // The pastel rainbow mane from Brandon's reference drawing, from its forehead back.
    mane: [
      'rainbowRed',
      'rainbowOrange',
      'rainbowYellow',
      'rainbowGreen',
      'rainbowBlue',
      'rainbowPurple',
    ],
    horn: 'classic',
    sparkle: 'sparkle',
    mark: { shape: 'heart', colour: 'heart' },
    favourite: 'red',
  },
  // Deep blue with a silver mane, so she spots it at the fence next to her white one.
  midnight: {
    name: 'Midnight',
    coat: 'midnightCoat',
    coatLight: 'midnightLight',
    muzzle: 'midnightMuzzle',
    hooves: 'silver',
    mane: ['silver', 'silverLight'],
    horn: 'classic',
    sparkle: 'silver',
    mark: { shape: 'star', colour: 'silver' },
    // Red, the only apple there is in M2 (Brandon, Dec 7: golden waits for school-store trees).
    favourite: 'red',
  },
  // Pink and baby blue (Christmas lists, locked Dec 9): a soft pink coat, a baby blue mane with a
  // paler stripe through it, like a swirl of the sweet. Her mark and sparkle aren't chosen on the
  // lists yet, so Claude's picks for Brandon to judge: a baby blue flower (from the lists' marks)
  // and pink sparkles (from the lists' sparkle colours); pearly hooves, apart from gold and silver.
  cottonCandy: {
    name: 'Cotton Candy',
    coat: 'cottonCoat',
    coatLight: 'cottonLight',
    muzzle: 'cottonMuzzle',
    hooves: 'pearl',
    mane: ['cottonBlue', 'cottonBlueLight'],
    horn: 'classic',
    sparkle: 'cottonSparkle',
    mark: { shape: 'flower', colour: 'cottonBlue' },
    // Green (Brandon, Dec 9: befriended with green apples, as the first green picked brings her).
    favourite: 'green',
  },
  // A honey-gold coat, a cream mane and sparkly gold hooves (Brandon, Dec 12), befriended with
  // golden apples. Her mark and sparkle aren't chosen, so Claude's picks for Brandon to judge: a
  // honey drop for her name, in deep amber, and pale gold sparkles. Her hooves twinkle a sparkle
  // every so often, standing or walking, whether or not she wears her level's sparkles yet.
  honeydrop: {
    name: 'Honeydrop',
    coat: 'honeyCoat',
    coatLight: 'honeyLight',
    muzzle: 'honeyMuzzle',
    hooves: 'honeyHooves',
    mane: ['honeyCream', 'honeyCreamLight'],
    horn: 'classic',
    sparkle: 'honeySparkle',
    // A bright gold sparkle at a hoof every 0.3 s, 10 cm across, from just above it, staying low
    // (rising 15 cm, not the 60 cm of her level's): first guesses for Brandon's feel test.
    hoofSparkle: { everyS: 0.3, size: 0.1, colour: 'honeyGlint', lift: 0.06, rise: 0.15 },
    mark: { shape: 'drop', colour: 'honeyAmber' },
    favourite: 'golden',
  },
  // Carrots (queue 34; Brandon, Dec 12): a soft orange coat and a mane of only greens, dark and
  // light leafy stripes like a carrot's top ("so it actually looks like a carrot"). Her colours run
  // once from forehead to withers and once down her tail, a band each, so four make stripes. Her
  // sun mark, orange sparkles and pearly hooves are Claude's picks for Brandon to judge.
  sunnysnap: {
    name: 'Sunnysnap',
    coat: 'sunnyCoat',
    coatLight: 'sunnyLight',
    muzzle: 'sunnyMuzzle',
    hooves: 'pearl',
    mane: ['sunnyLeaf', 'sunnyLeafLight', 'sunnyLeaf', 'sunnyLeafLight'],
    horn: 'classic',
    sparkle: 'sunnySparkle',
    mark: { shape: 'sun', colour: 'sunnySparkle' },
    // A carrot (a crop: favourites are any treat, an apple's colour or a crop).
    favourite: 'carrot',
  },
  // Strawberries (queue 35; Brandon, Dec 12): she reads as a strawberry at a glance, as Sunnysnap
  // reads as a carrot: a strawberry-red coat and a mane and tail of only greens, dark and light
  // stripes like a strawberry's leafy top (four bands, as Sunnysnap's). Claude's picks for Brandon
  // to judge: a cream strawberry for her mark, pearly hooves, and sparkles the yellow of a
  // strawberry's seeds (no coat speckles: that would be a new trait).
  berrybelle: {
    name: 'Berrybelle',
    coat: 'berryCoat',
    coatLight: 'berryLight',
    muzzle: 'berryMuzzle',
    hooves: 'pearl',
    mane: ['berryLeaf', 'berryLeafLight', 'berryLeaf', 'berryLeafLight'],
    horn: 'classic',
    sparkle: 'berrySparkle',
    mark: { shape: 'berry', colour: 'berryCream' },
    favourite: 'strawberry',
  },
} satisfies GameDataInput['herd'];

// The marks a unicorn can have on its flank (drawn from M2's Midnight PR), and that her shirts can
// have sewn on the front (the sticker book's prizes): one drawing serves both. No unicorn wears the
// snowflake yet; it's drawn for the snowflake sweater and ready for Snowball (Christmas lists).
// Cotton Candy wears the flower, Honeydrop the drop of honey, Sunnysnap the sun, Berrybelle a
// strawberry.
export const marks = [
  'heart',
  'star',
  'snowflake',
  'flower',
  'drop',
  'sun',
  'berry',
  // The holiday shirts' (Design Lab drafts, drawn in view/holidayMarks.ts; no unicorn wears one).
  'tree',
  'cane',
  'gift',
  'santa',
  'snowman',
  'ghost',
  'pumpkin',
  'bat',
  'turkey',
  'leaf',
  'acorn',
  'firework',
  'partyhat',
  'envelope',
  'cupid',
  'shamrock',
  'leprechaun',
  'egg',
  'bunny',
  'carrot',
  'flag',
  'rocket',
  // The everyday shirts' and umbrellas' (drawn in view/holidayMarks.ts too).
  'unicorn',
  'cloud',
  'crescent',
  'butterfly',
  'cupcake',
] satisfies GameDataInput['marks'];

// The apples the tree grows: every unicorn loves one colour best.
export const apples = {
  red: { colour: 'appleRed' },
  green: { colour: 'appleGreen' },
  golden: { colour: 'appleGolden' },
} satisfies GameDataInput['apples'];

// Frames for the unicorns' portrait tabs (top left): one for Christmas, earned and swapped at the
// stable's mirror after (Brandon, Dec 8: "pick a better single frame than the current white plain
// one"). The storybook frame, Claude's pick for Brandon to judge: a ring of glossy pastel beads in
// the first unicorn's rainbow mane colours, with a white sticker edge, round a cream ring its
// hearts fill in pink, and a warm window behind the portrait; its level in a gold star.
export const frames = {
  storybook: {
    size: 84,
    window: 'frameWindow',
    windowPx: 58,
    ring: 'frameRing',
    ringPx: 6,
    meter: 'heart',
    scallops: {
      count: 12,
      colours: [
        'rainbowRed',
        'rainbowOrange',
        'rainbowYellow',
        'rainbowGreen',
        'rainbowBlue',
        'rainbowPurple',
      ],
    },
    shine: 'frameShine',
    shinePx: 3.5,
    edge: 'frameEdge',
    edgePx: 3,
    badge: 'cardGold',
    badgePx: 34,
    // Up on the frame's right edge, clear of the name plate (Brandon, Dec 10: "the star does cover
    // the end of the names. The star should move north east a bit"): was 0.18 past the edge and
    // 0.14 below the bottom.
    badgeAt: { right: -0.24, bottom: 0.4 },
    ink: 'trayCount',
  },
} satisfies GameDataInput['frames'];
