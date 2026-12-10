import type { GameData } from '../data';
import { hasUnicorn, roomInHerd } from './barn';
import { newUnicorn } from './herd';
import type { GameState } from './state';
import { bareHand, loves, treatHearts } from './treats';
import { areaAt, headingTo, type Point } from './walk';

/**
 * A wild unicorn at the fence (Brandon, Dec 7 and 8): it comes the first time she picks apples and
 * waits in the field by its rail, facing the yard. She feeds it by hand over the rail, in the care
 * view: its favourite apple brings it a step closer; any other it sniffs and turns its head from
 * (the apple stays in her hand). With its `befriend`th favourite it hops the fence and joins her
 * unicorns. How many it's eaten is saved, so it can take several visits.
 */
export interface WildState {
  /** Who it is (a name in the herd). */
  look: string;
  /** How many of its favourite apples it's eaten. */
  fed: number;
  /** The hearts her apples have given it (it brings them along when it joins). */
  hearts: number;
  /** Where it's standing, and which way it faces (it walks a step closer after each apple). */
  at: Point;
  heading: number;
  /**
   * How far through its hop over the fence (s), or null before it's befriended: below 0 it's still
   * standing, about to hop (`hop.waitS` from its last apple).
   */
  hopS: number | null;
}

/** A point in the frame of the field's yard-side rail where the wild one waits (m: x along it, z out toward the yard). */
export function railPoint(x: number, z: number, data: GameData): Point {
  const { field } = data.ranch.spots;
  return [field.at[0] + data.wild.fence.along + x, field.at[1] - field.size[1] / 2 - z];
}

/** Which way the wild one faces at the fence: across the rail, toward the yard. */
export function wildFacing(data: GameData): number {
  return headingTo(railPoint(0, 0, data), railPoint(0, 1, data));
}

/** Where it waits having eaten this many of its favourite apples: a step closer to the rail each. */
export function wildStand(fed: number, data: GameData): Point {
  const { back } = data.wild.fence;
  const most = back.length - 1;
  return railPoint(0, -(back[Math.min(Math.max(fed, 0), most)] ?? 0), data);
}

/** Where Lara stands to feed it: on the yard side of the rail, a little to its side. */
export function fenceSpot(data: GameData): Point {
  const { stand } = data.wild.fence;
  return railPoint(stand.along, stand.out, data);
}

/** Where it lands in the yard, hopping the fence. */
export function landing(data: GameData): Point {
  const [x, z] = data.wild.hop.land;
  return railPoint(x, z, data);
}

/**
 * Whether a wild unicorn would come to the fence now: none there, room in her herd for one more
 * (two out already is fine: joining, the card asks who rests in the barn), not one of hers already.
 */
export function canCome(state: GameState, data: GameData): boolean {
  return state.wild === null && roomInHerd(state, data) && !hasUnicorn(state, data.wild.look);
}

/**
 * Its introduction as it arrives: who's being introduced, and how far through it is (s). Not
 * saved: a game loaded mid-way just has it at the fence.
 */
export interface Intro {
  look: string;
  s: number;
}

/**
 * The first time she picks apples (in the orchard), a wild unicorn is due at the fence (if one
 * would come: see `canCome`): it arrives, introduced, the next time she's on the ranch.
 */
export function callToFence(state: GameState, data: GameData): GameState {
  if (state.wildDue !== null || !canCome(state, data)) return state;
  return { ...state, wildDue: data.wild.look };
}

/**
 * Whether the wild one that's due arrives now: she's on the ranch (not crossing to or from it) and
 * not up close at anything, so its introduction plays where it is, and nothing's interrupted.
 */
export function arrivesNow(state: GameState, data: GameData): boolean {
  const busy =
    state.caring !== null ||
    state.befriending ||
    state.watering ||
    state.hosing ||
    state.haying ||
    state.picking ||
    state.stable !== null ||
    state.home !== null;
  const home = areaAt(state.hero.at, data) === 'ranch' && state.hero.goal?.cross !== true;
  return state.wildDue !== null && home && !busy;
}

/**
 * The wild one that's due arrives at the fence, introduced: she stops where she is to watch, and
 * for `intro.seconds` taps do nothing.
 */
export function arrive(state: GameState, data: GameData): GameState {
  const came = comeToFence({ ...state, wildDue: null }, data);
  if (!came.wild) return came;
  const hero = { ...came.hero, goal: null, stuckS: 0, slide: 0 };
  return { ...came, hero, intro: { look: came.wild.look, s: 0 } };
}

/** A moment of the introduction; once it's over, she's free again. */
export function stepIntro(state: GameState, dt: number, data: GameData): GameState {
  const intro = state.intro;
  if (!intro) return state;
  const s = intro.s + dt;
  return { ...state, intro: s >= data.wild.intro.seconds ? null : { ...intro, s } };
}

