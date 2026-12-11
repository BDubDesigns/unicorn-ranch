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
  },
  // Where they stand, in the arch's frame (m: x across it, z out of its front toward where she
  // stands): the couple `apart` apart at `couple` (between their middles), facing each other
  // across the owl's stump at `stump`, their noses well clear of each other and of him; her at
  // `hero` (x, z: a little to the side, so she doesn't hide the owl). They come down the lane and
  // walk in to their places (a unicorn's walk, at `pace` times it), and give up at `walkS` (it
  // carries on where they got to).
  places: { couple: 0.95, apart: 3.35, stump: 0.3, hero: [-1.1, 1.8], pace: 1.6, walkS: 9 },
  // The three beats (Brandon, Dec 10: "They should stand apart looking at each other then move
  // their heads next to each other for the wreath and then nuzzle each other"). As the owl asks
  // for the garland they each step in, to `garland` apart, and turn their heads to her, so their
  // heads are side by side; once it's on (`nuzzleAfterS` into the nuzzle, as it lands) they step
  // in to `nuzzle` apart, heads to each other, noses touching; with the hearts they step back to
  // `pop` apart, for their foal between them. Each step takes `stepS`. A unicorn's nose is 1.29 m
  // ahead of its middle, so `nuzzle` is about twice that. Guesses, checked on the meshes with
  // tools/shots/beats.mjs.
  beats: { garland: 2.75, nuzzle: 2.62, pop: 3.35, nuzzleAfterS: 0.7, stepS: 0.8 },
  // How long each part plays (s): the owl's opening, the nuzzle (petals, his line, noses touch),
  // the hearts swirling before the pop.
  vowsS: 5.5,
  nuzzleS: 3.6,
  heartsS: 2.4,
  // The garland: a ring of flowers `count` round, of `radius` m (stretched `stretch` times long to
  // go round both necks), in turns through `colours`; it waits floating `wait` (x, y, z in the
  // arch's frame), pulsing `pulse` bigger every `pulseS`, with the green glow of her cues. A tap
  // on it, or a drag let go over the couple, drapes it over both their necks, gliding `placeS`.
  garland: {
    count: 18,
    radius: 0.32,
    flower: 0.075,
    leaf: 0.05,
    stretch: 2.3,
    colours: ['stickerPink', 'cloud', 'rainbowYellow', 'stickerLilac'],
    leafColour: 'leaf',
    wait: [0.3, 0.85, 2.5],
    pulse: 0.12,
    pulseS: 1.2,
    placeS: 0.7,
    neck: 1.02,
  },
  // Petals burst over the couple as the garland lands; hearts swirl between them before the pop;
  // the pop is a burst of sparkles.
  petals: { count: 22, size: 0.07, rise: 1.6, seconds: 2.2, spread: 1.1, colour: 'stickerPink' },
  hearts: { count: 10, size: 0.16, rise: 1.1, seconds: 1.4, spread: 0.35, colour: 'heart' },
  pop: { count: 18, size: 0.12, rise: 1.2, seconds: 1.0, spread: 0.6, colour: 'sparkle' },
  // The camera through it: in the arch's frame, from a little above where she stands, looking at
  // the couple and the owl (a phone upright shows less across: further back the same way, so the
  // couple fit, nose to tail); for the reveal card, close in on the foal.
  camera: {
    eye: [0, 3.2, 6.4],
    look: [0, 0.6, 0.9],
    upright: { eye: [0, 4.8, 9.9], look: [0, 0.7, 0.9] },
  },
  reveal: { eye: [0.4, 0.95, 2.0], look: [0, 0.45, 0] },
  // The reveal card's line for a foal (Unicorns & Foals: "A new friend appeared!").
  line: 'A new friend appeared!',
} satisfies GameDataInput['wedding'];
