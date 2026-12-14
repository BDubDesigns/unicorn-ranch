import type { GameDataInput } from './schema';

// First-time guides (queue 39; Brandon, Dec 13: "Yeah I like that"): the opening teaches water and
// petting; each need after it is taught the first time it comes up, the same way. Each step's thing
// glows (the shared green cue), Dad says one short line naming what to tap or do, a nudge comes if
// she waits (`nudge`), and once a need's taught it's never guided again.
//
// One lesson at a time (core/guides.ts): while a guide or the opening runs, every unicorn's needs
// stop building and nothing else grabs her attention (a wild one's arrival, the greenhouse's roof
// bubble, other Dad lines). An untaught need doesn't build at all till its turn: they come one at
// a time, in `order`, each `gapS` of free play after the last lesson ended. A guide waits till
// she's free on the ranch with a unicorn on the screen that has nothing else it needs, and starts
// on that one. Numbers are Claude's guesses, to tune from Brandon's feel test.
export const guides = {
  order: ['hay', 'brush'],
  // Free play after a lesson before the next need comes up (s).
  gapS: 45,
  // How hungry or tangled the guided unicorn becomes as its guide starts (past `hay.hunger.hungry`
  // and `brush.tangles.messy`), and how long before Dad's first line (its bubble and its own ask
  // come first).
  hay: { hunger: 0.7, sayAfterS: 2 },
  brush: { tangles: 0.85, sayAfterS: 2 },
  // Done: Dad's praise, and the guide's over `praiseS` later.
  praiseS: 4,
  // Waiting for her: Dad's nudge after `afterS` without doing what the step asks, then every
  // `againS` (as the opening's).
  nudge: { afterS: 6, againS: 20 },
  // The green cue at `strength` of the glow's full, `nudged` once she's been nudged.
  cue: { strength: 0.8, nudged: 1 },
  // Dad's lines (voice.ts, said on 'guide'; brushing's first nudge is the opening's "Tap your
  // unicorn!").
  lines: {
    hay: {
      ask: 'guide-hay',
      askNudge: 'guide-hay-nudge',
      scoop: 'guide-hay-scoop',
      scoopNudge: 'guide-hay-scoop-nudge',
      drop: 'guide-hay-drop',
      dropNudge: 'guide-hay-drop-nudge',
      more: 'guide-hay-more',
      praise: 'guide-hay-praise',
    },
    brush: {
      ask: 'guide-brush',
      askNudge: 'opening-tap-nudge',
      pick: 'guide-brush-pick',
      pickNudge: 'guide-brush-pick-nudge',
      rub: 'guide-brush-rub',
      rubNudge: 'guide-brush-rub-nudge',
      praise: 'guide-brush-praise',
    },
  },
} satisfies GameDataInput['guides'];
