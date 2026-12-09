import type { GameData, NameChoice } from '../data';
import type { GameState, UnicornState } from './state';

/**
 * Naming a unicorn (Brandon, Dec 9): one of hers with no name, in the herd or given, is hers to
 * name (her first, at the start; foals later). Its card comes up (`openNaming`, after her first
 * tap), she taps names (`pickName`: the last one tapped is chosen), and ✓ keeps it (`keepName`),
 * for good: the card never comes up for it again. Plain rules: the card is drawn by
 * src/view/namingCard.ts, and Dad says each name (src/audio/voice.ts).
 */
export interface Naming {
  /** The unicorn she's naming (its index in her unicorns). */
  index: number;
  /** The name she tapped last (an id in `naming.names`), or null before she's tapped one. */
  picked: string | null;
}

/** A name in the list, by its id. */
export function nameChoice(id: string | null, data: GameData): NameChoice | undefined {
  return id === null ? undefined : data.naming.names.find((choice) => choice.id === id);
}

/** What a unicorn's called: the name she gave it, or its name in the herd ('' while it has none). */
export function nameOf(unicorn: UnicornState, data: GameData): string {
  return nameChoice(unicorn.name, data)?.name ?? data.herd[unicorn.look]?.name ?? '';
}

/** The first of her unicorns that's hers to name (no name given, none in the herd), or null. */
export function unnamed(state: GameState, data: GameData): number | null {
  const index = state.unicorns.findIndex(
    (unicorn) => unicorn.name === null && data.herd[unicorn.look]?.name === undefined,
  );
  return index < 0 ? null : index;
}

/** The naming card comes up, if one of her unicorns is hers to name and it isn't up already. */
export function openNaming(state: GameState, data: GameData): GameState {
  if (state.naming) return state;
  const index = unnamed(state, data);
  return index === null ? state : { ...state, naming: { index, picked: null } };
}

/** She taps a name on the card: it's the one chosen now (a name not in the list does nothing). */
export function pickName(state: GameState, id: string, data: GameData): GameState {
  const naming = state.naming;
  if (!naming || !nameChoice(id, data) || naming.picked === id) return state;
  return { ...state, naming: { ...naming, picked: id } };
}

/** Whether ✓ can keep a name yet (she's tapped one). */
export function canKeep(state: GameState): boolean {
  return state.naming?.picked != null;
}

/** ✓: the unicorn's named the last name she tapped, and the card goes. Nothing before she's tapped one. */
export function keepName(state: GameState): GameState {
  const naming = state.naming;
  if (!naming || naming.picked === null) return state;
  const { index, picked } = naming;
  return {
    ...state,
    naming: null,
    unicorns: state.unicorns.map((u, i) => (i === index ? { ...u, name: picked } : u)),
  };
}

/**
 * Names every one of her unicorns that's hers to name, straight away, with no card (`id`, or the
 * list's first name if that's not in it): for tests and screenshots (?named).
 */
export function nameAll(state: GameState, id: string | null, data: GameData): GameState {
  const name = nameChoice(id, data)?.id ?? data.naming.names[0]?.id ?? null;
  if (name === null) return state;
  const unicorns = state.unicorns.map((u) =>
    u.name === null && data.herd[u.look]?.name === undefined ? { ...u, name } : u,
  );
  return { ...state, unicorns, naming: null };
}
