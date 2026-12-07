import type { GameData, SpotName } from '../data';
import { comeOut, freeSpot, neckOf, type Pose } from './care';
import { Rng } from './rng';
import {
  goToGround,
  goToSpot,
  goToWalker,
  headingTo,
  walkStep,
  type Point,
  type Walker,
} from './walk';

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
  /** The hearts it's been given by being cared for. */
  hearts: number;
  /** When (s of play) it last gave a heart, for the petting cooldown. */
  heartAtS: number; /** How many times its usual pace it's walking at (more when it steps out to meet her). */
  pace: number;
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
        hearts: 0,
        heartAtS: -1e6,
        pace: 1,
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
  const going = state.hero.goal;
  const hero = {
    ...state.hero,
    ...walkStep(state.hero, walk.hero.speed, walk.hero.radius, dt, data),
  };
  // A unicorn she's coming to pet waits for her (or finishes stepping out to meet her).
  const unicorns = state.unicorns.map((unicorn, index) =>
    going?.pet === index ? meet(unicorn, dt, data) : wander(unicorn, dt, rng, data),
  );
  const next = { elapsedS: state.elapsedS + dt, hero, unicorns, rng: rng.state };
  if (going && going.pet !== null && !hero.goal) {
    // There before the unicorn (still stepping out to meet her): she waits for it.
    if (unicorns[going.pet]?.goal) return { ...next, hero: { ...hero, goal: going } };
    // Arriving at the unicorn she came to pet, she pets it.
    return pet(next, going.pet, data);
  }
  return next;
}

/** A unicorn she's on her way to pet: it stays put, or finishes walking out to meet her. */
function meet(unicorn: UnicornState, dt: number, data: GameData): UnicornState {
  if (!unicorn.goal) return { ...unicorn, restS: Math.max(unicorn.restS, 1) };
  const speed = data.walk.unicorn.speed * unicorn.pace;
  const moved = walkStep(unicorn, speed, data.walk.unicorn.radius, dt, data);
  return { ...unicorn, ...moved, pace: moved.goal ? unicorn.pace : 1 };
}

/** A unicorn stopping where it is. */
function stop(unicorn: UnicornState): UnicornState {
  return {
    ...unicorn,
    goal: null,
    restS: Math.max(unicorn.restS, 1),
    slide: 0,
    stuckS: 0,
    pace: 1,
  };
}

/** Where a unicorn will be once it's done walking (where it's going, facing the way it went). */
function poseAfter(unicorn: UnicornState): Pose {
  if (!unicorn.goal) return unicorn;
  return { at: unicorn.goal.at, heading: headingTo(unicorn.at, unicorn.goal.at) };
}

/**
 * Lara pets a unicorn beside her: she faces its neck, it stays put a while (it's enjoying it), and
 * it gives hearts, no more often than the cooldown allows. It doesn't turn: the view turns its neck
 * and head to her.
 */
export function pet(state: GameState, index: number, data: GameData): GameState {
  const unicorn = state.unicorns[index];
  if (!unicorn) return state;
  // Beside it: no farther than a pet spot, give or take.
  const { side, forward, near } = data.care.spots;
  const [x, z] = state.hero.at;
  const reach = Math.hypot(side, forward) + near * 2;
  if (Math.hypot(unicorn.at[0] - x, unicorn.at[1] - z) > reach) return state;
  const { pet: care } = data.care;
  const due = state.elapsedS - unicorn.heartAtS >= care.cooldownS;
  const petted: UnicornState = {
    ...stop(unicorn),
    restS: Math.max(unicorn.restS, care.restS),
    hearts: unicorn.hearts + (due ? care.hearts : 0),
    heartAtS: due ? state.elapsedS : unicorn.heartAtS,
  };
  const hero = {
    ...state.hero,
    goal: null,
    heading: headingTo(state.hero.at, neckOf(unicorn, data)),
  };
  const unicorns = state.unicorns.map((u, i) => (i === index ? petted : u));
  return { ...state, hero, unicorns };
}

/**
 * A touch on a unicorn (a tap, or a rub across it). It stops. If she's at one of its pet spots, she
 * pets it; otherwise she walks to a free spot at its shoulder (the camera's side, if both are free)
 * to pet it there. If
 * neither side is free, it steps out into the open to meet her, with a happy toss of its head, and
 * she goes to its side there.
 */
export function touchUnicorn(state: GameState, index: number, data: GameData): GameState {
  const was = state.unicorns[index];
  if (!was) return state;
  // Still stepping out to meet her: let it finish.
  const unicorn = was.pace > 1 && was.goal ? was : stop(was);
  const pose = poseAfter(unicorn);
  const withUnicorn = (u: UnicornState): GameState => ({
    ...state,
    unicorns: state.unicorns.map((other, i) => (i === index ? u : other)),
  });
  const send = (s: GameState, spot: Point, at: Pose): GameState => ({
    ...s,
    hero: {
      ...s.hero,
      goal: { at: spot, spot: null, face: neckOf(at, data), pet: index },
      stuckS: 0,
      slide: 0,
    },
  });
  const spot = freeSpot(pose, data);
  if (spot) {
    const here = withUnicorn(unicorn);
    const there = Math.hypot(spot[0] - state.hero.at[0], spot[1] - state.hero.at[1]);
    if (there <= data.care.spots.near && !unicorn.goal) return pet(here, index, data);
    return send(here, spot, pose);
  }
  const out = comeOut(unicorn, state.hero.at, data);
  if (!out) return sendToUnicorn(withUnicorn(unicorn), index, data);
  const coming: UnicornState = {
    ...unicorn,
    goal: { at: out.at, spot: null, face: null, pet: null },
    pace: data.care.come.pace,
  };
  const meetAt = freeSpot(out, data) ?? out.at;
  return send(withUnicorn(coming), meetAt, out);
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
  return { ...unicorn, restS: 0, goal: { at, spot: null, face: null, pet: null } };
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

/**
 * Lara heads for a unicorn, to stand beside it facing it and pet it: the fallback when neither of
 * its pet spots is free and it can't step out (it's nearly never needed).
 */
export function sendToUnicorn(state: GameState, index: number, data: GameData): GameState {
  const unicorn = state.unicorns[index];
  if (!unicorn) return state;
  const gap = data.walk.unicorn.radius + data.walk.hero.radius + 0.2;
  const goal = goToWalker(unicorn, state.hero.at, gap, index);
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
