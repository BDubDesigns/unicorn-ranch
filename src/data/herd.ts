import type { GameDataInput } from './schema';

// Every unicorn's traits, by name: how it looks and what it loves. The first is hers from the
// start; the others are wild ones that come to the fence (Midnight in M2, Cotton Candy next).
// Colours are palette names; the horn, mark and favourite name things in the wardrobe's horns,
// the marks and the apples below. Locked with Brandon on Dec 7 (Unicorns & Foals in Notion).
export const herd = {
  first: {
    // A placeholder: her name is Brandon's or Lara's to pick (on the owner's checklist).
    name: 'Unicorn',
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
} satisfies GameDataInput['herd'];

// The marks a unicorn can have on its flank (drawn from M2's Midnight PR).
export const marks = ['heart', 'star'] satisfies GameDataInput['marks'];

// The apples the tree grows: every unicorn loves one colour best.
export const apples = {
  red: { colour: 'appleRed' },
  green: { colour: 'appleGreen' },
  golden: { colour: 'appleGolden' },
} satisfies GameDataInput['apples'];

// Frames for the unicorn's portrait tab (top left): earned and swapped at the stable's mirror
// later. Each is the tab's face, the ring round its window, and the colour behind the portrait.
export const frames = {
  classic: { face: 'frameFace', ring: 'frameRing', window: 'portrait' },
} satisfies GameDataInput['frames'];
