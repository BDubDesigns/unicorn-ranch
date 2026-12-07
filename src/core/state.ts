import type { GameData, SpotName } from '../data';
import { Rng } from './rng';
import { goToGround, goToSpot, goToWalker, walkStep, type Point, type Walker } from './walk';

/** The hero: what she's wearing (names in the wardrobe), and where she's walking. */
export interface HeroState extends Walker {
  hair: string;
  shirt: string;
}

/** One unicorn on the ranch. */
export interface UnicornState extends Walker {
  /** Its horn (a name in the wardrobe's horns). */
  horn: string;
  /** How much longer (s) it rests before wandering on. */
  restS: number;
}

/** The whole game state: plain data, no rendering, so it's easy to test, save and replay. */
export interface GameState {
  /** Time played (s). */
  elapsedS: number;
  hero: HeroState;
  unicorns: UnicornState[];
  /** The seeded random numbers' state: every random choice comes from here, so runs replay. */
  rng: number;
}

/** A fresh game: the hero in her starting clothes, and her first unicorn, both in the yard. */
export function newGame(data: GameData): GameState {
  const { hero, unicorn } = data.ranch;
  return {
    elapsedS: 0,
    hero: {
      hair: data.hero.hair,
      shirt: data.hero.shirt,
      at: [hero.position[0], hero.position[2]],
      heading: hero.yaw,
      goal: null,
      stuckS: 0,
      slide: 0,
    },
    unicorns: [
      {
        horn: data.unicorn.startHorn,
        at: [unicorn.position[0], unicorn.position[2]],
        heading: unicorn.yaw,
        goal: null,
        stuckS: 0,
        slide: 0,
        restS: data.walk.unicorn.rest[0],
      },
    ],
    rng: new Rng(data.walk.seed).state,
  };
}

/** Advances the rules by one frame. The step is clamped so a long hitch can't jump the game. */
export function step(state: GameState, dtS: number, data: GameData): GameState {
  const dt = Math.min(Math.max(dtS, 0), data.timing.maxStepS);
  const { walk } = data;
  const rng = new Rng(state.rng);
  const hero = {
    ...state.hero,
    ...walkStep(state.hero, walk.hero.speed, walk.hero.radius, dt, data),
  };
  const unicorns = state.unicorns.map((unicorn) => wander(unicorn, dt, rng, data));
  return { elapsedS: state.elapsedS + dt, hero, unicorns, rng: rng.state };
}

/**
 * A unicorn's own wandering: rest a while, then walk to another of its favourite points (never the
 * one it's at), rest there, and so on. Every choice is seeded.
 */
function wander(unicorn: UnicornState, dt: number, rng: Rng, data: GameData): UnicornState {
  const { walk } = data;
  if (unicorn.goal) {
    const moved = walkStep(unicorn, walk.unicorn.speed, walk.unicorn.radius, dt, data);
    const arrived = moved.goal === null;
    const restS = arrived ? rng.range(walk.unicorn.rest[0], walk.unicorn.rest[1]) : unicorn.restS;
    return { ...unicorn, ...moved, restS };
  }
  const restS = unicorn.restS - dt;
  if (restS > 0) return { ...unicorn, restS };
  const here = unicorn.at;
  const choices = walk.wander.filter((p) => Math.hypot(p[0] - here[0], p[1] - here[1]) > 1);
  const at = rng.pick(choices.length > 0 ? choices : walk.wander);
  return { ...unicorn, restS: 0, goal: { at, spot: null, face: null } };
}

/** Lara heads for a spot (a tap on it). */
export function sendToSpot(state: GameState, spot: SpotName, data: GameData): GameState {
  return { ...state, hero: { ...state.hero, goal: goToSpot(spot, data), stuckS: 0, slide: 0 } };
}

/** Lara heads for a patch of grass (a tap on the ground). */
export function sendToGround(state: GameState, at: Point, data: GameData): GameState {
  const goal = goToGround(at, data.walk.hero.radius, data);
  return { ...state, hero: { ...state.hero, goal, stuckS: 0, slide: 0 } };
}

/** Lara heads for a unicorn (a tap on it), to stand beside it facing it. */
export function sendToUnicorn(state: GameState, index: number, data: GameData): GameState {
  const unicorn = state.unicorns[index];
  if (!unicorn) return state;
  const gap = data.walk.unicorn.radius + data.walk.hero.radius + 0.2;
  const goal = goToWalker(unicorn, state.hero.at, gap);
  return { ...state, hero: { ...state.hero, goal, stuckS: 0, slide: 0 } };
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
    ...state.hero,
    hair: pick(wardrobe.hair, outfit.hair, state.hero.hair),
    shirt: pick(wardrobe.shirts, outfit.shirt, state.hero.shirt),
  };
  const unicorns = state.unicorns.map((unicorn, index) =>
    index === 0 ? { ...unicorn, horn: pick(wardrobe.horns, outfit.horn, unicorn.horn) } : unicorn,
  );
  return { state: { ...state, hero, unicorns }, unknown };
}
