import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ranch } from '../data';
import { canopyPuffs } from './canopy';
import type { Leaf } from './door';
import { Parts } from './parts';

/** Any building's walls, roof and colours (a doorway or not). */
type Building = Omit<Ranch['spots']['house'], 'doorway'>;
type House = Ranch['spots']['house'];
type Barn = Ranch['spots']['stable'];
type SchoolHouse = Ranch['spots']['school'];
type Vent = Omit<Barn['vent'], 'rise'>;
type Fixture = Ranch['spots']['trough'];

// The ranch's buildings, trough and feed bin, as chunky toys from rounded shapes (like Lara and the
// owl), in the palette's colours. Each is built facing +z with its middle on the origin, then set on
// its spot. Sizes come from the data; where the door and windows go is worked out from them.

/** A rounded box: soft edges read as plush and stuffed. */
export function box(
  width: number,
  height: number,
  depth: number,
  round = 0.08,
): THREE.BufferGeometry {
  const radius = Math.min(round, width / 2, height / 2, depth / 2);
  // Two steps round each edge: soft enough at the ranch's distance, at half the triangles of three.
  return new RoundedBoxGeometry(width, height, depth, 2, radius);
}

/**
 * A pitched roof with soft edges. `front`: its gable (the triangle) faces the front, as a barn's
 * does; otherwise it faces the sides and the front sees the slope.
 */
function roof(b: Building, front: boolean, overhang: number): THREE.BufferGeometry {
  const [width, , depth] = b.size;
  const span = (front ? width : depth) / 2 + overhang;
  const length = (front ? depth : width) + overhang * 2;
  const shape = new THREE.Shape();
  shape.moveTo(-span, 0);
  shape.lineTo(span, 0);
  shape.lineTo(0, b.roofHeight);
  shape.closePath();
  const bevel = 0.07;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: length - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geometry.translate(0, 0, -(length - bevel * 2) / 2);
  if (!front) geometry.rotateY(Math.PI / 2);
  return geometry;
}

/** A window with a white frame, on a wall facing +z at `z`. */
function window(parts: Parts, b: Building, x: number, y: number, z: number, size: number): void {
  parts.add(box(size + 0.12, size + 0.12, 0.06, 0.03), b.colours['trim'] ?? 'trim', [x, y, z]);
  parts.add(box(size, size, 0.08, 0.03), b.colours['window'] ?? 'window', [x, y, z + 0.01]);
}

/** A round window high in a gable. */
function roundWindow(parts: Parts, b: Building, y: number, z: number, radius: number): void {
  const ring = new THREE.TorusGeometry(radius, 0.06, 8, 24);
  parts.add(ring, b.colours['trim'] ?? 'trim', [0, y, z]);
  const pane = new THREE.CylinderGeometry(radius, radius, 0.06, 24);
  parts.add(pane, b.colours['window'] ?? 'window', [0, y, z - 0.01], [Math.PI / 2, 0, 0]);
}

/**
 * A horseshoe's outlines, its middle on the origin (Brandon, Dec 9: "a true horse shoe shape"):
 * the band (a U, round at the bottom, its arms straight up, each tip flaring out in a little heel),
 * the opening inside it (up to the tips, so it's clearly open at the top), and where its nail holes
 * go along the band.
 */
export function horseshoeShapes(vent: Vent): {
  band: THREE.Shape;
  hole: THREE.Shape;
  nails: [number, number][];
} {
  const { width, height, band, flare } = vent;
  const outer = width / 2;
  const inner = outer - band;
  const heel = band * 0.55;
  // Laid out round the bottom half circle's middle, then moved so the whole shoe's on the origin.
  const top = height - outer - heel;
  const down = -(top + heel - outer) / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-outer, top + down);
  shape.lineTo(-outer, down);
  shape.absarc(0, down, outer, Math.PI, Math.PI * 2, false);
  shape.lineTo(outer, top + down);
  shape.lineTo(outer + flare, top + heel + down);
  shape.lineTo(inner, top + heel + down);
  shape.lineTo(inner, down);
  shape.absarc(0, down, inner, 0, Math.PI, true);
  shape.lineTo(-inner, top + heel + down);
  shape.lineTo(-outer - flare, top + heel + down);
  shape.closePath();
  const hole = new THREE.Shape();
  hole.moveTo(-inner, top + heel + down);
  hole.lineTo(-inner, down);
  hole.absarc(0, down, inner, Math.PI, Math.PI * 2, false);
  hole.lineTo(inner, top + heel + down);
  hole.closePath();
  // Nail holes along the band's middle: up each arm and round the bottom, none on the heels.
  const middle = outer - band / 2;
  const nails: [number, number][] = [];
  const count = vent.nails;
  for (let i = 0; i < count; i++) {
    // Evenly from one arm's top, round the bottom, to the other's.
    const t = (i + 0.5) / count;
    const armLength = top * 0.8;
    const arc = Math.PI * middle;
    const along = t * (arc + armLength * 2);
    if (along < armLength) nails.push([-middle, top * 0.8 - along + down]);
    else if (along > armLength + arc) nails.push([middle, along - armLength - arc + down]);
    else {
      const angle = Math.PI + (along - armLength) / middle;
      nails.push([Math.cos(angle) * middle, Math.sin(angle) * middle + down]);
    }
  }
  return { band: shape, hole, nails };
}

