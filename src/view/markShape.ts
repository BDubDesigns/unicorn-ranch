/**
 * The shapes of the marks (a unicorn's flank, a patch sewn on her shirt, the prize box's picture of
 * that shirt), as flat outlines with no three.js in them, so one drawing serves the 3D marks and
 * the page's pictures alike. Each is a list of closed polygons (points x, y, up positive) inside a
 * square `size` wide centred on the origin; where they overlap they're one shape (drawn in one
 * colour, so the overlap never shows).
 */
import { holidayDrawing, holidayShapes } from './holidayMarks';

export type Outline = [number, number][][];

/** The shapes there are; a mark in the data must be one of these (a unit test checks). */
export const markShapes: readonly string[] = [
  'heart',
  'star',
  'snowflake',
  'flower',
  'drop',
  'sun',
  'berry',
  // The holiday shirts' (`holidayMarks.ts`).
  ...holidayShapes,
];

/** Whether there's a drawing of this shape. */
export function isMarkShape(shape: string): boolean {
  return markShapes.includes(shape);
}

/** A mark's outline, `size` across. Throws for a shape with no drawing (the data's checked). */
export function markOutline(shape: string, size: number): Outline {
  const holiday = holidayDrawing(shape, size);
  if (holiday) return holiday.base;
  const s = size / 2;
  if (shape === 'heart') return [heart(s)];
  if (shape === 'star') return [star(s)];
  if (shape === 'snowflake') return snowflake(s);
  if (shape === 'flower') return flower(s);
  if (shape === 'drop') return [drop(s)];
  if (shape === 'sun') return sun(s);
  if (shape === 'berry') return berry(s);
  throw new Error(`No drawing of a ${shape} mark`);
}

/**
 * What's drawn over a mark in its accent colour (a tree's star, a ghost's face): empty for the
 * marks that are one colour, which is all but the holiday ones.
 */
export function markDetail(shape: string, size: number): Outline {
  return holidayDrawing(shape, size)?.detail ?? [];
}

