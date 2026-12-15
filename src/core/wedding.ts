import type { GameData } from '../data';
import { everyone, isFoal } from './barn';
import { newUnicorn } from './herd';
import { mixFoal, type Looks } from './mixing';
import { takePhoto } from './photos';
import { Rng } from './rng';
import type { GameState, UnicornState } from './state';
import { bodyOf, clearWay, inFrame, sideOf } from './care';
import {
  headingTo,
  obstacles,
  onGround,
  pushOut,
  spotPoint,
  tripVia,
  walkStep,
  type Obstacle,
  type Point,
} from './walk';

/**
 * Weddings make foals (queue 24; Brandon, Dec 9: "any 2 adult unis can make a uni foal … she
 * chooses by marrying them"). Any two of her grown unicorns can marry (no level gate); each marries
 * once, forever; a couple has one foal; family (a parent and its foal, brothers and sisters) can't,
 * and the game shows why. She taps the arch in the orchard and picks two from big portraits; they
 * come down the lane and face each other at the arch; John Owliver, on his stump under it, begins
 * (with his joke: `wedding.joke`); they come cheek to cheek, and she places a garland over both
 * their necks; petals, "You may now… nuzzle!", and they rub necks; hearts swirl, a pop, and their
 * foal stands between them, mixed from them
 * (`mixFoal`). Then the reveal card and the naming card, the family photo (Brandon, Dec 11: they
 * line up under the arch, a flash, and the photo slides off to her house: photos.ts), and the three
 * of them go home up the lane.
 *
 * Married couples are kept as each foal's parents: one foal per couple, and it comes at the
 * wedding, so a unicorn is married exactly when it's some foal's parent.
 */

/** One of her foals: who it is, its own looks, its parents, the one it's with, whether it's grown. */
export interface FoalState {
  /** Its name among her unicorns (it isn't in the herd: its looks are its own). */
  look: string;
  looks: Looks;
  /** Its parents (names among her unicorns): the couple whose wedding brought it. */
  parents: [string, string];
  /** The parent it's with, following at its heel (and going into the barn with, to rest). */
  follows: string;
  /** Grown up (queue 26): a unicorn like any other, no longer following. */
  grown: boolean;
  /** How long it's been out with her since it was born (s of play): it grows with this. */
  ageS: number;
  /** How long (s) till it trots over to its other parent (with both out). Never saved. */
  switchS: number;
  /** How far through the hop she's tapped it into (s), or null. Never saved. */
  reactS: number | null;
  /** The way its parent's gone since it last caught up, to follow (points, oldest first). Never saved. */
  way: Point[];
  /**
   * The side of its parent it crossed to for a wall ahead on the other (1 its left, -1 its right),
   * and how much longer (s) it keeps to it (see `followParent`), or null. Never saved.
   */
  keep: Keep;
}

/** A foal keeping to one side of its parent for a wall ahead (see `FoalState.keep`). */
export type Keep = { side: 1 | -1; s: number } | null;

/**
 * A foal's record, new: born to `parents`, with the first (just born, not grown; or grown, for a
 * try-out link's grown-up family), and `switchS` till it first trots to the other.
 */
export function newFoal(
  look: string,
  looks: Looks,
  parents: [string, string],
  switchS: number,
  data: GameData,
  grown = false,
): FoalState {
  const ageS = grown ? data.foals.growth.grownS : 0;
  return {
    look,
    looks,
    parents,
    follows: parents[0],
    grown,
    way: [],
    keep: null,
    ageS,
    switchS,
    reactS: null,
  };
}

/** Why two can't marry: one is the other's parent, or they're brothers or sisters. */
export type Kin = 'parent' | 'sibling';

/** Where the wedding's got to (see `stepWedding`). */
export type WeddingPhase =
  | 'pick'
  | 'family'
  | 'walk'
  | 'vows'
  | 'garland'
  | 'nuzzle'
  | 'hearts'
  | 'reveal'
  | 'naming'
  | 'snap';

