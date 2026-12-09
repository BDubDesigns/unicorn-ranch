import * as THREE from 'three';
import type { Point } from '../core/walk';
import type { Materials } from './materials';
import type { Parts } from './parts';

// Going through a building's door, drawn: the same for every building with one (the barn's two
// doors, the schoolhouse's one; Brandon, Dec 9). The rules (core/door.ts) say how far open it is;
// this swings its leaves, and fades the screen through as the camera goes in or out.

/** A door's leaf, built in its hinge's own frame, to be set at `hinge` (x, z in its building's frame). */
export interface Leaf {
  /** Which side its hinge is on (-1 left, 1 right, as the building faces). */
  side: -1 | 1;
  hinge: readonly [number, number];
  parts: Parts;
}

/**
 * A building's door: its leaves, each turning on its hinge, swung in as far as the rules say it's
 * open, easing out as a heavy door does.
 */
export class SwingingDoor {
  readonly #leaves: { pivot: THREE.Group; side: -1 | 1 }[] = [];
  readonly #yaw: number;
  /** How far round (radians) its leaves have swung in, as last drawn. */
  #angle = 0;

  /** Builds its leaves onto `parent` (its building's group), on the building's spot. */
  constructor(
    spot: { at: Point; yaw: number },
    leaves: Leaf[],
    materials: Materials,
    parent: THREE.Object3D,
  ) {
    this.#yaw = spot.yaw;
    const cos = Math.cos(spot.yaw);
    const sin = Math.sin(spot.yaw);
    for (const { side, hinge, parts } of leaves) {
      const pivot = new THREE.Group();
      const [hx, hz] = hinge;
      pivot.position.set(spot.at[0] + hx * cos + hz * sin, 0, spot.at[1] - hx * sin + hz * cos);
      pivot.rotation.y = spot.yaw;
      for (const mesh of parts.merge(materials)) pivot.add(mesh);
      parent.add(pivot);
      this.#leaves.push({ pivot, side });
    }
  }

  /** Swings it to `open` (0 shut, 1 all the way: each leaf `openRad` round on its hinge). */
  swing(open: number, openRad: number): void {
    const eased = 1 - (1 - open) * (1 - open);
    this.#angle = eased * openRad;
    for (const { pivot, side } of this.#leaves) pivot.rotation.y = this.#yaw - side * this.#angle;
  }

  /** How far round (radians) it's swung in, as last drawn. */
  get angle(): number {
    return this.#angle;
  }
}

/**
 * The fade through a door: the screen fades out over `fadeS`, the camera cuts to the other side at
 * the darkest, and it fades back in. One at a time (she's only ever going through one door).
 */
export class DoorFade<To> {
  readonly #fade: HTMLElement | null;
  /** How far through the fade (s), how long each half is, where to, and whether it's cut there. */
  #door: { s: number; fadeS: number; to: To; cut: boolean } | null = null;

  constructor(fade: HTMLElement | null) {
    this.#fade = fade;
  }

  /** Whether it's fading through a door now. */
  get busy(): boolean {
    return this.#door !== null;
  }

  /** Starts fading through to `to`, each half `fadeS` long (unless it's already fading). */
  start(to: To, fadeS: number): void {
    this.#door ??= { s: 0, fadeS, to, cut: false };
  }

  /**
   * Moves the fade on by `dtS`, and returns where to cut the camera to in the frame it reaches the
   * darkest (null every other frame).
   */
  update(dtS: number): { to: To } | null {
    const door = this.#door;
    if (!door) {
      if (this.#fade && this.#fade.style.opacity !== '0') this.#fade.style.opacity = '0';
      return null;
    }
    door.s += dtS;
    const { s, fadeS } = door;
    let cut: { to: To } | null = null;
    if (!door.cut && s >= fadeS) {
      door.cut = true;
      cut = { to: door.to };
    }
    const opacity = s < fadeS ? s / fadeS : Math.max(0, 2 - s / fadeS);
    if (this.#fade) this.#fade.style.opacity = opacity.toFixed(3);
    if (s >= fadeS * 2) this.#door = null;
    return cut;
  }
}
