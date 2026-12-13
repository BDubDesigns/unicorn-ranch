import * as THREE from 'three';
import type { Crop, GameData } from '../data';
import type { Materials } from './materials';
import { Parts } from './parts';

/**
 * Strawberries in the plush look (queue 35). A ripe berry: a plump red body, broad at its
 * shoulders and rounded to a soft point, cream seeds dotted over it, and a star of green leaves
 * (its calyx) on top. A plant (Brandon, Dec 13: the tight rosette looked "like a ring around a
 * leaf"): a loose clump of a few big leaves, each three rounded, toothed leaflets on its own long
 * stem, fanning out and flopping over; flowering, white five-petalled flowers with yellow middles
 * stand up on stalks of their own. Each merged into one mesh per colour, none a target for taps
 * (the greenhouse finds what's under a finger by where things are on the screen).
 */

/** The seeds round a berry: [height up it (0 tip, 1 top), angle round it], spread evenly. */
const seeds: [number, number][] = Array.from({ length: 14 }, (_, i) => [
  0.22 + 0.6 * ((i * 0.618) % 1),
  i * 2.4,
]);

/** How far below its leafy top a berry's middle is, as a share of its length. */
export const berryMiddle = 0.42 * 0.8;

/**
 * A ripe strawberry `length` m from its leafy top (the group's origin) to its tip, which hangs
 * down. Its colours are the crop's (`fruit`, `deep`, `speck`, `leaf`).
 */
export function strawberryModel(length: number, crop: Crop, materials: Materials): THREE.Group {
  const { fruit, deep, leaf } = crop.colours;
  const speck = crop.colours.speck ?? crop.colours.light;
  const parts = new Parts();
  const radius = length * 0.42;
  // The body: a sphere drawn down to a soft point (wide at the top, narrow at the tip).
  const body = new THREE.SphereGeometry(radius, 16, 12);
  const position = body.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) / radius;
    // Below the middle it narrows toward the tip; above, it stays broad.
    const squeeze = y < 0 ? 1 + y * 0.45 : 1 - y * y * 0.08;
    position.setX(i, position.getX(i) * squeeze);
    position.setZ(i, position.getZ(i) * squeeze);
    position.setY(i, y < 0 ? y * radius * 1.25 : y * radius * 0.8);
  }
  body.computeVertexNormals();
  parts.add(body, fruit, [0, -radius * 0.8, 0]);
  // A darker cap of red just under the leaves, so the top reads round.
  parts.add(
    new THREE.SphereGeometry(radius * 0.72, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    deep,
    [0, -radius * 0.32, 0],
    [0, 0, 0],
    [1, 0.35, 1],
  );
  // Its seeds: little cream ovals on its skin.
  for (const [up, around] of seeds) {
    const y = -radius * 0.8 + (up * 2 - 1) * radius * (up < 0.5 ? 1.25 : 0.8);
    const across = Math.sqrt(Math.max(0, 1 - (up * 2 - 1) ** 2)) * radius;
    const squeeze = up < 0.5 ? 1 + (up * 2 - 1) * 0.45 : 1;
    const r = across * squeeze * 0.98;
    parts.add(
      new THREE.SphereGeometry(length * 0.035, 5, 4),
      speck,
      [Math.cos(around) * r, y, Math.sin(around) * r],
      [0, -around, 0],
      [1, 1.4, 0.6],
    );
  }
  addCalyx(parts, radius, leaf);
  return group(parts, materials);
}

/** A berry's leafy top: five pointed green leaves laid out in a star, and a little stalk. */
function addCalyx(parts: Parts, radius: number, leaf: string): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.add(
      new THREE.ConeGeometry(radius * 0.15, radius * 0.55, 5),
      leaf,
      [Math.cos(a) * radius * 0.24, -radius * 0.05, Math.sin(a) * radius * 0.24],
      [0, -a, Math.PI / 2 - 0.25],
    );
  }
  parts.add(new THREE.CylinderGeometry(radius * 0.07, radius * 0.09, radius * 0.45, 5), leaf, [
    0,
    radius * 0.15,
    0,
  ]);
}

