import { stallX, type GameData } from '../data';
import { wayRoundManger } from './hay';
import { stopUnicorn, type GameState, type UnicornState } from './state';
import { inS, passagePlace } from './door';
import { headingTo, spotPoint, standPoint, type Goal, type Point } from './walk';

/**
 * Who's out on the ranch (queue 10). Brandon, Dec 8: "I think 2 is the max on screen at once. The
 * rest of the earned unicorns go in a stable building. She can always go in and swap them out."
 * So at most `rest.out` grown unicorns are out (`state.unicorns`), plus at most one foal with its
 * parent; the rest rest in the barn (`state.barn`), a stall each, in stall order. Nothing in the
 * barn ticks: a resting unicorn's needs wait till it's out again (Dec 9).
 *
 * When more would be out, the "who goes to rest?" card asks which of the grown ones out goes in
 * (Dec 9 and 10), and nobody goes without her choosing: a new friend arriving (a wild one joining,
 * Cotton Candy, a parent coming out for a wedding: anything that puts a unicorn out), or one she
 * sends outside from the barn (☀️). The card is one piece, `restCard`, opened by the rules
 * themselves (`askWhoRests`) whenever there are too many out, so whatever brings one out needn't.
 */
export interface RestCard {
  /**
   * Who's coming out (a name in the herd): a new friend already out on the ranch, or one in the
   * barn she's sending outside. The card asks which of the others goes in for a rest.
   */
  coming: string;
}

/**
 * The foal that goes in and out with a unicorn (Dec 10: "A foal goes in and out with its parent"),
 * by who it is, or null: the foal (not grown up) that's with it, following at its heel (queue 24).
 * Going in for a rest or out again (`intoBarn`, `outOfBarn`), its foal goes too (unless its other
 * parent's out: it stays out with that one), and a foal never counts toward `rest.out` (`isFoal`).
 */
export function foalOf(state: GameState, look: string): string | null {
  return state.foals.find((f) => !f.grown && f.follows === look)?.look ?? null;
}

/** Whether a unicorn is a foal (not grown up yet). */
export function isFoal(state: GameState, look: string): boolean {
  return state.foals.some((f) => f.look === look && !f.grown);
}

/** Every one of her unicorns, out and resting. */
export function everyone(state: GameState): UnicornState[] {
  return [...state.unicorns, ...state.barn];
}

/** Whether she has this unicorn already (out, or resting in the barn). */
export function hasUnicorn(state: GameState, look: string): boolean {
  return everyone(state).some((u) => u.look === look);
}

/**
 * Whether there's room in her herd for one more: `rest.out` out, and a stall each for the rest
 * (`stable.stalls.most`).
 */
export function roomInHerd(state: GameState, data: GameData): boolean {
  const grown = everyone(state).filter((u) => !isFoal(state, u.look)).length;
  return grown < data.rest.out + data.stable.stalls.most;
}

/** The grown unicorns out on the ranch and staying out (not on their way in for a rest). */
export function grownOut(state: GameState): UnicornState[] {
  return state.unicorns.filter((u) => u.look !== state.toBarn && !isFoal(state, u.look));
}

/** The unicorns resting in a stall each (the grown ones in the barn: a foal shares its parent's). */
export function inStalls(state: GameState): UnicornState[] {
  return state.barn.filter((u) => !isFoal(state, u.look));
}

/**
 * How many stalls the barn has now (Dec 10: "stalls are added as she gets unicorns"): one for
 * each resting, never fewer than `stalls.least` (empty ones waiting), at most `stalls.most`.
 */
export function stallsBuilt(state: GameState, data: GameData): number {
  const { least, most } = data.stable.stalls;
  return Math.min(most, Math.max(least, inStalls(state).length));
}

/** Which stall a resting unicorn is in (its index along the row), or -1. */
export function stallOf(state: GameState, look: string): number {
  return inStalls(state).findIndex((u) => u.look === look);
}

