import * as THREE from 'three';

/**
 * A plump heart, standing up and facing +z, `size` m across, a little thick and its edges
 * rounded: the one on Lara's closet, and the valve wheel's hub.
 */
export function heart(size: number): THREE.BufferGeometry {
  const s = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, -s);
  shape.bezierCurveTo(s * 0.2, -s * 0.55, s, -s * 0.2, s, s * 0.3);
  shape.bezierCurveTo(s, s * 0.85, s * 0.3, s * 1.0, 0, s * 0.55);
  shape.bezierCurveTo(-s * 0.3, s * 1.0, -s, s * 0.85, -s, s * 0.3);
  shape.bezierCurveTo(-s, -s * 0.2, -s * 0.2, -s * 0.55, 0, -s);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.25,
    bevelEnabled: true,
    bevelThickness: size * 0.06,
    bevelSize: size * 0.06,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geometry.translate(0, 0, -size * 0.125);
  return geometry;
}
