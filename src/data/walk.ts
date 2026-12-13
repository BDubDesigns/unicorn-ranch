import { growS } from './growing';
import type { GameDataInput } from './schema';

// Walking round the ranch (speeds and sizes, where the unicorn likes to wander, the camera that
// follows Lara), caring for the unicorns, and the save. Tuning numbers: Brandon's playtests decide
// them.
export const walk = {
  hero: { speed: 1.8, radius: 0.3 },
  unicorn: { speed: 0.9, radius: 0.6, rest: [3, 8] },
  arrive: 0.12,
  standGap: 0.9,
  // Held up by her unicorns for 0.6 s, she walks through them till she gets where she's going (a
  // guess: long enough that she still walks round one she meets near its end or at an angle, about
  // 0.4 s; one she meets broadside in its middle, 0.7 s to go round, she walks through). Fresh
  // ground at under half her pace counts as held up; a unicorn within 15 cm is by her; one she's
  // 6 cm inside she walks out of.
  ghost: { heldS: 0.6, headway: 0.5, touch: 0.15, deep: 0.06 },
  // Round things, she keeps 5 cm wider of their corners than she must (so the way never grazes
  // one); a tap where she can't fit (in the notch between two things closer than she's wide) sends
  // her to the nearest place she does, looked for 5 cm at a time, up to 2 m off.
  route: { margin: 0.05, step: 0.05, within: 2 },
  areas: {
    ranch: { at: [0, 0], radius: 11.5 },
    // Off the ranch's right edge, past the grove: just big enough for its three plots, the tap and
    // the sign, so its map fits a phone held upright.
    orchard: { at: [19.0, -0.4], radius: 5.0 },
  },
  // From the yard's side of the grove, through its gap and along to just inside the orchard: about
  // five seconds' walk.
  lane: {
    points: [
      [5.3, 2.0],
      [9.4, 1.9],
      [12.6, 1.5],
      [15.0, 1.2],
    ],
    width: 2,
    pass: 0.35,
  },
  wander: [
    [-5.4, 3.4],
    [4.3, 3.3],
    [-2.4, 4.9],
    [2.4, 4.9],
    [1.6, 2.4],
    [-1.8, -3.6],
    // In front of the manger, toward the yard (it was by the stable door, where the manger is now).
    [2.6, -1.7],
  ],
  seed: 'ranch',
} satisfies GameDataInput['walk'];

export const camera = {
  follow: { height: 4.6, back: 5.4, lookAt: 0.7, ease: 0.95 },
  // Guesses from screenshots, for Brandon's feel test: walking, she sits about a fifth of the
  // screen's width behind its middle, upright and sideways.
  lead: { m: 1.6, sidewaysM: 2.6, depth: 0.6, easeS: 0.6, catchUp: 1, holdS: 0.5, settleS: 1.1 },
  swoopS: 0.9,
  // Sideways, where the shared fit doesn't suit a view (guesses, from screenshots): the tree whole,
  // to its top apples; a unicorn up close, one at the stable's mirror and the barn's stall row
  // clear of the buttons down the left.
  sideways: {
    tree: { deg: 48 },
    care: { right: 30 },
    mirror: { deg: 46, right: 130 },
    // Inside the barn: the room moved right, clear of a resting one's 🪞 and ☀️ down the left
    // (queue 10, a guess).
    stable: { right: 60 },
  },
  map: {
    // A little farther back than the ranch needs, so the grove shows at its right edge.
    ranch: { eye: [0.4, 18.2, 19.8], look: [0.4, 0, 0.4] },
    // The orchard is smaller: nearer, so it fills the screen as the ranch's map does.
    orchard: { eye: [18.2, 12, 11.3], look: [18.2, 0, 0.2] },
  },
  care: { eye: [1.3, 1.22, 1.8], look: [0, 1.15, 0.85], hideM: 0.8 },
  // At the fence: her eyes a step back from the rail and a little to the side of the wild one,
  // looking over the rail at its face, the rail across the bottom of the view above the tray (a
  // guess, from screenshots).
  fence: { eye: [0.55, 1.35, 1.6], look: [-0.1, 0.95, -0.9] },
  // Her introduction: from the yard, a little above and to the side, close in on her face over the
  // fence (a guess, from screenshots).
  intro: { eye: [0.9, 1.6, 2.0], look: [-0.15, 1.12, -0.8] },
  // High enough to see down into the trough (lower, its near wall hid the water till it was nearly
  // half full), with the valve and gauge still in view.
  // Above her eyes, a step back from the manger, looking down into it (so its front wall never
  // hides the hay), the manger on the left and the pile on the right.
  hay: {
    eye: [0.3, 3.1, 2.7],
    look: [0.3, 0.1, -0.1],
    // Where a forkful lands sits 15% of the screen above her finger, the fork above that (Brandon's
    // playtests: 60 px to the tines hid the shadow and fork under his finger; 18% was a hair far).
    fork: { length: 1.1, carry: 0.95, aimUp: 0.15, lean: 0.35, pickS: 0.18 },
  },
  // A step back from the tree, a little above her eyes, its apples and the basket both in view.
  tree: { eye: [0.4, 2.0, 3.6], look: [0, 1.05, 0] },
  // Above a bare plot and a step back toward the path, looking down into it: close, so the hole,
  // the heaps round it and her shovel read big on a phone (Brandon, Dec 9: they looked small),
  // clear of the tray along the bottom.
  plant: { eye: [0, 1.6, 1.4], look: [0, 0, -0.1] },
  water: {
    eye: [1.9, 2.1, 2.1],
    look: [0.4, 0.35, 0],
    // Put down, the hose lies on the grass bottom left (clear of the ✓ and the valve wheel),
    // pointing up the screen toward the trough, its water landing short of it on open grass.
    hose: { lies: [0.24, 0.88], sprays: [0.3, 0.68], tiltDeg: 12, curl: 0.3, pickS: 0.2 },
  },
  // At the orchard's tap, a step back and to its side, looking along the row of plots: the tap's
  // wheel near, her tree beyond it, and the bare plots past that. The hose lies bottom left.
  hose: {
    eye: [0.6, 3.3, 3.1],
    look: [1.0, 0.2, -2.5],
    hose: { lies: [0.24, 0.88], sprays: [0.34, 0.68], tiltDeg: 12, curl: 0.3, pickS: 0.2 },
  },
  hand: {
    rest: [0.02, -0.2, -0.6],
    hold: [0.16, -0.36, -1.05],
    nozzle: 0.12,
    nozzleColour: 'brass',
    wheelPx: 70,
    liftPx: 46,
    // The hose's water lands well above her finger, as a real hose's does from a hand held low:
    // 30% of the screen's height (75 px, an eighth, was too near her finger in the playtest).
    aimUp: 0.3,
    size: 0.13,
    sleeve: 1.1,
    tilt: 0.8,
    press: 0.15,
    faceHer: 0.25,
    ease: 0.9999,
    turnEase: 0.999,
  },
} satisfies GameDataInput['camera'];

