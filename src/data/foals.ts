import type { GameDataInput } from './schema';

// Foals (M4). How a foal looks, from its parents (queue 25; Brandon, Dec 9: "Yes to both" to the
// Dec 6 mixing on Unicorns & Foals): its coat blends, its mane takes stripes from both, and its
// horn, mark, favourite apple and sparkle each come from one parent. Every number here is a first
// guess (the PR says so); the looks get judged in the wedding's PR (queue 24).
export const foals = {
  mixing: {
    // The coat and its shades (underneath, the muzzle) blend, so they stay matched; hooves are
    // metal tones (gold, silver), which blend to a muddy beige, so they come from one parent.
    blend: ['coat', 'coatLight', 'muzzle'],
    // Pink + blue reads lilac, not grey.
    space: 'oklch',
    // Each foal leans a little toward one parent, so no two couples' foals mix just the same way.
    share: { min: 0.4, max: 0.6 },
    // Her first unicorn's mane has six stripes and Midnight's two: four to six, from both in turn.
    stripes: { min: 4, max: 6 },
    rerolls: 8,
  },
} satisfies GameDataInput['foals'];
