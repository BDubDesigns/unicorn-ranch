import type { GameDataInput } from './schema';

// Levels: each unicorn's own hearts fill its meter, and each rung is a level with something to see
// (Unicorns & Foals → Levels; the ladder agreed with Brandon Dec 7, the celebration and the offer
// Dec 8). Hearts per level are tuning: 5, 12, 22, 35 to start.
export const levels = {
  // Each offered with a yes or no question naming it (Brandon, Dec 8: "Do you like it?" confused
  // a kid; ✓ is yes, ✗ is no): `ask` is its line in voice.ts.
  ladder: [
    // Level 2: sparkles drifting off it all the time, twinkling round its hooves as it walks.
    { hearts: 5, reward: { kind: 'sparkles' }, ask: 'want-sparkles' },
    // Level 3: the gold horn.
    { hearts: 12, reward: { kind: 'horn', horn: 'gold' }, ask: 'want-gold-horn' },
    // Level 4: a gleam of colour sweeping through its mane every few seconds.
    { hearts: 22, reward: { kind: 'shimmer' }, ask: 'want-shiny-mane' },
    // Level 5: the rainbow horn, with a rainbow sparkle burst (its own colour comes back after).
    {
      hearts: 35,
      reward: { kind: 'horn', horn: 'rainbow' },
      ask: 'want-rainbow-horn',
      rainbow: true,
    },
  ],
  // About two seconds of celebrating in its old look (bursts, the rear-up, its number), then a poof
  // and the new thing's on it (Brandon, Dec 8: "show the change happening"), a gleam's time to
  // see it, then the question. First guesses, for Brandon's feel test.
  celebration: {
    swapS: 1.9,
    offerS: 3.4,
    numberAtS: 0.45,
    // A celebration, not a wall: his care-view screenshot was full of 17 cm gold stars (8 at a
    // time, 2.4 times their size), so 4 at a time, 1.2 times (8 cm).
    burst: { everyS: 0.5, count: 4, scale: 1.2 },
    swap: { count: 10, scale: 1.5 },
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
      sample: 'levelUp',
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
    // Its level's star on the frame's top right corner, off the window (it sat on the horn).
    star: { px: 84, at: [0.88, 0.12] },
    // Zoomed in on the new thing, centred (Brandon, Dec 8: the unicorn was off to one side and the
    // horn cut off): a horn, its head with the whole horn; the shimmer, its neck and mane; its
    // sparkles, all of it. Seen three-quarters from the front and a little above.
    focus: {
      horn: { part: 'head', from: [1, 0.3, 0.9], fill: 0.8, fov: 30, followS: 0.15 },
      shimmer: { part: 'mane', from: [1, 0.35, 0.6], fill: 0.85, fov: 30, followS: 0.3 },
      sparkles: { part: 'body', from: [1, 0.25, 0.3], fill: 0.95, fov: 30, followS: 0.3 },
    },
  },
  // A few small ones at a time (Brandon, Dec 8: 20 cm, a new one every 0.06 s, was "wayyyyy too
  // many" up close in the care view): 7.5 cm, one every 0.4 s, each lasting 1.6 s, so about four
  // in the air; walking, a hoof twinkles every 0.45 s too.
  sparkles: {
    everyS: 0.4,
    hoofEveryS: 0.45,
    size: 0.075,
    rise: 0.6,
    seconds: 1.6,
    spread: 0.5,
    up: 1.05,
    pool: 12,
  },
  // A gleam every 3 s, taking about a second from its forehead to the tip of its tail. Colour can
  // move, shape can't (Brandon, Dec 8: swelling puffs looked like "a mole burrowing under its
  // skin"): each puff in the band turns its own hue at its most vivid and glows with it (a pastel
  // only brightened hardly showed), so the colours pop as it passes, from the ranch camera too.
  shimmer: {
    everyS: 3,
    sweepS: 1.4,
    width: 4,
    saturation: 1,
    lightness: 0.55,
    glow: 0.8,
  },
} satisfies GameDataInput['levels'];
