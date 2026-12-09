import type { GameData } from '../data';
import { earned } from './levels';
import type { GameState } from './state';
import { headingTo, spotPoint, standPoint, type Point } from './walk';

/**
 * Inside the stable (Brandon, Dec 8: "Yes to all"): she walks to the barn's doors and goes in, a
 * fixed view of the stalls and the big mirror. Her unicorns come in with her: one stands at the
 * mirror, the others in the stalls. At the mirror she puts on any horn and sparkle the one there
 * has earned. A big door button takes her back out. Not saved: a game always starts on the ranch.
 *
 * Going in and out (Brandon, Dec 9): at the doors they swing in, she steps into the dark doorway,
 * and then she's inside (the view fades through). Out, she steps back out of the doorway and the
 * doors swing shut behind her; only then is she out of the stable.
 */
export interface StableState {
  /** Which of her unicorns is at the mirror (its index). */
  who: number;
  /** Whether she's up at the mirror (its buttons out), or looking round the room. */
  mirror: boolean;
  /** Going in (the doors opening, then her step in), inside, or going out (her step out, the doors shutting). */
  way: 'in' | 'inside' | 'out';
  /** How long (s) since she began going that way (0 inside). */
  s: number;
}

/** Something to put on at the mirror: a horn it's earned, or its sparkles or shimmer on or off. */
export type MirrorChoice =
  | { kind: 'horn'; horn: string }
  | { kind: 'sparkles'; on: boolean }
  | { kind: 'shimmer'; on: boolean };

/** She's at the stable's doors: they swing open and she goes in, her first unicorn at the mirror. */
export function enterStable(state: GameState): GameState {
  return { ...state, stable: { who: 0, mirror: false, way: 'in', s: 0 } };
}

/** Straight inside the stable, the doors already behind her (for tests, and a quick way in). */
export function insideStable(state: GameState): GameState {
  return { ...state, stable: { who: 0, mirror: false, way: 'inside', s: 0 } };
}

/** Whether she's inside the stable now (not on her way in or out). */
export function isInside(state: GameState): boolean {
  return state.stable?.way === 'inside';
}

/** A tap on the mirror: she goes up to it. */
export function touchMirror(state: GameState): GameState {
  const stable = state.stable;
  return stable && stable.way === 'inside' && !stable.mirror
    ? { ...state, stable: { ...stable, mirror: true } }
    : state;
}

/**
 * A tap on one of her unicorns (in its stall, or its tab) while she's in the stable: it comes to
 * the mirror, and the one there goes to its stall.
 */
export function chooseAtMirror(state: GameState, index: number): GameState {
  const stable = state.stable;
  if (!stable || stable.way !== 'inside' || stable.who === index || !state.unicorns[index]) {
    return state;
  }
  return { ...state, stable: { ...stable, who: index } };
}

/**
 * At the mirror, the unicorn there puts on a horn or switches its sparkles or shimmer, if it's
 * earned it (anything else does nothing).
 */
export function wearAtMirror(state: GameState, choice: MirrorChoice, data: GameData): GameState {
  const stable = state.stable;
  const unicorn = stable?.mirror ? state.unicorns[stable.who] : undefined;
  if (!stable || !unicorn) return state;
  const has = earned(unicorn, data);
  if (choice.kind === 'horn' && !has.horns.includes(choice.horn)) return state;
  if (choice.kind !== 'horn' && !has[choice.kind]) return state;
  const worn =
    choice.kind === 'horn'
      ? { ...unicorn, horn: choice.horn }
      : { ...unicorn, [choice.kind]: choice.on };
  return { ...state, unicorns: state.unicorns.map((u, i) => (i === stable.who ? worn : u)) };
}

/**
 * The door button: from the mirror, back to looking round the room; from the room, out of the
 * stable (she steps out, and the doors shut behind her).
 */
