import * as THREE from 'three';
import type { GameData } from '../data';
import type { Materials } from './materials';

/**
 * A target's "yes, it'll go in" glow: a see-through green band round the top of an open box (the
 * manger, the trough), pulsing thicker and thinner. Unlit, so it reads as light round the rim
 * rather than paint on it. For aiming chores only, where it says her aim is good and there's room
 * (never red when it isn't: missing isn't doing it wrong); it's added to the box's own group, in
 * the box's frame. Four small draws while it shows, none while it's off.
 */
export class RimGlow {
  readonly group = new THREE.Group();
  readonly #config: GameData['scene']['glow'];
  /** Its bands: along the box's length (x) first, then across it (z), alternating. */
  readonly #bands: THREE.Mesh[] = [];
  readonly #material: THREE.MeshBasicMaterial;
  #onS = 0;
  /** Whether it's a ring (round a tree's foot) rather than a box's rim. */
  #ring = false;

  /**
   * Round a box `length` by `width` (m, outside edges), its rim `top` m up; or round a circle
   * `radius` across (the soil round a tree's foot), `top` m up.
   */
  constructor(
    config: GameData['scene']['glow'],
    box: { length: number; width: number; top: number } | { radius: number; top: number },
    materials: Materials,
  ) {
    this.#config = config;
    const band = config.width;
    const material = (this.#material = new THREE.MeshBasicMaterial({
      color: materials.colour(config.colour),
      transparent: true,
      opacity: config.opacity,
      depthWrite: false,
    }));
    const y = box.top + band / 2;
    if ('radius' in box) {
      // A flat ring: it pulses thicker and thinner by its height and its tube (see show).
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(box.radius, band / 2, 8, 48).rotateX(Math.PI / 2),
        material,
      );
      ring.position.y = y;
      this.#ring = true;
      this.#bands.push(ring);
      this.group.add(ring);
    } else {
      for (const side of [-1, 1]) {
        const along = new THREE.Mesh(
          new THREE.BoxGeometry(box.length + band, band, band),
          material,
        );
        along.position.set(0, y, (side * box.width) / 2);
        const across = new THREE.Mesh(
          new THREE.BoxGeometry(band, band, box.width + band),
          material,
        );
        across.position.set((side * box.length) / 2, y, 0);
        this.#bands.push(along, across);
        this.group.add(along, across);
      }
    }
    // Not a target for taps, nor in the unicorn's portrait.
    for (const mesh of this.#bands) {
      mesh.raycast = () => undefined;
      mesh.userData['portrait'] = false;
    }
    this.group.visible = false;
  }

  /**
   * Shows it (pulsing from when it came on) or not; `strength` of its full glow (fainter for a
   * place she could choose, full for the one it'll go: the greenhouse's spots).
   */
  show(on: boolean, dtS: number, strength = 1): void {
    this.group.visible = on;
    this.#material.opacity = this.#config.opacity * strength;
    this.#onS = on ? this.#onS + dtS : 0;
    const pulse = 1 + 0.45 * Math.sin(this.#onS * Math.PI * 2 * this.#config.hz);
    // Thicker and thinner, never longer: each band's length runs along x or along z.
    for (const [index, band] of this.#bands.entries()) {
      if (this.#ring) band.scale.set(1 + (pulse - 1) * 0.06, pulse, 1 + (pulse - 1) * 0.06);
      else if (index % 2 === 0) band.scale.set(1, pulse, pulse);
      else band.scale.set(pulse, pulse, 1);
    }
  }
}
