import type { GameData } from '../data';
import { isFull, isThirsty, type GameState } from './state';

/**
 * How a unicorn feels, for its card: full of love (she's stroked it plenty), thirsty (it needs
 * water), or just happy. Full of love wins: it's the thing she did.
 */
export type Mood = 'full' | 'thirsty' | 'happy';

export function mood(state: GameState, index: number, data: GameData): Mood {
  const unicorn = state.unicorns[index];
  if (!unicorn) return 'happy';
  if (isFull(state, index)) return 'full';
  if (isThirsty(unicorn, data)) return 'thirsty';
  return 'happy';
}

/**
 * What a unicorn's thought bubble shows: the need it most wants met, as a picture (water when it's
 * thirsty), or nothing. Not while it's drinking (it's being met); but waiting by a dry trough, yes,
 * that's when it most wants her to know. (Zzz when tired, and Lara when it wants attention, come
 * with those needs.)
 */
export type Thought = 'water';

export function thought(state: GameState, index: number, data: GameData): Thought | null {
  const unicorn = state.unicorns[index];
  if (!unicorn || (unicorn.drinking && state.trough > 0)) return null;
  return isThirsty(unicorn, data) ? 'water' : null;
}

/**
 * Whether a thought bubble shows, `sinceS` after its need began: for `showS`, then gone for
 * `hideS`, and round again, so it reminds without nagging.
 */
export function thoughtShowing(sinceS: number, data: GameData): boolean {
  const { showS, hideS } = data.scene.thought;
  return sinceS >= 0 && sinceS % (showS + hideS) < showS;
}

/**
 * How it's doing for each need, as bars that are full when all's well (0 to 1): water (the
 * opposite of thirst), and love (the hearts it's given toward being full of love; full while it
 * is); and whether it's thirsty (the card shows the water bar red, its drop pulsing).
 */
export function needs(
  state: GameState,
  index: number,
  data: GameData,
): { water: number; love: number; thirsty: boolean } {
  const unicorn = state.unicorns[index];
  if (!unicorn) return { water: 1, love: 1, thirsty: false };
  const love = isFull(state, index) ? 1 : unicorn.given / data.care.pet.fill;
  return { water: 1 - unicorn.thirst, love, thirsty: isThirsty(unicorn, data) };
}
