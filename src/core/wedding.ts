import type { GameData } from '../data';
import { everyone, isFoal } from './barn';
import { newUnicorn } from './herd';
import { mixFoal, type Looks } from './mixing';
import { Rng } from './rng';
import type { GameState, UnicornState } from './state';
import { headingTo, spotPoint, tripVia, type Point } from './walk';

/**
 * Weddings make foals (queue 24; Brandon, Dec 9: "any 2 adult unis can make a uni foal … she
 * chooses by marrying them"). Any two of her grown unicorns can marry (no level gate); each marries
 * once, forever; a couple has one foal; family (a parent and its foal, brothers and sisters) can't,
 * and the game shows why. She taps the arch in the orchard and picks two from big portraits; they
 * come down the lane and face each other at the arch; John Owliver, on his stump, begins (with his
 * joke: `wedding.joke`); she places a garland over both their necks; petals, "You may now…
 * nuzzle!", noses touch; hearts swirl, a pop, and their foal stands between them, mixed from them
 * (`mixFoal`). Then the reveal card and the naming card, and the three of them go home up the lane.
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
}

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
  return { look, looks, parents, follows: parents[0], grown, way: [], ageS, switchS, reactS: null };
}

/** Why two can't marry: one is the other's parent, or they're brothers or sisters. */
export type Kin = 'parent' | 'sibling';

/** Where the wedding's got to (see `stepWedding`). */
export type WeddingPhase =
  'pick' | 'family' | 'walk' | 'vows' | 'garland' | 'nuzzle' | 'hearts' | 'reveal' | 'naming';

/** A wedding, from the arch's picker to the naming card. Never saved. */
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

/**
 * Who the arch's picker offers: every one of her grown unicorns (out or resting) that isn't
 * married, nor on its way into the barn, in the order she has them.
 */
export function brides(state: GameState): UnicornState[] {
  return everyone(state).filter(
    (u) => !isFoal(state, u.look) && !isMarried(state, u.look) && u.look !== state.toBarn,
  );
}

/** At the arch: the picker comes up. */
export function openArch(state: GameState): GameState {
  if (state.wedding) return state;
  return { ...state, wedding: { phase: 'pick', picked: [], kin: null, s: 0, foal: null } };
}

/** The picker's ✗: not now (only while picking). */
export function closeArch(state: GameState): GameState {
  return state.wedding?.phase === 'pick' ? { ...state, wedding: null } : state;
}

/**
 * She taps a portrait on the picker. The first is picked (a tap on it again unpicks it); the
 * second, if they're family, has the owl explain (`family`), and then clears; otherwise they marry.
 */
export function pickBride(state: GameState, look: string, data: GameData): GameState {
  const wedding = state.wedding;
  if (wedding?.phase !== 'pick' || !brides(state).some((u) => u.look === look)) return state;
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
    wedding: { phase: 'walk', picked: [a, b], kin: null, s: 0, foal: null },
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
  const { places, vowsS, nuzzleS, heartsS, card } = data.wedding;
  switch (w.phase) {
    case 'pick':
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
      if (named) return goHome(state, data);
      return { ...next('naming'), naming: { index, picked: null } };
    }
    case 'naming':
      return state.naming ? { ...state, wedding: { ...w, s } } : goHome(state, data);
  }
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
  if (!w || was?.phase === w.phase) return null;
  const { lines, joke } = data.wedding;
  switch (w.phase) {
    case 'pick':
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
    default:
      return null;
  }
}

/**
 * A moment of a foal following the parent it's with: it goes the way its parent went (so never
 * through anything its parent walked round), `follow.gap` m behind, trotting faster when it's
 * more than `follow.far` behind (so it's never left behind), and stands facing its parent when
 * it's close enough. Returns the foal moved and the way still ahead of it.
 */
export function followParent(
  foal: UnicornState,
  parent: UnicornState,
  wayIn: readonly Point[],
  dt: number,
  data: GameData,
): { foal: UnicornState; way: Point[] } {
  const { gap, far, catchUp, step } = data.foals.follow;
  const way = [...wayIn];
  const last = way[way.length - 1] ?? foal.at;
  if (Math.hypot(parent.at[0] - last[0], parent.at[1] - last[1]) >= step) way.push(parent.at);
  // How far behind it is, along the way to its parent.
  let behind = 0;
  let from = foal.at;
  for (const p of [...way, parent.at]) {
    behind += Math.hypot(p[0] - from[0], p[1] - from[1]);
    from = p;
  }
  const standing = { ...foal, goal: null, stuckS: 0, slide: 0, pace: 1 };
  if (behind <= gap) {
    return { foal: { ...standing, heading: headingTo(foal.at, parent.at) }, way };
  }
  const speed = data.walk.unicorn.speed * (behind > far ? catchUp : Math.max(1, parent.pace));
  let left = Math.min(speed * dt, behind - gap);
  let at = foal.at;
  let heading = foal.heading;
  while (left > 0) {
    const to = way[0] ?? parent.at;
    const d = Math.hypot(to[0] - at[0], to[1] - at[1]);
    if (d > 1e-9) heading = headingTo(at, to);
    if (d > left) {
      at = [at[0] + ((to[0] - at[0]) / d) * left, at[1] + ((to[1] - at[1]) / d) * left];
      left = 0;
    } else {
      at = to;
      left -= d;
      if (way.length === 0) break;
      way.shift();
    }
  }
  return { foal: { ...standing, at, heading, pace: speed / data.walk.unicorn.speed }, way };
}

/**
 * The game's data with a wedding paced at `timing.quickLessons` of its length (the owl's opening,
 * the nuzzle, the hearts, and the owl's word about family), for tests that play one through for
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
      card: { ...w.card, familyS: w.card.familyS * share },
    },
  };
}
