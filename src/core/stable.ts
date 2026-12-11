import { looksOf } from './wedding';
import type { GameData } from '../data';
import { everyone, stallOf, swapDone, type Swap } from './barn';
import { earned } from './levels';
import type { GameState, UnicornState } from './state';
import {
  doorOpen,
  doorSoundsBetween,
  outS,
  passagePlace,
  stepPassage,
  type DoorSound,
  type Passage,
} from './door';

/**
 * Inside the stable (Brandon, Dec 8: "Yes to all"): she walks to the barn's doors and goes in, a
 * fixed view of the stalls and the big mirror. The first of her unicorns out comes in with her and
 * stands at the mirror; the ones resting are in their stalls (queue 10, see barn.ts). At the mirror
 * she puts on any horn and sparkle the one there has earned; a tab brings another one out there,
 * and a tap on one resting brings it forward out of its stall, to the mirror (🪞) or outside (☀️).
 * A big door button takes her back out. Not saved: a game always starts on the ranch.
 *
 * Going in and out (Brandon, Dec 9): at the doors they swing in, she steps into the dark doorway,
 * and then she's inside (the view fades through). Out, she steps back out of the doorway and the
 * doors swing shut behind her; only then is she out of the stable. The way through is the door
 * every building shares (door.ts).
 */
export interface StableState extends Passage {
  /** Which of her unicorns is at the mirror (a name in the herd), or null: nobody. */
  who: string | null;
  /** Whether she's up at the mirror (its buttons out), or looking round the room. */
  mirror: boolean;
  /** The resting one she tapped, stepped forward out of its stall with 🪞 and ☀️, or null. */
  forward: string | null;
  /** A swap playing (one trotting outside, one walking in to rest), or null. */
  swap: Swap | null;
  // And going in (the doors opening, then her step in), inside, or going out (her step out, the
  // doors shutting): its `way`, and how long (s) since she began going that way (0 inside).
}

/** Something to put on at the mirror: a horn it's earned, or its sparkles or shimmer on or off. */
export type MirrorChoice =
  | { kind: 'horn'; horn: string }
  | { kind: 'sparkles'; on: boolean }
  | { kind: 'shimmer'; on: boolean };

/** She's at the stable's doors: they swing open and she goes in, her first unicorn at the mirror. */
export function enterStable(state: GameState): GameState {
  return { ...state, stable: { ...cameIn(state), way: 'in', s: 0 } };
}

/** Straight inside the stable, the doors already behind her (for tests, and a quick way in). */
export function insideStable(state: GameState): GameState {
  return { ...state, stable: { ...cameIn(state), way: 'inside', s: 0 } };
}

/** Coming in: the first of hers out at the mirror, nobody stepped forward, no swap. */
function cameIn(state: GameState): Pick<StableState, 'who' | 'mirror' | 'forward' | 'swap'> {
  return { who: state.unicorns[0]?.look ?? null, mirror: false, forward: null, swap: null };
}

/** The unicorn at the mirror (out, or one from its stall), if any. */
export function atMirror(state: GameState): UnicornState | undefined {
  const who = state.stable?.who;
  return who === null || who === undefined
    ? undefined
    : everyone(state).find((u) => u.look === who);
}

/** Whether she's inside the stable now (not on her way in or out). */
export function isInside(state: GameState): boolean {
  return state.stable?.way === 'inside';
}

/** A tap on the mirror: she goes up to it (with somebody at it). */
export function touchMirror(state: GameState): GameState {
  const stable = state.stable;
  return stable && stable.way === 'inside' && !stable.mirror && !stable.swap && atMirror(state)
    ? { ...state, stable: { ...stable, mirror: true, forward: null } }
    : state;
}

/**
 * A tap on one of her unicorns out (its tab) while she's in the stable: it comes to the mirror,
 * and the one there goes back out (or, resting, back to its stall).
 */
export function chooseAtMirror(state: GameState, index: number): GameState {
  const stable = state.stable;
  const look = state.unicorns[index]?.look;
  if (!stable || stable.way !== 'inside' || stable.swap || !look || stable.who === look) {
    return state;
  }
  return { ...state, stable: { ...stable, who: look, forward: null } };
}