/** Where a stall's unicorn stands in the room (x, z, in the room's frame), in it or stepped forward. */
export function stallSpot(index: number, forward: boolean, data: GameData): Point {
  const { stalls, spots } = data.stable;
  return [stallX(stalls, index), spots.stall.z + (forward ? spots.forward : 0)];
}

/**
 * The grown ones out she chooses between on the card: all but the one coming out (and any already
 * on its way in). Empty with no card up.
 */
export function restChoices(state: GameState): UnicornState[] {
  const card = state.resting;
  if (!card) return [];
  return grownOut(state).filter((u) => u.look !== card.coming);
}

/**
 * Too many out (a new friend's come, with two out already): the card comes up, asking which of
 * the others goes in (the one coming out is the one that came last). It waits till she's on the
 * ranch with nothing else over the game (an introduction, a level-up, the naming card, class, a
 * building), so it never cuts in on one of those; and a wild one that's just become hers lands
 * first, Dad saying so (`rest.welcomeS`), before the card asks.
 */
export function askWhoRests(state: GameState, data: GameData): GameState {
  if (state.resting) return state;
  const out = grownOut(state);
  const coming = out[out.length - 1];
  if (out.length <= data.rest.out || !coming) return state;
  const busy =
    state.intro !== null ||
    state.levelUp !== null ||
    state.naming !== null ||
    state.lesson !== null ||
    state.stable !== null ||
    state.home !== null ||
    state.wedding !== null ||
    state.grownUp !== null ||
    (state.landedS !== null && state.elapsedS - state.landedS < data.rest.welcomeS);
  return busy ? state : { ...state, resting: { coming: coming.look } };
}

/**
 * She taps one on the card. A new friend's arrival: the one she chose walks off to the barn for a
 * rest (see `walkToBarn`). Sending one outside from the barn: they swap at once (the one she
 * chose takes the other's stall, the other's out on the ranch by the barn's doors), and in the
 * barn the one going in walks to its stall as the other trots out of the door (`stable.swap`).
 * Anyone not on the card: nothing happens.
 */
export function chooseRest(state: GameState, look: string, data: GameData): GameState {
  const card = state.resting;
  if (!card || !restChoices(state).some((u) => u.look === look)) return state;
  if (stallOf(state, card.coming) < 0) {
    const index = state.unicorns.findIndex((u) => u.look === look);
    const going = state.unicorns[index];
    if (!going) return state;
    const walking = {
      ...stopUnicorn(going, data),
      goal: toBarnGoal(going.at, data),
      pace: data.rest.pace,
    };
    return {
      ...dropFromCare(state, index),
      unicorns: state.unicorns.map((u, i) => (i === index ? walking : u)),
      toBarn: look,
      resting: null,
    };
  }
  return swap({ ...state, resting: null }, card.coming, look, data);
}

/** The ✗ on the card: only sending one outside from the barn can be called off (not an arrival). */
export function closeRestCard(state: GameState): GameState {
  const card = state.resting;
  if (!card || stallOf(state, card.coming) < 0) return state;
  return { ...state, resting: null };
}

/**
 * ☀️ for the one stepped forward in the barn: it's going outside. With room out there it trots
 * straight out; with two out already, the card asks which of them comes in for a rest instead.
 */
export function sendOutside(state: GameState, data: GameData): GameState {
  const stable = state.stable;
  const look = stable?.forward;
  if (!stable || stable.way !== 'inside' || !look || stable.swap || state.resting) return state;
  if (grownOut(state).length >= data.rest.out) return { ...state, resting: { coming: look } };
  return swap(state, look, null, data);
}

/**
 * Two swap places (in the barn): `coming` out of its stall onto the ranch, by the barn's doors,
 * and `going` (if any) from the ranch into that stall, where it rests. Their foals go with them.
 * In the barn the swap plays (`stable.swap`), and whoever was at the mirror and went in is no
 * longer there.
 */