/** A wedding, from the arch's picker to the family photo. Never saved. */
export interface Wedding {
  phase: WeddingPhase;
  /**
   * Picking, the one she's picked (or none); family, the two she picked; from then on, the couple.
   */
  picked: string[];
  /** Why the two she picked can't marry, while the owl explains. */
  kin: Kin | null;
  /** How long (s) it's been in this phase. */
  s: number;
  /** Their foal, once it's come. */
  foal: string | null;
  /**
   * Picking, one she tapped who's married already, with its partner's picture beside it while the
   * owl says so (`card.marriedS`): who, and for how long (s). Null otherwise.
   */
  married: { look: string; s: number } | null;
}

/** A unicorn's looks: its own, if it's a foal of hers, or its traits in the herd. */
export function looksOf(state: GameState, look: string, data: GameData): Looks | undefined {
  return state.foals.find((f) => f.look === look)?.looks ?? data.herd[look];
}

/** A foal's record, by who it is. */
export function foalNamed(state: GameState, look: string): FoalState | undefined {
  return state.foals.find((f) => f.look === look);
}

/** Whether a unicorn's married: it's some foal's parent. */
export function isMarried(state: GameState, look: string): boolean {
  return state.foals.some((f) => f.parents.includes(look));
}

/** A unicorn's parents, or null for one that came to her another way. */
export function parentsOf(state: GameState, look: string): [string, string] | null {
  return foalNamed(state, look)?.parents ?? null;
}

/** Why two can't marry: one's the other's parent, or they share a parent; null if they can. */
export function kinOf(state: GameState, a: string, b: string): Kin | null {
  const ofA = parentsOf(state, a);
  const ofB = parentsOf(state, b);
  if (ofA?.includes(b) || ofB?.includes(a)) return 'parent';
  if (ofA && ofB && ofA.some((p) => ofB.includes(p))) return 'sibling';
  return null;
}

/** Who a married unicorn married (the other parent of its foal), or null. */
export function partnerOf(state: GameState, look: string): string | null {
  const parents = state.foals.find((f) => f.parents.includes(look))?.parents;
  return parents?.find((p) => p !== look) ?? null;
}

/**
 * Who the arch's picker shows (Brandon, Dec 11: "the picker should show the unicorns who are
 * already married, so it makes sense"): every one of her grown unicorns (out or resting), not on
 * its way into the barn, in the order she has them; the married ones greyed (see `brides`).
 */
export function archChoices(state: GameState): UnicornState[] {
  return everyone(state).filter((u) => !isFoal(state, u.look) && u.look !== state.toBarn);
}

/** Who the arch's picker offers to marry: the ones it shows that aren't married. */
export function brides(state: GameState): UnicornState[] {
  return archChoices(state).filter((u) => !isMarried(state, u.look));
}

/** At the arch: the picker comes up. */
export function openArch(state: GameState): GameState {
  if (state.wedding) return state;
  return {
    ...state,
    wedding: { phase: 'pick', picked: [], kin: null, s: 0, foal: null, married: null },
  };
}

/** The picker's ✗: not now (only while picking). */
export function closeArch(state: GameState): GameState {
  return state.wedding?.phase === 'pick' ? { ...state, wedding: null } : state;
}

/**
 * She taps a portrait on the picker. One who's married already: its partner's picture slides in
 * beside it, with a heart, while the owl says so (`married`; her pick, if any, stays). Otherwise the
 * first is picked (a tap on it again unpicks it); the second, if they're family, has the owl
 * explain (`family`), and then clears; otherwise they marry.
 */
export function pickBride(state: GameState, look: string, data: GameData): GameState {
  const was = state.wedding;
  if (was?.phase !== 'pick' || !archChoices(state).some((u) => u.look === look)) return state;
  if (isMarried(state, look)) {
    return { ...state, wedding: { ...was, married: { look, s: 0 } } };
  }
  const wedding = { ...was, married: null };
  const [first] = wedding.picked;
  if (first === look) return { ...state, wedding: { ...wedding, picked: [] } };
  if (first === undefined) return { ...state, wedding: { ...wedding, picked: [look] } };
  const kin = kinOf(state, first, look);
  if (kin) {
    return { ...state, wedding: { ...wedding, phase: 'family', picked: [first, look], kin, s: 0 } };
  }
  return marry(state, first, look, data);
}

