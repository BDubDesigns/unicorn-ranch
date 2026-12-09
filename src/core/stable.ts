import type { GameData } from '../data';
import { earned } from './levels';
import type { GameState } from './state';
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
 * fixed view of the stalls and the big mirror. Her unicorns come in with her: one stands at the
 * mirror, the others in the stalls. At the mirror she puts on any horn and sparkle the one there
 * has earned. A big door button takes her back out. Not saved: a game always starts on the ranch.
 *
 * Going in and out (Brandon, Dec 9): at the doors they swing in, she steps into the dark doorway,
 * and then she's inside (the view fades through). Out, she steps back out of the doorway and the
 * doors swing shut behind her; only then is she out of the stable. The way through is the door
 * every building shares (door.ts).
 */
export interface StableState extends Passage {
  /** Which of her unicorns is at the mirror (its index). */
  who: number;
  /** Whether she's up at the mirror (its buttons out), or looking round the room. */
  mirror: boolean;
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
  if (!stable || stable.way === 'inside') return state;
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