export function stepOut(state: GameState): GameState {
  const stable = state.stable;
  if (!stable || stable.way !== 'inside') return state;
  if (stable.mirror) return { ...state, stable: { ...stable, mirror: false } };
  return { ...state, stable: { ...stable, way: 'out', s: 0 } };
}

/** Out of the stable altogether (she's off to do something else). */
export function stopStable(state: GameState): GameState {
  return state.stable ? { ...state, stable: null } : state;
}

/** When, going out, she starts her step out: from the fade's darkest, as the ranch comes back. */
function outStepAtS(data: GameData): number {
  return data.stable.fadeS;
}

/** How long going out takes in all: the fade's first half, her step out, then the doors shutting. */
function outS(data: GameData): number {
  const { stepS, swingS } = data.stable.door;
  return outStepAtS(data) + stepS + swingS;
}

/** A share of the way through `lengthS` at `s` (0 to 1). */
function through(s: number, lengthS: number): number {
  return Math.min(1, Math.max(0, s / lengthS));
}

/**
 * How far open the barn's doors are (0 shut, 1 swung all the way in): opening as she goes in,
 * open while she's inside and stepping out, shutting behind her.
 */
export function doorsOpen(state: GameState, data: GameData): number {
  const stable = state.stable;
  if (!stable) return 0;
  const { swingS, stepS } = data.stable.door;
  if (stable.way === 'in') return through(stable.s, swingS);
  if (stable.way === 'inside') return 1;
  return 1 - through(stable.s - outStepAtS(data) - stepS, swingS);
}

/** Where she stands in the doorway, `stepM` in from the doors' stand point. */
function doorway(data: GameData): Point {
  const spot = data.ranch.spots.stable;
  const [, , depth] = spot.size;
  return spotPoint(spot, 0, depth / 2 + data.walk.standGap - data.stable.door.stepM);
}

/** Smooth in and out (0 to 1). */
function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * Moves going in or out of the stable on by `dt`: the doors swing (see `doorsOpen`) and she
 * steps in or out of the doorway, facing the way she's going. In, once she's in the doorway she's
 * inside; out, once the doors have shut she's out of the stable.
 */
export function stepStable(state: GameState, dt: number, data: GameData): GameState {
  const stable = state.stable;
  if (!stable || stable.way === 'inside') return state;
  const s = stable.s + dt;
  const { swingS, stepS } = data.stable.door;
  const outside = standPoint('stable', data);
  const inside = doorway(data);
  // How far into the doorway she is (0 at the doors, 1 all the way in).
  const into =
    stable.way === 'in'
      ? ease(through(s - swingS, stepS))
      : 1 - ease(through(s - outStepAtS(data), stepS));
  const at: Point = [
    outside[0] + (inside[0] - outside[0]) * into,
    outside[1] + (inside[1] - outside[1]) * into,
  ];
  const heading = stable.way === 'in' ? headingTo(outside, inside) : headingTo(inside, outside);
  const hero = { ...state.hero, at, heading, goal: null };
  if (stable.way === 'in' && s >= swingS + stepS) {
    return { ...state, hero, stable: { ...stable, way: 'inside', s: 0 } };
  }
  if (stable.way === 'out' && s >= outS(data)) return { ...state, hero, stable: null };
  return { ...state, hero, stable: { ...stable, s } };
}

/** A sound the barn's doors make: a creak as they open, a softer one as they shut, and a bump. */
export type DoorSound = 'open' | 'shut' | 'bump';

/** The sounds the barn's doors make from one state to the next (as they start to open or shut, and as they meet). */
export function doorSounds(before: GameState, after: GameState, data: GameData): DoorSound[] {
  const was = doorsOpen(before, data);
  const now = doorsOpen(after, data);
  const sounds: DoorSound[] = [];
  if (was === 0 && now > 0) sounds.push('open');
  if (was === 1 && now < 1) sounds.push('shut');
  if (was > 0 && now === 0) sounds.push('bump');
  return sounds;
}
