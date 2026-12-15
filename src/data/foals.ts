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
  // needs and can't be cared for yet. It walks beside the parent it's with (Brandon, Dec 10: at its
  // heel, its head was "constantly stuck at crotch level"): `side` m out from its parent's middle
  // (at its small size; further as it grows wider) and `ahead` m forward, about level with its
  // shoulder; `tight` m out where there's no room for that (along the lane); on the side away from
  // her when she's within `herM` m of its parent. Its footprint is `footprint` m across at a grown
  // one's size, and it walks round its parent `room` m clear of its body (its sides, and its ends:
  // its tail and nose reach past the body she walks round). With no room beside it,
  // it walks behind, its nose (`nose` m ahead of its middle, at a grown one's size) `behind` m
  // back from its parent's rump. It walks faster than its parent the further off it is, up to
  // `catchUp` times a unicorn's walk; when it can't walk straight to its spot, it goes the way its
  // parent went (kept as points `step` m apart). Guesses, checked on the meshes with
  // tools/shots/beats.mjs. Rounding a building (`corner`; Brandon, Dec 13: "Let it trail"): where
  // a building's wall cuts it off from its side as its parent walks along it, it falls in behind its
  // parent to get round, for up to `maxS` s from when it was within `near` m of the wall of one of
  // `buildings`. Anywhere else it's never at its parent's heel. (A guess: getting round the
  // greenhouse's corner took about 3 s, Dec 13. Since queue 46, the arch stands further off and
  // the foal sets off home with the parent with the shorter way, on its side away from the
  // greenhouse, so they pass it side by side; setting off from between the couple, it falls in
  // behind for a moment to get round the arch's end, so the arch counts as a building.)
  small: 0.5,
  follow: {
    side: 1.05,
    tight: 0.78,
    ahead: 0.6,
    herM: 3,
    footprint: 0.4,
    room: [0.3, 0.3],
    nose: 1.3,
    behind: 0.45,
    catchUp: 1.8,
    step: 0.15,
    corner: {
      near: 0.5,
      maxS: 2.5,
      buildings: ['stable', 'house', 'school', 'greenhouse', 'arch'],
    },
  },
  // Growing up (queue 26; Brandon, Dec 9: "it grows with time", then "Yes to all"): it grows while
  // it's out with her, over `grownS` of play (about 10 minutes), in three visible sizes (`sizes`,
  // of a grown one's: the first is `small`), each step up a little pop over `popS`; then the
  // "All grown up!" card (Dad says `line`), and it's a unicorn like any other, its needs starting
  // at a new unicorn's. With both parents out it trots over to the other every `switchS` (between
  // the two, at random; Brandon, Dec 10: "maybe every 30 seconds or minute"). A tap on it: it hops
  // `hop.height` m over `hop.seconds`, turns to her and squeaks (`squeak`, a placeholder till a
  // recording). All guesses. (The hop was 0.22 m over 0.45 s; Brandon, Dec 10: "it's a tiny jump
  // let's double its height". Twice as high in the same time would be twice as fast, so it takes
  // as long as a real hop that high: the same fall as before.)
  growth: { grownS: 600, sizes: [0.5, 0.66, 0.82], popS: 0.6, line: 'grown-up' },
  switchS: { min: 30, max: 60 },
  hop: { seconds: 0.6, height: 0.44 },
  // A tap within `tapPx` (the page's px) of a foal's middle on the screen is on it, before anything
  // behind or beside it: it's small, often right beside its parent, and her finger is wide.
  tapPx: 48,
  squeak: {
    sample: 'squeak',
    wave: 'sine',
    notes: [1568, 2093],
    noteS: 0.07,
    attackS: 0.005,
    ringS: 0.12,
    bend: 1.25,
    volume: 0.22,
  },
} satisfies GameDataInput['foals'];