export const care = {
  pet: { hearts: 1, everyS: 1, gapS: 0.15, fill: 3, fullS: 60, restS: 4 },
  // Measured on the plush unicorn: its body is 0.2 m either side of its middle at the shoulder.
  // At 0.5 m her (big, plush) head clears its side.
  spots: { side: 0.5, forward: 0.25, neck: 0.25, near: 0.25 },
  // Its body, rump to the end of its nose, as she walks round it (her own radius is added to this).
  body: { half: [0.18, 0.95], forward: 0.2 },
  // Held up stepping out for more than a quarter of a second, it stops and she goes to it: a
  // moment, not the three seconds walking takes to give up.
  come: { distance: 2.2, pace: 1.6, heldS: 0.25 },
  // Walked a frame at 30 fps at a time (as a slow phone walks her), and far longer than any walk
  // on the ranch takes, so only a spot she can't get to fails.
  reach: { stepS: 1 / 30, withinS: 40 },
} satisfies GameDataInput['care'];

export const water = {
  // An empty trough and a thirsty unicorn waiting by it: she finds out what the trough is for.
  start: { level: 0, thirst: 0.7 },
  valve: { turns: 2 },
  // Filling (a full trough in 5 s) is quicker than a unicorn drinks it down, so it always rises.
  fillPerS: 0.2,
  inside: 0.05,
  // Thirsty again about 4 minutes after a good drink.
  thirst: { perS: 1 / 240, thirsty: 0.5 },
  // Two unicorns drink side by side behind it (Brandon, Dec 8), 0.9 m apart: each head over the
  // water near its end (a guess, from the screenshot of the two at it).
  drink: { gap: 0.02, spread: 0.45, perS: 0.1, troughPerThirst: 0.6, worth: 0.3, hearts: 1 },
} satisfies GameDataInput['water'];

export const hay = {
  // Not hungry at first: water is the first chore she meets, and hunger comes along about a
  // minute in. The manger starts empty.
  start: { level: 0, hunger: 0.3 },
  // Five forkfuls fill it (Brandon's playtest: 20% a forkful, Dec 7; eight felt slow).
  forkful: 0.2,
  // Each lands all of it 5 cm in from the manger's edges, on the hay. It goes in once a tenth of
  // it is inside the rim's line, about when its shadow reaches across the wall's top (Brandon's
  // Dec 8 playtest: with its shadow half under the front wall it missed, "a bit finicky for a
  // kid"; a quarter still missed that): a first guess, to tune from her play.
  inside: 0.05,
  catch: 0.1,
  // Hungry again about 5 minutes after a good meal (a little slower than thirst, so the two
  // needs drift apart rather than always coming together).
  hunger: { perS: 1 / 300, hungry: 0.5 },
  // Two spots, one at each end (Brandon, Dec 8): the far end from the pile, and behind its pile
  // end (in front is where Lara forks, past the pile too far to reach). A guess at where, from the
  // screenshot of the two eating.
  eat: {
    gap: 0.02,
    // In from the stable door's side: past the pile, the school leaves no room to walk round.
    back: { along: 0.4, gap: 0.08, way: [-2.0, -1.0] },
    perS: 0.1,
    mangerPerHunger: 0.6,
    worth: 0.3,
    hearts: 1,
  },
} satisfies GameDataInput['hay'];

