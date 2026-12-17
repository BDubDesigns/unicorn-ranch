import type { GameDataInput } from './schema';

// The weather (Brandon, Dec 15: "Have fable also make a rain system that looks good for cheap on
// compute. I wanna see a rainbow after the rain clears up for a bit. And it should rain on
// occasion. And it should water the trees and fill the trough"): now and then it rains on the
// ranch, a cosy surprise that helps her, and when it clears a rainbow comes out behind the barn
// and Dad points it out. The rules are in core/weather.ts; the schedule starts afresh each time
// the game opens (nothing of it is saved). Every number here is a first guess for his feel test.
export const weather = {
  seed: 'weather',
  // A shower about every 15 to 20 minutes of play (never time with the game shut), for about a
  // minute; never in a new game's first 10 minutes.
  firstAfterS: 600,
  everyS: [900, 1200],
  rainS: 60,
  // The drops, the grey and the patter come in over this long, and go over it at the end.
  easeS: 6,
  // What it does: a thirsty tree or planted seed is watered as by her hose with its valve this far
  // open (the red tree fills in about 12 s), and the trough fills from empty in `troughS` (Brandon:
  // "Especially with 2 unicorns and how often they get thirsty and empty the trough I think it
  // should fill to full"). The greenhouse is indoors: its crops still need her can.
  waters: { valve: 0.5, troughS: 48 },
  // When it clears: the sky brightens for `clearS`, then the rainbow fades in over `fadeInS`, stays
  // `holdS` and fades out over `fadeOutS`. Dad says `line` `sayAtS` into its fading in; if she's
  // free then (out walking the ranch or the orchard, nothing in her hand), the camera eases back
  // `back` m and `down` m lower and looks `lookUp` m higher for `liftS` (easing there and back over
  // `easeS` each way): about level, so the arch fills the top of the screen with her still in it.
  rainbow: {
    clearS: 4,
    fadeInS: 8,
    holdS: 60,
    fadeOutS: 10,
    sayAtS: 5,
    line: 'rainbow',
    lift: { liftS: 3, easeS: 1.1, back: 4, down: 3.1, lookUp: 1.2 },
  },
  // How it looks, cheap: one draw of thin streaks in a box round the camera (m: across, up, deep),
  // falling `fall` m a second and leaning `slant` (m across per m down), each `length` m long and
  // `width` m wide, none within `near` m of the camera (that close, one is a stripe across the
  // screen) and none longer than `reach` of its distance from it (a drop a few metres from a camera
  // high over the ranch, on the map, would be a long line across the screen otherwise). (One number of drops for every phone: the game has no graphics tiers yet. When it
  // does, a lower one draws fewer; the rules never change.) The sky, the clouds, the hills and the far grass's haze ease toward their rainy
  // colours (each this share of the way), and the light dims by `dim`.
  look: {
    drops: 600,
    box: [16, 10, 16],
    fall: 11,
    slant: 0.14,
    length: 0.6,
    width: 0.02,
    near: 2.2,
    reach: 0.12,
    colour: 'rain',
    opacity: 0.5,
    sky: 'rainSky',
    cloud: 'rainCloud',
    haze: 'rainHaze',
    gloom: { sky: 0.9, clouds: 0.75, land: 0.4, haze: 0.5 },
    dim: 0.16,
  },
  // The unicorns in the rain (Brandon, Dec 17: "unicorns react to rain"): now and then, once a
  // shower's `minRain` hard, one of the ones out on the ranch gives its head a wet-dog shake or a
  // little shiver (`shakeShare` of them shakes), `firstS` into a shower then every `everyS` after
  // (between the two, from the weather's own random numbers). Looks only: none changes a rule.
  reactions: {
    minRain: 0.5,
    firstS: [5, 9],
    everyS: [9, 18],
    shakeShare: 0.5,
    shake: { seconds: 1.1, shakes: 4, headDeg: 24, rollDeg: 3 },
    shiver: { seconds: 1.2, hz: 15, rollDeg: 1.8, turnDeg: 1.2, hop: 0.006 },
  },
  // Its patter: soft noise made in code (no file), between `lowHz` and `highHz`, on the 🔔 slider.
  // Indoors (the barn, her house, school, the greenhouse) it's rain on the roof (Brandon, Dec 15:
  // "yes rain on a roof would sound better for sure inside"): the same noise, quieter and muffled
  // (a lower top `highHz` for less hiss, a lower `lowHz` for body), played at `rate` of its speed
  // (slower, so heavier drops), gliding between the two over `glideS` going in and out of doors.
  // First guesses to tune by ear.
  sound: {
    volume: 0.22,
    lowHz: 900,
    highHz: 5200,
    roof: { volume: 0.15, lowHz: 350, highHz: 1500, rate: 0.7, glideS: 0.5 },
  },
} satisfies GameDataInput['weather'];
