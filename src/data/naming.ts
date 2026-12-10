import type { GameDataInput } from './schema';

// Naming a unicorn (Brandon, Dec 9: "Lara names [it] Christmas morning yes that was a good plan").
// The first time the game opens, after her first tap, a card shows her first unicorn up close
// above a grid of names; she taps names to hear Dad say each one, and ✓ keeps the last one she
// tapped. Foals get the same picker later (M4).
export const naming = {
  // A DRAFT for Brandon: Claude's stand-in list from Notion's "Christmas lists (draft for Brandon
  // to pick)", 12 of its 14 (Buttercup and Pip left out: Buttercup's picture would be Daisy's
  // flower, Pip's Willow's leaf). Brandon swaps in the family's list before the Dec 13 recording
  // (Dec 9: "I'll edit the list later and replace most with the list I get from Lara and my mom
  // and dad and everyone"). Each has a picture (`icon`, so no reading is needed), a colour behind
  // it (palette), and the line Dad says it with (voice.ts, said `on: 'name'`).
  names: [
    { id: 'twinkle', name: 'Twinkle', icon: '⭐', colour: 'rainbowYellow', line: 'name-twinkle' },
    {
      id: 'sprinkles',
      name: 'Sprinkles',
      icon: '🍩',
      colour: 'rainbowRed',
      line: 'name-sprinkles',
    },
    { id: 'clover', name: 'Clover', icon: '🍀', colour: 'rainbowGreen', line: 'name-clover' },
    { id: 'daisy', name: 'Daisy', icon: '🌼', colour: 'frameRing', line: 'name-daisy' },
    { id: 'honey', name: 'Honey', icon: '🍯', colour: 'rainbowOrange', line: 'name-honey' },
    {
      id: 'marshmallow',
      name: 'Marshmallow',
      icon: '☁️',
      colour: 'rainbowBlue',
      line: 'name-marshmallow',
    },
    { id: 'biscuit', name: 'Biscuit', icon: '🍪', colour: 'wood', line: 'name-biscuit' },
    { id: 'juniper', name: 'Juniper', icon: '🫐', colour: 'rainbowPurple', line: 'name-juniper' },
    { id: 'maple', name: 'Maple', icon: '🍁', colour: 'rainbowOrange', line: 'name-maple' },
    { id: 'pudding', name: 'Pudding', icon: '🍮', colour: 'rainbowYellow', line: 'name-pudding' },
    { id: 'willow', name: 'Willow', icon: '🌿', colour: 'rainbowGreen', line: 'name-willow' },
    { id: 'pebble', name: 'Pebble', icon: '🪨', colour: 'stone', line: 'name-pebble' },
  ],
  // Dad asks as the card comes up (a placeholder for Brandon to rewrite and record).
  ask: 'name-ask',
  // The card, in the page's px (index.html): the unicorn's head in a framed window (the tabs'
  // frame, as the level-up card's), the names' grid under it (beside it on a phone held
  // sideways), and the ✓. First guesses, for Brandon's feel test of the card and the grid's size.
  card: {
    framePx: 170,
    buttonPx: 76,
    iconPx: 34,
    labelPx: 10,
    gapPx: 8,
    keepPx: 84,
    // Four across (three rows of twelve). Sideways the names are a block beside a smaller window,
    // the name and the ✓ under it: all of it fits a phone on its side (scene.page.wide).
    columns: { upright: 4, sideways: 4 },
    sidewaysFramePx: 150,
    // Dimmed behind as the level-up card dims it; the name she taps big and white, outlined in the
    // ink of Midnight's introduction.
    dim: 'cardInk',
    ink: 'cardInk',
    dimShare: 0.45,
    // Its head and horn, three-quarters from the front, as the level-up card shows a new horn.
    focus: { part: 'head', from: [1, 0.3, 0.9], fill: 0.8, fov: 30, followS: 0.15 },
  },
} satisfies GameDataInput['naming'];
