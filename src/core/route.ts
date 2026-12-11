/**
 * Finding a way round things on the ground: turned rectangles ("boxes") someone of a given radius
 * can't walk into. Their corners, grown by that radius and a little `margin` more, are the only
 * places a shortest way round them ever turns, so the way to a point is a straight line to it if
 * nothing's in between, else a line to the corner that starts the shortest chain of corners that
 * can see each other to it (a visibility graph). Corners inside another grown box (where two boxes
 * stand closer than someone that wide can pass between) aren't on any way: so it never leads into
 * the notch between them. Nothing here knows what the boxes are.
 */

/** A point on the ground: x, z (m). */
export type Point = readonly [number, number];

/** A rectangle on the ground, `half` its sizes, turned by `yaw` about y (as three.js turns things). */
export interface Box {
  at: Point;
  yaw: number;
  half: Point;
}

/** A point turned by `yaw` about y, from a box's frame. */
export function toWorld(o: Box, x: number, z: number): Point {
  const c = Math.cos(o.yaw);
  const s = Math.sin(o.yaw);
  return [o.at[0] + x * c + z * s, o.at[1] - x * s + z * c];
}

/** A world point in a box's own frame. */
export function toLocal(o: Box, p: Point): Point {
  const dx = p[0] - o.at[0];
  const dz = p[1] - o.at[1];
  const c = Math.cos(o.yaw);
  const s = Math.sin(o.yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}

/**
 * Whether the way from `a` to `b` (both in a box's own frame) passes through the inside of a
 * rectangle this big (half sizes), not just along its edge.
 */
export function crosses(a: Point, b: Point, hx: number, hz: number): boolean {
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

/** Whether a point is inside a box grown by `radius` (on its edge isn't). */
export function inside(o: Box, p: Point, radius: number): boolean {
  const [x, z] = toLocal(o, p);
  return Math.abs(x) < o.half[0] + radius - 1e-9 && Math.abs(z) < o.half[1] + radius - 1e-9;
}

/** Whether someone this wide walks straight from `a` to `b` without walking into any box. */
export function clearLine(a: Point, b: Point, boxes: readonly Box[], radius: number): boolean {
  return boxes.every(
    (o) =>
      // (A box whose round the line passes wide of can't be in the way: no turning it to check.)
      far(o, a, b, radius) ||
      !crosses(toLocal(o, a), toLocal(o, b), o.half[0] + radius, o.half[1] + radius),
  );
}

/** Whether the line from `a` to `b` passes wider of a box's middle than its corners reach, grown. */
function far(o: Box, a: Point, b: Point, radius: number): boolean {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length2 = dx * dx + dz * dz;
  const t =
    length2 > 0
      ? Math.max(0, Math.min(1, ((o.at[0] - a[0]) * dx + (o.at[1] - a[1]) * dz) / length2))
      : 0;
  const reach = Math.hypot(o.half[0], o.half[1]) + radius;
  return Math.hypot(a[0] + dx * t - o.at[0], a[1] + dz * t - o.at[1]) > reach;
}

/** The corners of a set of boxes (grown) and which of them see each other, for one radius. */
export interface Corners {
  boxes: readonly Box[];
  radius: number;
  nodes: Point[];
  /** For each node, the nodes it sees and how far each is. */
  links: { to: number; m: number }[][];
}

/**
 * Every box's corners, grown by `radius` and `margin` more, that someone this wide can stand on
 * (`keep`: on the ground, say) and that aren't inside another grown box; and which see which.
 */
export function cornersOf(
  boxes: readonly Box[],
  radius: number,
  margin: number,
  keep: (p: Point) => boolean,
): Corners {
  const nodes: Point[] = [];
  for (const o of boxes) {
    const hx = o.half[0] + radius + margin;
    const hz = o.half[1] + radius + margin;
    for (const [x, z] of [
      [hx, hz],
      [-hx, hz],
      [-hx, -hz],
      [hx, -hz],
    ] as const) {
      const p = toWorld(o, x, z);
      if (keep(p) && boxes.every((b) => !inside(b, p, radius))) nodes.push(p);
    }
  }
  const links: { to: number; m: number }[][] = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      if (!a || !b || !clearLine(a, b, boxes, radius)) continue;
      const m = Math.hypot(b[0] - a[0], b[1] - a[1]);
      links[i]?.push({ to: j, m });
      links[j]?.push({ to: i, m });
    }
  }
  return { boxes, radius, nodes, links };
}

/** How far each corner is from `to`, going corner to corner (Infinity if it can't get there). */
function toward(corners: Corners, to: Point): number[] {
  const { nodes, links, boxes, radius } = corners;
  const far = nodes.map((n) =>
    clearLine(n, to, boxes, radius) ? Math.hypot(to[0] - n[0], to[1] - n[1]) : Infinity,
  );
  const done = nodes.map(() => false);
  for (;;) {
    // The nearest corner not yet settled (every corner it links to gets no nearer than that).
    let next = -1;
    let least = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const m = far[i] ?? Infinity;
      if (!done[i] && m < least) {
        next = i;
        least = m;
      }
    }
    if (next < 0) return far;
    done[next] = true;
    const base = far[next] ?? Infinity;
    for (const { to: j, m } of links[next] ?? []) {
      if (base + m < (far[j] ?? Infinity)) far[j] = base + m;
    }
  }
}

/** The last few goals' distances (each frame of a walk asks about the same goal). */
const memo = new WeakMap<Corners, Map<string, number[]>>();
const memoSize = 32;

function towardMemo(corners: Corners, to: Point): number[] {
  let seen = memo.get(corners);
  if (!seen) {
    seen = new Map();
    memo.set(corners, seen);
  }
  const key = `${to[0]},${to[1]}`;
  let far = seen.get(key);
  if (!far) {
    far = toward(corners, to);
    if (seen.size >= memoSize) seen.clear();
    seen.set(key, far);
  }
  return far;
}

/**
 * Where someone at `from` heads next on the shortest way to `to`, round the boxes: `to` itself if
 * nothing's in between; else the first corner on the way (one they're standing on doesn't count).
 * Null if there's no way there round the corners (they're hemmed in, or it is).
 */
export function nextOnWay(from: Point, to: Point, corners: Corners): Point | null {
  const { nodes, boxes, radius } = corners;
  if (clearLine(from, to, boxes, radius)) return to;
  const left = towardMemo(corners, to);
  // In order of the whole way's length: the first corner they can see is the way.
  const whole = nodes.map((n, i) => {
    const away = Math.hypot(n[0] - from[0], n[1] - from[1]);
    return away > 1e-3 ? away + (left[i] ?? Infinity) : Infinity;
  });
  for (;;) {
    let best = -1;
    for (let i = 0; i < whole.length; i++) {
      if ((whole[i] ?? Infinity) < (best < 0 ? Infinity : (whole[best] ?? Infinity))) best = i;
    }
    const n = nodes[best];
    if (!n) return null;
    if (clearLine(from, n, boxes, radius)) return n;
    whole[best] = Infinity;
  }
}