/** A point in the arch's frame (m: x across it, z out of its front), in the world. */
export function archPoint(x: number, z: number, data: GameData): Point {
  return spotPoint(data.ranch.spots.arch, x, z);
}

/** Where each of a couple stands at the arch (the first on its left as she faces it), facing the other. */
export function couplePlaces(data: GameData): [Point, Point] {
  const { couple, apart } = data.wedding.places;
  return [archPoint(apart / 2, couple, data), archPoint(-apart / 2, couple, data)];
}

/** A step in front of a place at the arch (a unicorn's length out), to come in to it from. */
function inFront(place: Point, data: GameData): Point {
  const { arch } = data.ranch.spots;
  const out = data.walk.unicorn.radius;
  return [place[0] + Math.sin(arch.yaw) * out, place[1] + Math.cos(arch.yaw) * out];
}

/** A point `back` m from the lane's orchard end, back along it toward the ranch. */
function laneBack(back: number, data: GameData): Point {
  const { points } = data.walk.lane;
  const end = points[points.length - 1] ?? [0, 0];
  const before = points[points.length - 2] ?? end;
  const length = Math.hypot(before[0] - end[0], before[1] - end[1]) || 1;
  const t = Math.min(1, back / length);
  return [end[0] + (before[0] - end[0]) * t, end[1] + (before[1] - end[1]) * t];
}

/**
 * They'll marry: each comes out of the barn if it's resting there, and they come down the lane
 * (one a little behind the other) to their places at the arch.
 */
function marry(state: GameState, a: string, b: string, data: GameData): GameState {
  const places = couplePlaces(data);
  const { pace } = data.wedding.places;
  const unicorns = [...state.unicorns];
  for (const [i, look] of [a, b].entries()) {
    const resting = state.barn.find((u) => u.look === look);
    const was = resting ?? unicorns.find((u) => u.look === look);
    const place = places[i];
    if (!was || !place) return state;
    const at = laneBack(i * data.walk.unicorn.radius * 3, data);
    const other = places[1 - i] ?? place;
    const walking: UnicornState = {
      ...was,
      at,
      heading: headingTo(at, place),
      // In from the front of the arch, never round behind it.
      goal: { at: place, spot: null, face: other, pet: null, via: [inFront(place, data)] },
      stuckS: 0,
      slide: 0,
      pace,
      restS: 0,
      drinking: false,
      eating: false,
    };
    const index = unicorns.findIndex((u) => u.look === look);
    if (index >= 0) unicorns[index] = walking;
    else unicorns.push(walking);
  }
  return {
    ...state,
    unicorns,
    barn: state.barn.filter((u) => u.look !== a && u.look !== b),
    wedding: { phase: 'walk', picked: [a, b], kin: null, s: 0, foal: null, married: null },
  };
}

/** Whether a unicorn is one of the couple at a wedding (from when they set off for the arch). */
export function inWedding(state: GameState, look: string): boolean {
  const w = state.wedding;
  return w !== null && w.phase !== 'pick' && w.phase !== 'family' && w.picked.includes(look);
}

/** The garland, over both their necks: her "you're married" moment. */
export function placeGarland(state: GameState): GameState {
  const w = state.wedding;
  if (w?.phase !== 'garland') return state;
  return { ...state, wedding: { ...w, phase: 'nuzzle', s: 0 } };
}

/**
 * A moment of the wedding: the owl's explanation ends and the second pick clears; they walk to
 * the arch; the owl's opening; (the garland waits for her); the nuzzle; the hearts, then the pop
 * and their foal; the reveal card; the naming card; and they go home.
 */
