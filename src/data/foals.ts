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
  // A foal (queue 24; 26 grows it): the plush model at `small` of a grown one's size. It has no
  // needs and can't be cared for yet; it follows the parent it's with along the way that parent
  // went (never through anything the parent walked round), `gap` m behind, trotting at `catchUp`
  // times a unicorn's walk when it's more than `far` m behind along the way. The parent's way is
  // kept as points `step` m apart. Guesses.
  small: 0.5,
  follow: { gap: 0.8, far: 1.6, catchUp: 1.8, step: 0.15 },
} satisfies GameDataInput['foals'];
