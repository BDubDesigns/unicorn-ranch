import { areaNames, type Area, type GameData, type SpotName } from '../data';

/** A point on the ground: x, z (m). */
export type Point = readonly [number, number];

/**
 * Where someone is going: the point, the spot it belongs to (if any), what to face there, and which
 * unicorn to pet on arriving (its index), if any. Going to another area, `via` are the points
 * along the lane to pass first, in order, and it's a `cross`ing: she walks the whole way.
 */
export interface Goal {
  at: Point;
  spot: SpotName | null;
  face: Point | null;
  pet: number | null;
  via?: readonly Point[];
  cross?: boolean;
  /** Going to the fence, to feed the wild unicorn waiting there on arriving. */
  befriend?: boolean;
  /** Going to one of the orchard's seed plots (its index), to plant it or pick its tree. */
  plot?: number;
}

/** Someone walking on the ranch. `heading` is their yaw (radians; 0 faces +z, the camera). */
export interface Walker {
  at: Point;
  heading: number;
  goal: Goal | null;
  /** How long (s) they've made no headway toward their goal; past `stuckS` they give up. */
  stuckS: number;
  /**
   * Which way round they're going while something's in the way (1 or -1; 0 when the way is clear).
   * Kept until they're past it, so they don't turn back where the goal is dead ahead.
   */
  slide: number;
  /**
   * How `others` are holding them up on the way to their goal, for a walker who walks through them
   * when stuck (Lara: see `Ghosting`); null or missing, they aren't.
   */
  held?: Held | null;
}

/** How a walker's being held up on the way to a goal (see `Ghosting`). */
export interface Held {
  /** Where the goal is: a new goal somewhere else starts over (but keeps `s`). */
  to: Point;
  /** The least of the way there they've had left so far (m, along the points it passes). */
  best: number;
  /** How long (s) the others have held them up. */
  s: number;
  /** Walking through the others, till they get there. */
  through: boolean;
  /** Walking out of one they were well inside, till they're clear of them all. */
  out: boolean;
}

/**
 * When a walker held up by `others` walks through them instead (`walk.ghost` in the data). One of
 * them within `touch` m starts a clock, which runs till fresh ground toward the goal (nearer it
 * than they've yet been) pays it back, a second for every `headway` of a second's walk. So
 * walking on at a good pace never adds up, and making no headway always does, however they
 * shuffle back and forth or circle. Past `heldS`, they walk through the others until they get
 * there (but not on the way to care for one of them, a goal with a `pet`: that's to a side of it
 * they can get to, standing clear). One they're already `deep` m inside (it walked into them, or they stopped in it) they
 * just walk out of: it doesn't stop or push them till they're clear.
 */
export interface Ghosting {
  heldS: number;
  headway: number;
  touch: number;
  deep: number;
}

/**
 * A rectangle on the ground nobody walks through, turned by `yaw`: a spot's footprint, or (with no
 * spot) a unicorn's body.
 */
export interface Obstacle {
  spot: SpotName | null;
  at: Point;
  yaw: number;
  half: Point;
}

/** How long someone can be held up before they stop trying (s): long enough to slide the length of
 * the stable. */
const stuckS = 3;

const cache = new WeakMap<GameData, Obstacle[]>();

/**
 * Every spot's footprint (the trough's runs on past its end to take in the valve's post). The
 * grove has none: the lane runs through it.
 */
export function obstacles(data: GameData): Obstacle[] {
  let list = cache.get(data);
  if (list) return list;
  const { spots } = data.ranch;
  type Boxed = 'stable' | 'house' | 'school' | 'trough' | 'tree' | 'tap' | 'sign' | 'arch';
  const box = (spot: Boxed, extra = 0): Obstacle => {
    const s = spots[spot];
    return { spot, at: s.at, yaw: s.yaw, half: [s.size[0] / 2 + extra, s.size[2] / 2] };
  };
  const field = spots.field;
  // The manger and its hay pile, one box round both (the pile's on its right, + along it).
  const manger = spots.feed;
  const from = -manger.size[0] / 2;
  const to = Math.max(manger.size[0] / 2, manger.pile.at + manger.pile.radius);
  const along = (from + to) / 2;
  const c = Math.cos(manger.yaw);
  const s = Math.sin(manger.yaw);
  const feed: Obstacle = {
    spot: 'feed',
    at: [manger.at[0] + along * c, manger.at[1] - along * s],
    yaw: manger.yaw,
    half: [(to - from) / 2, manger.size[2] / 2],
  };
  list = [
    box('stable'),
    box('house'),
    box('school'),
    box('trough', 0.5),
    feed,
    box('tree'),
    { spot: 'field', at: field.at, yaw: 0, half: [field.size[0] / 2, field.size[1] / 2] },
    box('tap'),
    box('sign'),
    box('arch'),
    // The seed plots: what grows in them stands where the red tree's trunk does, as big a box.
    ...data.ranch.plots.at
      .filter(([x, z]) => Math.hypot(x - spots.tree.at[0], z - spots.tree.at[1]) >= 1e-6)
      .map((at): Obstacle => ({
        spot: null,
        at,
        yaw: 0,
        half: [spots.tree.size[0] / 2, spots.tree.size[2] / 2],
      })),
    ...solidScenery(data),
  ];
  cache.set(data, list);
  return list;
}