export function stepWedding(state: GameState, dt: number, data: GameData): GameState {
  const w = state.wedding;
  if (!w) return state;
  const s = w.s + dt;
  const next = (phase: WeddingPhase): GameState => ({ ...state, wedding: { ...w, phase, s: 0 } });
  const { places, vowsS, nuzzleS, heartsS, card, snap } = data.wedding;
  switch (w.phase) {
    case 'pick': {
      // A married one's partner shows for a while, then the picker's as it was.
      const married = w.married && { ...w.married, s: w.married.s + dt };
      const still = married && married.s < card.marriedS ? married : null;
      return { ...state, wedding: { ...w, s, married: still } };
    }
    case 'garland':
      return { ...state, wedding: { ...w, s } };
    case 'family':
      if (s < card.familyS) return { ...state, wedding: { ...w, s } };
      return {
        ...state,
        wedding: { ...w, phase: 'pick', picked: w.picked.slice(0, 1), kin: null, s: 0 },
      };
    case 'walk': {
      const walking = state.unicorns.some((u) => w.picked.includes(u.look) && u.goal);
      if (walking && s < places.walkS) return { ...state, wedding: { ...w, s } };
      // There (or they've stopped where they got to): they face each other.
      const [a, b] = couplePlaces(data);
      const unicorns = state.unicorns.map((u) => {
        const i = w.picked.indexOf(u.look);
        if (i < 0) return u;
        const other = i === 0 ? b : a;
        return { ...u, goal: null, pace: 1, heading: headingTo(u.at, other) };
      });
      return { ...next('vows'), unicorns };
    }
    case 'vows':
      return s < vowsS ? { ...state, wedding: { ...w, s } } : next('garland');
    case 'nuzzle':
      return s < nuzzleS ? { ...state, wedding: { ...w, s } } : next('hearts');
    case 'hearts':
      return s < heartsS ? { ...state, wedding: { ...w, s } } : born(state, w, data);
    case 'reveal': {
      if (state.intro) return { ...state, wedding: { ...w, s } };
      const index = state.unicorns.findIndex((u) => u.look === w.foal);
      const named = index < 0 || state.unicorns[index]?.name !== null;
      if (named) return lineUp(state, data);
      return { ...next('naming'), naming: { index, picked: null } };
    }
    case 'naming':
      return state.naming ? { ...state, wedding: { ...w, s } } : lineUp(state, data);
    case 'snap': {
      // The flash: the photo's taken, as they are now; it shows, slides off to her house, and
      // they go home.
      const [a, b] = w.picked;
      const flash = w.s < snap.lineUpS && s >= snap.lineUpS;
      const snapped =
        flash && a !== undefined && b !== undefined && w.foal !== null
          ? takePhoto(state, a, b, w.foal, data)
          : state;
      if (s < snap.lineUpS + snap.showS + snap.slideS) {
        return { ...snapped, wedding: { ...w, s } };
      }
      return goHome(snapped, data);
    }
  }
}

/**
 * The family photo (Brandon, Dec 11): the owl calls them together, and they line up under the
 * arch for it, the couple either side of their foal turned out to her (`snap.turn` in toward it),
 * their foal facing her. With no foal (it never came), they just go home.
 */
function lineUp(state: GameState, data: GameData): GameState {
  const w = state.wedding;
  if (!w?.foal) return goHome(state, data);
  const { yaw } = data.ranch.spots.arch;
  const middle = archPoint(0, 0, data);
  const across: Point = [Math.cos(yaw), -Math.sin(yaw)];
  const unicorns = state.unicorns.map((u) => {
    if (u.look === w.foal) return { ...u, goal: null, heading: yaw };
    if (!w.picked.includes(u.look)) return u;
    // (Its side of the middle, across the arch: turned in toward the other side.)
    const side = (u.at[0] - middle[0]) * across[0] + (u.at[1] - middle[1]) * across[1];
    return { ...u, goal: null, heading: yaw - Math.sign(side) * data.wedding.snap.turn };
  });
  return {
    ...state,
    unicorns,
    naming: null,
    wedding: { ...w, phase: 'snap', s: 0, married: null },
  };
}

