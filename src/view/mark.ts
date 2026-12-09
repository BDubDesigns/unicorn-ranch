import * as THREE from 'three';
import { markOutline } from './markShape';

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