function swap(state: GameState, coming: string, going: string | null, data: GameData): GameState {
  const stable = state.stable;
  const comer = state.barn.find((u) => u.look === coming);
  const index = going === null ? -1 : state.unicorns.findIndex((u) => u.look === going);
  const goer = state.unicorns[index];
  if (!comer || (going !== null && !goer)) return state;
  const outside = besideBarn(data);
  const out: UnicornState = {
    ...stopUnicorn(comer, data),
    at: outside,
    heading: headingTo(standPoint('stable', data), outside),
  };
  const kept = goer ? dropFromCare(state, index) : state;
  const unicorns = [...kept.unicorns.filter((u) => u.look !== going), out];
  // The one going in takes the stall the other came out of.
  const barn = state.barn.map((u) =>
    u.look === coming && goer ? { ...stopUnicorn(goer, data), goal: null } : u,
  );
  const next = {
    ...kept,
    unicorns,
    barn: goer ? barn : barn.filter((u) => u.look !== coming),
  };
  const moved = withFoals(withFoals(next, coming, 'out', data), going, 'in', data);
  if (!stable) return moved;
  const from = going !== null && stable.who === going ? 'mirror' : 'door';
  return {
    ...moved,
    stable: {
      ...stable,
      forward: null,
      who: stable.who === going ? null : stable.who,
      swap: { out: coming, in: going, from, s: 0, stall: stallOf(state, coming) },
    },
  };
}

/**
 * A unicorn's foal (if it has one) goes along with it: into the barn, or out of it beside it.
 * Going in, if its other parent's out on the ranch, the foal stays out with that one instead.
 */
function withFoals(
  state: GameState,
  parent: string | null,
  way: 'in' | 'out',
  data: GameData,
): GameState {
  const foal = parent === null ? null : foalOf(state, parent);
  if (foal === null) return state;
  if (way === 'in') {
    const record = state.foals.find((f) => f.look === foal);
    const other = record?.parents.find((p) => p !== parent);
    const out = state.unicorns.some((u) => u.look === other && u.look !== state.toBarn);
    if (record && other !== undefined && out) {
      const foals = state.foals.map((f) => (f === record ? { ...f, follows: other, way: [] } : f));
      return { ...state, foals };
    }
    const index = state.unicorns.findIndex((u) => u.look === foal);
    const it = state.unicorns[index];
    if (!it) return state;
    return intoBarn(state, index, data);
  }
  const it = state.barn.find((u) => u.look === foal);
  // One foal out at a time (queue 26): with another out, it waits in the barn.
  const another = state.unicorns.some((u) => u.look !== foal && isFoal(state, u.look));
  if (!it || another) return state;
  const at = besideBarn(data);
  return {
    ...state,
    barn: state.barn.filter((u) => u.look !== foal),
    unicorns: [...state.unicorns, { ...stopUnicorn(it, data), at }],
    foals: state.foals.map((f) => (f.look === foal ? { ...f, way: [] } : f)),
  };
}

/** Where one coming out of the barn stands on the ranch: beside its doors, facing away. */
export function besideBarn(data: GameData): Point {
  const [x, z] = data.rest.outside;
  return spotPoint(data.ranch.spots.stable, x, data.ranch.spots.stable.size[2] / 2 + z);
}

/** The walk to the barn's doors, from `from`, for one going in for a rest. */
function toBarnGoal(from: Point, data: GameData): Goal {
  const at = standPoint('stable', data);
  const via = wayRoundManger(from, at, data);
  return { at, spot: 'stable', face: data.ranch.spots.stable.at, pet: null, via };
}

/**
 * A moment for the one walking to the barn for a rest: it keeps on to the barn's doors (set off
 * again if anything stopped it, or a save was loaded mid-way). There (Brandon, Dec 10), the doors
 * swing open for it, it steps into the doorway, and it's in, to the next stall along; then the
 * doors swing shut behind it. The same doors, timings and sounds as hers (`stable.door`): already
 * open for her, they just stay open (see `walkerDoorOpen`).
 */