/**
 * A horseshoe vent facing +z with its middle at (x, y, z): the shoe in `colours.band` with its
 * nail holes in `colours.nails`, round its opening in `colours.hole` (or none, for an opening drawn
 * apart: the daylight in it, from inside).
 */
export function horseshoe(
  parts: Parts,
  vent: Vent,
  colours: { band: string; nails: string; hole: string | null },
  at: readonly [number, number, number],
): void {
  const [x, y, z] = at;
  const { band, hole, nails } = horseshoeShapes(vent);
  if (colours.hole !== null) parts.add(new THREE.ShapeGeometry(hole, 12), colours.hole, [x, y, z]);
  const depth = 0.04;
  const shoe = new THREE.ExtrudeGeometry(band, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 14,
  });
  parts.add(shoe, colours.band, [x, y, z + 0.005]);
  for (const [nx, ny] of nails) {
    parts.add(new THREE.CircleGeometry(vent.band * 0.12, 8), colours.nails, [
      x + nx,
      y + ny,
      z + depth + 0.02,
    ]);
  }
}

/**
 * The stable: a red barn with its gable to the front (Brandon, Dec 9). White trim on its corners
 * and edges, a deep dark doorway (its doors, which swing, are built apart: `stableDoors`), a
 * darker roof of two slabs over a red gable, and a horseshoe vent high in the gable.
 */
/**
 * The walls of a building with a doorway in the middle of its front, `doorway.size` (width,
 * height) and `doorway.depth` deep: the building behind the doorway, then either side of it and
 * over it, as deep as it; and inside the doorway, dark, its back, sides, top and floor (open to the
 * front, so its door can be seen swinging in).
 */
function doorwayWalls(
  parts: Parts,
  b: {
    size: readonly [number, number, number];
    doorway: { size: readonly [number, number]; depth: number };
  },
  wall: string,
  dark: string,
): void {
  const [width, height, depth] = b.size;
  const front = depth / 2;
  const [ow, oh] = b.doorway.size;
  const deep = b.doorway.depth;
  parts.add(box(width, height, depth - deep, 0.14), wall, [0, height / 2, -deep / 2]);
  const side = (width - ow) / 2;
  for (const s of [-1, 1]) {
    parts.add(box(side, height, deep + 0.1, 0.05), wall, [
      s * (ow / 2 + side / 2),
      height / 2,
      front - deep / 2 - 0.05,
    ]);
  }
  parts.add(box(ow + 0.1, height - oh, deep + 0.1, 0.05), wall, [
    0,
    oh + (height - oh) / 2,
    front - deep / 2 - 0.05,
  ]);
  parts.add(box(ow + 0.02, oh, 0.04, 0.01), dark, [0, oh / 2, front - deep + 0.02]);
  for (const s of [-1, 1]) {
    parts.add(box(0.03, oh, deep, 0.01), dark, [s * (ow / 2 - 0.015), oh / 2, front - deep / 2]);
  }
  parts.add(box(ow, 0.03, deep, 0.01), dark, [0, oh - 0.015, front - deep / 2]);
  parts.add(box(ow, 0.02, deep, 0.005), dark, [0, 0.01, front - deep / 2]);
}

export function stable(b: Barn): Parts {
  const [width, height, depth] = b.size;
  const c = (part: string): string => b.colours[part] ?? 'trim';
  const parts = new Parts();
  const front = depth / 2;
  const [ow, oh] = b.doorway.size;
  const t = b.trim;
  const dark = c('doorway');
  // The walls round the doorway, dark inside it.
  doorwayWalls(parts, b, c('wall'), dark);
  // The gable, red, and the roof's two slabs over it, overhanging, with a cap on the ridge.
  const rise = b.roofHeight;
  const gable = new THREE.Shape();
  gable.moveTo(-width / 2, 0);
  gable.lineTo(width / 2, 0);
  gable.lineTo(0, rise);
  gable.closePath();
  const prism = new THREE.ExtrudeGeometry(gable, { depth, bevelEnabled: false });
  prism.translate(0, 0, -depth / 2);
  parts.add(prism, c('wall'), [0, height - 0.01, 0]);
  const half = width / 2;
  const slope = Math.hypot(half, rise);
  const tilt = Math.atan2(rise, half);
  const overhang = 0.25;
  const thick = 0.14;
  for (const s of [-1, 1]) {
    // Along the slope from the ridge, out past the eaves, lying on top of the gable.
    const along = (slope + overhang) / 2 - 0.04;
    const [dx, dy] = [s * Math.cos(tilt), -Math.sin(tilt)];
    const [nx, ny] = [s * Math.sin(tilt), Math.cos(tilt)];
    parts.add(
      box(slope + overhang, thick, depth + overhang * 2, 0.05),
      c('roof'),
      [dx * along + (nx * thick) / 2, height + rise + dy * along + (ny * thick) / 2, 0],
      [0, 0, -s * tilt],
    );
    // White trim down the front gable's edge, under the roof's.
    parts.add(
      box(slope, t, 0.06, 0.02),
      c('trim'),
      [
        (dx * slope) / 2 - (nx * t) / 2,
        height + rise + (dy * slope) / 2 - (ny * t) / 2,
        front + 0.03,
      ],
      [0, 0, -s * tilt],
    );
  }
  parts.add(box(0.22, 0.12, depth + overhang * 2, 0.04), c('roof'), [0, height + rise + 0.1, 0]);
  // White trim: up each corner, across the top of the front wall, and round the doorway.
  for (const [x, z] of [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ] as const) {
    parts.add(box(t, height, t, 0.03), c('trim'), [
      x * (half - t / 2 + 0.03),
      height / 2,
      z * (front - t / 2 + 0.03),
    ]);
  }
  parts.add(box(width + 0.06, t, 0.06, 0.02), c('trim'), [0, height - t / 2, front + 0.03]);
  for (const s of [-1, 1]) {
    parts.add(box(t, oh + t, 0.08, 0.02), c('trim'), [s * (ow / 2 + t / 2), (oh + t) / 2, front]);
  }
  parts.add(box(ow + t * 2, t, 0.08, 0.02), c('trim'), [0, oh + t / 2, front]);
  // The horseshoe vent, upstairs.
  horseshoe(parts, b.vent, { band: c('trim'), nails: dark, hole: dark }, [
    0,
    height + rise * b.vent.rise,
    front + 0.01,
  ]);
  return parts.place(b.at, b.yaw);
}

