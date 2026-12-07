import type { GameDataInput } from './schema';

// One pastel palette for the whole ranch (0xRRGGBB, sRGB). Everything else names its colours from
// here, so a recolour is one edit.
export const palette = {
  sky: 0xcfe9ff,
  ground: 0xa8d98a,
  shadow: 0x2b4a2b,
  coat: 0xfdf6ee,
  coatLight: 0xffffff,
  mane: 0xf3a6d6,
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
  pants: 0xc9b6f2,
  shoes: 0xf28fb8,
  cheeks: 0xf7a1a1,
  rainbowRed: 0xff8f9c,
  rainbowOrange: 0xffbd7a,
  rainbowYellow: 0xffe577,
  rainbowGreen: 0x9fdf8f,
  rainbowBlue: 0x8cc8f5,
  rainbowPurple: 0xc19af0,
} satisfies GameDataInput['palette'];
