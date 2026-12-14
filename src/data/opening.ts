import type { GameDataInput } from './schema';

// The opening, first game only (queue 31; Brandon, Dec 12: "LARA arrives from the left onto her new
// ranch and the unicorn is already there and greets her and introduces the mechanics through an
// interactive tutorial"; "We should also have a gate. The gate opens and she walks through and it
// closes behind. That way it actually makes sense why she can't just tap to go back the way she
// came."). After Play the camera lands on her out on the lane in from the left; she walks up to the
// gate (ranch.gate), it swings open, she walks through on her own and it shuts behind her for good.
// Her first unicorn, grazing in the yard, looks up and trots over, and says hello (in its own voice);
// she turns, surprised (Brandon, Dec 13). It glows with the shared green cue and Dad tells her to tap it; up close he tells her to rub
// it, and after its first heart to keep on till it sparkles (no ✓ till then: Brandon, Dec 13). Once
// it's full of love, Dad praises her and the naming card comes up. Then one care job through its
// thought bubble (it's thirsty: the trough glows): the valve wheel's told of as she takes the hose,
// and the job's done at a full trough, not once it's drunk (Brandon, Dec 13). Then Dad's praise. No
// text anywhere: Dad's voice and the green cue.
// Every step waits for her, never forever: a nudge from Dad after `nudge.afterS`, the cue glowing
// stronger from then, and the nudge again every `nudge.againS`. Positions and timings are Claude's
// guesses, to tune from Brandon's feel test.
export const opening = {
  // Where she starts (on the lane, well outside the gate), the points she walks through and where
  // she stops inside. She walks at her usual pace (walk.hero.speed). She sets off `afterS` into the
  // camera's flight down (title.play.flyS) and walks right up to the gate, stopping at point `wait`
  // (Brandon, Dec 13: "have her walk closer to the gate before it opens"), on the lane's side of it
  // and clear of it by her radius and `gate.clearM` (validate.ts); once it's open she walks on
  // through. Her stop inside is clear of the gate's swing (validate.ts; Brandon, Dec 13: it shut
  // through her): through it, then up the yard away from its hinge rather than on to the right, so
  // the gate stays on an upright phone's screen beside her.
  walk: {
    afterS: 0.9,
    wait: 1,
    points: [
      [-15.3, 1.6],
      [-12.6, 1.6],
      [-11.95, 1.6],
      [-11.35, 1.0],
      [-11.0, 0.1],
    ],
  },
  // Her first unicorn grazing in the yard as she comes in (it looks up as she stops: a toss of its
  // head, then trots over to stand `attention.near` from her, at `care.come.pace`).
  unicorn: { at: [-5.6, 3.4], yaw: 1.6 },
  // The gate: it starts to open `waitS` after she's stopped at it (the camera's flight down has
  // landed by then: validate.ts); it opens over `openS`. Once she's clear of its swing (its leaf, `ranch.gate.width`
  // long, round its hinge, and her own radius) by `clearM`, it swings shut over `closeS`.
  gate: { waitS: 0.5, openS: 1.0, clearM: 0.3, closeS: 1.1 },
  // The greeting: it looks up for `lookS` before it trots over (she's looking the other way, up the
  // yard). Once it's with her and the gate's shut behind her, it says hello (Brandon, Dec 13:
  // "Hello there Lara! Welcome to your new Unicorn Ranch!", in Cassie's voice: two lines, since a
  // name is spliced on only first or last, the second `ranchAfterS` in, or once the first's been
  // said), and `holdS` of that before Dad asks for the pet. It takes Dad's welcome's place (his
  // would say welcome twice).
  greet: { lookS: 0.8, ranchAfterS: 1.4, holdS: 4.4 },
  // Her surprise as it starts to talk: she turns to face it and her hands fly to her cheeks
  // (Brandon, Dec 13; `pose`: her arms in degrees, as home.poses; her shoulders are level with her
  // chin, so straight up and forward reaches them), easing in over `inS`, held `holdS`, easing
  // out over `outS`; and a "!" pops up over her head (`pop`: `size` m tall, its foot `y` m up,
  // rising `rise` m as it grows in over `inS` (overshooting by `overshoot`), held `holdS`, fading
  // over `outS`; filled `fill`, edged `edge`). Guesses for Brandon's feel test.
  surprise: {
    pose: {
      arms: {
        left: { out: 120, forward: 35, twist: 90, bend: 45 },
        right: { out: 120, forward: 35, twist: 90, bend: 45 },
      },
      legs: {
        left: { out: 0, forward: 0, twist: 0, bend: 0 },
        right: { out: 0, forward: 0, twist: 0, bend: 0 },
      },
    },
    inS: 0.18,
    holdS: 1.4,
    outS: 0.45,
    pop: {
      size: 0.42,
      y: 1.2,
      rise: 0.18,
      inS: 0.22,
      overshoot: 0.25,
      holdS: 0.9,
      outS: 0.45,
      fill: 'cardPink',
      edge: 'cloud',
    },
  },
  // Full of love: Dad's praise (full-of-love's line, as any time), and `lovedS` of it before she's
  // back on the ranch for the naming card.
  pet: { lovedS: 2.4 },
  // The care job: it's thirsty (its bubble and its ask) and heads for the trough, and she walks
  // along with it to `walkTo` (at the end of the lane's stones, where the trough is on the screen:
  // from by the gate it's off a phone's edge). Dad says what to do `sayAfterS` after it starts
  // (after it's asked). Done once the trough's full: Dad's praise `praiseAfterS` later, and the
  // opening's over `praiseS` after it's full.
  care: { thirst: 0.7, walkTo: [-6.2, 2.4], sayAfterS: 2.5, praiseAfterS: 1.8, praiseS: 5 },
  nudge: { afterS: 6, againS: 20 },
  // The green cue: a ring of the shared glow (scene.glow) `width` thick round the unicorn's feet,
  // or round the trough's rim (its own glow), at `strength` of the glow's full, `nudged` once she's
  // nudged. Big and bold (Brandon, Dec 13: easier to see; half off the screen's edge is fine).
  cue: { radius: 1.5, width: 0.16, top: 0.03, strength: 0.8, nudged: 1 },
  // The lines (voice.ts, said on 'opening'): her unicorn's hello, in two (`hello`, `ranch`); then
  // Dad's: the pet's tap (and its nudge), up close the rub (and
  // its nudge), after its first heart to keep on; the care job's, as she takes the hose the valve
  // wheel, once it's drunk its fill (the trough not full yet) to fill it to the top, and praise.
  lines: {
    hello: 'opening-hello',
    ranch: 'opening-hello-ranch',
    tap: 'opening-tap',
    tapNudge: 'opening-tap-nudge',
    pet: 'opening-pet',
    petNudge: 'opening-pet-nudge',
    keep: 'opening-keep',
    care: 'opening-care',
    careNudge: 'opening-care-nudge',
    wheel: 'opening-wheel',
    fill: 'opening-fill',
    praise: 'opening-praise',
  },
} satisfies GameDataInput['opening'];