/**
 * The barn's two doors, each built in its hinge's own frame (the hinge on the y axis, the door
 * reaching across the doorway from it, its face to +z), to be set at `hinge` (x, z in the barn's
 * frame, from its middle) and swung: brown planks, with rails across the top and bottom and an X
 * brace between. `side` is which side its hinge is on (-1 left, 1 right).
 */
export function stableDoors(b: Barn): Leaf[] {
  const [ow, oh] = b.doorway.size;
  const front = b.size[2] / 2;
  const width = ow / 2 - 0.02;
  const height = oh - 0.03;
  const planks = 4;
  const gap = 0.018;
  const plank = (width - gap * (planks - 1)) / planks;
  const door = b.colours['door'] ?? 'door';
  const brace = b.colours['brace'] ?? 'trim';
  return ([-1, 1] as const).map((side) => {
    // The door reaches across from its hinge, toward the doorway's middle.
    const dir = -side;
    const parts = new Parts();
    for (let i = 0; i < planks; i++) {
      parts.add(box(plank, height, 0.06, 0.02), door, [
        dir * (plank / 2 + i * (plank + gap)),
        height / 2 + 0.015,
        0,
      ]);
    }
    const rail = 0.12;
    for (const y of [rail / 2 + 0.06, height - rail / 2 - 0.03]) {
      parts.add(box(width, rail, 0.04, 0.015), brace, [(dir * width) / 2, y, 0.045]);
    }
    const spanX = width - rail;
    const spanY = height - rail * 2 - 0.12;
    const length = Math.hypot(spanX, spanY);
    const angle = Math.atan2(spanY, spanX);
    for (const a of [angle, -angle]) {
      parts.add(
        box(length, rail * 0.8, 0.035, 0.012),
        brace,
        [(dir * width) / 2, height / 2 + 0.015, 0.05],
        [0, 0, a],
      );
    }
    return { side, hinge: [side * (ow / 2), front - 0.06] as const, parts };
  });
}

/**
 * Lara's house: a cottage with its gable to the front, a doorway in the middle (its door swings in:
 * see `houseDoor`) with white trim round it, a window either side, a round window high in the
 * gable, and a chimney.
 */
export function house(b: House): Parts {
  const [width, height, depth] = b.size;
  const parts = new Parts();
  const front = depth / 2;
  doorwayWalls(parts, b, b.colours['wall'] ?? 'trim', b.colours['doorway'] ?? 'doorway');
  parts.add(roof(b, true, 0.25), b.colours['roof'] ?? 'trim', [0, height - 0.02, 0]);
  doorTrim(parts, b, front);
  for (const side of [-1, 1]) window(parts, b, side * width * 0.33, height * 0.56, front, 0.4);
  roundWindow(parts, b, height + b.roofHeight * 0.38, front + 0.3, 0.22);
  // The chimney pokes up through the roof's right slope.
  const x = width * 0.25;
  const roofAt = b.roofHeight * (1 - x / (width / 2 + 0.25));
  parts.add(box(0.36, 1, 0.36, 0.06), b.colours['chimney'] ?? 'chimney', [
    x,
    height + roofAt,
    -depth * 0.15,
  ]);
  return parts.place(b.at, b.yaw);
}

/**
 * The schoolhouse: its slope to the front, a doorway between two windows (its door swings in: see
 * `schoolDoor`), white trim round it, and a bell on top.
 */
export function school(b: SchoolHouse): Parts {
  const [width, height] = b.size;
  const front = b.size[2] / 2;
  const parts = new Parts();
  const trim = b.colours['trim'] ?? 'trim';
  doorwayWalls(parts, b, b.colours['wall'] ?? 'trim', b.colours['doorway'] ?? 'doorway');
  parts.add(roof(b, false, 0.25), b.colours['roof'] ?? 'trim', [0, height - 0.02, 0]);
  doorTrim(parts, b, front);
  for (const side of [-1, 1]) window(parts, b, side * width * 0.3, height * 0.55, front, 0.48);
  // The bell tower on the ridge: a base, four posts, a pointed roof, and the bell hanging inside.
  const ridge = height + b.roofHeight - 0.1;
  parts.add(box(0.8, 0.16, 0.8, 0.05), trim, [0, ridge + 0.08, 0]);
  for (const [x, z] of [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ] as const) {
    parts.add(box(0.1, 0.55, 0.1, 0.03), trim, [x * 0.32, ridge + 0.43, z * 0.32]);
  }
  const top = new THREE.ConeGeometry(0.62, 0.6, 4, 1);
  parts.add(top, b.colours['roof'] ?? 'trim', [0, ridge + 1, 0], [0, Math.PI / 4, 0]);
  const bell = new THREE.CylinderGeometry(0.1, 0.2, 0.28, 16);
  parts.add(bell, b.colours['bell'] ?? 'bell', [0, ridge + 0.4, 0]);
  return parts.place(b.at, b.yaw);
}

