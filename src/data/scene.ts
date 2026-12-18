import type { GameDataInput } from './schema';

// How the scene is drawn: camera, light and the plush shader. Looks only.
export const scene = {
  sky: 'sky',
  ground: 'ground',
  shadow: 'shadow',
  // The ground runs on well past where the fog has hidden it (from any camera on the ranch), and
  // the fog thins slowly: the skyline's treeline, 30 to 45 m out, stays leaf-green instead of
  // fading to ghosts (Dec 15; it was 55 m of ground and fog from 30 to 62, hiding the world's edge
  // in a flat sky). It fades to the far grass's own haze, not the sky's colour: the skyline's
  // nearest hills stand in that haze, so the grass runs into them with no pale stripe between.
  groundRadius: 120,
  fog: { near: 30, far: 96, colour: 'haze' },
  // Paused, the game shows dimmed behind the ▶ (as behind a level-up's card, a little darker).
  // The ⏸ button sits bottom left on every screen but these, where that corner holds the screen's
  // own buttons (Brandon, Dec 13, option A: "hide the pause on screens where it's in the way"):
  // up close with a unicorn or at the fence (the tray, the basket's row), a seed plot (its tools),
  // the barn (the mirror and sun buttons as one steps forward), both mirrors (their pickers), class
  // (the answers), a wild one's introduction and a wedding. The back gesture pauses everywhere.
  pause: {
    dim: 'cardInk',
    dimShare: 0.55,
    hideOn: [
      'care',
      'plant',
      'stable',
      'mirror',
      'homeMirror',
      'school',
      'intro',
      'wedding',
      'title',
    ],
  },
  // On a phone on its side the view narrows from 54° up and down to 40° at most (34° would draw
  // things exactly as big as upright, but the ranch's subjects need the room above and below: the
  // tree to its top, the unicorn's horn and its thought bubble). A guess, from screenshots.
  fit: { verticalDeg: 54, horizontalDeg: 34, sidewaysDeg: 40 },
  // The page's sizes are drawn for a 360 px wide phone. Upright, the level-up card is the tallest
  // stack: its 250 px frame, a 26 px gap and the 96 px ✓ and ✗ (372 px), centred over all but 6% of
  // the screen, with room for its star poking 12 px over the frame (372 + 2 × 12 px over 94%: 421);
  // a phone held upright never shrinks them.
  // Wider than 5:4 (a phone on its side, a tablet, a laptop), the sideways layouts: drawn to fit a
  // screen 320 px tall and 568 wide at full size (a small phone on its side, or a 360 px one with
  // the browser's bar showing).
  // "Turn me" is the fallback, off (Brandon, Dec 10: try playing sideways first): on, a phone on
  // its side (under 500 px on its short side: a tablet is 600 and up) shows the picture instead.
  page: {
    shortPx: 360,
    tallPx: 425,
    wide: { aspect: 1.25, shortPx: 320, longPx: 568, maxGrow: 2 },
    turnMe: {
      on: false,
      belowPx: 500,
      phonePx: 150,
      turnS: 2.4,
      dim: 'cardInk',
      dimShare: 0.7,
      colours: { phone: 'trayFace', screen: 'sky', arrow: 'trim' },
    },
  },
  maxPixelRatio: 2,
  hemi: { sky: 0xffffff, ground: 0xb7d99a, strength: 1.4 },
  sun: { from: [2.5, 5, 4], strength: 2.2 },
  plushSteps: [150, 215, 255],
  rim: { colour: 0xfff4fb, strength: 0.35, power: 2.5 },
  blobShadow: { unicorn: 0.75, hero: 0.32, opacity: 0.22 },
  hearts: {
    count: 3,
    size: 0.22,
    care: 0.45,
    full: 0.8,
    fullAbove: 0.05,
    fullToward: 0.15,
    fullRise: 0.15,
    rise: 0.9,
    seconds: 1.1,
    colour: 'heart',
  },
  // Three-quarters round from the front (35° off its nose, 1.35 m away), a little lazy after its face.
  portrait: {
    from: [0.77, 0.15, 1.1],
    fov: 36,
    below: 0.4,
    followS: 0.35,
    ride: 0.5,
  },
  // Hay in the manger: the bouncy heap, and the straw that puffs out as each forkful lands.
  hay: {
    heap: { over: 0.16, lumps: 0.03 },
    bounce: { kick: 4.5, stiffness: 150, damping: 7, spread: 0.6 },
    puffs: { count: 9, size: 0.16, rise: 0.35, seconds: 0.7, colour: 'hayDark' },
    // 20 cm across: also its footprint, and its shadow's size (see hay.catch).
    forkful: { size: 0.2, fall: 9 },
    // Where it'll land: its shadow (and the shared glow round the rim while it'd go in).
    shadow: 0.5,
  },
  // The apple tree: its apples on the front of its canopy (her crates for them: ranch.appleCrates).
  tree: {
    tapPx: 40,
    apple: 0.2,
    // Each harvest somewhere new on the side facing her: up to 0.7 rad either side of its front
    // (wider and the outer ones slip round its sides), from a little below its middle to a little
    // above (higher and they perch on its top), half of each apple's radius in the leaves, and
    // never closer than 0.3 m (an apple and a half) to the next.
    grow: { across: 0.7, up: [-0.3, 0.45], sink: 0.5, apart: 0.3, tries: 12 },
    // Growing, its apples swell from 40% of their size and a third of their colour to ripe.
    ripen: { size: 0.4, saturation: 0.33 },
    // Bare and thirsty: a water drop bobbing over its canopy.
    thirsty: { size: 0.42, above: 0.1, bob: 0.06, hz: 0.7, colour: 'water' },
    // Picked, it flies off to its crates out on the lawn (queue 47: a few metres, out of the tree
    // view's frame toward them), its arc's top a quarter of the way it goes above the line there.
    fly: { s: 1.0, arc: 0.25 },
    // Shaken, it leans with her finger (a swipe across the screen tips it about 10°) and springs
    // back, swaying a few times; never more than about 14°.
    sway: { push: 5, kick: 1, stiffness: 60, damping: 5, most: 0.24 },
    // A shaken-loose apple drops to the grass, bounces twice, and flies off to its crates.
    knock: { fall: 9.8, bounce: 0.35, bounces: 2 },
  },
  // A seed plot as she plants it, redone after Brandon's Dec 9 playtest ("the hole doesn't look
  // like a hole... the dirt pile should be scattered around the hole like on Empty Your
  // Warchest"): the plot's soil is one bent grid (48 squares a side), as Warchest's is, its tilled
  // ridges smoothing out round the work. A pit 56 cm across and 17 cm deep dug all the way (a dent
  // 40% of that at the first stroke), darker the deeper; its dirt in heaps round the rim up to 12 cm
  // high, each about a third of the hole's radius across; three clods fly off the blade onto them
  // for every 4% of the hole dug, two tumble in ahead of her hand for every eighth of a heap pushed.
  // The drawn soil catches up with the rules quickly (eased, so a stroke digs smoothly, never in
  // jumps). A seed an apple's pip, big (8 cm) so she sees it go in; a 10 cm mound once it's
  // covered, rising over 0.6 s. Over a bare plot while she has a seed, a seed picture bobbing like
  // the tree's water drop. Growing: a 30 cm sprout, a 90 cm sapling, then the tree's own crown,
  // from 55% of its size. A child's shovel in her fist, held as the brush is: a pink blade past her
  // fingertips on a short wooden handle (Brandon, Dec 9: "the shovel is a bit small and should be
  // larger": its blade half as big again, 16.5 × 19.5 cm, about a third of the hole across, its
  // handle a little longer and thicker), its tip where things land (settings.aim), pointing on
  // from her shoulder (just right of and below her eyes) and held low, tipped down 12° (28° as it
  // digs, biting 4 cm in), her sleeve rising back toward her shoulder. First guesses, from
  // screenshots.
  plot: {
    soil: {
      segments: 48,
      top: 0.03,
      tilth: 0.004,
      lumps: 0.6,
      ridges: 0.02,
      dark: 0.55,
      ease: 12,
      colours: { dry: 'soil', ridge: 'furrow', dug: 'soilDug', wet: 'soilWet' },
    },
    hole: { radius: 0.28, depth: 0.17, from: 0.4 },
    heaps: { height: 0.12, width: 0.36 },
    clods: {
      most: 64,
      every: 0.04,
      count: 3,
      size: [0.02, 0.045],
      lift: 0.16,
      flightS: [0.28, 0.42],
      restS: 0.6,
      pushEvery: 0.12,
      pushCount: 2,
    },
    seed: { size: 0.08 },
    mound: { radius: 0.3, height: 0.1, riseS: 0.6 },
    marker: { size: 0.6, above: 0.45, bob: 0.06, hz: 0.7 },
    // A tap anywhere on the plot's square picks it, and 20 cm past it (its edge, and a small
    // finger's miss): Brandon, Dec 9.
    pad: 0.2,
    sprout: { height: 0.3, leaf: 0.13, colour: 'leaf' },
    sapling: { height: 0.9, puff: 0.42 },
    tree: { from: 0.55 },
    shovel: {
      blade: [0.165, 0.195],
      handle: 0.22,
      grip: 0.015,
      colours: { blade: 'valve', handle: 'wood' },
      bite: 0.04,
      pitchDeg: [12, 28],
      shoulder: [0.3, -0.5, -0.1],
      sleeveTilt: 0.3,
    },
  },
  // An aiming target's glow (the manger's and the trough's rims) while her aim is good and there's
  // room: see-through green (Brandon: gold was the hay's own colour; no red, as missing isn't
  // doing it wrong).
  glow: { colour: 'glow', opacity: 0.6, width: 0.05, hz: 1.6 },
  stream: {
    droop: 0.25,
    drops: 26,
    size: 0.045,
    speed: 1.6,
    arc: 0.35,
    colour: 'water',
    splashS: 0.18,
  },
  splash: { count: 3, size: 0.06, rise: 0.18, seconds: 0.5, colour: 'water' },
  sparkles: { count: 4, size: 0.07, rise: 0.35, seconds: 0.8, everyS: 0.35 },
  // An apple in her hand up close: a little smaller than the tree's (her mitten is 0.13 m), so it
  // reads as held; fed, a quick gulp.
  // Carried, it rides where things land above her fingertip (settings.aim; Brandon's Dec 8
  // playtest: her finger hid it and the mouth), rising there over the first half of that as she
  // drags.
  treat: { apple: 0.11, stem: 'bark', leaf: 'leaf', riseShare: 0.5, gulpS: 0.22 },
  // The tool tray along the bottom, clear of the ✓ (84 px across, and a gap): her hand, the brush
  // and the basket, 66 px across and 10 apart so all three fit beside the ✓ on a 360 px wide phone
  // (72 and 12 overflowed it once the brush joined). The basket's apples open in a row beside it,
  // 68 px across while they fit (one or two colours on any phone; all three shrink to about 50 px on
  // a 360 px wide one); 40 px of drag takes one out (more than a wobbly tap, less than a small
  // hand's swipe up).
  tray: {
    button: 66,
    gap: 10,
    edge: 16,
    clear: 96,
    held: 1.15,
    dragPx: 40,
    row: { chip: 68, least: 46, gap: 6, slideS: 0.2, liftPx: 14, bounceS: 0.5 },
    colours: {
      face: 'trayFace',
      ring: 'trim',
      glow: 'glow',
      count: 'trayCount',
      basket: 'wood',
      weave: 'woodDark',
    },
  },
  // Brandon's timing: 3 s showing, 8 s gone. Sizes are a first guess, tuned from screenshots.
  thought: {
    showS: 3,
    hideS: 8,
    puffs: [0.055, 0.085],
    start: 0.28,
    cloud: 0.2,
    above: 0.95,
    side: 0.45,
    bob: 0.025,
    hz: 0.6,
    popS: 0.3,
    staggerS: 0.1,
    followS: 0.3,
    icon: 0.3,
    // Her head, pigtails and the top of her shirt (its rainbow too), as she looks now.
    her: { px: 128, at: [0, 0.74], half: 0.4 },
    // Petting it (the care view only) the camera's a metre from its head: a set spot on the
    // screen, upper middle (clear of the tab, the hearts and its horn, and nearer than it), smaller.
    close: { at: [0.42, 0.21], depth: 1, start: 0.16, trail: 0.16, size: 0.33 },
    // In the other close-up views: over its head, but smaller and lower, so a unicorn right there
    // keeps its bubble on the screen (full size, it rose above the top of the water view).
    near: { above: 0.45, size: 0.55 },
    colour: 'cloud',
    drop: 'water',
    hay: 'hay',
    twine: 'woodDark',
  },
  // The brush: a plush pink paddle brush with white bristles, its head about as big as her mitten
  // and just past her fingertips (in her palm, behind her mitten, it didn't show). Once it's
  // smooth its sparkles come thick and fast while it brushes (more than petting a unicorn full of
  // love throws, so brushing feels sparkly), and brushed to full a shimmer of them sweeps through it from its
  // nose, up its face and along its mane to its back, in a second and a half. First guesses, for
  // Brandon's feel test.
  brush: {
    length: 0.13,
    width: 0.105,
    depth: 0.03,
    bristle: 0.02,
    reach: 0.16,
    back: 'brush',
    bristles: 'trim',
    // While it's tangled (Brandon, Dec 9: hearts while the bar fills, sparkles once it's full),
    // little wisps of hair flick off instead, in the colour of what she's brushing (its coat, or
    // its mane's band there), tumbling down: small and few, as the camera's only a metre away
    // (sparkles tuned for the ranch camera were "wayyyyy too many" up close). Three every quarter
    // second: a handful for a stroke. Each is three tapering strands 13 cm long, fanned from one
    // root, curling a C or an S (Brandon's playtest: round puffs "seemed like floating clouds";
    // at 7 cm and thin they were too small to notice on a phone), shaded 15% darker than the
    // colour they're from, so white hair shows against a white coat. They come from under the
    // brush (Brandon: "below the brush on the z index"): 1 cm off the coat, behind the brush and
    // her hand, 2 cm past its head's far edge from her hand, flying on that way (fanned up to
    // about 50° either side, and tipped out from the coat by half as much again, so none fly into
    // its body and hide). A first guess, from screenshots.
    tufts: {
      count: 3,
      size: 0.13,
      wisp: { strands: 3, thick: 0.22, fan: 0.35, curl: 0.18 },
      shade: 0.15,
      fall: 0.18,
      spread: 0.15,
      toward: 0.01,
      edge: 0.02,
      fly: { fan: 0.9, out: 0.5 },
      seconds: 0.9,
      everyS: 0.25,
    },
    sparkles: { count: 4, size: 0.07, rise: 0.3, seconds: 0.7, everyS: 0.12 },
    shimmer: {
      seconds: 1.5,
      count: 4,
      size: 1,
      path: [
        [0.6, 1.2],
        [0.3, 1.05],
        [0.0, 0.95],
        [-0.35, 0.95],
      ],
    },
  },
} satisfies GameDataInput['scene'];

export const timing = {
  maxStepS: 0.1,
  // ?quick (tests only): lessons paced at a quarter of their length.
  quickLessons: 0.25,
} satisfies GameDataInput['timing'];