export const treats = {
  // Its favourite colour: three hearts and a happy wiggle; any other apple, one (Brandon, Dec 7).
  hearts: { favourite: 3, other: 1 },
  // A small boost to hunger (Brandon, Dec 8: "impractical to feed them to full using treats but it
  // should raise it a little for sure"): a tenth of a full belly each, a first guess, so a harvest
  // of three fills less than a third of it. Hay is the way to fill it.
  food: 0.1,
  // Let go with the apple this near its muzzle's tip (m) and it takes it: about the width of its
  // muzzle either side, a big target for a small finger (a guess, to tune from her playtest).
  mouth: 0.16,
  // One treat at a time (Brandon's Dec 8 playtest: nine favourites saved up shouldn't give 27
  // hearts): two minutes of play after one, it politely declines another. A first guess.
  cooldownS: 120,
} satisfies GameDataInput['treats'];

export const orchard = {
  // A new game starts with apples ready, so she finds out what the tree is for straight away; then
  // she waters it to grow more.
  start: { apples: 3, water: 0 },
  // Four seconds of the hose all the way open on its roots waters it.
  fillPerS: 0.25,
  // A minute of play from watered to ripe, as everything that grows (src/data/growing.ts; it was
  // two and a half).
  growS,
  harvest: 3,
  // A good shake: back and forth across the tree, each way at least an eighth of the screen (a
  // small hand's swipe), at a third of the screen a second or more: anything but a slow drag
  // counts (nothing she tries is wrong). A finger still for over half a second starts over (a
  // moving finger reports every frame; drawing in software, a test's moves land up to 0.37 s
  // apart, so 0.35 s read some of them as a finger that had stopped). First guesses, to tune from
  // her playtest.
  shake: { travel: 0.12, speed: 0.3, wobble: 0.025, gapS: 0.6 },
} satisfies GameDataInput['orchard'];

export const attention = {
  // A new game starts not wanting her: thirst comes first, then hunger about a minute in, and this
  // about two and a half minutes in.
  start: { loneliness: 0 },
  // Wants her again about three and a half minutes after she pets it full: a minute full of love,
  // then two and a half building (a guess, for Brandon's playtest).
  loneliness: { perS: 1 / 300, lonely: 0.5 },
  // Comes to stand with its nose just short of her, and follows once she's a few steps off.
  near: 1.8,
  far: 2.8,
} satisfies GameDataInput['attention'];

export const brush = {
  // A new game starts it a little tangled, so brushing it gives a heart straight away (it's past
  // `heartEvery`), and it first asks about five minutes in, after thirst, hunger and loneliness.
  start: { tangles: 0.45 },
  // Brandon, Dec 8: three times as slow as hunger and loneliness (1/300 a second), and it asks only
  // once it's down to 25% left: about eleven minutes after a full brush.
  tangles: { perS: 1 / 900, messy: 0.75 },
  // How far her brush travels over it, anywhere on it, to smooth its whole bar (Brandon, Dec 9: with
  // five hidden zones each to fill, brushing the side of its body took about 18 s, "Yes please" to
  // one bar). Brandon: "about 6 seconds from empty". A steady finger-pace stroke (the e2e test's
  // circles, a move every 30 ms) brushes about 0.79 m a second over its coat, measured drawn on a
  // GPU: so 4.7 m, about 6 s from empty and 4.5 s from when it asks.
  fullM: 4.7,
  // One frame's brushing counts at most this: her hand can jump (from its neck to the mane behind
  // it, say), and that's not 25 cm of stroke. Capped, not dropped: on a slow phone a quick stroke
  // really can go this far in a frame.
  jumpM: 0.25,
  // A heart for every quarter of its bar she brushes, while it fills (Brandon, Dec 9: brushing
  // follows petting's rule, "hearts while the bar fills, sparkles once it's full"). Brushed from
  // when it asks (25% left) to full, that's three, as before (Dec 8: "brushing to full gives 3").
  heartEvery: 0.25,
} satisfies GameDataInput['brush'];

export const save = {
  key: 'unicorn-ranch.save',
  everyS: 5,
} satisfies GameDataInput['save'];
