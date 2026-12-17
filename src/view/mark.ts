import * as THREE from 'three';
import { markDetail, markOutline } from './markShape';

/**
 * A mark (a heart, a star, a snowflake: `markShape.ts`), drawn simply: a flat shape this wide (m),
 * facing +z, centred on the origin. The unicorns wear it on their flanks, and her shirts have it
 * sewn on the front.
 */
export function markGeometry(shape: string, size: number): THREE.BufferGeometry {
  const shapes = markOutline(shape, size).map(
    (ring) => new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y))),
  );
  return new THREE.ShapeGeometry(shapes);
}

/** What's drawn over a mark in its accent colour, on the same footing (null for a one-colour mark). */
export function markDetailGeometry(shape: string, size: number): THREE.BufferGeometry | null {
  const detail = markDetail(shape, size);
  if (detail.length === 0) return null;
  return new THREE.ShapeGeometry(
    detail.map((ring) => new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y)))),
  );
}