export function walkToBarn(state: GameState, dt: number, data: GameData): GameState {
  const look = state.toBarn;
  const door = data.stable.door;
  const index = look === null ? -1 : state.unicorns.findIndex((u) => u.look === look);
  const walker = state.unicorns[index];
  if (state.barnDoorS !== null) {
    // At the doors: they swing open, it steps in (and is in), they swing shut behind it.
    const s = state.barnDoorS + dt;
    const shut = s >= inS(door) + door.swingS;
    const next = { ...state, barnDoorS: shut ? null : s };
    if (!walker) return next;
    if (s >= inS(door)) return { ...intoBarn(next, index, data), toBarn: null };
    const place = passagePlace({ way: 'in', s }, 'stable', door, data);
    const stepping = { ...walker, ...place, goal: null, stuckS: 0, slide: 0 };
    return { ...next, unicorns: next.unicorns.map((u, i) => (i === index ? stepping : u)) };
  }
  if (look === null) return state;
  if (!walker) return { ...state, toBarn: null };
  const outside = standPoint('stable', data);
  const there =
    Math.hypot(walker.at[0] - outside[0], walker.at[1] - outside[1]) <= data.walk.arrive * 4;
  if (there) {
    const waiting = {
      ...walker,
      goal: null,
      heading: headingTo(outside, data.ranch.spots.stable.at),
    };
    return {
      ...state,
      barnDoorS: 0,
      unicorns: state.unicorns.map((u, i) => (i === index ? waiting : u)),
    };
  }
  if (walker.goal) return state;
  const walking = { ...walker, goal: toBarnGoal(walker.at, data), pace: data.rest.pace };
  return { ...state, unicorns: state.unicorns.map((u, i) => (i === index ? walking : u)) };
}

/**
 * How far open the barn's doors are for one walking in to rest (0 shut, 1 swung all the way in):
 * opening as it gets there, open while it steps in, shutting behind it. 0 with nobody going in.
 * (Hers, going in or out herself, is `doorOpen`; the doors are as open as the more open of the two.)
 */
export function walkerDoorOpen(state: GameState, data: GameData): number {
  const s = state.barnDoorS;
  if (s === null) return 0;
  const door = data.stable.door;
  const t = (from: number): number => Math.min(1, Math.max(0, (s - from) / door.swingS));
  const smooth = (x: number): number => x * x * (3 - 2 * x);
  return s < inS(door) ? smooth(t(0)) : 1 - smooth(t(inS(door)));
}

/** Whether the barn's doors are swinging shut behind one that's gone in to rest. */
export function walkerDoorShutting(state: GameState, data: GameData): boolean {
  return state.barnDoorS !== null && state.barnDoorS >= inS(data.stable.door);
}

/** One of hers (its index out on the ranch) goes into the barn, to the next stall, its foal with it. */
export function intoBarn(state: GameState, index: number, data: GameData): GameState {
  const unicorn = state.unicorns[index];
  if (!unicorn) return state;
  const kept = dropFromCare(state, index);
  const next = {
    ...kept,
    unicorns: kept.unicorns.filter((_, i) => i !== index),
    barn: [...kept.barn, { ...stopUnicorn(unicorn, data), goal: null }],
  };
  return withFoals(next, unicorn.look, 'in', data);
}

/**
 * Before one of her unicorns out on the ranch (its index) leaves them: nothing goes on pointing
 * at it by its place among them, and those after it move up one (she's no longer caring for it or
 * walking to it; its level-up and its naming card, if any, are over).
 */
