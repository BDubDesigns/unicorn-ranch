import * as THREE from 'three';

/**
 * A spot set as a share across the screen (0 its left edge, 1 its right), where a phone held
 * upright puts it, in `camera`'s view now (-1 to 1, as three.js counts the screen): as far from the
 * middle, by what's in view, on a screen of any shape. A phone held upright shows `horizontalDeg`
 * across (see `scene.fit`), so there it's just the share; a wide screen fits its height instead and
 * shows more of the world sideways, so the same spot sits nearer the middle (else it would drift
 * away from the subject it's set by: the hose put down beside the trough, the thought bubble over
 * the unicorn's head).
 */
export function acrossScreen(
  share: number,
  camera: THREE.PerspectiveCamera,
  horizontalDeg: number,
): number {
  const upright = Math.tan(THREE.MathUtils.degToRad(horizontalDeg) / 2);
  const now = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect;
  // Fitted across (a phone held upright, to rounding), it's the share exactly.
  const narrower = now <= upright * (1 + 1e-9) ? 1 : upright / now;
  return (share * 2 - 1) * narrower;
}
