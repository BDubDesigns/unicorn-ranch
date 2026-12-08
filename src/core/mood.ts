import type { GameData } from '../data';
import { isFull, isHungry, isThirsty, wants, type GameState } from './state';

/**
 * How a unicorn feels, for its card: full of love (she's stroked it plenty), thirsty or hungry (it
 * needs water or hay; whichever is more urgent), or just happy. Full of love wins: it's the thing
 * she did.
 */
export type Mood = 'full' | 'thirsty' | 'hungry' | 'happy';

export function mood(state: GameState, index: number, data: GameData): Mood {
  const unicorn = state.unicorns[index];
  if (!unicorn) return 'happy';
  if (isFull(state, index)) return 'full';
  const first = wants(unicorn, data)[0];
  if (first === 'water') return 'thirsty';
  if (first === 'hay') return 'hungry';
  return 'happy';
}

/**
 * What a unicorn's thought bubble can show: each need it wants met, as a picture (water when it's
 * thirsty, hay when it's hungry). (Zzz when tired, and Lara when it wants attention, come with
 * those needs.)
 */
export type Thought = 'water' | 'hay';

/**
 * The needs its thought bubble takes turns showing, most urgent first. Not one it's meeting right
 * now (drinking with water in the trough, eating with hay in the manger): but waiting by an empty
 * one, yes, that's when it most wants her to know. So while it drinks, the bubble shows the hay it
 * wants next.
 */
export function thoughts(state: GameState, index: number, data: GameData): Thought[] {
  const unicorn = state.unicorns[index];
  if (!unicorn) return [];
  return wants(unicorn, data).filter(
    (need) =>
      !(need === 'water' && unicorn.drinking && state.trough > 0) &&
      !(need === 'hay' && unicorn.eating && state.manger > 0),
  );
}

/**
 * Whether a thought bubble shows, `sinceS` after its needs began: for `showS`, then gone for
 * `hideS`, and round again, so it reminds without nagging.
 */
export function thoughtShowing(sinceS: number, data: GameData): boolean {
  const { showS, hideS } = data.scene.thought;
  return sinceS >= 0 && sinceS % (showS + hideS) < showS;
}

/**
 * What the bubble shows `sinceS` after its needs began, if anything: one picture each time it
 * appears, taking turns through `list` (most urgent first), one need per picture so it reads at a
 * glance on a phone.
 */
export function thoughtAt(
  list: readonly Thought[],
  sinceS: number,
  data: GameData,
): Thought | null {
  if (list.length === 0 || !thoughtShowing(sinceS, data)) return null;
  const { showS, hideS } = data.scene.thought;
  const round = Math.floor(sinceS / (showS + hideS));
  return list[round % list.length] ?? null;
}

/**
 * How it's doing for each need, as bars that are full when all's well (0 to 1): water (the
 * opposite of thirst), food (the opposite of hunger) and love (the hearts it's given toward being
 * full of love; full while it is); and whether it's thirsty or hungry (the card shows that bar
 * red, its picture pulsing).
 */
export function needs(
  state: GameState,
  index: number,
  data: GameData,
): { water: number; food: number; love: number; thirsty: boolean; hungry: boolean } {
  const unicorn = state.unicorns[index];
  if (!unicorn) return { water: 1, food: 1, love: 1, thirsty: false, hungry: false };
  const love = isFull(state, index) ? 1 : unicorn.given / data.care.pet.fill;
  return {
    water: 1 - unicorn.thirst,
    food: 1 - unicorn.hunger,
    love,
    thirsty: isThirsty(unicorn, data),
    hungry: isHungry(unicorn, data),
  };
}
