import type { GameData } from '../data';

/** What the hero is wearing (names in the wardrobe). */
export interface HeroState {
  hair: string;
  shirt: string;
}

/** One unicorn on the ranch. */
export interface UnicornState {
  /** Its horn (a name in the wardrobe's horns). */
  horn: string;
}

/** The whole game state: plain data, no rendering, so it's easy to test, save and replay. */
export interface GameState {
  /** Time played (s). */
  elapsedS: number;
  hero: HeroState;
  unicorns: UnicornState[];
}

/** A fresh game: the hero in her starting clothes, and her first unicorn. */
export function newGame(data: GameData): GameState {
  return {
    elapsedS: 0,
    hero: { hair: data.hero.hair, shirt: data.hero.shirt },
    unicorns: [{ horn: data.unicorn.startHorn }],
  };
}

/** Advances the rules by one frame. The step is clamped so a long hitch can't jump the game. */
export function step(state: GameState, dtS: number, data: GameData): GameState {
  const dt = Math.min(Math.max(dtS, 0), data.timing.maxStepS);
  return { ...state, elapsedS: state.elapsedS + dt };
}

/** A change of clothes: any of her hair and shirt, and the first unicorn's horn. */
export interface Outfit {
  hair?: string | undefined;
  shirt?: string | undefined;
  horn?: string | undefined;
}

/**
 * Puts on an outfit, keeping anything it doesn't name. A name that isn't in the wardrobe is left
 * out (and listed in `unknown`), so a stale link or save can't put on something that doesn't exist.
 */
export function dress(
  state: GameState,
  outfit: Outfit,
  data: GameData,
): { state: GameState; unknown: string[] } {
  const unknown: string[] = [];
  const pick = (table: Record<string, unknown>, name: string | undefined, worn: string): string => {
    if (name === undefined) return worn;
    if (name in table) return name;
    unknown.push(name);
    return worn;
  };
  const { wardrobe } = data;
  const hero: HeroState = {
    hair: pick(wardrobe.hair, outfit.hair, state.hero.hair),
    shirt: pick(wardrobe.shirts, outfit.shirt, state.hero.shirt),
  };
  const unicorns = state.unicorns.map((unicorn, index) =>
    index === 0 ? { ...unicorn, horn: pick(wardrobe.horns, outfit.horn, unicorn.horn) } : unicorn,
  );
  return { state: { ...state, hero, unicorns }, unknown };
}
