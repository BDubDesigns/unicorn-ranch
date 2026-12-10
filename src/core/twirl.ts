import type { GameData, Joints, Limb, Pose } from '../data';
import type { Rng } from './rng';

/**
 * Her twirl at her mirror (Brandon and Cassie, Dec 10): each time she puts something on she turns
 * round once in a dance pose, one of `home.poses` picked at random (never the one before). She
 * eases into it as she starts to turn, holds it through the turn and a beat after, facing her
 * mirror, then eases her arms and legs back to how they hang. Looks only: nothing here is saved or
 * changes the game, but the pick goes through the seeded randomness so a run replays.
 */

/** How her arms and legs hang when she isn't posing (each side the other's mirror image). */
export function restJoints(data: GameData): Joints {
  const { arm, leg } = data.hero.doll.rest;
  return { arms: { left: arm, right: arm }, legs: { left: leg, right: leg } };
}

/** The pose for her next twirl: one at random, never `last` again (there are always two or more). */
export function pickPose(rng: Rng, data: GameData, last: string | null): Pose {
  const poses = data.home.poses;
  return rng.pick(poses.filter((pose) => pose.id !== last));
}

/** A pose by its name (for ?pose= links), or null if there's none called that. */
export function poseNamed(id: string, data: GameData): Pose | null {
  return data.home.poses.find((pose) => pose.id === id) ?? null;
}

/** How long (s) a twirl lasts, from her first turning to her arms and legs back as they hang. */
export function twirlLengthS(data: GameData): number {
  const { twirlS, pose } = data.home;
  return twirlS + pose.holdS + pose.outS;
}

/** How far round she's turned `s` s into a twirl (0 to 1, a whole turn): slow, fast, slow. */
export function twirlTurn(s: number, data: GameData): number {
  return smooth(s / data.home.twirlS);
}

/** How far into her pose she is `s` s into a twirl (0 as she hangs, 1 posed). */
export function poseWeight(s: number, data: GameData): number {
  const { twirlS, pose } = data.home;
  if (s <= 0 || s >= twirlLengthS(data)) return 0;
  const easingIn = s / pose.inS;
  const easingOut = 1 - (s - twirlS - pose.holdS) / pose.outS;
  return smooth(Math.min(easingIn, easingOut));
}

/** Her arms and legs `s` s into a twirl in this pose (as they hang before and after it). */
export function twirlJoints(s: number, pose: Joints, data: GameData): Joints {
  return blendJoints(restJoints(data), pose, poseWeight(s, data));
}

/**
 * Part way (`w`, 0 to 1) from one set of joints to another, each angle on its own: exactly `from`
 * at 0 and `to` at 1.
 */
export function blendJoints(from: Joints, to: Joints, w: number): Joints {
  if (w <= 0) return from;
  if (w >= 1) return { arms: to.arms, legs: to.legs };
  const limb = (a: Limb, b: Limb): Limb => ({
    out: a.out + (b.out - a.out) * w,
    forward: a.forward + (b.forward - a.forward) * w,
    twist: a.twist + (b.twist - a.twist) * w,
    bend: a.bend + (b.bend - a.bend) * w,
  });
  return {
    arms: { left: limb(from.arms.left, to.arms.left), right: limb(from.arms.right, to.arms.right) },
    legs: { left: limb(from.legs.left, to.legs.left), right: limb(from.legs.right, to.legs.right) },
  };
}

/** Smoothstep, clamped to 0 to 1: eases in and out. */
function smooth(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}