/** An outline as an SVG path (y flipped: the page's y runs down). */
function svgPath(outline: Outline): string {
  return outline
    .map(
      (ring) =>
        ring
          .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${(-y).toFixed(2)}`)
          .join('') + 'Z',
    )
    .join('');
}

/** The outline as an SVG path (y flipped: the page's y runs down). */
export function markPath(shape: string, size: number): string {
  return svgPath(markOutline(shape, size));
}

/** What's drawn over it (`markDetail`) as an SVG path; empty for a mark that's one colour. */
export function markDetailPath(shape: string, size: number): string {
  return svgPath(markDetail(shape, size));
}

/** A heart: four soft curves, its point down. */
function heart(s: number): [number, number][] {
  type Point = [number, number];
  const curves: [Point, Point, Point, Point][] = [
    [
      [0, -s],
      [-s * 0.2, -s * 0.55],
      [-s, -s * 0.25],
      [-s, s * 0.25],
    ],
    [
      [-s, s * 0.25],
      [-s, s * 0.8],
      [-s * 0.2, s * 0.9],
      [0, s * 0.4],
    ],
    [
      [0, s * 0.4],
      [s * 0.2, s * 0.9],
      [s, s * 0.8],
      [s, s * 0.25],
    ],
    [
      [s, s * 0.25],
      [s, -s * 0.25],
      [s * 0.2, -s * 0.55],
      [0, -s],
    ],
  ];
  const points: [number, number][] = [];
  for (const [a, b, c, d] of curves) {
    // Ten steps a curve (each curve's last point is the next one's first).
    for (let i = 0; i < 10; i++) points.push(bezier(a, b, c, d, i / 10));
  }
  return centred(points);
}

/** A five-pointed star, a point straight up. */
function star(s: number): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? s : s * 0.45;
    const a = (i * Math.PI) / 5;
    points.push([Math.sin(a) * r, Math.cos(a) * r]);
  }
  return centred(points);
}

/**
 * A snowflake, chunky enough to read small: six arms from a hexagon in the middle, each with a
 * pair of branches in a V partway out (pieces that overlap, drawn as one).
 */
function snowflake(s: number): [number, number][][] {
  const arm = s * 0.17;
  const branch = s * 0.14;
  const pieces: [number, number][][] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    // The arm: a bar from the middle to the tip, its end rounded off a little.
    pieces.push(turned(bar(0, 0, 0, s * 0.94, arm), a));
    // Its V of branches, from 55% out, angled back toward the middle.
    for (const side of [-1, 1]) {
      const from: [number, number] = [0, s * 0.5];
      const to: [number, number] = [side * s * 0.33, s * 0.5 + s * 0.3];
      pieces.push(turned(bar(...from, ...to, branch), a));
    }
  }
  const hub: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    hub.push([Math.sin(a) * s * 0.3, Math.cos(a) * s * 0.3]);
  }
  pieces.push(hub);
  return pieces;
}

/**
 * A flower: five round petals, one straight up, round a round middle (overlapping circles, drawn
 * as one), its outline scalloped so it reads as a flower small.
 */
function flower(s: number): [number, number][][] {
  const pieces: [number, number][][] = [];
  const petal = s * 0.4;
  const out = s * 0.56;
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    pieces.push(circle(Math.sin(a) * out, Math.cos(a) * out, petal));
  }
  pieces.push(circle(0, 0, s * 0.42));
  // Centred on its bounding box, as the others are (five petals sit a little higher than low).
  const ys = pieces.flat().map(([, y]) => y);
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return pieces.map((ring) => ring.map(([x, y]) => [x, y - cy]));
}

/**
 * A drop of honey (Honeydrop's mark): round at the bottom, drawn up to a point at the top, a little
 * plump so it reads small (anticlockwise, 48 points).
 */
function drop(s: number): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i < 48; i++) {
    const t = (i * 2 * Math.PI) / 48;
    points.push([-s * 1.1 * Math.sin(t) * Math.sin(t / 2), s * Math.cos(t)]);
  }
  return centred(points);
}

/**
 * A sun (Sunnysnap's, queue 34): a round middle and eight pointed rays round it, chunky enough to
 * read small (pieces that overlap, drawn as one).
 */
function sun(s: number): [number, number][][] {
  const pieces: [number, number][][] = [circle(0, 0, s * 0.52)];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const half = Math.PI / 11;
    const r = s * 0.42;
    pieces.push([
      [Math.sin(a + half) * r, Math.cos(a + half) * r],
      [Math.sin(a) * s, Math.cos(a) * s],
      [Math.sin(a - half) * r, Math.cos(a - half) * r],
    ]);
  }
  return pieces;
}

/**
 * A strawberry (Berrybelle's, queue 35): a plump berry, broad at its shoulders and rounded to a
 * soft point at the bottom, with a crown of three pointed leaves over its top (pieces that overlap,
 * drawn as one, so it reads as a strawberry and not a heart even small).
 */
function berry(s: number): [number, number][][] {
  const body: [number, number][] = [];
  for (let i = 0; i < 48; i++) {
    const t = (i * 2 * Math.PI) / 48;
    // Wide at the top, narrowing to its point: an egg shape squeezed toward the bottom.
    const y = Math.cos(t);
    const wide = 0.62 + 0.28 * y;
    body.push([-s * 0.92 * Math.sin(t) * wide, s * 0.78 * y - s * 0.12]);
  }
  const crown: [number, number][][] = [];
  for (const a of [-0.9, 0, 0.9]) {
    const r = s * 0.42;
    const half = 0.32;
    const base = s * 0.58;
    crown.push([
      [Math.sin(a - half) * r * 0.5, base + Math.cos(a - half) * r * 0.2],
      [Math.sin(a) * r * 1.3, base + Math.cos(a) * r],
      [Math.sin(a + half) * r * 0.5, base + Math.cos(a + half) * r * 0.2],
    ]);
  }
  const pieces = [body, ...crown];
  const ys = pieces.flat().map(([, y]) => y);
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return pieces.map((ring) => ring.map(([x, y]) => [x, y - cy]));
}

/** A circle round (x, y), `r` across from its middle (anticlockwise, 24 points). */
function circle(x: number, y: number, r: number): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i * 2 * Math.PI) / 24;
    points.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  return points;
}

/** A bar `width` wide from one point to another, its ends cut square (anticlockwise). */
function bar(x0: number, y0: number, x1: number, y1: number, width: number): [number, number][] {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const nx = (-(y1 - y0) / length) * (width / 2);
  const ny = ((x1 - x0) / length) * (width / 2);
  return [
    [x0 - nx, y0 - ny],
    [x1 - nx, y1 - ny],
    [x1 + nx, y1 + ny],
    [x0 + nx, y0 + ny],
  ];
}

/** Points turned clockwise by `a` (radians) about the origin. */
function turned(points: [number, number][], a: number): [number, number][] {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return points.map(([x, y]) => [x * c + y * s, -x * s + y * c]);
}

/** A point on a cubic Bézier curve. */
function bezier(
  a: [number, number],
  b: [number, number],
  c: [number, number],
  d: [number, number],
  t: number,
): [number, number] {
  const u = 1 - t;
  const [ka, kb, kc, kd] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [
    ka * a[0] + kb * b[0] + kc * c[0] + kd * d[0],
    ka * a[1] + kb * b[1] + kc * c[1] + kd * d[1],
  ];
}

/** Moved so its bounding box is centred on the origin (as the flank's marks always were). */
function centred(points: [number, number][]): [number, number][] {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return points.map(([x, y]) => [x - cx, y - cy]);
}
