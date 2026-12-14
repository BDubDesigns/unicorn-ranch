import type { GameData } from '../data';
import { obstacles, onGround, type Obstacle, type Point } from './walk';

/** Where a unicorn is and which way it faces (yaw; 0 faces +z). */
export interface Pose {
  at: Point;
  heading: number;
}

/** A point in a unicorn's own frame (x to its side, z toward its head), on the ranch. */
export function inFrame(pose: Pose, x: number, z: number): Point {
  const c = Math.cos(pose.heading);
  const s = Math.sin(pose.heading);
  return [pose.at[0] + x * c + z * s, pose.at[1] - x * s + z * c];
}

/** Which side of a unicorn a point is on: 1 its left (+x in its frame), -1 its right. */
export function sideOf(pose: Pose, p: Point): 1 | -1 {
  const x =
    (p[0] - pose.at[0]) * Math.cos(pose.heading) - (p[1] - pose.at[1]) * Math.sin(pose.heading);
  return x >= 0 ? 1 : -1;
}

/**
 * Petting's timer, which brushing shares (Brandon, Dec 13: brushing "should use whatever petting
 * uses, that's a good timer"): her hand at it for `seconds` more, on top of `carriedS` already
 * toward the next beat. Each `care.pet.everyS` of it is a beat (a heart's worth), `most` of them at
 * most; what's over carries toward the next. Time, not distance: frantic rubbing earns no faster
 * than gentle strokes.
 */
export function careBeats(
  carriedS: number,
  seconds: number,
  most: number,
  data: GameData,
): { beats: number; carriedS: number } {
  const { everyS } = data.care.pet;
  const totalS = carriedS + Math.max(0, seconds);
  // (A hair of rounding counts: three thirds of a second's frames are a whole beat.)
  const beats = Math.max(0, Math.min(most, Math.floor(totalS / everyS + 1e-9)));
  return { beats, carriedS: Math.max(0, totalS - beats * everyS) };
}

/** The two places Lara can stand to care for a unicorn: at its shoulder, one each side. */
export function petSpots(pose: Pose, data: GameData): [Point, Point] {
  const { side, forward } = data.care.spots;
  return [inFrame(pose, side, forward), inFrame(pose, -side, forward)];
}

/**
 * How far from a unicorn's middle she can stand and still care for it (m): as far as a shoulder
 * spot, and `near` of a spot either way (hers and its). `startCare` and the fallback that walks
 * her up to one (`besideSpot`) both go by this, so she's never sent somewhere she can't reach it
 * from (Dec 11: the fallback stopped her up to 1.22 m off, past a 1.06 m reach).
 */
export function careReach(data: GameData): number {
  const { side, forward, near } = data.care.spots;
  return Math.hypot(side, forward) + near * 2;
}

/**
 * Where she stands to care for a unicorn when neither shoulder spot will do (the fallback): level
 * with its side, `spots.side` out as a shoulder spot is (clear of its body), as far along it toward
 * her as still reaches it once she's within `walk.arrive` of the spot. Of its two sides, the nearer
 * that she fits at clear of the `others` too, else of everything else; else the nearer.
 */
export function besideSpot(
  pose: Pose,
  from: Point,
  data: GameData,
  others: readonly Obstacle[] = [],
): Point {
  const { side } = data.care.spots;
  const radius = data.walk.hero.radius;
  const c = Math.cos(pose.heading);
  const s = Math.sin(pose.heading);
  const dx = from[0] - pose.at[0];
  const dz = from[1] - pose.at[1];
  const x = dx * c - dz * s;
  const z = dx * s + dz * c;
  const along = Math.sqrt(Math.max(0, (careReach(data) - data.walk.arrive) ** 2 - side ** 2));
  const at = Math.max(-along, Math.min(along, z));
  const mine = x >= 0 ? 1 : -1;
  const spots = [inFrame(pose, mine * side, at), inFrame(pose, -mine * side, at)];
  return (
    spots.find((p) => fits(p, radius, data, others)) ??
    spots.find((p) => fits(p, radius, data)) ??
    spots[0] ??
    from
  );
}

