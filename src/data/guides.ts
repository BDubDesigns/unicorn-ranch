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
  // The apples on her tree, cued, swell 15% bigger and back every 1.1 s (the tray's cue's beat).
  // The ring round the orchard's tap: about the tap's own footprint, just off the grass.
  // And on her room's floor, round her mirror's feet.
  cue: {
    strength: 0.8,
    nudged: 1,
    swell: 0.15,
    pulseS: 1.1,
    tap: { radius: 0.55, top: 0.03 },
    mirror: { radius: 0.5, top: 0.02 },
  },
  // The buildings' invites (Brandon, Dec 13: "I like it calling her over if she hasn't visited
  // yet … If she ignores it it needs to remind her in like a minute again"). Till she's been
  // inside each, the school, her house and the greenhouse take turns (`order`) calling her over:
  // when she's free (no lesson playing, nothing else said just now) with the building on the
  // screen, `afterS` into free play, it glows round its foot for `showS` and Dad says its line
  // (`say`); ignored, it comes again `againS` after, with the shorter `nudge`. Not a lesson: her
  // unicorns' needs carry on. The greenhouse is always open (nothing locks it).
  invites: {
    order: ['school', 'house', 'greenhouse'],
    afterS: 8,
    againS: 60,
    showS: 8,
    margin: 0.25,
    top: 0.03,
    lines: {
      school: { say: 'guide-school', nudge: 'guide-school-nudge' },
      house: { say: 'guide-house', nudge: 'guide-house-nudge' },
      greenhouse: { say: 'guide-greenhouse', nudge: 'guide-greenhouse-nudge' },
    },
  },
  // The places' guides (queue 40; Brandon, Dec 13: "Yeah go for it"): each starts the first time
  // she's there (or its first comes up), whatever the order, once no other lesson's playing. Each
  // part's line is said once, as she gets to it (`say`), with a nudge if she waits there (`nudge`;
  // none where waiting is fine), then the praise once it's done (none: it ends quietly). Dad's
  // first line comes `sayAfterS` after it starts: a moment to look round as she arrives, and for
  // a prize, once its box has come (stickers.feel.prizeAfterS). The school has none:
  // the owl teaches there. Words are Claude's drafts (the recording script, for Brandon to edit).
  places: {
    // Her first walk into the orchard (in place of "Here's the orchard!"): the tree glows; at the
    // tree, its apples; the first in her basket, and it's done.
    orchard: {
      sayAfterS: 0.6,
      lines: {
        tree: { say: 'guide-orchard', nudge: 'guide-orchard-nudge' },
        apples: { say: 'guide-apples', nudge: 'guide-apples-nudge' },
      },
      praise: 'guide-apples-basket',
    },
    // The first time her tree's thirsty (picked bare): the tap glows; at it, its roots.
    treeWater: {
      sayAfterS: 1,
      lines: {
        tap: { say: 'guide-tree-water', nudge: 'guide-tree-water-nudge' },
        hose: { say: 'guide-tree-hose' },
      },
    },
    // Her first seed, in the orchard: a plot glows; the shovel; the seed; covering it; the hose.
    plant: {
      sayAfterS: 1,
      lines: {
        plot: { say: 'guide-plant' },
        dig: { say: 'guide-dig', nudge: 'guide-dig-nudge' },
        seed: { say: 'guide-seed' },
        cover: { say: 'guide-cover' },
        water: { say: 'guide-plant-water' },
      },
      praise: 'guide-plant-praise',
    },
    // Her first time inside the greenhouse: the seed basket, then the can.
    greenhouse: {
      sayAfterS: 1,
      lines: {
        seeds: { say: 'guide-gh-seed', nudge: 'guide-gh-seed-nudge' },
        can: { say: 'guide-gh-can', nudge: 'guide-gh-can-nudge' },
      },
      praise: 'guide-gh-grow',
    },
    // Her first ready carrot (inside): pull it up.
    carrot: { crop: 'carrot', sayAfterS: 0.6, lines: { pull: { say: 'guide-gh-carrot' } } },
    // Her first ripe strawberries (inside; queue 35's bushes): their jar glows, tap one off.
    strawberry: {
      crop: 'strawberry',
      sayAfterS: 0.6,
      lines: { berry: { say: 'guide-gh-berry', nudge: 'guide-gh-berry-nudge' } },
    },
    // Her first time inside her house: the mirror, then her choices; back from it, the door out.
    house: {
      sayAfterS: 1,
      lines: {
        mirror: { say: 'guide-mirror', nudge: 'guide-mirror-nudge' },
        wear: { say: 'guide-wear' },
      },
      praise: 'guide-door',
    },
    // Her first time in the sticker book: pick one, put it on the page; the row's for a prize.
    book: {
      sayAfterS: 0.8,
      lines: {
        pick: { say: 'guide-book', nudge: 'guide-book-nudge' },
        stick: { say: 'guide-sticker', nudge: 'guide-sticker-nudge' },
      },
      praise: 'guide-row',
    },
    // Her first full row (queue 42): its box closed, pull the ribbon; once Dad's named what's
    // inside, its ✓ glows (no line of its own: his naming it is enough).
    prize: {
      sayAfterS: 1,
      lines: { ribbon: { say: 'guide-ribbon', nudge: 'guide-ribbon-nudge' } },
    },
  },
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