/**
 * The scenery that's in the way (tree trunks, big stones, big bushes, stumps, logs: the nature kit's `solid`
 * models), each its model's footprint grown with its scale and turned with it. Not spots.
 */
export function solidScenery(data: GameData): Obstacle[] {
  const { solid } = data.ranch.nature;
  return data.ranch.scenery.flatMap((item) => {
    const half = solid[item.model];
    if (!half) return [];
    const o: Obstacle = {
      spot: null,
      at: item.at,
      yaw: item.yaw,
      half: [half[0] * item.scale, half[1] * item.scale],
    };
    return [o];
  });
}

/** A point turned by `yaw` about y (as three.js turns things), from an obstacle's frame. */
function toWorld(o: Obstacle, x: number, z: number): Point {
  const c = Math.cos(o.yaw);
  const s = Math.sin(o.yaw);
  return [o.at[0] + x * c + z * s, o.at[1] - x * s + z * c];
}

/** A world point in an obstacle's own frame. */
function toLocal(o: Obstacle, p: Point): Point {
  const dx = p[0] - o.at[0];
  const dz = p[1] - o.at[1];
  const c = Math.cos(o.yaw);
  const s = Math.sin(o.yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}

/**
 * A point in a spot's own frame (m: x across it, z out its front), in the world: turned by its yaw
 * as three.js turns things.
 */
export function spotPoint(spot: { at: Point; yaw: number }, x: number, z: number): Point {
  return toWorld({ spot: null, at: spot.at, yaw: spot.yaw, half: [0, 0] }, x, z);
}

/**
 * If a circle this wide at `p` overlaps the obstacle, where to put it so it just touches, and
 * which way is out (a unit vector); otherwise null.
 */
export function pushOut(o: Obstacle, p: Point, radius: number): { at: Point; out: Point } | null {
  const [x, z] = toLocal(o, p);
  const hx = o.half[0] + radius;
  const hz = o.half[1] + radius;
  if (Math.abs(x) >= hx || Math.abs(z) >= hz) return null;
  // Out the nearest side.
  const sideX = x >= 0 ? 1 : -1;
  const sideZ = z >= 0 ? 1 : -1;
  const local: Point = hx - Math.abs(x) < hz - Math.abs(z) ? [sideX * hx, z] : [x, sideZ * hz];
  return { at: toWorld(o, local[0], local[1]), out: outOf(o, p, radius) };
}

/**
 * Which way is out of an obstacle (grown by `radius`) from `p`, inside it or not: out its nearest
 * side (a unit vector).
 */
function outOf(o: Obstacle, p: Point, radius: number): Point {
  const [x, z] = toLocal(o, p);
  const hx = o.half[0] + radius;
  const hz = o.half[1] + radius;
  const normal: Point =
    hx - Math.abs(x) < hz - Math.abs(z) ? [x >= 0 ? 1 : -1, 0] : [0, z >= 0 ? 1 : -1];
  const tip = toWorld(o, normal[0], normal[1]);
  return [tip[0] - o.at[0], tip[1] - o.at[1]];
}

/**
 * Whether the way from `a` to `b` (both in an obstacle's own frame) passes through the inside of a
 * rectangle this big (half sizes), not just along its edge.
 */
function crosses(a: Point, b: Point, hx: number, hz: number): boolean {
  let from = 0;
  let to = 1;
  const edge = 1e-6;
  for (const [start, end, half] of [
    [a[0], b[0], hx - edge],
    [a[1], b[1], hz - edge],
  ] as const) {
    const d = end - start;
    if (Math.abs(d) < 1e-12) {
      if (Math.abs(start) >= half) return false;
      continue;
    }
    const t1 = (-half - start) / d;
    const t2 = (half - start) / d;
    from = Math.max(from, Math.min(t1, t2));
    to = Math.min(to, Math.max(t1, t2));
    if (from >= to) return false;
  }
  return true;
}

/**
 * Which way round an obstacle someone this wide at `p` goes to reach `target`, as a sign of
 * `along` (the way along the side they've met): the shorter, walking round its corners till the
 * target's in sight. Not whichever way the target leans: met near one end, with the goal just
 * behind it, that sent Lara the long way round the trough, into the unicorns drinking behind it.
 */
function shorterWay(o: Obstacle, p: Point, along: Point, target: Point, radius: number): 1 | -1 {
  const hx = o.half[0] + radius;
  const hz = o.half[1] + radius;
  // Its corners, in order round it; side k runs from corner k to corner k + 1.
  const corners: Point[] = [
    [hx, hz],
    [-hx, hz],
    [-hx, -hz],
    [hx, -hz],
  ];
  const at = toLocal(o, p);
  const goal = toLocal(o, target);
  // The side she's met (the nearest, as pushOut finds it).
  const [x, z] = at;
  const onX = hx - Math.abs(x) < hz - Math.abs(z);
  const side = onX ? (x >= 0 ? 3 : 1) : z >= 0 ? 0 : 2;
  const cost = (turn: 1 | -1): { length: number; first: Point } => {
    let k = turn === 1 ? (side + 1) % 4 : side;
    const first = corners[k] ?? at;
    let from = at;
    let length = 0;
    for (let i = 0; i < 4; i++) {
      const c = corners[k] ?? at;
      length += Math.hypot(c[0] - from[0], c[1] - from[1]);
      from = c;
      if (!crosses(c, goal, hx, hz)) break;
      k = (k + turn + 4) % 4;
    }
    return { length: length + Math.hypot(goal[0] - from[0], goal[1] - from[1]), first };
  };
  const one = cost(1);
  const other = cost(-1);
  const best = other.length < one.length ? other : one;
  const corner = toWorld(o, best.first[0], best.first[1]);
  const toward = along[0] * (corner[0] - p[0]) + along[1] * (corner[1] - p[1]);
  return toward >= 0 ? 1 : -1;
}

/** The spot whose footprint a point is in, if any. */
export function spotAt(p: Point, data: GameData): SpotName | null {
  return obstacles(data).find((o) => pushOut(o, p, 0) !== null)?.spot ?? null;
}

const apart = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The nearest point to `p` on the lane, how far along the lane that is (m), and how far off it. */
function onLane(p: Point, data: GameData): { at: Point; along: number; off: number } {
  const { points } = data.walk.lane;
  let best = { at: p, along: 0, off: Infinity };
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const length = apart(a, b);
    const t =
      length > 0
        ? Math.max(
            0,
            Math.min(
              1,
              ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / length ** 2,
            ),
          )
        : 0;
    const at: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const off = apart(p, at);
    if (off < best.off) best = { at, along: walked + length * t, off };
    walked += length;
  }
  return best;
}

