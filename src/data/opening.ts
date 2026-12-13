import type { GameDataInput } from './schema';

// The opening, first game only (queue 31; Brandon, Dec 12: "LARA arrives from the left onto her new
// ranch and the unicorn is already there and greets her and introduces the mechanics through an
// interactive tutorial"; "We should also have a gate. The gate opens and she walks through and it
// closes behind. That way it actually makes sense why she can't just tap to go back the way she
// came."). After Play the camera lands on her outside the gate (ranch.gate), on the lane in from
// the left. The gate swings open, she walks through on her own and it shuts behind her for good.
// Her first unicorn, grazing in the yard, looks up, trots over and greets her, and Dad welcomes
// her. It glows with the shared green cue and Dad asks her to pet it; once it's full of love, Dad
// praises her and the naming card comes up. Then one care job through its thought bubble (it's
// thirsty: the trough glows), and Dad's praise. No text anywhere: Dad's voice and the green cue.
// Every step waits for her, never forever: a nudge from Dad after `nudge.afterS`, the cue glowing
// stronger from then, and the nudge again every `nudge.againS`. Positions and timings are Claude's
// guesses, to tune from Brandon's feel test.
export const opening = {
  // Where she starts (on the lane, outside the gate) and walks to, through it, and the points
  // between. She walks at her usual pace (walk.hero.speed).
  walk: {
    points: [
      [-13.9, 1.6],
      [-11.95, 1.6],
      [-10.3, 1.6],
    ],
  },
  // Her first unicorn grazing in the yard as she comes in (it looks up as she stops: a toss of its
  // head, then trots over to stand `attention.near` from her, at `care.come.pace`).
  unicorn: { at: [-5.6, 3.4], yaw: 1.6 },
  // The gate: the camera's flight down (`title.play.flyS`) lands before it starts to open
  // (`waitS`); it opens over `openS`. Once she's `closeAfterM` past it, it swings shut over
  // `closeS`.
  gate: { waitS: 1.9, openS: 1.0, closeAfterM: 1.1, closeS: 1.1 },
  // The greeting: it looks up for `lookS` before it trots; Dad's welcome once it's with her, and
  // `holdS` of that before the pet's asked for.
  greet: { lookS: 0.8, holdS: 2.6 },
  // Full of love: Dad's praise (full-of-love's line, as any time), and `lovedS` of it before she's
  // back on the ranch for the naming card.
  pet: { lovedS: 2.4 },
  // The care job: it's thirsty (its bubble and its ask) and heads for the trough, and she walks
  // along with it to `walkTo` (at the end of the lane's stones, where the trough is on the screen:
  // from by the gate it's off a phone's edge). Dad says what to do `sayAfterS` after it starts
  // (after it's asked). Done once it's drinking: Dad's praise `praiseAfterS` later (after its
  // slurp), and the opening's over `praiseS` after it's drinking.
  care: { thirst: 0.7, walkTo: [-6.2, 2.4], sayAfterS: 2.5, praiseAfterS: 1.8, praiseS: 5 },
  nudge: { afterS: 6, againS: 20 },
  // The green cue: a ring of the shared glow (scene.glow) round the unicorn's feet, or round the
  // trough's rim (its own glow), at `strength` of the glow's full, `nudged` once she's nudged.
  cue: { radius: 0.95, top: 0.03, strength: 0.6, nudged: 1 },
  // Dad's lines (voice.ts, said on 'opening').
  lines: {
    welcome: 'opening-welcome',
    pet: 'opening-pet',
    petNudge: 'opening-pet-nudge',
    care: 'opening-care',
    careNudge: 'opening-care-nudge',
    praise: 'opening-praise',
  },
} satisfies GameDataInput['opening'];
