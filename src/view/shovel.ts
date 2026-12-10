import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameData } from '../data';
import type { Materials } from './materials';

/**
 * Her little shovel at a seed plot, held in her fist as the brush is in the care view (Brandon's
 * Dec 9 playtest: the long one stuck out sideways, her arm along it): a short wooden handle through
 * her fist, and past her fingertips a pink spade blade, dished a little so it scoops, its rounded
 * tip what digs. Two draws while she holds it (its blade and its handle), none otherwise.
 *
 * Its own frame is her hand's (see CareHand): along her fingers +y, the back of her hand +z; the
 * blade's face is the way her palm faces (-z) and its back, dished up, toward +z. `palm` is how far
 * her palm is from her hand's middle (m).
 */
export class ShovelTool {
  readonly group = new THREE.Group();
  /** How far its blade is from her hand's middle (m), the way her palm faces. */
  readonly touch: number;
  /** How far along her fingers from her hand's middle its blade's tip is (m). */
  readonly reach: number;

  constructor(config: GameData['scene']['plot']['shovel'], palm: number, materials: Materials) {
    const [width, length] = config.blade;
    const { handle, grip } = config;
    const middle = -palm * 0.4;
    // The blade: a spade, square where it meets the handle and rounded to its tip, thin, dished so
    // its sides curl up toward the back of her hand (it scoops), from the handle's end on. Every
    // part is sized from the data: the blade's thickness from its width, the collar and the knob
    // from the handle's `grip`.
    const outline = new THREE.Shape();
    outline.moveTo(-width / 2, 0);
    outline.lineTo(-width / 2, length * 0.5);
    outline.quadraticCurveTo(-width / 2, length * 0.92, 0, length);
    outline.quadraticCurveTo(width / 2, length * 0.92, width / 2, length * 0.5);
    outline.lineTo(width / 2, 0);
    outline.closePath();
    const thick = width * 0.055;
    const blade = new THREE.ExtrudeGeometry(outline, {
      depth: thick,
      bevelEnabled: true,
      bevelThickness: thick / 3,
      bevelSize: thick / 2,
      bevelSegments: 1,
      curveSegments: 8,
    });
    blade.translate(0, 0, -thick / 2);
    const at = blade.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i) / (width / 2);
      at.setZ(i, at.getZ(i) + x * x * width * 0.14);
    }
    blade.deleteAttribute('uv');
    blade.translate(0, handle, middle);
    blade.computeVertexNormals();
    // Where the blade meets the handle, a collar in its colour.
    const collar = new THREE.CylinderGeometry(grip * 1.45, grip * 1.7, grip * 3.2, 10)
      .translate(0, handle - grip * 0.7, middle)
      .deleteAttribute('uv');
    // The handle through her fist, a round knob poking out of its bottom.
    const tail = grip * 3.6;
    const shaft = new THREE.CylinderGeometry(grip, grip * 1.1, handle + tail, 8)
      .translate(0, (handle - tail) / 2, middle)
      .deleteAttribute('uv');
    const knob = new THREE.SphereGeometry(grip * 1.7, 10, 8)
      .translate(0, -tail - grip * 0.4, middle)
      .deleteAttribute('uv');
    const metal = new THREE.Mesh(
      mergeGeometries([blade.toNonIndexed(), collar.toNonIndexed()]),
      materials.get(config.colours.blade),
    );
    const wood = new THREE.Mesh(
      mergeGeometries([shaft.toNonIndexed(), knob.toNonIndexed()]),
      materials.get(config.colours.handle),
    );
    this.group.add(metal, wood);
    // Not a target for taps, nor in the portrait.
    this.group.traverse((o) => {
      o.raycast = () => undefined;
      o.userData['portrait'] = false;
    });
    this.touch = -middle;
    this.reach = handle + length;
    this.group.visible = false;
  }
}

/** The tray's shovel: a pink spade on its wooden handle, tipped up to the right (as the brush is). */
export function shovelIcon(blade: string, handle: string): string {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><g transform="translate(32 32) rotate(45)"><rect x="-3.5" y="-2" width="7" height="30" rx="3.5" fill="${handle}" stroke="#0002" stroke-width="2"/><circle cx="0" cy="28" r="5" fill="${handle}" stroke="#0002" stroke-width="2"/><path d="M-12 -2 V-14 Q-12 -27 0 -30 Q12 -27 12 -14 V-2 Z" fill="${blade}" stroke="#0002" stroke-width="2"/><path d="M-5 -6 V-15 Q-5 -22 0 -24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/></g></svg>`;
}
