import type { GameDataInput } from './schema';

// The title screen (queue 30, Brandon, Dec 11): every launch opens on it. Her logo in the storybook
// frame over a soft sky and a real loading bar at once; the bar turns into the Play button when
// the game's loaded; behind the logo a slow tour of the ranch once the world's ready; the song,
// with the logo bouncing to its beat by itself. Guesses for Brandon's feel test, marked so: the
// tour's path and pace, the bounce, the fades.
export const title = {
  logo: {
    // "Lara's" over "Unicorn Ranch": {name} is the hero's name (hero.ts).
    owner: "{name}'s",
    name: 'Unicorn Ranch',
    // Beads round it as round her portrait's tab (herd.ts's frames), along a rounded box.
    frame: 'storybook',
    beads: 26,
    // The logo's size on a phone held upright (the page's px; it shrinks on a short screen).
    size: [300, 190],
  },
  // Its colours (the palette's): the words' outline and the owner's line, as a new friend's card;
  // the soft sky behind it while the world loads, top to bottom.
  colours: { ink: 'cardInk', gold: 'cardGold', sky: 'sky', skyHigh: 'cardSky' },
  // Claude's pick (Dec 11, Brandon wasn't sure between "Play", "Go!", "Go play" and ▶): a big
  // pulsing rainbow button with a unicorn on it and "Play!" ("play" is a first sight word, and she
  // reads it beside the picture).
  button: { word: 'Play!', picture: '🦄', pulseS: 1.4 },
  song: {
    // A CC0 stand-in, "Gone Fishin'" by Memoraphile (public/music/CREDITS.md) till Brandon's own
    // (Dec 12: a Suno song he owns). Swap the file here (tools/audio/song.sh encodes one), then
    // retune `beat` against it.
    file: 'music/title.mp3',
    volume: 0.8,
    // Play: it fades out as the camera flies down to her (Brandon, Dec 11: "all that").
    fadeOutS: 2,
  },
  loading: {
    // Each part's share of the bar (they add up to 1): the game's code arriving, the models'
    // bytes, building the ranch, warming its shaders up, and the song's first chunk (or knowing
    // it has to wait for her first tap).
    shares: { code: 0.2, models: 0.45, build: 0.1, compile: 0.15, song: 0.1 },
    // The bar eases up toward what's loaded over about this long (s), never past it.
    easeS: 0.2,
  },
  // Once it's loaded, the world fades in behind the logo over this long (s).
  worldFadeS: 1.2,
  beat: {
    // The analyser (Web Audio's AnalyserNode): its FFT size and how much it smooths each bin
    // between frames (0 to 1).
    fftSize: 1024,
    smoothing: 0.4,
    // The bounce: onsets in the stand-in's "boom" (its bass and banjo thumb, 150 to 400 Hz; its
    // kick drum is too soft for a lower band). Tuned offline on the stand-in (a hit about every
    // 0.56 s at its 107 BPM). Brandon's song's drums are a light "boom-chick": retune the band and
    // sensitivity against it.
    kick: {
      band: [150, 400],
      averageS: 0.5,
      sensitivity: 1.15,
      minRise: 0.04,
      gapS: 0.25,
      fullRatio: 1.45,
    },
    // A hit kicks the logo out by `least` to `most` of its size; the spring brings it back with a
    // little wobble (guesses for his feel test).
    spring: { least: 0.025, most: 0.08, cap: 0.12, stiffness: 260, damping: 16 },
    // The claps and the cymbals' shimmer twinkle a sparkle on the logo (the same analyser).
    sparkle: {
      band: [8000, 14000],
      averageS: 0.4,
      sensitivity: 1.2,
      minRise: 0.04,
      gapS: 0.12,
      fullRatio: 1.6,
    },
    // How many sparkles take turns on the logo.
    sparkles: 6,
  },
  // The tour behind the logo (guesses, from screenshots): a sweep over the ranch, the orchard, then
  // inside the barn, her house and the schoolhouse, looping. Out on the ranch, eye and look are the
  // world's (m); inside, each room's own (as stable.camera, home.camera, school.room). It fades
  // through the sky's colour between places over `fadeS` each way.
  tour: {
    fadeS: 0.7,
    stops: [
      {
        id: 'ranch',
        place: 'ranch',
        holdS: 11,
        from: { eye: [-13, 8.5, 14], look: [-2, 0.6, -2.5] },
        to: { eye: [9, 7.5, 15], look: [3, 0.6, -2.5] },
      },
      {
        id: 'orchard',
        place: 'ranch',
        holdS: 8,
        from: { eye: [11.5, 5.5, 9.5], look: [18.5, 0.6, -0.5] },
        to: { eye: [24, 5, 9], look: [18.5, 0.6, -1] },
      },
      {
        id: 'barn',
        place: 'stable',
        holdS: 7,
        from: { eye: [-1.2, 2.2, 5.6], look: [-0.6, 1.2, -0.8] },
        to: { eye: [1.2, 2.5, 5.2], look: [0.8, 1.2, -0.8] },
      },
      {
        id: 'house',
        place: 'home',
        holdS: 7,
        from: { eye: [-0.5, 1.5, 3.95], look: [-0.3, 0.75, -0.9] },
        to: { eye: [0.6, 1.4, 3.7], look: [0.55, 0.75, -0.9] },
      },
      {
        id: 'school',
        place: 'school',
        holdS: 7,
        from: { eye: [0.5, 1.45, 2.3], look: [0.1, 0.95, -1] },
        to: { eye: [-0.4, 1.3, 2.0], look: [-0.3, 1.0, -1.2] },
      },
    ],
  },
  // Play: the camera flies down to her over this long (s), and the title fades away as it does.
  play: { flyS: 1.8 },
} satisfies GameDataInput['title'];
