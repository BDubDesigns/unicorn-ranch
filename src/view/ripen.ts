import * as THREE from 'three';
import type { Scene } from '../data';

/** How a growing apple looks: its colour now (0xRRGGBB, sRGB) and its size (a share of ripe). */
export interface RipeLook {
  colour: number;
  scale: number;
}

/**
 * How an apple of `colour` looks `share` of the way (0 to 1) from just set to ripe: it swells from
 * `from.size` of its size, and its colour fills in from `from.saturation` of its saturation, the
 * same hue and lightness all the way (pale, never white), so a red apple grows red and a green one
 * green. For any apple colour.
 */
export function ripeLook(colour: number, share: number, from: Scene['tree']['ripen']): RipeLook {
  const t = Math.min(1, Math.max(0, share));
  // Ripe is exactly its own colour (a round trip through HSL could be a shade off).
  if (t >= 1) return { colour, scale: 1 };
  const hsl = { h: 0, s: 0, l: 0 };
  new THREE.Color(colour).getHSL(hsl, THREE.SRGBColorSpace);
  const saturation = hsl.s * (from.saturation + (1 - from.saturation) * t);
  const now = new THREE.Color().setHSL(hsl.h, saturation, hsl.l, THREE.SRGBColorSpace);
  return { colour: now.getHex(THREE.SRGBColorSpace), scale: from.size + (1 - from.size) * t };
}
