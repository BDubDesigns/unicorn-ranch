import * as THREE from 'three';
import type { Materials } from './materials';

// Pieces every room is made of (the stable's, Lara's): planks and boards, many as one draw, and a
// soft glow for a lamp's halo.

/** Where one plank (or board, or strand of straw) goes: its middle, its size, turned about y. */
export function slat(
  at: readonly [number, number, number],
  size: readonly [number, number, number],
  yaw = 0,
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
    new THREE.Vector3(...size),
  );
}

/**
 * Many plain boxes as one instanced mesh (one draw for them all) in `colour`, every other one in
 * `other` instead (a darker board, a darker strand), without the plush rim (seen edge on, it glows).
 */
export function instanced(
  at: THREE.Matrix4[],
  materials: Materials,
  colour: string,
  other: string,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    materials.get(colour, { rim: false }),
    at.length,
  );
  const base = new THREE.Color(materials.colour(colour));
  const shade = new THREE.Color(materials.colour(other));
  // The other colour as a tint on this one (instance colours multiply the material's).
  const tint = new THREE.Color(shade.r / base.r, shade.g / base.g, shade.b / base.b);
  const plain = new THREE.Color(1, 1, 1);
  for (const [i, matrix] of at.entries()) {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, i % 2 === 1 ? tint : plain);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/** A small soft round glow (white in the middle, fading to nothing), for the lantern's halo. */
export function softDot(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