/**
 * Whether a point is on the ground she can walk on, `inset` m in from its edge: in an area (the
 * ranch, the orchard) or on the lane between them.
 */
export function onGround(p: Point, data: GameData, inset = 0): boolean {
  const { areas, lane } = data.walk;
  if (areaNames.some((name) => apart(p, areas[name].at) <= areas[name].radius - inset)) return true;
  return onLane(p, data).off <= lane.width / 2 - inset;
}

/** The area a point is in, or nearest (on the lane, whichever end it's nearer). */
export function areaAt(p: Point, data: GameData): Area {
  const { areas } = data.walk;
  const past = (name: Area): number => apart(p, areas[name].at) - areas[name].radius;
  return areaNames.reduce((best, name) => (past(name) < past(best) ? name : best));
}

/**
 * The points along the lane to pass, in order, walking from `from` to `to`: none in the same area;
 * from one area to the other, the lane's points from where she joins it to where she leaves it
 * (those behind her, if she's already on it, left out).
 */
export function tripVia(from: Point, to: Point, data: GameData): Point[] {
  const there = areaAt(to, data);
  if (areaAt(from, data) === there) return [];
  const { points, pass } = data.walk.lane;
  const last = points[points.length - 1];
  const forward = last !== undefined && areaAt(last, data) === there;
  // Not on it yet, she joins it at its start (never cutting through the grove to a point past it).
  const near = onLane(from, data);
  const on = near.off <= data.walk.lane.width / 2;
  const along = on ? near.along : forward ? -Infinity : Infinity;
  let walked = 0;
  const marks = points.map((p, i) => {
    const before = points[i - 1];
    walked += before ? apart(before, p) : 0;
    return { p, walked };
  });
  const ahead = marks
    .filter(({ walked: w }) => (forward ? w > along + pass : w < along - pass))
    .map(({ p }) => p);
  return forward ? ahead : ahead.reverse();
}

