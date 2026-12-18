import type { GameDataInput } from './schema';

// The sticker book (M3, queue item 9; Brandon, Dec 9). No store: gold stars are never spent. Each
// lesson's star becomes a sticker: she picks 1 of 3 at random from the pool, minus any already in
// the row she's filling (they repeat on later rows), and drags it anywhere in the row, where it
// presses down with a squish and stays. 3 to a row (Brandon, Dec 9: "I meant 3 stickers to earn a
// prize"); each full row gives the next prize on the list.
export const stickers = {
  perRow: 3,
  choices: 3,
  // The pool agreed Dec 9 (The Owl's School → Sticker prompts): the reference sheet's four, then
  // sheets 2 to 4. Brandon's felt stickers come as a zip, cut into transparent PNGs; until then
  // each is a stand-in drawn in code (an emoji on a soft pastel blob with a white sticker edge).
  // Swapping one in is this list only: set its `art` to the PNG's path under public/, e.g.
  // 'stickers/apple.png'. Where an emoji's not quite it (no golden apple, no horseshoe or hay bale
  // emoji), `filter` tints the stand-in.
  pool: [
    { id: 'apple', art: null, stand: { emoji: '🍎', colour: 'stickerPink' } },
    { id: 'unicorn', art: null, stand: { emoji: '🦄', colour: 'stickerLilac' } },
    { id: 'owl', art: null, stand: { emoji: '🦉', colour: 'stickerPeach' } },
    { id: 'rainbow', art: null, stand: { emoji: '🌈', colour: 'stickerSky' } },
    {
      id: 'golden-apple',
      art: null,
      stand: {
        emoji: '🍎',
        colour: 'stickerMint',
        filter: 'hue-rotate(38deg) saturate(1.8) brightness(1.25)',
      },
    },
    { id: 'star', art: null, stand: { emoji: '⭐', colour: 'stickerSky' } },
    { id: 'heart', art: null, stand: { emoji: '💗', colour: 'stickerLemon' } },
    { id: 'hay-bale', art: null, stand: { emoji: '🌾', colour: 'stickerPeach' } },
    {
      id: 'horseshoe',
      art: null,
      stand: {
        emoji: '🧲',
        colour: 'stickerMint',
        filter: 'sepia(1) saturate(3) hue-rotate(5deg)',
      },
    },
    { id: 'kitten', art: null, stand: { emoji: '🐱', colour: 'stickerPink' } },
    { id: 'butterfly', art: null, stand: { emoji: '🦋', colour: 'stickerLemon' } },
    { id: 'flower', art: null, stand: { emoji: '🌸', colour: 'stickerMint' } },
    { id: 'cupcake', art: null, stand: { emoji: '🧁', colour: 'stickerSky' } },
    { id: 'snowflake', art: null, stand: { emoji: '❄️', colour: 'stickerLilac' } },
    { id: 'christmas-tree', art: null, stand: { emoji: '🎄', colour: 'stickerPink' } },
    { id: 'moon', art: null, stand: { emoji: '🌙', colour: 'stickerLilac' } },
  ],
  // The row prizes, in order (agreed Dec 9): a green apple seed, a hair style, a shirt, a golden
  // apple seed, then shirts and hair in turn (rows 5 to 9, queue item 23: Brandon, Dec 9, "Yes
  // please"). The greenhouse's seeds are prizes too (queue 41; Brandon, Dec 14: "the carrots and
  // strawberries where supposed to be earned from the school", then "Yes that order"): carrot seeds
  // second, strawberry seeds fifth, each putting its seed basket on the greenhouse's bench for good,
  // and the rest one row later.
  prizes: [
    { kind: 'seed', apple: 'green' },
    { kind: 'crop', crop: 'carrot' },
    { kind: 'hair', hair: 'loose' },
    { kind: 'seed', apple: 'golden' },
    { kind: 'crop', crop: 'strawberry' },
    { kind: 'shirt', shirt: 'sunny' },
    { kind: 'shirt', shirt: 'hearts' },
    { kind: 'hair', hair: 'buns' },
    { kind: 'shirt', shirt: 'stars' },
    { kind: 'hair', hair: 'braid' },
    { kind: 'shirt', shirt: 'snowflake' },
  ],
  // Past the end of that list (Brandon, Dec 18, "Yes plz": the book should keep rewarding her):
  // every full row gives one of these kinds at random (seeded by the row, so a replay gives the
  // same), an everyday one she has not got: never a starter, a holiday's, a fixed prize above or
  // one already in her closet. The pool is worked out from wardrobe.ts and umbrellas.ts, so a new
  // everyday design added there joins it with nothing to change here. Today it is empty (every
  // everyday hair style, shirt and umbrella is a starter or a fixed prize), and then a full row
  // fills with stickers but gives no prize, and no box opens.
  prizesAfter: { random: ['hair', 'shirt', 'umbrella'] },
  // The book's look and feel: guesses, for Brandon's feel test of the drag and the squish. Sizes
  // in the page's px (drawn for a 360 px wide phone).
  look: {
    // A placed sticker, and one of the three to pick from (bigger: easy to grab).
    size: 68,
    pickSize: 84,
    // A row on the page: its height (a sticker's, with room to put it a little up or down), and
    // the page's width (three in a row with plenty of room between them, to put each where she
    // likes).
    rowHeight: 92,
    pageWidth: 330,
    // How many rows show on the page at once (more scroll; the row she's filling is in view).
    rowsShown: 3.5,
    // Each sticker sits at a slight random tilt, up to this either way (degrees).
    tiltDeg: 12,
    // Her finger holds a sticker this much bigger, lifted, a little above her fingertip so she
    // sees it.
    lift: 1.12,
    aboveFingerPx: 26,
    colours: {
      page: 'bookPage',
      cover: 'bookCover',
      line: 'bookLine',
      edge: 'trim',
      glow: 'bookGlow',
      box: 'prizeBox',
      ribbon: 'prizeRibbon',
      seed: 'bark',
      packet: 'seedPacket',
      dim: 'cardInk',
    },
    dimShare: 0.45,
  },
  feel: {
    // The three float up one after another, then bob gently till she takes one.
    floatS: 0.5,
    floatGapS: 0.12,
    bobS: 2.2,
    // Let go in the row, it presses down: squashed flat and wide, then springs back.
    squishS: 0.42,
    squish: { wide: 1.22, flat: 0.74 },
    // Let go anywhere else, it floats back to where she took it from.
    backS: 0.3,
    // The prize box comes this long after the row's last sticker sticks (after its squish).
    prizeAfterS: 0.75,
  },
  // Unboxing a prize (queue 42; Brandon, Dec 14: "can we give a little pizazz to the unboxing? Can
  // we let her pull a ribbon to untie the box and it falls open and reveals the item inside?", then
  // "Yes your defaults"; round 2: "Im imagining like in cartoons, someone gets a present and it's a
  // box with a ribbon wrapped around. They pull one end of the ribbon, the ribbon unties, each edge
  // of the box falls open"). The box comes closed, wrapped: a ribbon round it both ways, over the
  // lid and down every side, tied in a bow where they cross, in the lid's middle. One of the bow's
  // loose ends (`end`: `across` the page's px right of the middle, lying along the front-to-back
  // band) runs from the knot over the lid's front edge and down the front, glowing. She drags it, down and away (as she drags a sticker): it follows her finger, and the
  // bow's loop on its side pulls through and shrinks; once her finger's gone `pullPx` (the page's
  // px) the bow comes undone. Let go sooner, the end springs back over `backS`. Waiting, the end
  // wiggles over `wiggleS`, `wiggleAfterS` after the box comes and every `wiggleEveryS`. Undone
  // (times from then, s): the bow's loops pull through and its ends go limp and slide away over
  // `bowS`; the bands loosen, slip off the lid and slide down off the sides, dropping away below
  // the box, at `bandsAtS` (over `bandsS`);
  // then the lid pops at `lidAtS` (over `lidS`); the four sides fall open flat at `sidesAtS` (over
  // `sidesS`); the prize rises at `riseAtS` (over `riseS`) with `sparkles` sparkles flying out over
  // `sparkleS` and the chime; Dad names it at `sayAfterS` (its `prize` line); the ✓ comes at
  // `takeAtS`. A box with more than one present (a holiday's shirts) lets the next one rise every
  // `itemGapS` after the one before, each with its own sparkle and chime, its ✓ `itemGapS` later
  // for each. The box is `size` (the page's px: across, tall, deep), seen from `tilt` (degrees:
  // looking down on it, and turned). Every number's a guess for his feel test.
  unbox: {
    pullPx: 90,
    backS: 0.3,
    wiggleAfterS: 4,
    wiggleEveryS: 4,
    wiggleS: 0.7,
    end: { across: 3 },
    bowS: 0.45,
    bandsAtS: 0.25,
    bandsS: 0.55,
    lidAtS: 0.8,
    lidS: 0.45,
    sidesAtS: 0.95,
    sidesS: 0.55,
    riseAtS: 1.3,
    riseS: 0.6,
    itemGapS: 0.55,
    sparkles: 8,
    sparkleS: 0.9,
    sayAfterS: 1.9,
    takeAtS: 2.35,
    size: { across: 118, tall: 88, deep: 104 },
    tilt: { down: 26, turn: 24 },
  },
  // The peel as she takes a sticker off its backing, the squish as it presses down (with a soft
  // thud) and the prize box's jingle: recorded sounds (`sample`, src/data/sounds.ts, queue 37),
  // each with the synthesized stand-in it replaced, for while it loads.
  sounds: {
    peel: {
      sample: 'stickerPeel',
      seconds: 0.26,
      attackS: 0.03,
      from: 1800,
      to: 5200,
      q: 1.4,
      volume: 0.35,
    },
    squish: {
      noise: {
        sample: 'stickerSquish',
        seconds: 0.14,
        attackS: 0.008,
        from: 900,
        to: 260,
        q: 0.9,
        volume: 0.45,
      },
      thud: {
        sample: 'doorBump',
        wave: 'sine',
        notes: [170],
        noteS: 0.12,
        attackS: 0.006,
        ringS: 0.16,
        bend: 0.55,
        volume: 0.5,
      },
    },
    prize: {
      sample: 'prize',
      wave: 'triangle',
      notes: [784, 988, 1175, 1568],
      noteS: 0.1,
      attackS: 0.01,
      ringS: 0.5,
      bend: 1,
      volume: 0.22,
    },
  },
} satisfies GameDataInput['stickers'];