/** Leaves and their lean, droop and rise, by place in a clump (so no two leaves sit the same). */
const leafLook = [
  { out: 1, droop: 1, rise: 0.8, turn: 0 },
  { out: 0.8, droop: 0.65, rise: 1, turn: 0.22 },
  { out: 0.95, droop: 1.2, rise: 0.7, turn: -0.18 },
  { out: 0.6, droop: 0.35, rise: 1.15, turn: 0.1 },
  { out: 0.9, droop: 0.9, rise: 0.85, turn: -0.25 },
  { out: 0.75, droop: 0.55, rise: 1.05, turn: 0.3 },
  { out: 1, droop: 1.1, rise: 0.75, turn: -0.05 },
  { out: 0.7, droop: 0.45, rise: 1.1, turn: 0.15 },
  { out: 0.85, droop: 0.8, rise: 0.9, turn: -0.3 },
];

/**
 * A strawberry plant `size` m across (a grown one's `bush.size`), its origin on the soil at its
 * crown: `leaves` leaves (`bush.leaves` grown; a sprout two), each three toothed leaflets on its own
 * stem, all sized with it, spread round it (a top plant) or fanned `fan` radians either side of +z
 * (a pocket's, facing out of its pocket), leaning out and flopping `bush.droopDeg` over at their
 * ends. With `flowers`, that many white flowers stand up through it on stalks. The ripe berries
 * hang off it as models of their own (so each can be picked; see `berryStalk`).
 */
export function strawberryPlant(
  size: number,
  crop: Crop,
  bush: GameData['greenhouse']['plant']['bush'],
  materials: Materials,
  options: { leaves?: number; flowers?: number; fan?: number } = {},
): THREE.Group {
  const { leaf, light } = crop.colours;
  const flower = crop.colours.flower ?? light;
  const parts = new Parts();
  const count = options.leaves ?? bush.leaves;
  const fan = options.fan ?? Math.PI;
  const k = size / bush.size;
  const stem = bush.stem * k;
  const leaflet = bush.leaflet * k;
  const shape = leafletGeometry(leaflet, bush.teeth);
  // A little crown on the soil the stems come up out of.
  parts.add(
    new THREE.SphereGeometry(stem * 0.16, 8, 5),
    leaf,
    [0, stem * 0.06, 0],
    [0, 0, 0],
    [1, 0.6, 1],
  );
  for (let i = 0; i < count; i++) {
    const look = leafLook[i % leafLook.length] ?? { out: 1, droop: 1, rise: 1, turn: 0 };
    // Round it evenly (a whole clump), or across its fan, each a little off its even place.
    const even =
      fan >= Math.PI ? (i / count) * Math.PI * 2 + 0.4 : fan * ((2 * (i + 0.5)) / count - 1);
    const around = even + look.turn * (fan >= Math.PI ? 1 : 0.5);
    const droop = ((bush.droopDeg * Math.PI) / 180) * look.droop * (count <= 2 ? 0.3 : 1);
    addLeaf(parts, {
      around,
      out: stem * look.out * 0.85,
      rise: stem * look.rise,
      droop,
      shape,
      leaflet,
      colour: i % 2 === 0 ? leaf : light,
      vein: i % 2 === 0 ? light : leaf,
    });
  }
  shape.dispose();
  for (let f = 0; f < (options.flowers ?? 0); f++) {
    // Each on a stalk up through the leaves, toward the front.
    const around = fan >= Math.PI ? 0.5 + f * 2.3 : fan * 0.6 * (f % 2 === 0 ? -0.5 : 0.5);
    const top = new THREE.Vector3(
      Math.sin(around) * stem * 0.35,
      stem * 0.95,
      Math.cos(around) * stem * 0.35,
    );
    parts.add(berryStalk(new THREE.Vector3(0, stem * 0.06, 0), top, stem * 0.03, 0.3), leaf);
    addFlower(parts, [top.x, top.y, top.z], bush.flower * k, flower, crop.colours.speck ?? flower);
  }
  return group(parts, materials);
}

/**
 * One leaf (`plant` its look): a stem from the crown rising `rise` and leaning `out` m the way
 * `around` points (radians round from +z, + toward +x), arching over at its end, and three
 * leaflets fanned there, pitched `droop` down: flopping over.
 */
