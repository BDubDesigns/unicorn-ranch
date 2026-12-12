import type { GameDataInput } from './schema';

// Naming a unicorn (Brandon, Dec 9: "Lara names [it] Christmas morning yes that was a good plan").
// The first time the game opens, after her first tap, a card shows her first unicorn up close
// above a grid of names; she taps names to hear Dad say each one, and ✓ keeps the last one she
// tapped. Foals get the same picker later (M4).
export const naming = {
  // Brandon's 12, in his order (Dec 12: "better names than pebble. Like moontwinkle"; "Those
  // names are good at least for now"), four to a row. Each has a picture (`icon`, so no reading is
  // needed), a colour behind it (palette: Claude's picks, so no row or column repeats one next to
  // it), and the line Dad says it with (voice.ts, said `on: 'name'`). The first is the name tests
  // and screenshots give her first unicorn (?named).
  names: [
    {
      id: 'moontwinkle',
      name: 'Moontwinkle',
      icon: '🌙',
      colour: 'rainbowPurple',
      line: 'name-moontwinkle',
    },
    {
      id: 'sprinkles',
      name: 'Sprinkles',
      icon: '🧁',
      colour: 'rainbowRed',
      line: 'name-sprinkles',
    },
    {
      id: 'marshmallow',
      name: 'Marshmallow',
      icon: '🍡',
      colour: 'rainbowGreen',
      line: 'name-marshmallow',
    },
    {
      id: 'sugarplum',
      name: 'Sugarplum',
      icon: '🍬',
      colour: 'rainbowBlue',
      line: 'name-sugarplum',
    },
    {
      id: 'glitterbean',
      name: 'Glitterbean',
      icon: '✨',
      colour: 'rainbowGreen',
      line: 'name-glitterbean',
    },
    {
      id: 'snowdrop',
      name: 'Snowdrop',
      icon: '❄️',
      colour: 'rainbowPurple',
      line: 'name-snowdrop',
    },
    {
      id: 'buttercup',
      name: 'Buttercup',
      icon: '🌼',
      colour: 'rainbowBlue',
      line: 'name-buttercup',
    },
    {
      id: 'bubblegum',
      name: 'Bubblegum',
      icon: '🫧',
      colour: 'rainbowOrange',
      line: 'name-bubblegum',
    },
    {
      id: 'snickerdoodle',
      name: 'Snickerdoodle',
      icon: '🍪',
      colour: 'rainbowYellow',
      line: 'name-snickerdoodle',
    },
    {
      id: 'jellybean',
      name: 'Jellybean',
      icon: '🫘',
      colour: 'rainbowBlue',
      line: 'name-jellybean',
    },
    { id: 'dewdrop', name: 'Dewdrop', icon: '💧', colour: 'rainbowRed', line: 'name-dewdrop' },
    {
      id: 'peppermint',
      name: 'Peppermint',
      icon: '🍭',
      colour: 'rainbowGreen',
      line: 'name-peppermint',
    },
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