/** The pop: their foal stands between them, mixed from them, and the reveal card comes up. */
function born(state: GameState, w: Wedding, data: GameData): GameState {
  const [a, b] = w.picked;
  const pa = state.unicorns.find((u) => u.look === a);
  const pb = state.unicorns.find((u) => u.look === b);
  if (!pa || !pb) return { ...state, wedding: null };
  const at: Point = [(pa.at[0] + pb.at[0]) / 2, (pa.at[1] + pb.at[1]) / 2];
  const toHer = headingTo(at, archPoint(...data.wedding.places.hero, data));
  const added = addFoal(state, pa.look, pb.look, at, toHer, data);
  if (!added) return { ...state, wedding: null };
  return {
    ...added.state,
    intro: { look: added.look, s: 0 },
    wedding: { ...w, phase: 'reveal', s: 0, foal: added.look },
  };
}

/**
 * A foal of `a` and `b`'s (mixed from them, seeded), standing at `at` facing `heading`, with `a`:
 * out on the ranch, small, needing nothing. Its name among her unicorns is the next `foalN`. Null if
 * either parent's looks aren't known.
 */
export function addFoal(
  state: GameState,
  a: string,
  b: string,
  at: Point,
  heading: number,
  data: GameData,
): { state: GameState; look: string } | null {
  const x = looksOf(state, a, data);
  const y = looksOf(state, b, data);
  if (!x || !y) return null;
  const rng = new Rng(state.rng);
  const looks = mixFoal(x, y, rng, data);
  let n = state.foals.length + 1;
  while (everyone(state).some((u) => u.look === `foal${String(n)}`)) n++;
  const look = `foal${String(n)}`;
  const still = { thirst: 0, hunger: 0, loneliness: 0, tangles: 0 };
  const foal: UnicornState = { ...newUnicorn(look, at, heading, still, data), horn: looks.horn };
  const { min, max } = data.foals.switchS;
  const record = newFoal(look, looks, [a, b], rng.range(min, max), data);
  return {
    look,
    state: {
      ...state,
      rng: rng.state,
      unicorns: [...state.unicorns, foal],
      foals: [...state.foals, record],
    },
  };
}

/** The wedding's over: the couple go home up the lane to the ranch, their foal following. */
function goHome(state: GameState, data: GameData): GameState {
  const w = state.wedding;
  const home = data.walk.lane.points[0] ?? data.walk.areas.ranch.at;
  const unicorns = state.unicorns.map((u) => {
    if (!w?.picked.includes(u.look)) return u;
    const via = tripVia(u.at, home, data);
    return { ...u, goal: { at: home, spot: null, face: null, pet: null, via }, restS: 0, pace: 1 };
  });
  return { ...state, unicorns, wedding: null };
}

/**
 * The line said as the wedding gets to each part (an id in the voice's lines), or null: Dad asks
 * who's getting married as the picker comes up (the owl says it needs two, with fewer to pick
 * from); the owl explains about family; his opening (the joke at every wedding, or only her first:
 * `wedding.joke`); asking for the garland; "You may now… nuzzle!".
 */
export function weddingLine(before: GameState, after: GameState, data: GameData): string | null {
  const w = after.wedding;
  const was = before.wedding;
  // (A married one tapped since: newly shown, another one, or the same one again, its time restarted.)
  const m = w?.married;
  const n = was?.married;
  const tapped = m != null && (n == null || m.look !== n.look || m.s < n.s);
  if (!w || (was?.phase === w.phase && !tapped)) return null;
  const { lines, joke } = data.wedding;
  switch (w.phase) {
    case 'pick':
      // (A tap on one who's married already: the owl says so, each tap.)
      if (tapped) return lines.married;
      return was ? null : brides(after).length < 2 ? lines.few : lines.ask;
    case 'family':
      return w.kin === 'parent' ? lines.parent : lines.sibling;
    case 'vows':
      // Each wedding brings a foal, so before this one's, how many foals is how many weddings.
      return joke === 'every' || after.foals.length === 0 ? lines.joke : lines.plain;
    case 'garland':
      return lines.garland;
    case 'nuzzle':
      return lines.nuzzle;
    case 'snap':
      return lines.snap;
    default:
      return null;
  }
}

