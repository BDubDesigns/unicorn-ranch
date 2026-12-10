import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Materials } from './materials';

/** One piece of something that never moves: its shape, placed, and its palette colour's name. */
export interface Part {
  geometry: THREE.BufferGeometry;
  colour: string;
}

const turn = new THREE.Euler();
const spin = new THREE.Quaternion();
const matrix = new THREE.Matrix4();

/**
 * A pile of parts being built up in one frame (a building's own, say), which can then be moved as a
 * whole onto its spot. Every part keeps only its positions and normals, so any two can be merged.
 */
export class Parts {
  readonly list: Part[] = [];

  /** Adds a shape at a position, turn (radians, XYZ) and scale. The shape is used up. */
  add(
    geometry: THREE.BufferGeometry,
    colour: string,
    position: readonly [number, number, number] = [0, 0, 0],
    rotation: readonly [number, number, number] = [0, 0, 0],
    scale: readonly [number, number, number] = [1, 1, 1],
  ): this {
    matrix.compose(
      new THREE.Vector3(...position),
      spin.setFromEuler(turn.set(...rotation)),
      new THREE.Vector3(...scale),
    );
    this.list.push({ geometry: plain(geometry).applyMatrix4(matrix), colour });
    return this;
  }

  /** Moves every part: turned `yaw` about y, then set down at `at` (x, z). */
  place(at: readonly [number, number], yaw: number): this {
    matrix.makeRotationY(yaw).setPosition(at[0], 0, at[1]);
    for (const part of this.list) part.geometry.applyMatrix4(matrix);
    return this;
  }

  /** Takes in another pile's parts as they are. */
  take(other: Parts): this {
    this.list.push(...other.list);
    return this;
  }

  /**
   * Merges the parts into one mesh per colour: the whole pile costs one draw per colour, however
   * many pieces it has. `rim: false` leaves off the plush rim (big plain surfaces seen edge on).
   */
  merge(materials: Materials, options: { rim?: boolean } = {}): THREE.Mesh[] {
    const byColour = new Map<string, THREE.BufferGeometry[]>();
    for (const { geometry, colour } of this.list) {
      const group = byColour.get(colour) ?? [];
      group.push(geometry);
      byColour.set(colour, group);
    }
    return [...byColour].map(([colour, geometries]) => {
      const merged = mergeGeometries(geometries);
      for (const geometry of geometries) geometry.dispose();
      return new THREE.Mesh(merged, materials.get(colour, options));
    });
  }
}

/** A shape as plain triangles with positions and normals only, so any two merge. */
export function plain(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  for (const name of Object.keys(flat.attributes)) {
    if (name !== 'position' && name !== 'normal') flat.deleteAttribute(name);
  }
  if (!flat.hasAttribute('normal')) flat.computeVertexNormals();
  return flat;
}
