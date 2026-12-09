import type { GameData } from '../data';
import { earned } from './levels';
import type { GameState } from './state';

/**
 * Inside the stable (Brandon, Dec 8: "Yes to all"): she walks to the barn's door and goes in, a
 * fixed view of the stalls and the big mirror. Her unicorns come in with her: one stands at the
 * mirror, the others in the stalls. At the mirror she puts on any horn and sparkle the one there
 * has earned. A big door button takes her back out. Not saved: a game always starts on the ranch.
 */
export interface StableState {
  /** Which of her unicorns is at the mirror (its index). */
  who: number;
  /** Whether she's up at the mirror (its buttons out), or looking round the room. */
  mirror: boolean;
}

/** Something to put on at the mirror: a horn it's earned, or its sparkles or shimmer on or off. */
export type MirrorChoice =
  | { kind: 'horn'; horn: string }
  | { kind: 'sparkles'; on: boolean }
  | { kind: 'shimmer'; on: boolean };

/** She goes into the stable (she's at its door), the first of her unicorns at the mirror. */
export function enterStable(state: GameState): GameState {
  return { ...state, stable: { who: 0, mirror: false } };
}

/** A tap on the mirror: she goes up to it. */
export function touchMirror(state: GameState): GameState {
  const stable = state.stable;
  return stable && !stable.mirror ? { ...state, stable: { ...stable, mirror: true } } : state;
}

/**
 * A tap on one of her unicorns (in its stall, or its tab) while she's in the stable: it comes to
 * the mirror, and the one there goes to its stall.
 */
export function chooseAtMirror(state: GameState, index: number): GameState {
  const stable = state.stable;
  if (!stable || stable.who === index || !state.unicorns[index]) return state;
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
 * stable to its door on the ranch.
 */
export function stepOut(state: GameState): GameState {
  const stable = state.stable;
  if (!stable) return state;
  if (stable.mirror) return { ...state, stable: { ...stable, mirror: false } };
  return { ...state, stable: null };
}

/** Out of the stable altogether (she's off to do something else). */
export function stopStable(state: GameState): GameState {
  return state.stable ? { ...state, stable: null } : state;
}
