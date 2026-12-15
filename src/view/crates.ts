import * as THREE from 'three';
import { crateAlong, crateRoom, crateSlot, type Crates } from '../core/crates';
import { Parts } from './parts';

/** How thick a crate's boards are (m), and how high its floor's top is. */
const board = 0.018;

/**
 * A row of wooden crates (queue 47), in its owner's frame (a tree's, or the greenhouse's), as one
 * pile of parts to merge: each an open box, its floor a board, each side `slats` boards with gaps
 * between them, a darker post at each corner. Sized from the rules' numbers (`crates.size`), so
 * what she walks round is what she sees.
 */
export function crateParts(crates: Crates, wood: string, dark: string): Parts {
  const parts = new Parts();
  const [along, height, across] = crates.size;
  const slatH = height / crates.slats;
  for (let index = 0; index < crates.count; index++) {
    const x = crateAlong(index, crates);
    parts.add(new THREE.BoxGeometry(along, board, across), wood, [x, board / 2, 0]);
    for (let k = 0; k < crates.slats; k++) {
      // Each slat a little shorter than its share of the side: a gap above it.
      const y = board + slatH * k + slatH * 0.42;
      const h = slatH * 0.78;
      for (const side of [-1, 1]) {
        parts.add(new THREE.BoxGeometry(along, h, board), wood, [
          x,
          y,
          side * (across / 2 - board / 2),
        ]);
        parts.add(new THREE.BoxGeometry(board, h, across - board * 2), wood, [
          x + side * (along / 2 - board / 2),
          y,
          0,
        ]);
      }
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        parts.add(new THREE.BoxGeometry(board * 1.6, height, board * 1.6), dark, [
          x + sx * (along / 2 - board * 0.8),
          height / 2,
          sz * (across / 2 - board * 0.8),
        ]);
      }
    }
  }
  return parts.place(crates.at, crates.yaw);
}

/**
 * Where each place in the crates is (in its owner's frame), resting on a crate's floor with
 * `lift` m to its middle: one a place, in order (the first crate's, then the next's).
 */
export function crateSpots(crates: Crates, lift: number): THREE.Vector3[] {
  return Array.from({ length: crateRoom(crates) }, (_, i) => {
    const [x, z] = crateSlot(i, crates);
    return new THREE.Vector3(x, board + lift, z);
  });
}

/** The top of the row's middle (in its owner's frame): where to aim at it on the screen. */
export function cratesTop(crates: Crates): THREE.Vector3 {
  return new THREE.Vector3(crates.at[0], crates.size[1], crates.at[1]);
}
