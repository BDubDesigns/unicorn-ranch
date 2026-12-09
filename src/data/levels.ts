import type { GameDataInput } from './schema';

// Levels: each unicorn's own hearts fill its meter, and each rung is a level with something to see
// (Unicorns & Foals → Levels; the ladder agreed with Brandon Dec 7, the celebration and the offer
// Dec 8). Hearts per level are tuning: 5, 12, 22, 35 to start.
export const levels = {
  ladder: [
    // Level 2: sparkles drifting off it all the time, twinkling round its hooves as it walks.
    { hearts: 5, reward: { kind: 'sparkles' } },
    // Level 3: the gold horn.
    { hearts: 12, reward: { kind: 'horn', horn: 'gold' } },
    // Level 4: a gleam of colour sweeping through its mane every few seconds.
    { hearts: 22, reward: { kind: 'shimmer' } },
    // Level 5: the rainbow horn, with a rainbow sparkle burst (its own colour comes back after).
    { hearts: 35, reward: { kind: 'horn', horn: 'rainbow' }, rainbow: true },
  ],
  // About two and a half seconds of celebrating (bursts, the rear-up, its number), then the offer.
  // First guesses, for Brandon's feel test.
  celebration: {
    offerS: 2.6,
    numberAtS: 0.45,
    burst: { everyS: 0.45, count: 8, scale: 2.4 },
    rainbow: [
      'rainbowRed',
      'rainbowOrange',
      'rainbowYellow',
      'rainbowGreen',
      'rainbowBlue',
      'rainbowPurple',
    ],
    // A bright music-box run up (C6 E6 G6 C7): a placeholder until there's a real sound.
    chime: {
      wave: 'sine',
      notes: [1047, 1319, 1568, 2093],
      noteS: 0.09,
      attackS: 0.01,
      ringS: 0.7,
      bend: 1,
      volume: 0.22,
    },
  },
  card: {
    popS: 0.35,
    framePx: 250,
    dim: 'cardInk',
    dimShare: 0.45,
    // Farther back than the tab's headshot and more from its side, so its rear-up and its new
    // horn both show.
    camera: {
      from: [2.9, 0.1, 1.6],
      fov: 30,
      below: 0.9,
      aim: [0, -0.35, -0.45],
      followS: 0.5,
      ride: 0.3,
    },
  },
  // Seen from the ranch's camera (about 7 m off): 20 cm sparkles, a new one every 0.06 s, each
  // lasting 1.5 s, so about two dozen are always in the air round it (14 cm every 0.12 s was easy
  // to miss in the before/after screenshots).
  sparkles: {
    everyS: 0.06,
    hoofEveryS: 0.07,
    size: 0.2,
    rise: 0.9,
    seconds: 1.5,
    spread: 0.55,
    up: 1.05,
    pool: 40,
  },
  // A gleam every 3 s, taking most of a second from its forehead to the tip of its tail: each puff
  // goes vivid, glows and swells 90% bigger as it passes (a white glow alone hardly showed on a
  // pastel mane from the ranch's camera).
  shimmer: {
    everyS: 3,
    sweepS: 1.1,
    width: 3,
    vivid: 1,
    colour: 'gleam',
    strength: 0.35,
    swell: 0.9,
  },
} satisfies GameDataInput['levels'];
