import type { GameData } from '../data';
import { isMessy } from './brush';
import { isFull, isHungry, isLonely, isThirsty, wants, type GameState, type Need } from './state';

/**
 * How a unicorn feels, for its card: full of love (she's stroked it plenty), thirsty, hungry,
 * lonely or messy (it needs water, hay, her or the brush; whichever is most urgent), or just happy.
 * Full of love wins: it's the thing she did.
 */
export type Mood = 'full' | 'thirsty' | 'hungry' | 'lonely' | 'messy' | 'happy';

const feeling: Record<Need, Mood> = {
  water: 'thirsty',
  hay: 'hungry',
  attention: 'lonely',
  brush: 'messy',
};

export function mood(state: GameState, index: number, data: GameData): Mood {
  const unicorn = state.unicorns[index];
  if (!unicorn) return 'happy';
  if (isFull(state, index)) return 'full';
  const first = wants(unicorn, data)[0];
  return first ? feeling[first] : 'happy';
}

/**
 * What a unicorn's thought bubble can show: each need it wants met, as a picture (water when it's
 * thirsty, hay when it's hungry, Lara, as she looks now, when it wants her attention, and the brush
 * when it's messy), and for
 * a wild one at the fence the treat it loves best (an apple of its favourite's colour, a carrot),
 * so she knows what to bring. (Zzz when tired comes with that need.)
 */
export type Thought = Need | 'treat';

/**
 * The needs its thought bubble takes turns showing, most urgent first. Not one it's meeting right
 * now (drinking with water in the trough, eating with hay in the manger, being cared for by her,
 * the brush in her hand while she's with it):
 * but waiting by an empty one, yes, that's when it most wants her to know. So while it drinks, the
 * bubble shows the hay it wants next.
 */
export function thoughts(state: GameState, index: number, data: GameData): Thought[] {
  const unicorn = state.unicorns[index];
  if (!unicorn) return [];
  return wants(unicorn, data).filter(
    (need) =>
      !(need === 'water' && unicorn.drinking && state.trough > 0) &&
      !(need === 'hay' && unicorn.eating && state.manger > 0) &&
      !(need === 'attention' && state.caring === index) &&
      !(need === 'brush' && state.caring === index && state.held.kind === 'brush'),
  );
}

/**
 * What the wild one at the fence thinks of (Brandon's Dec 8 playtest: she shows what she wants):
 * its favourite treat, while it waits to be befriended (not once it's hopping over, nor while it's
 * being introduced).
 */
export function wildThoughts(state: GameState): Thought[] {
  return state.wild && state.wild.hopS === null && !state.intro ? ['treat'] : [];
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
 * opposite of thirst), food (the opposite of hunger), love (the opposite of loneliness: it fills
 * as she strokes it, and is full once it's full of love) and shine (the opposite of its tangles: it
 * fills as she brushes it); and whether it's thirsty, hungry, lonely or messy (the card shows that
 * bar red, its picture pulsing).
 */
export function needs(
  state: GameState,
  index: number,
  data: GameData,
): {
  water: number;
  food: number;
  love: number;
  shine: number;
  thirsty: boolean;
  hungry: boolean;
  lonely: boolean;
  messy: boolean;
} {
  const unicorn = state.unicorns[index];
  if (!unicorn) {
    return {
      water: 1,
      food: 1,
      love: 1,
      shine: 1,
      thirsty: false,
      hungry: false,
      lonely: false,
      messy: false,
    };
  }
  return {
    water: 1 - unicorn.thirst,
    food: 1 - unicorn.hunger,
    love: 1 - unicorn.loneliness,
    shine: 1 - unicorn.tangles,
    thirsty: isThirsty(unicorn, data),
    hungry: isHungry(unicorn, data),
    lonely: isLonely(unicorn, data),
    messy: isMessy(unicorn, data),
  };
}