/** White trim round a doorway in the middle of a building's front: up each side and across the top. */
function doorTrim(parts: Parts, b: SchoolHouse | House, front: number): void {
  const trim = b.colours['trim'] ?? 'trim';
  const [ow, oh] = b.doorway.size;
  const t = 0.08;
  for (const s of [-1, 1]) {
    parts.add(box(t, oh + t, 0.07, 0.02), trim, [s * (ow / 2 + t / 2), (oh + t) / 2, front]);
  }
  parts.add(box(ow + t * 2, t, 0.07, 0.02), trim, [0, oh + t / 2, front]);
}

/**
 * The schoolhouse's door (and Lara's front door, the same kind), one leaf hinged on the left of
 * its doorway, built in its hinge's frame (as the barn's: see `stableDoors`): a painted door with
 * two raised panels and a round brass knob.
 */
export function schoolDoor(b: SchoolHouse | House): Leaf[] {
  const [ow, oh] = b.doorway.size;
  const front = b.size[2] / 2;
  const width = ow - 0.03;
  const height = oh - 0.03;
  const door = b.colours['door'] ?? 'door';
  const parts = new Parts();
  // Its hinge on the left: the door reaches right across the doorway from it.
  parts.add(box(width, height, 0.06, 0.02), door, [width / 2, height / 2 + 0.015, 0]);
  const panel = width * 0.62;
  for (const [y, h] of [
    [height * 0.72, height * 0.32],
    [height * 0.3, height * 0.36],
  ] as const) {
    parts.add(box(panel, h, 0.03, 0.02), door, [width / 2, y, 0.035]);
  }
  const knob = new THREE.SphereGeometry(0.035, 12, 8);
  parts.add(knob, b.colours['knob'] ?? 'brass', [width - 0.09, height * 0.48, 0.07]);
  return [{ side: -1, hinge: [-ow / 2 + 0.01, front - 0.06] as const, parts }];
}

/** How thick an open box's walls are (m), centred on its edges (its `size`). */
const boxWall = 0.08;

/** An open box (a bottom and four sides) for a trough or a bin, with feet. */
function openBox(parts: Parts, f: Fixture, wood: string, feet: string): void {
  const [length, height, width] = f.size;
  const wall = boxWall;
  const lift = 0.1;
  parts.add(box(length, wall, width, 0.03), wood, [0, lift + wall / 2, 0]);
  for (const side of [-1, 1]) {
    parts.add(box(length, height, wall, 0.04), wood, [0, lift + height / 2, side * (width / 2)]);
    parts.add(box(wall, height, width, 0.04), wood, [side * (length / 2), lift + height / 2, 0]);
    parts.add(box(0.16, lift + 0.04, width * 0.9, 0.03), feet, [
      side * (length / 2 - 0.2),
      (lift + 0.04) / 2,
      0,
    ]);
  }
}

/**
 * Where a tap's moving parts are, on its post `x` m along its spot's own frame: the valve wheel's
 * middle and radius (it faces out the front, +z), the pressure gauge on top of the post (its
 * face's middle and radius, facing +z), and the end of the hose curled on the grass (where the
 * hose in her hand runs from). The trough's and the orchard's tap are the same.
 */
export interface ValveShape {
  wheel: { at: THREE.Vector3; radius: number };
  gauge: { at: THREE.Vector3; radius: number };
  hoseEnd: THREE.Vector3;
}

export function valveShape(x: number): ValveShape {
  return {
    wheel: { at: new THREE.Vector3(x, 0.72, 0.13), radius: 0.17 },
    gauge: { at: new THREE.Vector3(x, 1.2, 0.05), radius: 0.12 },
    hoseEnd: new THREE.Vector3(x + 0.1, 0.05, 0.42),
  };
}

/**
 * Where the trough's moving parts are, in its own frame (m): its tap's (on the post past its end),
 * the water's floor, its top when full and its size across, and the top of its walls.
 */
export interface TroughShape extends ValveShape {
  water: { floor: number; top: number; length: number; width: number };
  /** The height of the top of its walls (m). */
  rim: number;
}

/** How far past the trough's end its tap's post stands (m). */
const postOut = 0.35;

export function troughShape(f: Fixture): TroughShape {
  const [length, height, width] = f.size;
  return {
    ...valveShape(length / 2 + postOut),
    water: { floor: 0.18, top: 0.1 + height * 0.9, length: length - 0.12, width: width - 0.12 },
    rim: 0.1 + height,
  };
}

/**
 * A tap's post, `x` m along: a round post with a cap and a collar, and the gauge's stem on top. No
 * spout: the water comes out of the hose, which is fixed to the post's foot with a brass coupling
 * and lies in a loose curl on the grass in front. The valve wheel and gauge move, so they're drawn
 * on their own (see Hose).
 */
