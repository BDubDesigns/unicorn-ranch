import type { GameDataInput } from './schema';

// Inside the stable: a barn room with a row of stalls along the back and the big mirror in the back
// right-hand corner (Brandon, Dec 8). The room is built 30 m under the ranch, where the ground hides
// it; the camera only goes there through the door's fade. Places are in the room's own frame
// (x to the right as the camera looks in, z toward the camera, from the middle of its floor).
// Brandon, Dec 9 ("Great love all those"): the camera stands inside the barn, so every way it looks
// is barn: planked walls, rafters under a pitched roof, a hayloft, a lantern and the vent's beam.
// First guesses for Brandon's feel test.
export const stable = {
  at: [0, -30, 0],
  // The room: 5 m across, its walls 2.9 m to the eaves, its back wall 2.5 m behind the middle; the
  // floor, walls and roof run on to 6.4 m in front of it, past the camera. The roof rises 1.5 m.
  // Down its left side, a lower lean-to aisle `wing` m wide for the stall row (its roof drops
  // `wingDrop` m to its outer wall), open to the room between posts: wide enough that the view
  // can settle with the last stall in its middle on a phone held upright.
  size: [5, 2.9, 5],
  front: 6.4,
  roofRise: 1.5,
  wing: 6.2,
  wingDrop: 0.5,
  colours: {
    floor: 'barnFloor',
    floorDark: 'barnFloorDark',
    wall: 'barnPlank',
    wallDark: 'barnPlankDark',
    seam: 'barnSeam',
    beam: 'woodDark',
    stall: 'woodDark',
    hay: 'hay',
    hayDark: 'hayDark',
    background: 'barnDark',
    bounce: 'barnBounce',
    vent: 'barnSeam',
    nails: 'barnPlank',
    daylight: 'daylight',
    lantern: 'lantern',
  },
  // Vertical planks on the walls and boards on the floor, a dark seam between each (m).
  planks: { wall: 0.34, floor: 0.4, seam: 0.025 },
  // A tie beam across the room at each of these (z, m), with a rafter up each slope to the ridge:
  // spaced so none crosses in front of the vent from where the camera stands.
  rafters: { at: [-2.1, 0, 4.1], size: 0.16 },
  // The hayloft: a ledge along the back wall over the stalls, `height` up, `depth` deep, from the
  // left wall to `to`; bales on it (x along it, and how many stacked), and a ladder up beside its
  // end, against the back wall, clear of the stalls' partitions (Brandon, Dec 9: it was cutting
  // through one).
  loft: {
    height: 2.05,
    depth: 1.05,
    to: 0.45,
    bales: [
      [-1.9, 2],
      [-1.0, 1],
      [-0.2, 1],
    ],
    ladder: { x: 0.8, foot: -2.05, top: -2.4, width: 0.48, rungs: 6 },
  },
  // A hanging lantern: its glowing middle (no real light, so it costs nothing), with a soft halo.
  lantern: { at: [-0.9, 2.0, 0], size: 0.2, halo: 0.75 },
  // The horseshoe vent high in the back gable, from inside, with daylight in it, and its soft beam
  // falling into the room (additive, `strength` at the vent fading to nothing on the floor at `to`).
  vent: { y: 3.65, width: 0.66, height: 0.74, band: 0.21, flare: 0.04, nails: 6 },
  beam: { to: [-0.3, -0.1], spread: 0.75, strength: 0.08 },
  // Straw scattered on the floor (a seeded scatter, the same every time), and a bale framing a
  // front corner of the view.
  straw: { count: 120, seed: 'straw', from: [-6.6, -0.4], to: [2.2, 4.8], length: 0.22 },
  bale: { at: [-0.95, 2.85], size: [1.05, 0.55, 0.62], yaw: 0.35 },
  // The stall row (queue 10, Brandon, Dec 10: "Yes"): every unicorn resting in the barn has its own
  // stall along the back wall, the first beside the ladder (`first`, x) and each next `apart` m to
  // the left, into the lean-to. Stalls come as she gets unicorns: one for each resting, never
  // fewer than `least` (empty ones wait for a friend), up to `most` (a guess). Each has a low
  // partition either side (`partition`: length, height, thickness), hay at the back and a half
  // door across its front, hinged on its left post, that swings `openRad` out when its unicorn
  // steps forward. On the door, a round plate with its portrait: `plate.radius` m, `y` up the
  // door, a `rim` of wood round a window of the tabs' colour, drawn `px` square.
  stalls: {
    first: -0.65,
    apart: 1.15,
    least: 2,
    most: 6,
    z: -1.5,
    partition: [1.9, 1.05, 0.1],
    door: { height: 0.66, thick: 0.06, openRad: 1.75, colour: 'woodDark', board: 'wood' },
    plate: { y: 0.42, radius: 0.19, rim: 0.035, px: 128, rimColour: 'woodDark' },
  },
  // Where her unicorns stand in here. The one at the mirror faces it; one resting stands in its
  // stall (`stall`: z, facing out), and stepping forward (she tapped it) it comes `forward` m out
  // in front, easing there over about `stepS`. `door` is the barn's way out, behind the camera:
  // where a unicorn going outside trots to, and one coming in for a rest walks in from.
  spots: {
    mirror: { at: [0.75, -0.6], yaw: (Math.PI * 3) / 4 },
    stall: { z: -1.35, yaw: 0 },
    forward: 1.25,
    stepS: 0.25,
    door: [1.7, 7.5],
  },
  // A tall mirror, gold framed, across the back right-hand corner, facing the front left: from the
  // door it's in plain sight, and the unicorn at it shows its face in it.
  mirror: {
    // Shorter than at first, with a flatter arch (Brandon, Dec 9: a rafter ran into it), still
    // well over the unicorn's horn.
    at: [1.75, 1.15, -1.65],
    yaw: -Math.PI / 4,
    size: [1.4, 1.65],
    arch: 1.9,
    frame: 0.14,
    frameColour: 'horn',
    glass: 'mirrorGlass',
    depth: 1.1,
    fov: 52,
    px: 256,
    tilt: 0,
  },
  camera: {
    // The whole room from inside its front: stalls left, mirror right, the loft and rafters above.
    inside: { eye: [0.2, 2.4, 5.5], look: [0.2, 1.2, -0.8] },
    // At the mirror: off to its side, the glass in front and the unicorn beside it.
    mirror: { eye: [2.1, 2, 2.2], look: [1.5, 1.1, -1.4] },
    // Along the stall row (Brandon, Dec 10, after his first look: "the only way to get to the last
    // unicorn in a cramped stall is to keep tapping the farthest left unicorn"): she swipes the
    // row left and right, the view following her finger; let go, it carries on `flickS` of its
    // speed, then settles (`snap`) with a stall in the middle (or back at the mirror), easing over
    // about `easeS`. A finger that moves `swipePx` is a swipe, never a tap. A stall she taps (one
    // stepping forward) slides to the middle too. Never past the mirror end or the last stall.
    // Guesses for his feel test; `snap: false` if settling feels sticky.
    pan: { easeS: 0.2, snap: true, flickS: 0.25, swipePx: 12 },
  },
  // Going in and out by the barn's doors (Brandon, Dec 9). In: the doors swing in on their outer
  // hinges over `swingS` (each `openRad` round), then she steps `stepM` in over `stepS`, into the
  // dark doorway, and the fade. Out: from the fade's darkest she steps back out, and the doors
  // swing shut behind her. Stand-in sounds, made on the spot, till Brandon records real ones: a
  // creak as the doors open (a wobbling, filtered low tone), a softer one as they shut, and a
  // wooden bump as they meet.
  door: {
    fadeS: 0.35,
    swingS: 0.6,
    openRad: 1.55,
    stepM: 1.45,
    stepS: 0.75,
    sounds: {
      open: {
        sample: 'doorOpen',
        wave: 'sawtooth',
        hz: 150,
        bend: 1.35,
        wobbleHz: 11,
        wobble: 0.09,
        filterHz: 950,
        q: 7,
        attackS: 0.05,
        lengthS: 0.5,
        volume: 0.22,
      },
      shut: {
        sample: 'doorShut',
        wave: 'sawtooth',
        hz: 135,
        bend: 0.8,
        wobbleHz: 9,
        wobble: 0.07,
        filterHz: 700,
        q: 6,
        attackS: 0.05,
        lengthS: 0.42,
        volume: 0.12,
      },
      bump: {
        sample: 'doorBump',
        wave: 'sine',
        hz: 95,
        bend: 0.5,
        wobbleHz: 1,
        wobble: 0,
        filterHz: 500,
        q: 1,
        attackS: 0.005,
        lengthS: 0.18,
        volume: 0.4,
      },
    },
  },
} satisfies GameDataInput['stable'];