/** The point on a unicorn's neck she faces while caring for it. */
export function neckOf(pose: Pose, data: GameData): Point {
  return inFrame(pose, 0, data.care.spots.neck);
}

/**
 * Whether someone this wide fits here: on the ground and clear of every footprint (and of these
 * `others`: other unicorns' bodies, say).
 */
export function fits(
  p: Point,
  radius: number,
  data: GameData,
  others: readonly Obstacle[] = [],
): boolean {
  if (!onGround(p, data, radius)) return false;
  return [...others, ...obstacles(data)].every((o) => {
    const dx = p[0] - o.at[0];
    const dz = p[1] - o.at[1];
    const c = Math.cos(o.yaw);
    const s = Math.sin(o.yaw);
    const x = dx * c - dz * s;
    const z = dx * s + dz * c;
    return Math.abs(x) >= o.half[0] + radius || Math.abs(z) >= o.half[1] + radius;
  });
}

/** A unicorn's body on the ground, as something to walk round. */
export function bodyOf(pose: Pose, data: GameData): Obstacle {
  const { half, forward } = data.care.body;
  return { spot: null, at: inFrame(pose, 0, forward), yaw: pose.heading, half };
}

/**
 * The spot she'll care for it from: of the two at its shoulders that she fits in (clear of the
 * `others`' bodies too: another unicorn standing beside it) and that are `open` to her (she can
 * get there: see `touchUnicorn`), the one nearer her (`from`), so she never walks round it to the
 * far side. Null if neither will do.
 */
export function freeSpot(
  pose: Pose,
  data: GameData,
  from: Point,
  others: readonly Obstacle[] = [],
  open: (spot: Point) => boolean = () => true,
): Point | null {
  const radius = data.walk.hero.radius;
  const away = (p: Point): number => Math.hypot(p[0] - from[0], p[1] - from[1]);
  const free = petSpots(pose, data).filter((p) => fits(p, radius, data, others));
  free.sort((a, b) => away(a) - away(b));
  return free.find(open) ?? null;
}

/**
 * Whether someone this wide can walk straight from one point to another without bumping anything
 * (every footprint, these `others`, the ground's edge): it fits all along the way, checked every
 * half its radius, so nothing it could bump fits between two checks (at most a corner's tip).
 * Where it starts doesn't count: it's already there.
 */
export function clearWay(
  from: Point,
  to: Point,
  radius: number,
  data: GameData,
  others: readonly Obstacle[] = [],
): boolean {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const steps = Math.max(1, Math.ceil(length / (radius / 2)));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const p: Point = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    if (!fits(p, radius, data, others)) return false;
  }
  return true;
}

/**
 * Where a unicorn hemmed in on both sides steps out to, to meet her: `come.distance` away, toward
 * her if it can, otherwise turning further round in steps, to the first place it can walk straight
 * to (bumping nothing: no footprint, none of the `others`) with a pet spot beside it that's free
 * and `open` to her there. It faces the way it walked. Null if nowhere will do: then it stays where
 * it is.
 */
export function comeOut(
  pose: Pose,
  toward: Point,
  data: GameData,
  others: readonly Obstacle[] = [],
  open: (spot: Point, there: Pose) => boolean = () => true,
): { there: Pose; spot: Point } | null {
  const { distance } = data.care.come;
  const { radius } = data.walk.unicorn;
  const first = Math.atan2(toward[0] - pose.at[0], toward[1] - pose.at[1]);
  for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const heading = first + (turn * Math.PI) / 4;
    const at: Point = [
      pose.at[0] + Math.sin(heading) * distance,
      pose.at[1] + Math.cos(heading) * distance,
    ];
    if (!clearWay(pose.at, at, radius, data, others)) continue;
    const there = { at, heading };
    const spot = freeSpot(there, data, toward, others, (p) => open(p, there));
    if (spot) return { there, spot };
  }
  return null;
}
