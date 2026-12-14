import type { GameDataInput } from './schema';

// The wedding (queue 24; Brandon, Dec 9: "That's great yeah"). She taps the wedding arch in the
// orchard, picks two of her grown, unmarried unicorns from big portraits, and they marry there:
// John Owliver on a little stump, a flower garland she places over both their necks, petals, "You
// may now… nuzzle!", hearts, a pop, and their foal stands between them. Then the reveal card and
// the naming card. Every number here is a guess (the PR says so): the pacing is Brandon's feel test.
export const wedding = {
  // The owl's opening line (Brandon's idea, wording approved Dec 10: "Ok yeah start it up"): he's
  // her teacher, slipping into habit, and the hoo-hoo-hoo is his own laugh at the joke. `joke`:
  // 'every' wedding, or her 'first' only (later ones get the plain line).
  joke: 'every',
  lines: {
    // Dad, as the picker comes up.
    ask: 'wed-ask',
    // The owl: the opening (with the joke, and plain), asking for the garland, the nuzzle, and
    // why family can't marry (a parent and its foal; brothers and sisters). With fewer than two to
    // marry, he says so.
    joke: 'owl-wed-joke',
    plain: 'owl-wed-dearly',
    garland: 'owl-wed-garland',
    nuzzle: 'owl-wed-nuzzle',
    parent: 'owl-wed-parent',
    sibling: 'owl-wed-sibling',
    few: 'owl-wed-few',
    // The owl as the new family lines up for their photo, and when she taps one of hers in the
    // picker who's married already (no names in it: a recording can only have one spliced on at
    // its start or end; the partner's picture shows who).
    snap: 'owl-wed-snap',
    married: 'owl-wed-married',
  },
  // The picker (as the "who goes to rest?" card, in the page's px): big framed portraits `framePx`
  // across, `columns` a row (upright, and sideways), names under them, a little arch over them, a ✗. A
  // picked one is ringed in `picked` and lifts. Family: the two bounce together in a little drawn
  // house for `familyS`, and the second pick clears.
  card: {
    framePx: 104,
    gapPx: 14,
    labelPx: 15,
    closePx: 64,
    archPx: 64,
    columns: { upright: 3, sideways: 4 },
    picked: 'heart',
    dim: 'cardInk',
    dimShare: 0.45,
    ink: 'cardInk',
    familyS: 4.5,
    // Married ones stay in the picker (Brandon, Dec 11), greyed (`marriedShare` of their colour
    // showing) with a 💍 (`ringPx` across): a tap on one slides its partner's picture in beside it
    // with a heart, for `marriedS`, while the owl says they're married already.
    marriedShare: 0.45,
    ringPx: 30,
    marriedS: 3.2,
  },
  // Where they stand, in the arch's frame (m: x across it, z out of its front toward where she
  // stands): the couple `apart` apart at `couple` (between their middles), facing each other, their
  // noses well clear of each other; her at `hero` (x, z: at the left, in front of them). The owl
  // officiates from behind them, under the arch: on a tall stump at `stump`, its top `perch` m up,
  // so he shows above and between them even once their heads are together (on a low stump between
  // them, their heads met in front of him and hid him: Brandon's "Its up to you", Dec 10). They
  // come down the lane and walk in to their places (a unicorn's walk, at `pace` times it), and
  // give up at `walkS` (it carries on where they got to).
  places: {
    couple: 0.95,
    apart: 3.35,
    stump: -0.15,
    perch: 1.32,
    hero: [-1.1, 1.8],
    pace: 1.6,
    walkS: 9,
  },
  // The beats (Brandon, Dec 10: "when it's time for the wreath, they should move their heads next
  // to each other, cheek to cheek, they both step closer to each other and put their necks side by
  // side and the wreath goes around them. And then … they just actually nuzzle by rubbing their
  // heads/necks together"). As the owl asks for the garland they each step in, to `cheek.apart`
  // apart, and `cheek.side` m to their own right, so their heads pass and their necks lie side by
  // side, each head leaning to the other's neck (touching, never through it); they stay so for
  // the garland, the nuzzle and the hearts; as their foal pops they step back to `pop` apart,
  // either side of it (Brandon, Dec 10: the garland "can just disappear when the foal is born").
  // A step takes `stepS`; the foal pops up from nothing in `bornS`, as they step apart from over
  // it. Guesses, checked on the meshes with tools/shots/beats.mjs.
  beats: { cheek: { apart: 2.1, side: 0.25 }, pop: 3.35, stepS: 1.1, bornS: 0.6 },
  // The nuzzle: from `afterS` into it (the owl's "You may now…"), they rub heads and necks, `rubs`
  // times, `rubS` each: each slides `slide` m along the other's neck and back, its head dipping
  // `dipDeg` and lifting as it goes (the two in turn), their eyes closed (as when she pets them).
  // Cheek to cheek, each head turns in toward the other: to a point on the line the other stands
  // on, `lean` m ahead of its own middle (nearer: turned in more).
  nuzzle: { afterS: 1.3, rubs: 3, rubS: 1.5, slide: 0.05, dipDeg: 8, lean: 1.6 },
  // How long each part plays (s): the owl's opening, the nuzzle (petals, his line, the rubbing),
  // the hearts swirling before the pop.
  vowsS: 5.5,
  nuzzleS: 6.2,
  heartsS: 2.4,
  // The garland, like a real lei: packed with flowers all the way round, no bare gaps (Brandon,
  // Dec 10: "the wreath shouldn't have such a huge gap between the flowers, it reads so oddly").
  // `count` big blooms of `flower` m and as many small ones (`small` of that) between them, each
  // a little off the garland's line (`thick` m, winding round it), a leaf (`leaf` m) by every
  // other, in turns through `colours`; drawn as a few instanced meshes. It waits as a ring of
  // `radius` m, floating at `wait` (x, y, z in the arch's frame), pulsing `pulse` bigger every
  // `pulseS`; where it goes, round both their necks, shows as the see-through green of her cues
  // (`target` m thick). A tap on it or on the couple, or a drag let go over them, drapes it over
  // both necks, gliding `placeS`: it lies from behind one's neck to behind the other's (`over` m
  // past each neck's middle, `lift` m above it: on top of its mane), `wide` m to each side, and
  // hangs `sag` m lower along its sides. It stays round both through the nuzzle and the hearts, and
  // is gone as their foal pops, before they step apart (Brandon, Dec 10: "It looks a little weird
  // at the end when they seperate and the wreath snaps off and sticks to just one of them"). It's
  // packed for necks up to `both` m apart (they're about 0.8 m apart cheek to cheek).
  garland: {
    count: 34,
    flower: 0.075,
    small: 0.7,
    thick: 0.03,
    leaf: 0.045,
    radius: 0.42,
    colours: ['stickerPink', 'cloud', 'rainbowYellow', 'stickerLilac'],
    leafColour: 'leaf',
    wait: [0.1, 0.72, 1.9],
    pulse: 0.1,
    pulseS: 1.2,
    placeS: 0.7,
    target: 0.07,
    over: 0.2,
    lift: 0.2,
    wide: 0.36,
    sag: 0.3,
    both: 1.3,
  },
  // Petals burst over the couple as the garland lands; hearts swirl between them before the pop;
  // the pop is a burst of sparkles.
  petals: { count: 22, size: 0.07, rise: 1.6, seconds: 2.2, spread: 1.1, colour: 'stickerPink' },
  hearts: { count: 10, size: 0.16, rise: 1.1, seconds: 1.4, spread: 0.35, colour: 'heart' },
  pop: { count: 18, size: 0.12, rise: 1.2, seconds: 1.0, spread: 0.6, colour: 'sparkle' },
  // The camera through it, in the arch's frame (each shot's `eye` and `look`; a phone upright shows
  // less across, so each has its own `upright` numbers). `wide` as they arrive: the whole scene,
  // the couple nose to tail. `close` from the owl's "Dearly B-students…" through the garland and
  // the nuzzle (Brandon, Dec 10: "way too zoomed out … it should zoom in and show Lara on the left
  // still but show the unicorns more zoomed in on them"): the couple's heads and necks and the owl
  // above them, her at the left edge. `foal` from the hearts on: eased back out a little, for the
  // pop between them. It moves from one to the next in `moveS`, easing in and out.
  camera: {
    moveS: 2.2,
    wide: {
      eye: [0, 3.2, 6.4],
      look: [0, 0.6, 0.9],
      upright: { eye: [0, 4.8, 9.9], look: [0, 0.7, 0.9] },
    },
    close: {
      eye: [0.35, 2.3, 4.7],
      look: [0.35, 1.2, 0.8],
      upright: { eye: [-0.3, 2.5, 4.9], look: [-0.25, 1.25, 0.8] },
    },
    foal: {
      eye: [0, 2.8, 5.6],
      look: [0, 0.8, 0.9],
      upright: { eye: [0, 3.5, 7.4], look: [0, 0.85, 0.9] },
    },
  },
  reveal: { eye: [0.4, 0.95, 2.0], look: [0, 0.45, 0] },
  // The family photo (Brandon, Dec 11), after the foal is named: the owl calls them together and
  // they line up under the arch, the couple stepping to `apart` (between their middles) and
  // turning out to her, `turn` (radians) in toward their foal between them, facing her; for
  // `lineUpS`. A camera's click (`click`) and a white flash over the screen (`flashS`, in
  // `flash`); the photo shows on the screen (`cardPx` wide upright, `sidewaysCardPx` on a phone on
  // its side) for `showS`, then slides off toward her house in `slideS`, shrinking to `shrink` of
  // its size, so she sees where it went (it hangs on her room's wall: photos.ts). Then they go home.
  // The camera's `shot` is from over her shoulder (she's the one taking it), all three in it.
  snap: {
    apart: 2.5,
    turn: 0.55,
    lineUpS: 2.4,
    flashS: 0.5,
    flash: 'cloud',
    showS: 2.2,
    slideS: 1.2,
    shrink: 0.2,
    cardPx: 260,
    sidewaysCardPx: 220,
    click: {
      sample: 'cameraClick',
      wave: 'triangle',
      notes: [2637, 1760],
      noteS: 0.05,
      attackS: 0.002,
      ringS: 0.07,
      bend: 0.85,
      volume: 0.24,
    },
    shot: {
      eye: [0.6, 2.7, 6.2],
      look: [0.1, 0.75, 0.7],
      upright: { eye: [0.45, 3.3, 7.6], look: [0.05, 0.7, 0.6] },
    },
  },
  // The reveal card's line for a foal (Unicorns & Foals: "A new friend appeared!").
  line: 'A new friend appeared!',
} satisfies GameDataInput['wedding'];