// Who's out on the ranch (queue 10). Brandon, Dec 8: "I think 2 is the max on screen at once. The
// rest of the earned unicorns go in a stable building. She can always go in and swap them out."
// So `out` grown unicorns at most, plus at most `foals` foal (with its parent: queue 26). The rest
// rest in the barn, a stall each, their needs paused (Dec 9: "Yes those are great").
export const rest = {
  out: 2,
  foals: 1,
  // The "who goes to rest?" card (Dec 9 and 10): the grown ones out, side by side in big framed
  // portraits, over the game dimmed; she taps one. A new friend's arrival brings it up with no way
  // to wave it off (nobody leaves without her choosing); going outside from the barn (☀️) has a
  // ✗ to change her mind. Dad asks with `ask` as it comes up (a stand-in line). In the page's px.
  card: {
    framePx: 128,
    gapPx: 18,
    labelPx: 15,
    closePx: 64,
    barnPx: 64,
    dim: 'cardInk',
    dimShare: 0.45,
    ink: 'cardInk',
  },
  ask: 'rest-ask',
  // A wild one she's befriended lands and Dad says it's her friend now; the card waits this long
  // after it lands, so his "who goes to rest?" doesn't cut that off (a guess: the line's about two
  // seconds).
  welcomeS: 2.5,
  // The swap, in the barn (Dec 10): the one coming out trots from in front of its stall out of the
  // door (behind the camera) at `trot` times a unicorn's walk, as the one going in walks from the
  // mirror (or in at the door) to its stall and in. On the ranch, one going in for a rest walks to
  // the barn's doors at its usual pace and in; one coming out stands `outside` (x along the
  // barn's front from its middle, z out from its doors, m) facing away, and wanders off. Walking in
  // for a rest it goes at `pace` times its usual walk (a guess: so she isn't left waiting).
  trot: 2.2,
  pace: 1.6,
  outside: [1.4, 2.2],
  // Tap targets on the step-forward buttons (🪞 and ☀️), in the page's px.
  buttonPx: 84,
  // The arrows at the edges of the stall row while there's more of it that way (Brandon, Dec 10:
  // "a transparent pulsing in size arrow so you could see to swipe"): a finger-sized tap target
  // `px` across, the arrow see-through (`opacity`), growing `grow` bigger and back every
  // `pulseS`, in the shared green of her cues (`scene.glow.colour`; Brandon: "tinted the same
  // color green we use for getting her attention"). A tap moves the row one stall. Guesses.
  arrows: { px: 72, opacity: 0.6, grow: 0.15, pulseS: 1.3 },
} satisfies GameDataInput['rest'];