function valvePost(parts: Parts, x: number, c: (part: string) => string): void {
  parts.add(new THREE.CylinderGeometry(0.075, 0.09, 1, 16), c('post'), [x, 0.5, 0]);
  parts.add(new THREE.SphereGeometry(0.085, 16, 10), c('post'), [x, 1.0, 0]);
  parts.add(
    new THREE.TorusGeometry(0.085, 0.022, 8, 20),
    c('valve'),
    [x, 0.86, 0],
    [Math.PI / 2, 0, 0],
  );
  parts.add(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10), c('post'), [x, 1.08, 0]);
  parts.add(
    new THREE.CylinderGeometry(0.06, 0.06, 0.07, 12),
    c('coupling'),
    [x, 0.07, 0.08],
    [Math.PI / 2, 0, 0],
  );
  // The hose: from the post's foot, in a loose curl on the grass in front.
  const curve = new THREE.CatmullRomCurve3(
    [
      [x, 0.06, 0.08],
      [x + 0.35, 0.05, 0.4],
      [x + 0.1, 0.05, 0.75],
      [x - 0.35, 0.05, 0.6],
      [x - 0.25, 0.05, 0.3],
      [x + 0.1, 0.05, 0.42],
    ].map(([px, py, pz]) => new THREE.Vector3(px, py, pz)),
  );
  parts.add(new THREE.TubeGeometry(curve, 48, 0.045, 8, false), c('hose'));
}

/**
 * The trough, with its tap's post past its end and the hose curled on the grass. The water and the
 * valve wheel move, so they're drawn on their own (see TroughView), not merged in here.
 */
export function trough(f: Fixture): Parts {
  const [length] = f.size;
  const c = (part: string): string => f.colours[part] ?? 'trim';
  const parts = new Parts();
  openBox(parts, f, c('wood'), c('post'));
  valvePost(parts, length / 2 + postOut, c);
  return parts.place(f.at, f.yaw);
}

/** The orchard's tap: a post like the trough's, its hose curled on the grass in front. */
export function tap(f: Fixture): Parts {
  const c = (part: string): string => f.colours[part] ?? 'trim';
  const parts = new Parts();
  valvePost(parts, 0, c);
  return parts.place(f.at, f.yaw);
}

/** The sign home. */
type Sign = Ranch['spots']['sign'];

/**
 * The sign home: a big board on two posts, pointed at its left end (toward home, -x), with a little
 * stable on it and a fat arrow pointing the way, on a white backing so it stands out from the
 * grass and trees. Built facing +z, set on its spot.
 */
export function signpost(f: Sign): Parts {
  const c = (part: string): string => f.colours[part] ?? 'trim';
  const [width, height, depth] = f.size;
  const parts = new Parts();
  const middle = f.height + height / 2;
  for (const side of [-1, 1]) {
    parts.add(new THREE.CylinderGeometry(0.06, 0.07, middle + height * 0.3, 10), c('post'), [
      side * width * 0.3,
      (middle + height * 0.3) / 2,
      -depth / 2,
    ]);
  }
  // The board: a pointed shape (the point at its left end), on a white backing a little bigger.
  const pointed = (w: number, h: number, point: number): THREE.Shape => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(-w / 2 + point, h / 2);
    shape.lineTo(w / 2, h / 2);
    shape.lineTo(w / 2, -h / 2);
    shape.lineTo(-w / 2 + point, -h / 2);
    shape.closePath();
    return shape;
  };
  const slab = (shape: THREE.Shape, thick: number): THREE.BufferGeometry =>
    new THREE.ExtrudeGeometry(shape, {
      depth: thick,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 1,
    });
  const point = height * 0.45;
  parts.add(slab(pointed(width + 0.1, height + 0.1, point + 0.04), depth * 0.5), c('trim'), [
    0,
    middle,
    -depth / 2,
  ]);
  parts.add(slab(pointed(width, height, point), depth * 0.5), c('board'), [
    0,
    middle,
    -depth * 0.15,
  ]);
  const front = depth * 0.5;
  // The arrow, pointing home: a head and a shaft, on the left half.
  const arrow = new THREE.Shape();
  const ax = -width * 0.08;
  const head = height * 0.3;
  arrow.moveTo(ax - width * 0.3, 0);
  arrow.lineTo(ax - width * 0.3 + head, head);
  arrow.lineTo(ax - width * 0.3 + head, head * 0.45);
  arrow.lineTo(ax, head * 0.45);
  arrow.lineTo(ax, -head * 0.45);
  arrow.lineTo(ax - width * 0.3 + head, -head * 0.45);
  arrow.lineTo(ax - width * 0.3 + head, -head);
  arrow.closePath();
  parts.add(slab(arrow, 0.02), c('arrow'), [0, middle, front - 0.01]);
  // The little stable, on the right half: its walls, a roof with its gable to the front, a door.
  const sx = width * 0.24;
  const wall = height * 0.42;
  const across = height * 0.6;
  parts.add(box(across, wall, 0.04, 0.02), c('wall'), [sx, middle - height * 0.12, front + 0.01]);
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-across * 0.62, 0);
  roofShape.lineTo(across * 0.62, 0);
  roofShape.lineTo(0, height * 0.3);
  roofShape.closePath();
  parts.add(slab(roofShape, 0.03), c('roof'), [
    sx,
    middle - height * 0.12 + wall / 2,
    front - 0.01,
  ]);
  parts.add(box(across * 0.36, wall * 0.62, 0.05, 0.015), c('door'), [
    sx,
    middle - height * 0.12 - wall * 0.19,
    front + 0.02,
  ]);
  return parts.place(f.at, f.yaw);
}