/**
 * Where Lara stands to use a spot: `standGap` in front of it (the field's: outside its gate). The
 * grove takes her through to the orchard (the lane's far end), the sign home (its near end).
 */
export function standPoint(spot: SpotName, data: GameData): Point {
  const gap = data.walk.standGap;
  const { points } = data.walk.lane;
  if (spot === 'grove') return points[points.length - 1] ?? data.ranch.spots.grove.at;
  if (spot === 'sign') return points[0] ?? data.ranch.spots.sign.at;
  // At the arch she stands back, facing it, the couple between her and it (queue 24).
  if (spot === 'arch') return spotPoint(data.ranch.spots.arch, ...data.wedding.places.hero);
  if (spot === 'field') {
    const { at, size } = data.ranch.spots.field;
    return [at[0], at[1] - size[1] / 2 - gap];
  }
  const s = data.ranch.spots[spot];
  return spotPoint(s, 0, s.size[2] / 2 + gap);
}

/**
 * A goal at a spot, from `from`: stand in front of it, facing it (by way of the lane, if it's in
 * the other area). Through the grove or home by the sign, she just goes.
 */
export function goToSpot(spot: SpotName, from: Point, data: GameData): Goal {
  const at = standPoint(spot, data);
  const face = spot === 'grove' || spot === 'sign' ? null : data.ranch.spots[spot].at;
  const cross = areaAt(from, data) !== areaAt(at, data);
  return { at, spot, face, pet: null, via: tripVia(from, at, data), cross };
}

/**
 * Whether a point is out past the grove, between the ranch and the orchard (the lane and the grass
 * either side of it, the whole way across), where a tap never sends her: she only ever crosses
 * from the grove to the orchard or back, all the way.
 */
export function betweenAreas(p: Point, data: GameData): boolean {
  const { ranch, orchard } = data.walk.areas;
  if (apart(p, orchard.at) <= orchard.radius) return false;
  const span = apart(ranch.at, orchard.at) || 1;
  const across = (q: Point): number =>
    ((q[0] - ranch.at[0]) * (orchard.at[0] - ranch.at[0]) +
      (q[1] - ranch.at[1]) * (orchard.at[1] - ranch.at[1])) /
    span;
  const along = across(p);
  return along > across(data.ranch.spots.grove.at) && along < span - orchard.radius;
}

/**
 * A goal from a tap on the grass: inside a spot's footprint counts as the spot itself (a forgiving
 * target for small fingers); otherwise the point, kept on the ground and clear of everything. From
 * `from`, by way of the lane if it's in the other area. A tap between the areas (see
 * `betweenAreas`) goes nowhere: null.
 */
export function goToGround(p: Point, radius: number, data: GameData, from: Point = p): Goal | null {
  const spot = spotAt(p, data);
  if (spot === 'field') return toFence(p, radius, data, from);
  if (spot) return goToSpot(spot, from, data);
  if (betweenAreas(p, data)) return null;
  let at = ontoGround(p, data);
  for (const o of obstacles(data)) at = pushOut(o, at, radius)?.at ?? at;
  const cross = areaAt(from, data) !== areaAt(at, data);
  return { at, spot: null, face: null, pet: null, via: tripVia(from, at, data), cross };
}

/**
 * A tap out in the field (for wild unicorns: she never goes in): she walks up to the fence, on the
 * yard side, in front of where she tapped, facing out over it.
 */
function toFence(p: Point, radius: number, data: GameData, from: Point): Goal {
  const { at: middle, size } = data.ranch.spots.field;
  const line = middle[1] - size[1] / 2;
  let at = ontoGround([p[0], line - data.walk.standGap], data, radius);
  for (const o of obstacles(data)) at = pushOut(o, at, radius)?.at ?? at;
  const cross = areaAt(from, data) !== areaAt(at, data);
  const face: Point = [at[0], line + 1];
  return { at, spot: 'field', face, pet: null, via: tripVia(from, at, data), cross };
}

