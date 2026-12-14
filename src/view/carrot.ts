import * as THREE from 'three';
import type { Crop } from '../data';
import type { Materials } from './materials';
import { Parts } from './parts';

/**
 * A plush carrot (queue 34), `length` m from its shoulders to its tip: a soft orange root pointing
 * down from its top (the group's origin, where it meets the soil) with a few shallow rings round
 * it, and a tuft of feathery green leaves `leaves` m tall fanning up out of its top. One model
 * serves the beds, her hand at a unicorn's mouth and the ones in her basket. Merged into one mesh
 * per colour (four draws at most: a budget phone draws a bed and a basket full of them). Not a
 * target for taps (the view finds what's under a finger by where things are on the screen).
 */
export function carrotModel(
  length: number,
  crop: Crop,
  materials: Materials,
  leaves = length * 0.9,
): THREE.Group {
  const { fruit: root, deep, leaf, light } = crop.colours;
  const parts = new Parts();
  const radius = length * 0.24;
  parts.add(
    new THREE.ConeGeometry(radius, length, 12, 1),
    root,
    [0, -length / 2, 0],
    [Math.PI, 0, 0],
  );
  parts.add(new THREE.SphereGeometry(radius, 12, 8), root, [0, 0, 0], [0, 0, 0], [1, 0.45, 1]);
  for (const at of [0.25, 0.5, 0.72]) {
    parts.add(
      new THREE.TorusGeometry(radius * (1 - at) * 0.98, length * 0.012, 4, 14),
      deep,
      [0, -length * at, 0],
      [Math.PI / 2, 0, 0],
    );
  }
  addFronds(parts, leaves, leaf, light, 5);
  return group(parts, materials);
}

/**
 * A carrot's leafy top, `height` m tall: `fronds` feathery fronds fanning up and out from one point
 * (the group's origin), alternately its two greens; its sprout is the same smaller, with fewer.
 * Merged into one mesh per green.
 */
export function carrotLeaves(
  height: number,
  leaf: string,
  light: string,
  materials: Materials,
  fronds = 5,
): THREE.Group {
  const parts = new Parts();
  addFronds(parts, height, leaf, light, fronds);
  return group(parts, materials);
}

/** The fronds, each a stalk with a long puff at its end, turned out round the middle. */
function addFronds(
  parts: Parts,
  height: number,
  leaf: string,
  light: string,
  fronds: number,
): void {
  const turn = new THREE.Matrix4();
  for (let i = 0; i < fronds; i++) {
    const around = (i / fronds) * Math.PI * 2 + 0.4;
    const lean = fronds <= 2 ? 0.45 : 0.32 + (i % 2) * 0.14;
    turn.makeRotationFromEuler(
      new THREE.Euler(Math.sin(around) * lean, around, Math.cos(around) * lean),
    );
    const stalk = new THREE.CylinderGeometry(height * 0.025, height * 0.035, height * 0.6, 5)
      .translate(0, height * 0.3, 0)
      .applyMatrix4(turn);
    parts.add(stalk, leaf);
    const puff = new THREE.SphereGeometry(height * 0.17, 8, 6)
      .scale(0.8, 1.6, 0.5)
      .translate(0, height * 0.72, 0)
      .applyMatrix4(turn);
    parts.add(puff, i % 2 === 0 ? leaf : light);
  }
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