/**
 * The orchard's plots: each a low bed with a wooden edge. The red tree's is soil, smooth, its
 * tree's soil mound in the middle; the seed plots' soil is their own (tilled into ridges, then dug
 * and planted: see PlotView), so here they're only the edge round a gap in the grass.
 */
export function plots(ranch: Ranch): Parts {
  const { at, size, colours } = ranch.plots;
  const c = (part: string): string => colours[part] ?? 'soil';
  const [w, d] = size;
  const parts = new Parts();
  const [tx, tz] = ranch.spots.tree.at;
  for (const [x, z] of at) {
    const plot = new Parts();
    const planted = Math.hypot(x - tx, z - tz) < 1e-6;
    if (planted) plot.add(box(w, 0.03, d, 0.01), c('soil'), [0, 0.015, 0]);
    for (const side of [-1, 1]) {
      plot.add(box(w + 0.1, 0.1, 0.08, 0.03), c('edge'), [0, 0.05, (side * (d + 0.02)) / 2]);
      plot.add(box(0.08, 0.1, d, 0.03), c('edge'), [(side * (w + 0.02)) / 2, 0.05, 0]);
    }
    parts.take(plot.place([x, z], 0));
  }
  return parts;
}

/** The manger by the stable, where hay goes, and the hay pile beside it. */
type Manger = Ranch['spots']['feed'];

/**
 * Where the manger's hay goes, in its own frame (m): its floor, the top of its walls, and inside;
 * and its whole top, to the outsides of its walls (`outer`, length then width).
 */
export interface MangerShape {
  floor: number;
  rim: number;
  length: number;
  width: number;
  outer: [number, number];
}

export function mangerShape(f: Manger): MangerShape {
  const [length, height, width] = f.size;
  return {
    floor: 0.18,
    rim: 0.1 + height,
    length: length - 0.16,
    width: width - 0.16,
    outer: [length + boxWall, width + boxWall],
  };
}

/**
 * The manger (an open wooden box, like the trough) and the hay pile beside it: a heap of straw
 * from squashed round puffs, with a few stray strands. The hay in the manger grows and bounces, so
 * it's drawn on its own (see HayView), not merged in here.
 */
export function feed(f: Manger): Parts {
  const c = (part: string): string => f.colours[part] ?? 'trim';
  const parts = new Parts();
  openBox(parts, f, c('wood'), c('wood'));
  const { at, radius, height } = f.pile;
  // The pile: a ring of low puffs round a tall middle one, squashed into a soft mound.
  parts.add(
    new THREE.SphereGeometry(1, 18, 12).scale(radius * 0.8, height, radius * 0.8),
    c('hay'),
    [at, 0, 0],
  );
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + 0.3;
    const r = radius * 0.62;
    const size = radius * (0.42 + 0.08 * Math.sin(i * 2.1));
    parts.add(
      new THREE.SphereGeometry(1, 12, 8).scale(size, size * 0.8, size),
      i % 3 === 0 ? c('hayDark') : c('hay'),
      [at + Math.cos(angle) * r, size * 0.45, Math.sin(angle) * r],
    );
  }
  // Stray strands lying round its foot.
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const r = radius * (1.0 + 0.15 * Math.sin(i * 3.7));
    parts.add(
      new THREE.CylinderGeometry(0.008, 0.008, 0.22, 4),
      c('hayDark'),
      [at + Math.cos(angle) * r, 0.02, Math.sin(angle) * r],
      [Math.PI / 2, 0, angle + 0.6],
    );
  }
  return parts.place(f.at, f.yaw);
}

/** Her apple tree. */
type AppleTree = Ranch['spots']['tree'];

/**
 * The apple tree's trunk and leafy canopy: a tapered trunk and a round crown of leafy puffs, in the
 * tree's own frame (it sways when she shakes it, so TreeView sets it on its spot). Its soil, apples
 * and basket change as it grows, so they're drawn on their own (see TreeView), not merged in here.
 */
export function appleTree(t: AppleTree): Parts {
  const c = (part: string): string => t.colours[part] ?? 'trim';
  const parts = new Parts();
  const { trunk, canopy } = t;
  parts.add(
    new THREE.CylinderGeometry(trunk.radius * 0.75, trunk.radius, canopy.at, 10),
    c('bark'),
    [0, canopy.at / 2, 0],
  );
  // The crown: its puffs (the big middle one a little smoother).
  for (const [i, puff] of canopyPuffs(canopy).entries()) {
    const segments: [number, number] = i === 0 ? [18, 12] : [14, 10];
    parts.add(new THREE.SphereGeometry(puff.radius, ...segments), c('leaf'), puff.center.toArray());
  }
  return parts;
}

/** The wedding arch. */
type Arch = Ranch['spots']['arch'];

/**
 * The wedding arch (queue 24): two white posts and a round top, twined with flowers in turns
 * through its colours and a few leaves, and the owl's tall stump under it (`stump` m out of its
 * front, its top `perch` m up: he marries them from up there, above their heads). Built facing
 * +z, set on its spot.
 */
