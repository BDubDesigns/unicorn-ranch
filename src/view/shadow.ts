import * as THREE from 'three';
import type { GameData } from '../data';
import type { Materials } from './materials';

/**
 * A soft round shadow on the ground under someone (a child of them, so it follows and turns with
 * them): far cheaper than a shadow map on a budget phone. Longer front to back, as they face +z,
 * unless it's `round` (a thing's, not someone's).
 */
export function blobShadow(
  radius: number,
  data: GameData,
  materials: Materials,
  opacity = data.scene.blobShadow.opacity,
  round = false,
): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(0,0,0,1)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 1.4, radius * (round ? 1.4 : 2)),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      color: materials.colour(data.scene.shadow),
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  // Not a target for taps: a tap on the grass under someone is the grass.
  shadow.raycast = () => undefined;
  // Nor in the unicorn's portrait, nor over its introduction card.
  shadow.userData['portrait'] = false;
  shadow.userData['card'] = false;
  // Nor part of its body when measuring how close two figures come (a test hook's: two shadows on
  // the grass can nearly meet while their bodies are well apart).
  shadow.userData['shadow'] = true;
  return shadow;
}
