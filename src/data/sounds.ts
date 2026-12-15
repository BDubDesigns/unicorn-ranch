import type { GameDataInput } from './schema';

// The game's sounds and the ranch's music (queue 37; Brandon, Dec 13: replace the stand-ins, add
// "gentle background music for the ranch, quieter than the title song"), all CC0 (credits in
// public/sounds/CREDITS.md), made by tools/audio/sounds.sh into public/<dir>/<file>.<ext>, each
// peak at -1 dB so these volumes do all the mixing. A sound with several `files` plays them in
// turn, and `vary` nudges its pitch up or down by up to that share each time (in a fixed pattern:
// nothing in the game is random but the seeded rules), so repeats don't sound stamped out. Every
// volume and choice is a first guess for Brandon's ear.
export const sounds = {
  dir: 'sounds',
  ext: 'mp3',
  // Everything at once, under the voice (the lines stay clearest).
  master: 0.8,
  samples: {
    // Doors (each building's open, shut and bump name these: their `sample`).
    doorOpen: { files: ['door-open'], volume: 0.45, vary: 0.04 },
    doorShut: { files: ['door-shut'], volume: 0.4, vary: 0.04 },
    doorBump: { files: ['door-bump'], volume: 0.3, vary: 0 },
    glassOpen: { files: ['glass-open'], volume: 0.35, vary: 0.04 },
    glassShut: { files: ['glass-shut'], volume: 0.3, vary: 0.04 },
    glassBump: { files: ['glass-bump'], volume: 0.2, vary: 0 },
    squeak: { files: ['squeak'], volume: 0.55, vary: 0.08 },
    cameraClick: { files: ['camera-click'], volume: 0.5, vary: 0 },
    letter: { files: ['letter'], volume: 0.45, vary: 0.06 },
    levelUp: { files: ['level-up'], volume: 0.5, vary: 0 },
    star: { files: ['star'], volume: 0.5, vary: 0 },
    prize: { files: ['prize'], volume: 0.5, vary: 0 },
    stickerPeel: { files: ['sticker-peel'], volume: 0.4, vary: 0.05 },
    stickerSquish: { files: ['sticker-squish'], volume: 0.45, vary: 0.05 },
    applePick: { files: ['apple-pick'], volume: 0.5, vary: 0.08 },
    leaves: { files: ['leaves-1', 'leaves-2', 'leaves-3'], volume: 0.35, vary: 0.06 },
    hose: { files: ['hose'], volume: 0.3, vary: 0 },
    splash: { files: ['splash'], volume: 0.3, vary: 0.05 },
    // The hose's water into the trough, the trough full (a slosh, or the other try, an overflow's
    // trickle), and on soil. Each about as loud as the hose on the grass (their files' loudness
    // measured), the low slosh a touch more (low sounds seem quieter), the soil's soft.
    intoWater: { files: ['into-water'], volume: 0.42, vary: 0 },
    fullSlosh: { files: ['full-slosh'], volume: 0.5, vary: 0 },
    overflow: { files: ['overflow'], volume: 0.45, vary: 0 },
    onSoil: { files: ['on-soil'], volume: 0.16, vary: 0 },
    hay: { files: ['hay'], volume: 0.35, vary: 0.08 },
    brush: { files: ['brush'], volume: 0.3, vary: 0.1 },
    dig: { files: ['dig'], volume: 0.35, vary: 0.08 },
    seed: { files: ['seed'], volume: 0.4, vary: 0.06 },
    cover: { files: ['cover'], volume: 0.3, vary: 0.08 },
    pour: { files: ['pour'], volume: 0.3, vary: 0 },
    cropPop: { files: ['crop-pop'], volume: 0.45, vary: 0.06 },
    hoof: { files: ['hoof-1', 'hoof-2', 'hoof-3'], volume: 0.18, vary: 0.08 },
    // (Its pitch is the unicorn's own, `whinny.pitch`: no nudge on top.)
    whinny: { files: ['whinny'], volume: 0.4, vary: 0 },
  },
  // What plays when: an apple picked off the tree (a tap or a shake), the leaves as she shakes it;
  // a forkful of hay tossed; a brush's swish (see `brushEveryS`); a spade's bite and dirt pushed
  // back, each every `strokeM` m her finger strokes; a seed sown; in the greenhouse, a seed
  // planted, a crop watered (a splash) and one pulled or picked.
  on: {
    pick: 'applePick',
    shake: 'leaves',
    toss: 'hay',
    brush: 'brush',
    dig: 'dig',
    sow: 'seed',
    cover: 'cover',
    plantSeed: 'seed',
    waterCrop: 'splash',
    harvest: 'cropPop',
  },
  strokeM: 0.35,
  // Brushing's swish: one every `brushEveryS` of brushing (it's timed as petting is, Dec 13).
  brushEveryS: 0.4,
  // The hose's water and the watering can's pour, playing while they run: on within `fadeS`, and
  // off `fadeS` after they stop (`holdS` without a fresh moment of it). The hose's first touch of
  // the water splashes, and so does its first touch of the trough's.
  //
  // The hose's water sounds of what it lands on (Brandon, Dec 13: "it sounds the same whether it's
  // hitting water or grass or whatever. It should sound like water hitting water when it's filling
  // the trough ... And then when full it sounds different maybe deeper"): the grass (the hose as
  // it was), the trough's water, the trough full, soil (the tree's roots, a plot). Moving from one
  // to the next crossfades them. Into the trough, it plays faster and higher as it fills, from
  // `filling.from` to `filling.to` times its own, rising faster near the top (`curve`), as a
  // filling bucket's note does. Full, it drops to the deeper slosh. `overflow` is the other try for
  // full (a trickle over its rim), heard with ?overflow.
  loops: {
    hose: { grass: 'hose', water: 'intoWater', full: 'fullSlosh', soil: 'onSoil' },
    filling: { from: 0.9, to: 1.18, curve: 1.6 },
    overflow: 'overflow',
    pour: 'pour',
    start: 'splash',
    fadeS: 0.12,
    holdS: 0.2,
  },
  // A unicorn's hooves on the grass: a step every `strideM` m it walks, heard within `nearM` m of
  // her (quieter further off, and a foal's lighter, `foal` as loud).
  hooves: { sample: 'hoof', strideM: 0.75, nearM: 7, foal: 0.6 },
  // A unicorn's whinny (queue 45; Idea Inbox, Dec 7: "its first sound (a CC0 whinny) with a
  // head-up toss to go with it, now and then and when she arrives"). Out on the ranch, a unicorn of
  // hers on the screen whinnies when she comes up to it (she's within `nearM` m, having been
  // further than `farM`), at most once every `againS` each; and now and then, one on the screen,
  // `everyS` apart (a gap picked between `min` and `max` each time, counting only while one's on
  // the screen and it's quiet). Never two closer than `apartS`, never over anyone talking (one
  // that's due waits up to `waitS` for quiet, then lets it go), never while a moment's staged (the
  // opening, a wedding, a level-up, a newcomer's introduction).
  //
  // Each unicorn whinnies at its own pitch (`pitch`, by its name in the herd: a share of the
  // recording's, which plays faster and higher above 1); a foal at the middle of its parents'
  // times `foal` (higher), and grown up at the middle of theirs. Its head tosses up in time with it
  // (`toss`): up over `upS` as the whinny starts, held with a little shake of `shakeDeg` (`shakes`
  // times) through its trill, and back down over `downS` as it trails off, all as much quicker as
  // its whinny plays. How often, the pitches and the toss are first guesses for Brandon's feel test.
  whinny: {
    sample: 'whinny',
    nearM: 2.2,
    farM: 3.5,
    againS: 45,
    everyS: { min: 40, max: 80 },
    apartS: 15,
    waitS: 3,
    pitch: {
      first: 1,
      midnight: 0.88,
      cottonCandy: 1.1,
      honeydrop: 1.04,
      sunnysnap: 0.94,
      berrybelle: 1.16,
    },
    foal: 1.25,
    toss: { liftDeg: 30, upS: 0.3, holdS: 0.9, downS: 0.5, shakeDeg: 5, shakes: 3 },
  },
  // The ranch's music: a gentle loop, `volume` (well under the title song's), in after the title
  // over `fadeS`, ducking to `duck` of itself while anyone speaks (back over `duckS`), off in class
  // (the owl's lessons need her ears).
  music: { file: 'ranch-music', volume: 0.16, fadeS: 3, duck: 0.45, duckS: 0.4 },
} satisfies GameDataInput['sounds'];