/**
 * A moment of a foal following the parent it's with (Brandon, Dec 10: its head was "constantly
 * stuck at crotch level", walking at its parent's heel). It walks at its parent's side, at its
 * shoulder (see `besideParent`), and stands there facing the way its parent faces; to change sides
 * it goes round its parent's back. Only with no room beside it at all does it walk behind, its
 * nose `follow.behind` m clear of its parent's rump. It walks round its parent's body (`follow.room`
 * clear) and everything else, never through them, a little faster than its parent the further off
 * it is (up to `catchUp` times a walk), so it's never left behind. Further off than that, with no
 * clear way straight to its spot, it goes the way its parent went (kept as points `step` m apart),
 * so it never cuts through anything its parent walked round. `size` is how big it's drawn now (a
 * share of a grown one's). Returns the foal moved and the way still ahead of it.
 */
export function followParent(
  foal: UnicornState,
  parent: UnicornState,
  wayIn: readonly Point[],
  dt: number,
  data: GameData,
  her: Point,
  size = data.foals.small,
  keepIn: Keep = null,
): { foal: UnicornState; way: Point[]; keep: Keep } {
  const { side, catchUp, step, nose, behind } = data.foals.follow;
  const radius = footprint(data, size);
  const body = roomRound(parent, data);
  const keep = keepSide(foal, parent, keepIn, dt, size, data);
  const spot = besideParent(foal, parent, her, size, data, keep?.side);
  const standing = { ...foal, goal: null, stuckS: 0, slide: 0, pace: 1 };
  // Its parent's way, from where it last had a clear way to its spot.
  const way = [...wayIn];
  const last = way[way.length - 1] ?? foal.at;
  if (Math.hypot(parent.at[0] - last[0], parent.at[1] - last[1]) >= step) way.push(parent.at);
  while (way.length > 0) {
    const next = way[0] ?? foal.at;
    if (Math.hypot(next[0] - foal.at[0], next[1] - foal.at[1]) > step) break;
    way.shift();
  }
  const straight = spot !== null && clearWay(foal.at, spot, radius, data, [body]);
  if (straight && Math.hypot(spot[0] - foal.at[0], spot[1] - foal.at[1]) <= data.walk.arrive) {
    return { foal: { ...standing, heading: parent.heading }, way: [parent.at], keep };
  }
  // Near its parent, round its body to its spot; with no spot, behind it, its nose never nearer its
  // rump than `behind`. Further off, along its parent's way.
  const back = data.care.body.half[1] - data.care.body.forward + behind + nose * size;
  const near = Math.hypot(parent.at[0] - foal.at[0], parent.at[1] - foal.at[1]) <= back;
  if (!straight && near && !spot) {
    return { foal: { ...standing, heading: headingTo(foal.at, parent.at) }, way, keep };
  }
  const to = straight ? spot : near ? roundTo(foal, parent, spot, radius, data) : (way[0] ?? spot);
  if (!to) return { foal: standing, way, keep };
  const off = Math.hypot(to[0] - foal.at[0], to[1] - foal.at[1]);
  const pace = Math.min(catchUp, Math.max(1, parent.pace) * (1 + off / side));
  // (Its spot moves as its parent does: it picks its way round anything afresh each moment.)
  const walked = walkStep(
    { ...foal, slide: 0, goal: { at: to, spot: null, face: null, pet: null } },
    data.walk.unicorn.speed * pace,
    radius,
    dt,
    data,
    [body],
  );
  return {
    foal: { ...foal, ...walked, goal: null, pace },
    way: straight || near ? [parent.at] : way,
    keep,
  };
}

/**
 * Where a foal near its parent heads for its spot when it can't walk straight there: to its other
 * side, round its parent's back (a corner behind it on its own side, then on the other), never
 * under its head; otherwise straight on, round whatever's in the way.
 */
