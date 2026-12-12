import * as THREE from 'three';
import type { Crop } from '../data';
import type { Materials } from './materials';

/**
 * A plush carrot (queue 34), `length` m from its shoulders to its tip: a soft orange root pointing
 * down from its top (the group's origin, where it meets the soil) with a few shallow rings round
 * it, and a tuft of feathery green leaves `leaves` m tall fanning up out of its top. One model serves the beds, her
 * hand at a unicorn's mouth and the one flying into her basket. Not a target for taps (the view
 * finds what's under a finger by where things are on the screen).
 */
export function carrotModel(
  length: number,
  crop: Crop,
  materials: Materials,
  leaves = length * 0.9,
): THREE.Group {
  const { root, deep, leaf, light } = crop.colours;
  const group = new THREE.Group();
  const radius = length * 0.24;
  const body = new THREE.Mesh(new THREE.ConeGeometry(radius, length, 12, 1), materials.get(root));
  body.rotation.x = Math.PI;
  body.position.y = -length / 2;
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), materials.get(root));
  shoulder.scale.set(1, 0.45, 1);
  group.add(body, shoulder);
  for (const at of [0.25, 0.5, 0.72]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * (1 - at) * 0.98, length * 0.012, 4, 14),
      materials.get(deep),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -length * at;
    group.add(ring);
  }
  group.add(carrotLeaves(leaves, leaf, light, materials));
  group.traverse((o) => {
    o.raycast = () => undefined;
  });
  return group;
}

/**
 * A carrot's leafy top, `height` m tall: five feathery fronds fanning up and out from one point
 * (the group's origin), alternately its two greens. Its sprout is the same smaller, with fewer.
 */
export function carrotLeaves(
  height: number,
  leaf: string,
  light: string,
  materials: Materials,
  fronds = 5,
): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < fronds; i++) {
    const around = (i / fronds) * Math.PI * 2 + 0.4;
    const lean = fronds <= 2 ? 0.45 : 0.32 + (i % 2) * 0.14;
    const frond = new THREE.Group();
    const stalk = new THREE.Mesh(
      new THREE.CylinderGeometry(height * 0.025, height * 0.035, height * 0.6, 5),
      materials.get(leaf),
    );
    stalk.position.y = height * 0.3;
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(height * 0.17, 8, 6),
      materials.get(i % 2 === 0 ? leaf : light),
    );
    puff.scale.set(0.8, 1.6, 0.5);
    puff.position.y = height * 0.72;
    frond.add(stalk, puff);
    frond.rotation.set(Math.sin(around) * lean, around, Math.cos(around) * lean);
    group.add(frond);
  }
  group.traverse((o) => {
    o.raycast = () => undefined;
  });
  return group;
}
