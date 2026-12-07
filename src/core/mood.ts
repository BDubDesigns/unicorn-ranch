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
 * How it's doing for each need, as bars that are full when all's well (0 to 1): water (the
 * opposite of thirst), and love (the hearts it's given toward being full of love; full while it
 * is).
 */
export function needs(
  state: GameState,
  index: number,
  data: GameData,
): { water: number; love: number } {
  const unicorn = state.unicorns[index];
  if (!unicorn) return { water: 1, love: 1 };
  const love = isFull(state, index) ? 1 : unicorn.given / data.care.pet.fill;
  return { water: 1 - unicorn.thirst, love };
}