/** A wild unicorn arrives at the fence (if one would: see `canCome`), waiting with none eaten. */
export function comeToFence(state: GameState, data: GameData): GameState {
  if (!canCome(state, data)) return state;
  const wild: WildState = {
    look: data.wild.look,
    fed: 0,
    hearts: 0,
    at: wildStand(0, data),
    heading: wildFacing(data),
    hopS: null,
  };
  return { ...state, wild };
}

/**
 * She feeds the apple in her hand to the wild one, over the rail. Its favourite: it eats it (one
 * fewer in her basket), it gives hearts as any apple does, and it's a step nearer befriended; with
 * the last one it's about to hop the fence (`hop.waitS` from now). Any other it declines (a sniff
 * and a turn of its head, as her own do when they've just had a treat): the apple stays in her
 * hand, not used up. Unlike her own, it takes its favourite one after another. Nothing in her
 * hand, or not at the fence: nothing changes.
 */
export function feedWild(state: GameState, data: GameData): GameState {
  const wild = state.wild;
  if (!state.befriending || !wild || wild.hopS !== null || state.held.kind !== 'apple') {
    return state;
  }
  const { apple } = state.held;
  const have = state.basket[apple] ?? 0;
  if (have <= 0) return { ...state, held: bareHand };
  // Not one at a time here (Brandon: three reds in a row still befriend her).
  if (!loves(wild.look, apple, data)) return state;
  const fed = wild.fed + 1;
  return {
    ...state,
    held: bareHand,
    basket: { ...state.basket, [apple]: have - 1 },
    wild: {
      ...wild,
      fed,
      hearts: wild.hearts + treatHearts(wild.look, apple, data),
      hopS: fed >= data.wild.befriend ? -data.wild.hop.waitS : null,
    },
  };
}

/**
 * Where the wild one is drawn: standing where it is (about to hop, too), or partway through its
 * hop, from where it last stood to where it lands, `lift` m off the ground (an arc, highest
 * halfway), and `t` of the way through it (null standing).
 */
export function wildPose(
  wild: WildState,
  data: GameData,
): { at: Point; heading: number; lift: number; t: number | null } {
  if (wild.hopS === null || wild.hopS < 0) {
    return { at: wild.at, heading: wild.heading, lift: 0, t: null };
  }
  const { seconds, height } = data.wild.hop;
  const t = Math.min(1, wild.hopS / seconds);
  const from = wildStand(data.wild.befriend - 1, data);
  const to = landing(data);
  return {
    at: [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t],
    heading: headingTo(from, to),
    lift: 4 * height * t * (1 - t),
    t,
  };
}

/**
 * A moment at the fence: the wild one walks its step closer after an apple (at its usual pace),
 * or, befriended, waits to hop and flies on through its hop. Just before it hops she's back on the
 * ranch to watch (if she was up close at the fence); landing, it joins her unicorns.
 */
export function stepWild(state: GameState, dt: number, data: GameData): GameState {
  const wild = state.wild;
  if (!wild) return state;
  if (wild.hopS !== null) {
    const hopS = wild.hopS + dt;
    if (hopS >= data.wild.hop.seconds) return join(state, data);
    const watch = state.befriending && hopS >= -data.wild.hop.watchS;
    const away = watch ? { befriending: false, held: bareHand } : {};
    return { ...state, ...away, wild: { ...wild, hopS } };
  }
  const to = wildStand(wild.fed, data);
  const dx = to[0] - wild.at[0];
  const dz = to[1] - wild.at[1];
  const left = Math.hypot(dx, dz);
  if (left < 1e-6) return state;
  const stride = Math.min(left, data.walk.unicorn.speed * dt);
  const at: Point = [wild.at[0] + (dx / left) * stride, wild.at[1] + (dz / left) * stride];
  return { ...state, wild: { ...wild, at } };
}

/**
 * The wild one joins her unicorns, standing where it lands (facing the way it hopped), with the
 * hearts her apples gave it, and as one of hers it's just had a treat (its last apple, at the
 * fence: `treats.cooldownS` from then); she's back on the ranch if she was at the fence. With two
 * out already, the "who goes to rest?" card follows (see barn.ts).
 */
export function join(state: GameState, data: GameData): GameState {
  const wild = state.wild;
  if (!wild) return state;
  const at = landing(data);
  const heading = headingTo(wildStand(data.wild.befriend - 1, data), at);
  // How long ago its last apple was (none to go by, loading a save: now).
  const since = wild.hopS === null ? 0 : wild.hopS + data.wild.hop.waitS;
  const friend = {
    ...newUnicorn(wild.look, at, heading, data.wild.start, data),
    hearts: wild.hearts,
    treatUntilS: state.elapsedS - since + data.treats.cooldownS,
  };
  const away = state.befriending ? { befriending: false, held: bareHand } : {};
  return { ...state, ...away, wild: null, unicorns: [...state.unicorns, friend] };
}