function roundTo(
  foal: UnicornState,
  parent: UnicornState,
  spot: Point | null,
  radius: number,
  data: GameData,
): Point | null {
  if (!spot) return null;
  const mine = sideOf(parent, foal.at);
  const theirs = sideOf(parent, spot);
  if (mine === theirs) return spot;
  const body = roomRound(parent, data);
  const clear = radius + data.walk.arrive;
  const corner = (side: number): Point =>
    inFrame(
      parent,
      side * (body.half[0] + clear),
      -(body.half[1] - data.care.body.forward + clear),
    );
  const far = corner(theirs);
  if (clearWay(foal.at, far, radius, data, [body])) return far;
  const near = corner(mine);
  return roomFor(near, radius, data, body) ? near : spot;
}

/**
 * Whether a foal here is up against the wall of a building (within `follow.corner.near` m of one
 * of `corner.buildings`), where the wall can cut it off from its side as its parent walks along it,
 * so it falls in behind its parent to get round (Brandon, Dec 13: "Let it trail"), for at most
 * `corner.maxS` s. Its walk home is held to that: anywhere else, never at its parent's heel.
 */
export function byBuilding(at: Point, data: GameData): boolean {
  const { near, buildings } = data.foals.follow.corner;
  return obstacles(data).some(
    (o) => o.spot !== null && buildings.includes(o.spot) && pushOut(o, at, near) !== null,
  );
}

/**
 * Whether a foal this wide has room here: clear of everything in the way and its parent's body,
 * its middle on the ground (as a walk keeps it: right to the lane's edge).
 */
function roomFor(p: Point, radius: number, data: GameData, body: Obstacle): boolean {
  return onGround(p, data) && [body, ...obstacles(data)].every((o) => !pushOut(o, p, radius));
}

/** A foal's footprint on the ground (m), at this size (a share of a grown one's). */
function footprint(data: GameData, size: number): number {
  return data.foals.follow.footprint * size;
}

/** A parent's body as its foal walks round it: `follow.room` clear of its sides and its ends. */
function roomRound(parent: UnicornState, data: GameData): Obstacle {
  const body = bodyOf(parent, data);
  const [side, ends] = data.foals.follow.room;
  return { ...body, half: [body.half[0] + side, body.half[1] + ends] };
}

/**
 * Where a foal stands beside its parent (see `followParent`): `follow.ahead` m forward of its
 * middle, about level with its shoulder, and `follow.side` m out (at its small size, and as much
 * further as it's grown wider); on the side it's on, or away from her while its parent stands
 * within `follow.herM` of her; closer in (`follow.tight`) where there's no room (the lane); then
 * the other side. Null if none fits.
 */
export function besideParent(
  foal: UnicornState,
  parent: UnicornState,
  her: Point,
  size: number,
  data: GameData,
  prefer?: 1 | -1,
): Point | null {
  const { side, tight, ahead, herM, footprint: wide } = data.foals.follow;
  const grown = wide * (size - data.foals.small);
  const body = roomRound(parent, data);
  const radius = footprint(data, size);
  const at = (x: number): Point => inFrame(parent, x, ahead);
  const away = (p: Point): number => Math.hypot(p[0] - her[0], p[1] - her[1]);
  // (Only while its parent stands: walking, it keeps its side, rather than crossing behind it.)
  const nearHer = !parent.goal && Math.hypot(parent.at[0] - her[0], parent.at[1] - her[1]) < herM;
  const left = nearHer
    ? away(at(side)) >= away(at(-side))
    : (prefer ?? sideOf(parent, foal.at)) === 1;
  const way = left ? 1 : -1;
  // (Keeping to a side for a wall ahead, only that side: squeezed for now, it waits behind its
  // parent rather than going round to the side it's leaving.)
  const sides = prefer !== undefined && !nearHer ? [way] : [way, -way];
  const spots = sides
    .flatMap((w) => [w * side, w * tight])
    .map((x) => at(x + Math.sign(x) * grown));
  return spots.find((p) => roomFor(p, radius, data, body)) ?? null;
}

/**
 * The side a walking foal keeps to for a wall ahead (queue 46; Idea Inbox, Dec 13: rounding the
 * greenhouse's corner on its wall side, it was squeezed in behind its parent for about 3 s). Its
 * parent's way ahead (`follow.corner.lookM` of it) takes it by a wall that will leave it no room on
 * its side, while the other side has room the whole way: it crosses to the other now, round its
 * parent's back, before it's cut off. It keeps to that side while the side it left is still walled
 * off ahead, and `corner.keepS` more: a sharp turn of its parent's mustn't swing it back, nor a
 * post on this side send it back to the wall (squeezed for a moment, it waits behind). Standing,
 * its parent frees it.
 */
