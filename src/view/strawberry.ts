import * as THREE from 'three';
import type { Crop, GameData } from '../data';
import type { Materials } from './materials';
import { Parts } from './parts';

/**
 * Strawberries in the plush look (queue 35). A ripe berry: a plump red body, broad at its
 * shoulders and rounded to a soft point, cream seeds dotted over it, and a star of green leaves
 * (its calyx) on top. A bush: a low mound of three-lobed leaves on short stalks, each lobe a soft
 * flattened puff, in the crop's two greens; flowering, white five-petalled flowers with yellow
 * middles sit on it. Each merged into one mesh per colour, none a target for taps (the greenhouse
 * finds what's under a finger by where things are on the screen).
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

/**
 * A strawberry bush `size` m across at its leaves (a grown one's `bush.size`: `bush.leaves`
 * three-lobed leaves round its middle on short stalks and half as many standing up through it,
 * `bush.leaf` a lobe, all sized with it), its origin on the soil. `leaves` how many (a sprout has
 * two, small), and with `flowers` its white flowers on top. The ripe berries hang off it as models
 * of their own (so each can be picked).
 */
export function strawberryBush(
  size: number,
  crop: Crop,
  bush: GameData['greenhouse']['plant']['bush'],
  materials: Materials,
  options: { leaves?: number; flowers?: boolean } = {},
): THREE.Group {
  const { leaf, light } = crop.colours;
  const flower = crop.colours.flower ?? light;
  const parts = new Parts();
  const count = options.leaves ?? bush.leaves;
  // Its leaves are sized with it (a sprout's smaller).
  const k = size / bush.size;
  const lobe = bush.leaf * k;
  const reach = size / 2;
  const turn = new THREE.Matrix4();
  // An outer ring of leaves leaning out low, and (a grown bush) an inner ring and a crown standing
  // up through the middle, so it reads as a full mound and not a wreath.
  const rings =
    count <= 2
      ? [{ n: count, out: 0.25, high: 0.55, tip: 0.5 }]
      : [
          { n: count, out: 0.6, high: 0.32, tip: 0.3 },
          { n: Math.ceil(count / 2), out: 0.18, high: 0.55, tip: 0.75 },
          { n: 3, out: 0.02, high: 0.66, tip: 0.55 },
        ];
  for (const [r, ring] of rings.entries()) {
    for (let i = 0; i < ring.n; i++) {
      const around = (i / ring.n) * Math.PI * 2 + 0.3 + r * 0.9;
      const out = reach * ring.out;
      const high = size * ring.high;
      turn.makeRotationY(-around);
      const stalk = new THREE.CylinderGeometry(lobe * 0.1, lobe * 0.12, high, 5)
        .translate(0, high / 2, 0)
        .rotateZ(-Math.atan2(out, high) * 0.9)
        .applyMatrix4(turn);
      parts.add(stalk, leaf);
      // Three lobes at the stalk's end, fanned out, tipped up.
      for (let l = 0; l < 3; l++) {
        const fan = (l - 1) * 0.8;
        const lobeGeometry = new THREE.SphereGeometry(lobe, 8, 6)
          .scale(0.85, 0.3, 1)
          .translate(lobe * 0.8, 0, 0)
          .rotateZ(ring.tip)
          .rotateY(fan)
          .translate(out, high, 0)
          .applyMatrix4(turn);
        parts.add(lobeGeometry, (i + l + r) % 2 === 0 ? leaf : light);
      }
    }
  }
  if (options.flowers) {
    for (let i = 0; i < 3; i++) {
      const around = (i / 3) * Math.PI * 2 + 1.1;
      const x = Math.cos(around) * reach * 0.45;
      const z = Math.sin(around) * reach * 0.45;
      addFlower(parts, [x, size * 0.62, z], bush.flower * k, flower, crop.colours.speck ?? flower);
    }
  }
  return group(parts, materials);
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
 * Where a bush's ripe berries hang (x, y, z from its middle on the soil: their tops), `count` of
 * them fanned `bush.fanDeg` round its front edge, `bush.out` from its middle.
 */
export function berrySpots(
  count: number,
  bush: GameData['greenhouse']['plant']['bush'],
): [number, number, number][] {
  return Array.from({ length: count }, (_, i) => {
    // Round the front of the bush (toward the camera), where a finger can reach them all: one
    // in front and the rest fanned either side.
    const fan = count === 1 ? 0 : (i / (count - 1) - 0.5) * bush.fanDeg * (Math.PI / 180);
    const around = Math.PI / 2 + fan;
    return [Math.cos(around) * bush.out, bush.hang + bush.berry, Math.sin(around) * bush.out];
  });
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