function addLeaf(
  parts: Parts,
  leaf: {
    around: number;
    out: number;
    rise: number;
    droop: number;
    shape: THREE.BufferGeometry;
    leaflet: number;
    colour: string;
    vein: string;
  },
): void {
  const { around, out, rise, droop, shape, leaflet } = leaf;
  // Built along +x (out) and up, then turned to face `around`.
  const facing = new THREE.Matrix4().makeRotationY(around - Math.PI / 2);
  const tip = new THREE.Vector3(out, rise, 0);
  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(out * 0.1, rise * 0.8, 0),
    new THREE.Vector3(out * 0.55, rise * 1.15, 0),
    tip,
  );
  parts.add(new THREE.TubeGeometry(curve, 8, leaflet * 0.06, 4).applyMatrix4(facing), leaf.colour);
  // Its three leaflets: the middle one straight on, the two beside it turned out and a little
  // smaller, all pitched down at the stem's end.
  for (const side of [-1, 0, 1]) {
    const k = side === 0 ? 1 : 0.86;
    const place = (g: THREE.BufferGeometry): THREE.BufferGeometry =>
      g
        .scale(k, 1, k)
        .rotateY(side * 0.95)
        .rotateZ(-droop)
        .translate(tip.x, tip.y, tip.z)
        .applyMatrix4(facing);
    parts.add(place(shape.clone()), leaf.colour);
    // Its middle vein, a paler line down it.
    parts.add(
      place(
        new THREE.BoxGeometry(leaflet * 0.78, leaflet * 0.02, leaflet * 0.05).translate(
          leaflet * 0.45,
          leaflet * 0.07,
          0,
        ),
      ),
      leaf.vein,
    );
  }
}

/**
 * A leaflet `length` m long, flat with its tip along +x from its base at the origin: a rounded oval
 * a little narrower than long, `teeth` soft teeth down each side of its outer two thirds, cupped
 * up at its edges, and thin (both its faces show, seen from above or flopped over).
 */
function leafletGeometry(length: number, teeth: number): THREE.BufferGeometry {
  const half = length / 2;
  const wide = length * 0.37;
  const shape = new THREE.Shape();
  const points = Math.max(18, teeth * 6 + 8);
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    // Along its edge from the base (0) round the tip (π) and back; teeth past its inner third.
    const t = (a - 0.3 * Math.PI) / (1.4 * Math.PI);
    const saw = teeth > 0 && t > 0 && t < 1 ? (t * (teeth * 2 + 1)) % 1 : 1;
    const bulge = 1 + 0.08 * (1 - saw);
    const x = half - half * Math.cos(a) * bulge;
    const y = wide * Math.sin(a) * bulge;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: length * 0.05,
    bevelEnabled: false,
    curveSegments: 1,
  }).rotateX(-Math.PI / 2);
  // Cupped: its sides lifted.
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const across = position.getZ(i) / wide;
    position.setY(i, position.getY(i) + across * across * length * 0.14);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A flower `size` m across: five round white petals round a yellow middle, facing up. */
function addFlower(
  parts: Parts,
  at: readonly [number, number, number],
  size: number,
  petal: string,
  middle: string,
): void {
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    parts.add(
      new THREE.SphereGeometry(size * 0.3, 8, 5),
      petal,
      [at[0] + Math.cos(a) * size * 0.3, at[1], at[2] + Math.sin(a) * size * 0.3],
      [0, 0, 0],
      [1, 0.35, 1],
    );
  }
  parts.add(
    new THREE.SphereGeometry(size * 0.2, 8, 5),
    middle,
    [at[0], at[1] + size * 0.06, at[2]],
    [0, 0, 0],
    [1, 0.6, 1],
  );
}

/**
 * A thin stalk from `from` to `to` (a flower's, or a berry's to its leafy top), `radius` thick,
 * arching up `lift` of its length on the way.
 */
export function berryStalk(
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  lift: number,
): THREE.BufferGeometry {
  const length = from.distanceTo(to);
  const up = Math.max(from.y, to.y) + length * lift;
  const curve = new THREE.CubicBezierCurve3(
    from.clone(),
    new THREE.Vector3(from.x + (to.x - from.x) * 0.25, up, from.z + (to.z - from.z) * 0.25),
    new THREE.Vector3(from.x + (to.x - from.x) * 0.8, up, from.z + (to.z - from.z) * 0.8),
    to.clone(),
  );
  return new THREE.TubeGeometry(curve, 10, radius, 4);
}

/** The parts merged into a group, none of them a target for taps. */
function group(parts: Parts, materials: Materials): THREE.Group {
  const out = new THREE.Group();
  for (const mesh of parts.merge(materials)) {
    mesh.raycast = () => undefined;
    out.add(mesh);
  }
  return out;
}