/**
 * A goal beside someone (a unicorn): just out of their way, on the near side, facing them, and
 * petting them on arrival if `pet` is their index.
 */
export function goToWalker(target: Walker, from: Point, gap: number, pet: number | null): Goal {
  const dx = from[0] - target.at[0];
  const dz = from[1] - target.at[1];
  const length = Math.hypot(dx, dz) || 1;
  return {
    at: [target.at[0] + (dx / length) * gap, target.at[1] + (dz / length) * gap],
    spot: null,
    face: target.at,
    pet,
  };
}

/**
 * The nearest point on the ground (`inset` m in from its edge): `p` itself if it's on it, else the
 * nearest edge.
 */
function ontoGround(p: Point, data: GameData, inset = 0): Point {
  if (onGround(p, data, inset)) return p;
  const { areas, lane } = data.walk;
  const edges: Point[] = areaNames.map((name) => {
    const { at } = areas[name];
    const radius = areas[name].radius - inset;
    const r = apart(p, at) || 1;
    return [at[0] + ((p[0] - at[0]) / r) * radius, at[1] + ((p[1] - at[1]) / r) * radius];
  });
  const near = onLane(p, data);
  const half = lane.width / 2 - inset;
  const off = near.off || 1;
  edges.push([
    near.at[0] + ((p[0] - near.at[0]) / off) * half,
    near.at[1] + ((p[1] - near.at[1]) / off) * half,
  ]);
  return edges.reduce((best, e) => (apart(p, e) < apart(p, best) ? e : best));
}

/** Keeps a walker this wide out of every footprint (and these others) and on the ground. */
function settle(p: Point, radius: number, data: GameData, others: readonly Obstacle[]): Point {
  let at = ontoGround(p, data);
  for (let pass = 0; pass < 2; pass++) {
    for (const o of [...others, ...obstacles(data)]) at = pushOut(o, at, radius)?.at ?? at;
  }
  return at;
}

/** A walker's fresh start, going nowhere: no headway lost, nothing to slide round or walk through. */
const still = { stuckS: 0, slide: 0, held: null } as const;

/** How far a walker at `at` has left to go to a goal, along the points it passes first (m). */
function wayLeft(at: Point, goal: Goal): number {
  let from = at;
  let length = 0;
  for (const p of [...(goal.via ?? []), goal.at]) {
    length += apart(from, p);
    from = p;
  }
  return length;
}

/** The yaw that faces from one point toward another. */
export function headingTo(from: Point, to: Point): number {
  return Math.atan2(to[0] - from[0], to[1] - from[1]);
}

/**
 * Moves a walker toward their goal for one step: straight there (by way of each point it passes
 * first, in turn), and where something's in the way, sliding along its side (toward the goal)
 * until the way is clear. On arrival they face what the goal says and the goal clears; if they
 * make no headway for a while, they give up. `others` are in the way too (unicorns' bodies, for
 * Lara). Given `ghost`, a walker the `others` hold up for long enough walks through them instead,
 * until they get there (see `Ghosting`); held up, they face where they're going (not each way
 * they're pushed, which turned her head back and forth fast).
 */