function dropFromCare(state: GameState, index: number): GameState {
  const shift = (i: number): number => (i > index ? i - 1 : i);
  const goal = state.hero.goal;
  const pet = goal?.pet ?? null;
  return {
    ...state,
    caring: state.caring === null || state.caring === index ? null : shift(state.caring),
    levelUp:
      state.levelUp && state.levelUp.index !== index
        ? { ...state.levelUp, index: shift(state.levelUp.index) }
        : null,
    naming:
      state.naming && state.naming.index !== index
        ? { ...state.naming, index: shift(state.naming.index) }
        : null,
    hero: {
      ...state.hero,
      goal: goal && pet !== null ? (pet === index ? null : { ...goal, pet: shift(pet) }) : goal,
    },
  };
}

/** The swap playing in the barn: who's coming out and going in, and how far through it is. */
export interface Swap {
  /** The one going outside (a name in the herd). */
  out: string;
  /** The one coming in to rest, or null (room outside: nobody needed to). */
  in: string | null;
  /** Where the one coming in walks from: the mirror, if it was at it, or in at the door. */
  from: 'mirror' | 'door';
  /** The stall they swap (its index along the row). */
  stall: number;
  /** How long it's been playing (s). */
  s: number;
}

/** A place in the room for drawing (x, z in the room's frame) and the way it faces. */
export interface RoomPlace {
  at: Point;
  heading: number;
  /** How fast it's going (m/s, 0 standing), for its legs. */
  speed: number;
}

/** How long each half of a swap takes (s): the one trotting out, and the one walking in. */
export function swapLengths(swap: Swap, data: GameData): { out: number; in: number } {
  const { out, in: inward } = swapPaths(swap, data);
  const walk = data.walk.unicorn.speed;
  return {
    out: pathLength(out) / (walk * data.rest.trot),
    in: swap.in === null ? 0 : pathLength(inward) / walk,
  };
}

/** Whether a swap has played all the way through. */
export function swapDone(swap: Swap, data: GameData): boolean {
  const lengths = swapLengths(swap, data);
  return swap.s >= Math.max(lengths.out, lengths.in);
}

/**
 * Where the two in a swap are now (in the room's frame): the one going out trotting from in front
 * of its stall to the door (null once it's through), the one coming in walking from the mirror (or
 * the door) to in front of the stall and into it.
 */
export function swapPlaces(
  swap: Swap,
  data: GameData,
): { out: RoomPlace | null; in: RoomPlace | null } {
  const paths = swapPaths(swap, data);
  const lengths = swapLengths(swap, data);
  const walk = data.walk.unicorn.speed;
  const trot = walk * data.rest.trot;
  const coming = along(paths.in, Math.min(swap.s, lengths.in) * walk);
  const going = along(paths.out, swap.s * trot);
  return {
    out: swap.s >= lengths.out ? null : { ...going, speed: trot },
    in: swap.in === null ? null : { ...coming, speed: swap.s < lengths.in ? walk : 0 },
  };
}

/** The ways the two in a swap go (points in the room's frame, in order). */
function swapPaths(swap: Swap, data: GameData): { out: Point[]; in: Point[] } {
  const { spots } = data.stable;
  const front = stallSpot(swap.stall, true, data);
  const inside = stallSpot(swap.stall, false, data);
  const door: Point = [spots.door[0], spots.door[1]];
  // Out into the middle of the room, then away out of the door.
  const aisle: Point = [front[0] * 0.5 + door[0] * 0.5, front[1] + spots.forward];
  const start: Point = swap.from === 'mirror' ? spots.mirror.at : door;
  return { out: [front, aisle, door], in: [start, front, inside] };
}

function pathLength(path: readonly Point[]): number {
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    if (a && b) length += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return length;
}

/** The place `distance` m along a path, facing along it (standing at its end, facing as it came). */
function along(path: readonly Point[], distance: number): RoomPlace {
  let left = distance;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    if (!a || !b) continue;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const heading = headingTo(a, b);
    if (left <= length || i === path.length - 1) {
      const t = length > 0 ? Math.min(1, left / length) : 1;
      return { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], heading, speed: 0 };
    }
    left -= length;
  }
  const end = path[path.length - 1] ?? [0, 0];
  return { at: end, heading: 0, speed: 0 };
}