export function weddingArch(f: Arch, stump: number, perch: number, owl = true): Parts {
  const c = (part: string): string => f.colours[part] ?? 'trim';
  const [width, height] = f.size;
  const parts = new Parts();
  const radius = width / 2;
  const rise = height - radius;
  for (const side of [-1, 1]) {
    parts.add(new THREE.CylinderGeometry(f.post, f.post * 1.2, rise, 10), c('wood'), [
      side * radius,
      rise / 2,
      0,
    ]);
  }
  parts.add(new THREE.TorusGeometry(radius, f.post, 8, 28, Math.PI), c('wood'), [0, rise, 0]);
  // Flowers all the way round the top and down the posts, a leaf between each.
  const flower = f.post * 2.1;
  const along = Math.PI * radius + rise * 2;
  const count = Math.round(along / (flower * 2.2));
  for (let i = 0; i <= count; i++) {
    const d = (i / count) * along;
    let x: number;
    let y: number;
    if (d < rise) {
      x = -radius;
      y = d;
    } else if (d > rise + Math.PI * radius) {
      x = radius;
      y = along - d;
    } else {
      const a = Math.PI - (d - rise) / radius;
      x = Math.cos(a) * radius;
      y = rise + Math.sin(a) * radius;
    }
    // Thicker over the top, a few low down the posts.
    if (y < rise * 0.35 && i % 2 === 1) continue;
    const colour = f.flowers[i % f.flowers.length] ?? 'cloud';
    const out = i % 2 === 0 ? 1 : -1;
    parts.add(new THREE.IcosahedronGeometry(flower, 1), colour, [x, y, f.post * 0.6 * out]);
    parts.add(new THREE.SphereGeometry(flower * 0.35, 8, 6), c('middle'), [
      x,
      y,
      f.post * 0.6 * out + flower * 0.8 * out,
    ]);
    parts.add(new THREE.IcosahedronGeometry(flower * 0.6, 0), c('leaf'), [
      x + flower * 0.9,
      y - flower * 0.4,
      -f.post * 0.3 * out,
    ]);
  }
  // The owl's stump: a tall trunk, wider at its foot, a paler top (not in a family photo).
  if (!owl) return parts.place(f.at, f.yaw);
  parts.add(new THREE.CylinderGeometry(0.2, 0.25, perch - 0.02, 12), c('stump'), [
    0,
    (perch - 0.02) / 2,
    stump,
  ]);
  parts.add(new THREE.CylinderGeometry(0.27, 0.33, 0.16, 12), c('stump'), [0, 0.08, stump]);
  parts.add(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 12), c('stumpTop'), [
    0,
    perch - 0.01,
    stump,
  ]);
  return parts.place(f.at, f.yaw);
}

/**
 * The greenhouse (queue 34): a low pink base all round but its doorway, white posts and rails, a
 * gable roof's white rafters and ridge (its gable to the front, as her house's), and inside, seen
 * through the glass, a bench of green rows and a pot. The glass itself is `greenhouseGlass` (see
 * through, drawn after). Its door is `greenhouseDoor`.
 */
export function greenhouse(b: House): Parts {
  const [width, height, depth] = b.size;
  const parts = new Parts();
  const c = (part: string): string => b.colours[part] ?? 'trim';
  const frame = c('trim');
  const front = depth / 2;
  const [ow, oh] = b.doorway.size;
  const base = height * 0.26;
  const t = 0.07;
  // The base: back and sides whole, the front either side of the doorway.
  parts.add(box(width, base, t * 1.6, 0.03), c('base'), [0, base / 2, -front]);
  for (const s of [-1, 1]) {
    parts.add(box(t * 1.6, base, depth, 0.03), c('base'), [s * (width / 2), base / 2, 0]);
    const side = (width - ow) / 2;
    parts.add(box(side, base, t * 1.6, 0.03), c('base'), [
      s * (ow / 2 + side / 2),
      base / 2,
      front,
    ]);
  }
  // Posts: at the corners and every pane along each wall, and either side of the doorway.
  const post = (x: number, z: number): void => {
    parts.add(box(t, height, t, 0.02), frame, [x, height / 2, z]);
  };
  const along = (length: number): number[] => {
    const panes = Math.max(1, Math.round(length / 0.55));
    return Array.from({ length: panes + 1 }, (_, i) => -length / 2 + (length * i) / panes);
  };
  for (const x of along(width)) post(x, -front);
  for (const z of along(depth)) for (const s of [-1, 1]) post(s * (width / 2), z);
  for (const s of [-1, 1]) {
    post(s * (width / 2), front);
    post(s * (ow / 2 + t / 2), front);
  }
  // Rails: along the top of the base, and at the eaves.
  for (const y of [base, height]) {
    parts.add(box(width + t, t, t, 0.02), frame, [0, y, -front]);
    for (const s of [-1, 1]) parts.add(box(t, t, depth + t, 0.02), frame, [s * (width / 2), y, 0]);
  }
  parts.add(box(width + t, t, t, 0.02), frame, [0, height, front]);
  parts.add(box(ow + t * 2, t, t, 0.02), frame, [0, oh, front]);
  // The roof: a ridge front to back, and rafters down each slope from it, at the front and back
  // gables and between.
  const ridge = height + b.roofHeight;
  parts.add(box(t, t, depth + 0.16, 0.02), frame, [0, ridge, 0]);
  const slope = Math.atan2(b.roofHeight, width / 2);
  const rafter = Math.hypot(b.roofHeight, width / 2) + 0.1;
  for (const z of along(depth)) {
    for (const s of [-1, 1]) {
      parts.add(
        box(rafter, t, t, 0.02),
        frame,
        [(s * width) / 4, height + b.roofHeight / 2, z],
        [0, 0, s * -slope],
      );
    }
  }
  // Inside: a bench along the back with green rows on it, and a pot of leaves by the door.
  const bench = c('bench');
  parts.add(box(width * 0.8, 0.06, depth * 0.3, 0.02), bench, [0, height * 0.42, -front * 0.55]);
  for (const s of [-1, 1]) {
    parts.add(box(0.06, height * 0.42, 0.06, 0.02), bench, [
      s * width * 0.36,
      height * 0.21,
      -front * 0.55,
    ]);
  }
  const leaf = c('leaf');
  for (let i = 0; i < 4; i++) {
    const x = -width * 0.3 + (width * 0.6 * i) / 3;
    const puff = new THREE.SphereGeometry(0.12, 10, 8);
    parts.add(puff, leaf, [x, height * 0.42 + 0.1, -front * 0.55]);
  }
  parts.add(box(width * 0.5, 0.12, depth * 0.28, 0.03), c('bed'), [
    -width * 0.12,
    0.06,
    front * 0.2,
  ]);
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.SphereGeometry(0.1, 10, 8);
    parts.add(puff, leaf, [-width * 0.3 + i * width * 0.18, 0.2, front * 0.2]);
  }
  return parts.place(b.at, b.yaw);
}

