import type { GameDataInput } from './schema';

/**
 * The ⚙️ Settings card (queue 43), reached from the ⏸ pause screen and open to her (no grown-up
 * gate). Kept on this device under its own `key`, apart from the save, so starting over or a save
 * version bump never touches them (core/settings.ts).
 */
export const settings = {
  key: 'unicorn-ranch.settings',
  aim: {
    // Every tool lands this share of the screen's height above her finger (the apple she carries,
    // a seed, the shovel's blade, a forkful, the hose's water, the can's pour, the brush), so her
    // finger never hides where it lands. Brandon, Dec 14: "We should standardize them all to
    // roughly 10% and then add a slider to increase or decrease globally right?" (Before: seed 8%,
    // shovel 9%, can 10%, apple 12%, fork 15%, hose 30%, the brush 46 px.)
    share: 0.1,
    // The slider runs from 0 (off: direct tap, things land right under her finger) to `most` times
    // the share (about 20%, a guess), in steps of `step` times it.
    most: 2,
    step: 0.1,
    // With it off, a small ring round where things land (her finger hides the spot itself): CSS px
    // across, its line, its colour and how see-through (a guess, from screenshots).
    ring: { px: 64, linePx: 4, colour: 'trim', alpha: 0.9 },
  },
  // Her volume sliders (queue 44): 🎵 music, 🔔 sounds, 🗣️ voices, each 0 to 1 in steps of
  // `step`; a slider at `level` plays at `level ** curve` (the ear hears loudness roughly so: half
  // way sounds about half as loud). Guesses.
  volume: { step: 0.05, curve: 2 },
  // Below them, for grown-ups only: pressed and held `holdS` to open (not a sum: the owl teaches
  // her sums). Brandon, Dec 14: "Yes your picks". Start over (a confirm first) and Back up / Restore
  // (the save as a file, named `file` and the date).
  grownUps: { holdS: 3, file: 'unicorn-ranch' },
  card: {
    // The card's size and its parts' (the page's px, as drawn on an upright phone), its colours by
    // palette name, and the dimmed game round it.
    widthPx: 320,
    buttonPx: 72,
    sliderPx: 48,
    volumePx: 40,
    thumbPx: 44,
    ink: 'cardInk',
    // The live picture: a fingertip and where things land (an apple), drawn at the real distance
    // on this screen; its ground colour.
    fingerPx: 40,
    applePx: 34,
    ground: 'ground',
    apple: 'appleRed',
    leaf: 'leaf',
    finger: 'skin',
  },
} satisfies GameDataInput['settings'];
