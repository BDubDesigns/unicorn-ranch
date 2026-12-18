import type { GameDataInput } from './schema';

// Her umbrella (Brandon, Dec 17: "unicorns react to rain but also an umbrella would be awesome",
// "auto comes out", "she should be able to choose a few designs"): the rain that already falls on
// the ranch (data/weather.ts) now sends her under one. She opens it herself when a shower reaches
// her out of doors and shuts it when it clears; none indoors. The rules are in core/umbrella.ts and
// the drawing in view/umbrella.ts; the designs she chooses between are the wardrobe's (umbrellas.ts).
// Every number is a first guess for his feel test.
export const umbrella = {
  // The marks only umbrellas wear (drawn in view/umbrellaMarks.ts), besides the unicorns' own.
  marks: ['pumpkin', 'leaf', 'clover', 'egg'],
  // It opens as the shower's first drops thicken (the rain eases in over 6 s: `weather.easeS`) and
  // shuts as the last of it fades, so she isn't flapping it open and shut at the edges.
  rain: { openAt: 0.25, closeBelow: 0.08 },
  // A child's umbrella, a little big for her, as a child's is (m; the grip at the origin, the shaft
  // up): the canopy 0.36 across its rim, the shaft 0.78 from her hand to the tip, so it clears her
  // head by about 0.2 and still leaves her face in view of the camera behind and above her.
  shape: {
    radius: 0.44,
    rise: 0.18,
    shaft: 0.9,
    stick: 0.011,
    tip: 0.017,
    hook: { radius: 0.034, thickness: 0.009 },
    scallop: 0.07,
    trim: 0.1,
    rings: 6,
    across: 4,
  },
  // Held in her right hand out at her side, above her shoulder, tilted in over her head and a
  // little back; it comes up from her side, pointing forward, as she brings it up.
  hold: {
    arm: 'right',
    at: [-0.35, 0.66, 0.04],
    from: [-0.23, 0.34, 0.07],
    tiltDeg: 10,
    // At her mirror (the camera close behind her) it's tilted in only a touch more, so the canopy
    // stays upright over her hand and clear of her hair (Brandon, Dec 17: it went through her bun
    // at 28°) while the whole of it still fits a phone held upright. It's no rule about hair:
    // bigger wigs to come may be as big as they like.
    mirrorTiltDeg: 8,
    leanDeg: 4,
    pitchedDeg: 100,
    pose: { out: 105, forward: 10, twist: 90, bend: 70 },
  },
  // Opening takes about a second: her arm comes up first, the canopy springs open from just before
  // it gets there (a little past full, then settling). Shutting is quicker, the same backwards.
  open: {
    openS: 1,
    closeS: 0.6,
    armEnd: 0.5,
    popStart: 0.4,
    furl: 0.16,
    overshoot: 1.9,
  },
} satisfies GameDataInput['umbrella'];
