import * as THREE from 'three';
import type { GameData } from '../data';
import type { Materials } from './materials';

/**
 * Lara's own hand in the care view, as she'd see it: her sleeve reaching in from the bottom of the
 * screen, a rainbow cuff, and a round mitten. It hangs off the camera (a child of it), so it's
 * always in her view, and eases after where it's aimed, so it moves like a hand, not a cursor.
 */
export class CareHand {
  readonly group = new THREE.Group();
  readonly #config: GameData['camera']['hand'];
  readonly #materials: Materials;
  readonly #sleeve: THREE.Mesh;
  readonly #wrist = new THREE.Group();
  readonly #shoulder: THREE.Vector3;
  /** Where the hand is and where it's going, in the camera's frame. */
  readonly #at: THREE.Vector3;
  readonly #to: THREE.Vector3;
  #shirt = '';

  constructor(config: GameData['camera']['hand'], rainbow: string[], materials: Materials) {
    this.#config = config;
    this.#materials = materials;
    this.#shoulder = new THREE.Vector3(...config.shoulder);
    this.#at = new THREE.Vector3(...config.rest);
    this.#to = this.#at.clone();
    const { size } = config;
    // The sleeve: a round tube one long (scaled to reach the wrist), along +y. Its ends never show:
    // one is off the screen, the cuff covers the other.
    const tube = new THREE.CylinderGeometry(size * 0.42, size * 0.46, 1, 14, 1, true).translate(
      0,
      0.5,
      0,
    );
    this.#sleeve = new THREE.Mesh(tube, materials.get('shirt'));
    this.group.add(this.#sleeve);
    // At the wrist: a cuff of rainbow rings, then the mitten (a thumb out to the side).
    for (const [index, key] of rainbow.entries()) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(size * 0.44, size * 0.07, 6, 18),
        materials.get(key, { rim: false }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -size * 0.42 + index * size * 0.1;
      this.#wrist.add(ring);
    }
    const skin = materials.get('skin');
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(size * 0.55, 18, 12), skin);
    mitten.scale.set(1, 1.2, 0.75);
    mitten.position.y = size * 0.45;
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(size * 0.22, 12, 8), skin);
    thumb.position.set(-size * 0.45, size * 0.2, size * 0.1);
    this.#wrist.add(mitten, thumb);
    this.group.add(this.#wrist);
    this.group.visible = false;
  }

  /** Her sleeve is her shirt's colour (a palette name). */
  wear(colour: string): void {
    if (colour === this.#shirt) return;
    this.#sleeve.material = this.#materials.get(colour);
    this.#shirt = colour;
  }

  /** Where the hand goes, in the camera's frame; null puts it down to rest at the screen's edge. */
  aim(at: THREE.Vector3 | null): void {
    this.#to.copy(at ?? new THREE.Vector3(...this.#config.rest));
  }

  update(dtS: number): void {
    const follow = 1 - Math.pow(1 - this.#config.ease, dtS);
    this.#at.lerp(this.#to, follow);
    // The sleeve runs up from her shoulder (off the screen, below her hand) to the wrist; the hand
    // points along it.
    const shoulder = this.#shoulder.clone();
    shoulder.x += this.#at.x * this.#config.follow;
    const along = this.#at.clone().sub(shoulder);
    const length = along.length();
    const pointing = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      along.normalize(),
    );
    this.#sleeve.position.copy(shoulder);
    this.#sleeve.quaternion.copy(pointing);
    this.#sleeve.scale.set(1, Math.max(0.01, length - this.#config.size * 0.4), 1);
    this.#wrist.position.copy(this.#at);
    this.#wrist.quaternion.copy(pointing);
  }
}