export function walkStep(
  w: Walker,
  speed: number,
  radius: number,
  dtS: number,
  data: GameData,
  others: readonly Obstacle[] = [],
  ghost: Ghosting | null = null,
): Walker {
  let goal = w.goal;
  if (!goal) return w;
  // Past a point on the way: on to the next.
  for (let next = goal.via?.[0]; next; next = goal.via?.[0]) {
    if (apart(w.at, next) > data.walk.lane.pass) break;
    goal = { ...goal, via: goal.via?.slice(1) ?? [] };
  }
  const target = goal.via?.[0] ?? goal.at;
  const dx = target[0] - w.at[0];
  const dz = target[1] - w.at[1];
  const distance = Math.hypot(dx, dz);
  const passing = (goal.via?.length ?? 0) > 0;
  if (!passing && distance <= data.walk.arrive) {
    const heading = goal.face ? headingTo(w.at, goal.face) : w.heading;
    return { ...w, heading, goal: null, ...still };
  }
  // Walking through the others (till they get to this goal): only what else is in the way stops
  // them. Otherwise, all the others but any they're walking out of: well inside one, they're in
  // none's way till they're clear of them all.
  const same = w.held?.to[0] === goal.at[0] && w.held.to[1] === goal.at[1];
  const through = ghost !== null && same && w.held?.through === true;
  const within = (inset: number): Obstacle[] =>
    others.filter((o) => pushOut(o, w.at, Math.max(0, radius - inset)) !== null);
  const among = ghost && !through ? within(1e-6) : [];
  const out =
    ghost !== null && among.length > 0 && (w.held?.out === true || within(ghost.deep).length > 0);
  const solid = through ? [] : out ? others.filter((o) => !among.includes(o)) : others;
  const stride = Math.min(speed * dtS, distance);
  const dir: Point = [dx / distance, dz / distance];
  let move: Point = dir;
  let slide = 0;
  const ahead: Point = [w.at[0] + dir[0] * stride, w.at[1] + dir[1] * stride];
  let blocked: { o: Obstacle; out: Point } | null = null;
  for (const o of [...solid, ...obstacles(data)]) {
    if (pushOut(o, ahead, radius)) {
      // Along the side they're against (where they are, not where the step would take them: by a
      // corner that's the next side round, and sliding along it they'd be pushed straight back).
      blocked = { o, out: outOf(o, w.at, radius) };
      break;
    }
  }
  if (blocked) {
    // Along the side, the same way round as before; or, meeting it fresh, the shorter way round
    // it to the goal (one way round if it's dead ahead).
    const [nx, nz] = blocked.out;
    const along: Point = [-nz, nx];
    slide = w.slide !== 0 ? w.slide : shorterWay(blocked.o, w.at, along, target, radius);
    move = [along[0] * slide, along[1] * slide];
  }
  const at = settle([w.at[0] + move[0] * stride, w.at[1] + move[1] * stride], radius, data, solid);
  const left = Math.hypot(target[0] - at[0], target[1] - at[1]);
  const stuck = left > distance - stride * 0.25 ? w.stuckS + dtS : 0;
  if (stuck > stuckS) return { ...w, at, goal: null, ...still };
  const moved = Math.hypot(at[0] - w.at[0], at[1] - w.at[1]);
  let heading = moved > 1e-6 ? headingTo(w.at, at) : w.heading;
  if (!ghost) return { at, heading, goal, stuckS: stuck, slide };
  // Fresh ground: nearer the goal than they've yet been (a new goal starts that over).
  const before = same && w.held ? w.held.best : wayLeft(w.at, goal);
  const best = Math.min(before, wayLeft(at, goal));
  const to = goal.at;
  if (through) {
    return {
      at,
      heading,
      goal,
      stuckS: stuck,
      slide,
      held: { to, best, s: 0, through, out: false },
    };
  }
  // Held up: one of them by her starts the clock, and it runs on (though she backs off it, to go
  // round another way) till fresh ground pays it back.
  const by = others.some((o) => pushOut(o, at, radius + ghost.touch) !== null);
  const paid = (before - best) / (speed * ghost.headway);
  const s = Math.max(0, (w.held?.s ?? 0) + (by || (w.held?.s ?? 0) > 0 ? dtS : 0) - paid);
  if (s > 0 && distance > 1e-6) heading = headingTo(at, target);
  // (Not on her way to care for one: it picked a side she can get to, and she stands clear there.)
  if (s > ghost.heldS && goal.pet === null) {
    return {
      at,
      heading,
      goal,
      stuckS: 0,
      slide: 0,
      held: { to, best, s: 0, through: true, out: false },
    };
  }
  return { at, heading, goal, stuckS: stuck, slide, held: { to, best, s, through: false, out } };
}

/**
 * Whether a walker gets to their goal, walking there just as `walkStep` walks (round whatever's in
 * the way, `others` too, which stand still), `stepS` at a time, within `withinS`: false if they'd
 * be held up till they give up, or are still walking when it runs out. Given `ghost`, they walk
 * out of one of the `others` they're standing in, as `walkStep` has them, but never through one
 * that holds them up: it's whether they get there with the others solid.
 */
export function reaches(
  w: Walker,
  speed: number,
  radius: number,
  data: GameData,
  others: readonly Obstacle[],
  { stepS, withinS }: { stepS: number; withinS: number },
  ghost: Ghosting | null = null,
): boolean {
  const goal = w.goal;
  if (!goal) return true;
  const solid = ghost && { ...ghost, heldS: Infinity };
  let walker = w;
  for (let t = 0; t < withinS; t += stepS) {
    const next = walkStep(walker, speed, radius, stepS, data, others, solid);
    // Arriving, they stop where they are; giving up, they stop short.
    if (!next.goal) return apart(next.at, goal.at) <= data.walk.arrive;
    walker = next;
  }
  return false;
}