/**
 * The greenhouse's glass, as one see-through piece on its spot: its walls above the base (the
 * front either side of the doorway, and over it), the front and back gables, and both slopes of
 * its roof. (`greenhouse` is the rest of it.)
 */
export function greenhouseGlass(b: House): THREE.BufferGeometry {
  const [width, height, depth] = b.size;
  const front = depth / 2;
  const [ow, oh] = b.doorway.size;
  const base = height * 0.26;
  const tall = height - base;
  const pieces: THREE.BufferGeometry[] = [];
  const pane = (
    w: number,
    h: number,
    at: [number, number, number],
    turn: [number, number, number] = [0, 0, 0],
  ): void => {
    const g = new THREE.PlaneGeometry(w, h);
    g.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]);
    g.translate(...at);
    pieces.push(g);
  };
  pane(width, tall, [0, base + tall / 2, -front]);
  for (const s of [-1, 1])
    pane(depth, tall, [s * (width / 2), base + tall / 2, 0], [0, Math.PI / 2, 0]);
  const side = (width - ow) / 2;
  for (const s of [-1, 1]) pane(side, tall, [s * (ow / 2 + side / 2), base + tall / 2, front]);
  pane(ow, height - oh, [0, oh + (height - oh) / 2, front]);
  // The gables: a triangle each end.
  for (const z of [-front, front]) {
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, 0);
    shape.lineTo(width / 2, 0);
    shape.lineTo(0, b.roofHeight);
    shape.closePath();
    const g = new THREE.ShapeGeometry(shape);
    g.translate(0, height, z);
    pieces.push(g);
  }
  // The roof's two slopes.
  const slope = Math.atan2(b.roofHeight, width / 2);
  const run = Math.hypot(b.roofHeight, width / 2);
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(run, depth);
    g.rotateX(-Math.PI / 2);
    g.rotateZ(s * -slope);
    g.translate((s * width) / 4, height + b.roofHeight / 2, 0);
    pieces.push(g);
  }
  const merged = mergeGeometries(pieces.map((g) => (g.index ? g.toNonIndexed() : g)));
  merged.rotateY(b.yaw);
  merged.translate(b.at[0], 0, b.at[1]);
  return merged;
}

/**
 * The greenhouse's glass door, one leaf hinged on the left of its doorway (as her house's): a white
 * frame round a pane of the glass's colour, a bar across it, and a brass knob.
 */
export function greenhouseDoor(b: House): Leaf[] {
  const [ow, oh] = b.doorway.size;
  const front = b.size[2] / 2;
  const width = ow - 0.03;
  const height = oh - 0.03;
  const frame = b.colours['door'] ?? 'trim';
  const parts = new Parts();
  const t = 0.06;
  for (const x of [t / 2, width - t / 2]) {
    parts.add(box(t, height, 0.05, 0.015), frame, [x, height / 2 + 0.015, 0]);
  }
  for (const y of [t / 2, height * 0.45, height - t / 2]) {
    parts.add(box(width, t, 0.05, 0.015), frame, [width / 2, y + 0.015, 0]);
  }
  parts.add(box(width - t, height - t, 0.02, 0.005), b.colours['wall'] ?? 'window', [
    width / 2,
    height / 2 + 0.015,
    0,
  ]);
  const knob = new THREE.SphereGeometry(0.035, 12, 8);
  parts.add(knob, b.colours['knob'] ?? 'brass', [width - 0.09, height * 0.48, 0.05]);
  return [{ side: -1, hinge: [-ow / 2 + 0.01, front - 0.06] as const, parts }];
}