function keepSide(
  foal: UnicornState,
  parent: UnicornState,
  keep: Keep,
  dt: number,
  size: number,
  data: GameData,
): Keep {
  if (!parent.goal) return null;
  const { keepS } = data.foals.follow.corner;
  const open = (way: 1 | -1): boolean => blockedAhead(parent, way, size, data) === null;
  const cutOff = (way: 1 | -1): boolean => !open(way) && open(other(way));
  if (!keep) {
    const side = sideOf(parent, foal.at);
    return cutOff(side) ? { side: other(side), s: keepS } : null;
  }
  if (!open(other(keep.side))) return { side: keep.side, s: keepS };
  return keep.s > dt ? { side: keep.side, s: keep.s - dt } : null;
}

/** The other side of a unicorn (1 its left, -1 its right). */
function other(way: 1 | -1): 1 | -1 {
  return way === 1 ? -1 : 1;
}

/**
 * How far along its parent's way (m, up to `follow.corner.lookM`) the first place is where its
 * foal has no room on side `way` (neither its `side` nor `tight` spot fits), or null if it has room
 * the whole way. Standing, null.
 */
function blockedAhead(
  parent: UnicornState,
  way: 1 | -1,
  size: number,
  data: GameData,
): number | null {
  const goal = parent.goal;
  if (!goal) return null;
  const { side, tight, ahead, footprint: wide, corner } = data.foals.follow;
  const grown = wide * (size - data.foals.small);
  const radius = footprint(data, size);
  const fits = (pose: { at: Point; heading: number }): boolean => {
    const body = roomRound({ ...parent, ...pose }, data);
    return [side, tight].some((x) =>
      roomFor(inFrame(pose, way * (x + grown), ahead), radius, data, body),
    );
  };
  // Its way, from where it is (its route's turns, then its goal), each step along it.
  const turns = [parent.at, ...(goal.via ?? []), goal.at];
  let gone = 0;
  for (let i = 1; i < turns.length && gone < corner.lookM; i++) {
    const from = turns[i - 1] ?? parent.at;
    const to = turns[i] ?? parent.at;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (length < 1e-6) continue;
    const heading = Math.atan2(to[0] - from[0], to[1] - from[1]);
    for (let d = corner.everyM; d <= Math.min(length, corner.lookM - gone); d += corner.everyM) {
      const t = d / length;
      const at: Point = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
      if (!fits({ at, heading })) return gone + d;
    }
    gone += length;
  }
  return null;
}

/**
 * The game's data with a wedding paced at `timing.quickLessons` of its length (the owl's opening,
 * the nuzzle and its rubbing, the hearts, each step and move of the camera, and the owl's word
 * about family), for tests that play one through for
 * what happens, not its timing (`?quick`, as lessons').
 */
export function quickWedding(data: GameData): GameData {
  const share = data.timing.quickLessons;
  const w = data.wedding;
  return {
    ...data,
    wedding: {
      ...w,
      vowsS: w.vowsS * share,
      nuzzleS: w.nuzzleS * share,
      heartsS: w.heartsS * share,
      beats: { ...w.beats, stepS: w.beats.stepS * share, bornS: w.beats.bornS * share },
      nuzzle: { ...w.nuzzle, afterS: w.nuzzle.afterS * share, rubS: w.nuzzle.rubS * share },
      camera: { ...w.camera, moveS: w.camera.moveS * share },
      card: { ...w.card, familyS: w.card.familyS * share, marriedS: w.card.marriedS * share },
      snap: {
        ...w.snap,
        lineUpS: w.snap.lineUpS * share,
        flashS: w.snap.flashS * share,
        showS: w.snap.showS * share,
        slideS: w.snap.slideS * share,
      },
    },
  };
}
