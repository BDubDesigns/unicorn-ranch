import type { GameData } from '../data';
import type { Point } from './walk';

/**
 * The follow camera's lead: how far ahead of Lara (x, z m) it looks, the way she's walking, so
 * she sits behind the middle of the screen with open ground ahead to tap (Brandon, Dec 11: it
 * trailed her, so walking left she was left of the middle with little ground ahead). `aim` is
 * where it's easing to, `vel` how fast it's going there, `stillS` how long she's stood still.
 */
export interface Lead {
  at: Point;
  vel: Point;
  aim: Point;
  stillS: number;
}

export const noLead: Lead = { at: [0, 0], vel: [0, 0], aim: [0, 0], stillS: 0 };

/**
 * One frame of the lead, from how far she moved this frame (`moved`, m) at her walking `speed`.
 * Walking, it aims `m` m ahead the way she's going (less at a shuffle: in proportion to her pace;
 * `depth` of that toward or away from the camera, where the ground's foreshortened), and eases
 * there with a critically damped spring over about `easeS`, never faster than `catchUp` times her
 * pace: it starts and stops gently, and turning round, it swings smoothly back through her, never
 * whips across. Stood still for `holdS`, it eases back
 * onto her over about `settleS` (stopping a moment between taps, it stays ahead).
 */
export function leadStep(
  lead: Lead,
  moved: Point,
  speed: number,
  dtS: number,
  m: number,
  tuning: GameData['camera']['lead'],
): Lead {
  if (dtS <= 0) return lead;
  const distance = Math.hypot(moved[0], moved[1]);
  const pace = Math.min(1, distance / (speed * dtS));
  const walking = distance > 1e-6;
  const stillS = walking ? 0 : lead.stillS + dtS;
  let aim = lead.aim;
  if (walking) {
    const reach = (m * pace) / distance;
    aim = [moved[0] * reach, moved[1] * reach * tuning.depth];
  } else if (stillS >= tuning.holdS) aim = [0, 0];
  const smoothS = walking || stillS < tuning.holdS ? tuning.easeS : tuning.settleS;
  const [at, vel] = damp(lead.at, lead.vel, aim, smoothS, speed * tuning.catchUp, dtS);
  return { at, vel, aim, stillS };
}

/**
 * A critically damped spring's step toward `to`, from `at` going at `vel`, settling in about
 * `smoothS` and never faster than `most` m/s, nor past `to` (exact for any step, so a slow phone's
 * long frames ease the same: Game Programming Gems 4, 1.10, as Unity's SmoothDamp). Returns where
 * it is and how fast it's going.
 */
function damp(
  at: Point,
  vel: Point,
  to: Point,
  smoothS: number,
  most: number,
  dtS: number,
): [Point, Point] {
  const omega = 2 / smoothS;
  const x = omega * dtS;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  // Far off, it heads for a nearer aim, so it goes no faster than `most`.
  const far = Math.hypot(at[0] - to[0], at[1] - to[1]);
  const cap = Math.min(1, (most * smoothS) / (far || 1));
  const off: Point = [(at[0] - to[0]) * cap, (at[1] - to[1]) * cap];
  const near: Point = [at[0] - off[0], at[1] - off[1]];
  const pull: Point = [(vel[0] + omega * off[0]) * dtS, (vel[1] + omega * off[1]) * dtS];
  const next: Point = [near[0] + (off[0] + pull[0]) * decay, near[1] + (off[1] + pull[1]) * decay];
  const nextVel: Point = [(vel[0] - omega * pull[0]) * decay, (vel[1] - omega * pull[1]) * decay];
  // Never past the aim.
  const past = (to[0] - at[0]) * (next[0] - to[0]) + (to[1] - at[1]) * (next[1] - to[1]) > 0;
  return past ? [to, [0, 0]] : [next, nextVel];
}