/**
 * A tap on a unicorn resting in its stall: it steps forward, out in front of it, with 🪞 and ☀️;
 * a tap on the one stepped forward steps it back in. (Not while a swap plays, or the card's up.)
 */
export function stepForward(state: GameState, look: string): GameState {
  const stable = state.stable;
  if (!stable || stable.way !== 'inside' || stable.swap || state.resting) return state;
  if (stallOf(state, look) < 0 || stable.who === look) return state;
  const forward = stable.forward === look ? null : look;
  return { ...state, stable: { ...stable, forward, mirror: false } };
}

/**
 * 🪞 for the one stepped forward: it goes to the mirror (the one there goes back out, or to its
 * stall), and she goes up to it.
 */
export function forwardToMirror(state: GameState): GameState {
  const stable = state.stable;
  const look = stable?.forward;
  if (!stable || !look || stable.swap) return state;
  return { ...state, stable: { ...stable, who: look, forward: null, mirror: true } };
}

/**
 * At the mirror, the unicorn there puts on a horn or switches its sparkles or shimmer, if it's
 * earned it (anything else does nothing).
 */
export function wearAtMirror(state: GameState, choice: MirrorChoice, data: GameData): GameState {
  const unicorn = state.stable?.mirror ? atMirror(state) : undefined;
  if (!unicorn) return state;
  const has = earned(unicorn, data, looksOf(state, unicorn.look, data));
  if (choice.kind === 'horn' && !has.horns.includes(choice.horn)) return state;
  if (choice.kind !== 'horn' && !has[choice.kind]) return state;
  const worn =
    choice.kind === 'horn'
      ? { ...unicorn, horn: choice.horn }
      : { ...unicorn, [choice.kind]: choice.on };
  const wear = (u: UnicornState): UnicornState => (u.look === unicorn.look ? worn : u);
  return { ...state, unicorns: state.unicorns.map(wear), barn: state.barn.map(wear) };
}

/**
 * The door button: from the mirror, back to looking round the room; from the room, out of the
 * stable (she steps out, and the doors shut behind her).
 */
export function stepOut(state: GameState): GameState {
  const stable = state.stable;
  if (!stable || stable.way !== 'inside' || state.resting) return state;
  if (stable.mirror) return { ...state, stable: { ...stable, mirror: false } };
  return { ...state, stable: { ...stable, forward: null, swap: null, way: 'out', s: 0 } };
}

/** Out of the stable altogether (she's off to do something else). */
export function stopStable(state: GameState): GameState {
  return state.stable ? { ...state, stable: null } : state;
}

/**
 * How far open the barn's doors are (0 shut, 1 swung all the way in): opening as she goes in,
 * open while she's inside and stepping out, shutting behind her (see door.ts).
 */
export function doorsOpen(state: GameState, data: GameData): number {
  return doorOpen(state.stable, data.stable.door);
}

/**
 * Moves going in or out of the stable on by `dt`: the doors swing (see `doorsOpen`) and she
 * steps in or out of the doorway, facing the way she's going. In, once she's in the doorway she's
 * inside; out, once the doors have shut she's out of the stable.
 */
export function stepStable(state: GameState, dt: number, data: GameData): GameState {
  const stable = state.stable;
  if (!stable) return state;
  if (stable.way === 'inside') {
    // A swap plays on, till both are through.
    const swap = stable.swap;
    if (!swap) return state;
    const on = { ...swap, s: swap.s + dt };
    return { ...state, stable: { ...stable, swap: swapDone(on, data) ? null : on } };
  }
  const { door } = data.stable;
  const passage = stepPassage(stable, dt, door);
  const place = passagePlace(passage ?? { way: 'out', s: outS(door) }, 'stable', door, data);
  const hero = { ...state.hero, ...place, goal: null };
  return { ...state, hero, stable: passage ? { ...stable, ...passage } : null };
}

/** The sounds the barn's doors make from one state to the next (as they start to open or shut, and as they meet). */
export function doorSounds(before: GameState, after: GameState, data: GameData): DoorSound[] {
  return doorSoundsBetween(doorsOpen(before, data), doorsOpen(after, data));
}
