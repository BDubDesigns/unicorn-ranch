import * as THREE from 'three';
import { crateMiddle, crateRoom, crateSlot, stackColumn, type Crates } from '../core/crates';
import { Parts } from './parts';

/** How thick a crate's boards are (m), and how high its floor's top is. */
const board = 0.018;

/**
 * Her crates (queue 47), in their owner's frame (the world's, or the greenhouse's), as one pile of
 * parts to merge: a column for each kind, each crate an open box, its floor a board, each side
 * `slats` boards with gaps between them, a darker post at each corner; and the spares at the end,
 * piled one on another. Sized from the rules' numbers (`crates.size`), so what she walks round is
 * what she sees.
 */
export function crateParts(crates: Crates, wood: string, dark: string): Parts {
  const parts = new Parts();
  const [width, height, depth] = crates.size;
  const slatH = height / crates.slats;
  const spares = stackColumn(crates);
  const each: [number, number, number][] = [];
  for (const column of crates.kinds.keys()) {
    for (let index = 0; index < crates.count; index++) each.push([column, index, 0]);
  }
  // (The spares stand on the front crate's spot, each on the one below, a crate's height up.)
  if (spares !== null) for (let up = 0; up < crates.stack; up++) each.push([spares, 0, up]);
  for (const [column, index, up] of each) {
    const [x, z] = crateMiddle(column, index, crates);
    const base = up * height;
    parts.add(new THREE.BoxGeometry(width, board, depth), wood, [x, base + board / 2, z]);
    for (let k = 0; k < crates.slats; k++) {
      // Each slat a little shorter than its share of the side: a gap above it.
      const y = base + board + slatH * k + slatH * 0.42;
      const h = slatH * 0.78;
      for (const side of [-1, 1]) {
        parts.add(new THREE.BoxGeometry(width, h, board), wood, [
          x,
          y,
          z + side * (depth / 2 - board / 2),
        ]);
        parts.add(new THREE.BoxGeometry(board, h, depth - board * 2), wood, [
          x + side * (width / 2 - board / 2),
          y,
          z,
        ]);
      }
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        parts.add(new THREE.BoxGeometry(board * 1.6, height, board * 1.6), dark, [
          x + sx * (width / 2 - board * 0.8),
          base + height / 2,
          z + sz * (depth / 2 - board * 0.8),
        ]);
      }
    }
  }
  return parts.place(crates.at, crates.yaw);
}

/**
 * Where each place in a kind's column is (in its owner's frame), resting on a crate's floor with
 * `lift` m to its middle: one a place, in order (the front crate's, then the next's).
 */
export function crateSpots(column: number, crates: Crates, lift: number): THREE.Vector3[] {
  return Array.from({ length: crateRoom(crates) }, (_, i) => {
    const [x, z] = crateSlot(column, i, crates);
    return new THREE.Vector3(x, board + lift, z);
  });
}

/** The top of the group's middle (in its owner's frame): where to aim at it on the screen. */
export function cratesTop(crates: Crates): THREE.Vector3 {
  return new THREE.Vector3(crates.at[0], crates.size[1], crates.at[1]);
}
