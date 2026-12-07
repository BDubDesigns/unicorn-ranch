import * as THREE from 'three';
import type { GameData } from '../data';
import type { Materials } from './materials';

/**
 * Lara's own hand in the care view: a round mitten tucked into a rainbow cuff and a short stub of
 * her sleeve (rounded off, no arm), floating where she reaches. On the unicorn it lies on its coat, palm flat
 * against it, so a stroke over its neck rolls the hand over the curve; it eases there and turns
 * smoothly, so it glides over the model's flat faces rather than snapping from one to the next.
 *
 * Its own frame: the fingers point +y, the back of the hand faces +z (the palm, -z, is what
 * touches), the thumb is to -x.
 */
export class CareHand {
  readonly group = new THREE.Group();
  readonly #config: GameData['camera']['hand'];
  readonly #materials: Materials;
  readonly #sleeve: THREE.Mesh;
  readonly #mitten: THREE.Mesh;
  /** The hose's nozzle, held in her hand at the trough. */
  readonly #nozzle: THREE.Mesh;
  readonly #to = new THREE.Vector3();
  readonly #turnTo = new THREE.Quaternion();
  /** How much it's pressing on the coat (0 to 1, eased): the mitten squashes a little. */
  #press = 0;
  #pressing = false;
  #placed = false;
  #shirt = '';

  constructor(config: GameData['camera']['hand'], rainbow: string[], materials: Materials) {
    this.#config = config;
    this.#materials = materials;
    const { size } = config;
    const skin = materials.get('skin');
    // The mitten (round, flat front to back) with its thumb, centred on where it touches.
    this.#mitten = new THREE.Mesh(new THREE.SphereGeometry(size * 0.55, 20, 14), skin);
    this.#mitten.scale.set(1, 1.2, 0.75);
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(size * 0.22, 12, 8), skin);
    thumb.position.set(-size * 0.47, -size * 0.2, size * 0.08);
    this.group.add(this.#mitten, thumb);
    // The cuff, the rim of her sleeve: rainbow rings that come up over the bottom of the mitten
    // (wide enough that it sits inside them without poking through), with her wrist inside.
    const cuff = -size * 0.5;
    const ring = size * 0.09;
    for (const [index, key] of rainbow.entries()) {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(size * 0.44, size * 0.07, 6, 18),
        materials.get(key, { rim: false }),
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.position.y = cuff - index * ring;
      this.group.add(mesh);
    }
    const wrist = new THREE.Mesh(new THREE.CapsuleGeometry(size * 0.28, size * 0.5, 4, 12), skin);
    wrist.position.y = cuff - size * 0.2;
    this.group.add(wrist);
    // The sleeve on from the cuff, tipped up off the coat toward her, its far end rounded.
    const length = size * config.sleeve;
    this.#sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(size * 0.45, length, 6, 14),
      materials.get('shirt'),
    );
    const down = new THREE.Vector3(0, -1, config.tilt).normalize();
    this.#sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), down);
    this.#sleeve.position
      .set(0, cuff - (rainbow.length - 0.5) * ring, 0)
      .addScaledVector(down, length / 2);
    this.group.add(this.#sleeve);
    // The nozzle: sticking out the top of her mitten, along her fingers.
    this.#nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(size * 0.16, size * 0.22, config.nozzle, 12).translate(
        0,
        size * 0.45 + config.nozzle / 2,
        size * 0.1,
      ),
      materials.get(config.nozzleColour),
    );
    this.#nozzle.visible = false;
    this.group.add(this.#nozzle);
    this.group.visible = false;
  }

  /** Holds the hose's nozzle (at the trough), or not. */
  holdNozzle(holding: boolean): void {
    this.#nozzle.visible = holding;
  }

  /** Where the nozzle's tip and its middle are, in the world (the hose runs to it, water from it). */
  nozzle(tip: THREE.Vector3, middle: THREE.Vector3): void {
    const { size, nozzle } = this.#config;
    this.group.updateMatrixWorld();
    this.group.localToWorld(tip.set(0, size * 0.45 + nozzle, size * 0.1));
    this.group.localToWorld(middle.set(0, size * 0.2, size * 0.1));
  }

  /** Her sleeve is her shirt's colour (a palette name). */
  wear(colour: string): void {
    if (colour === this.#shirt) return;
    this.#sleeve.material = this.#materials.get(colour);
    this.#shirt = colour;
  }

  /**
   * Where the hand goes: centred at `at`, its back facing `out` (away from the coat, toward her),
   * its fingers as near `up` as that allows; `pressing` when it's on the unicorn.
   */
  place(at: THREE.Vector3, out: THREE.Vector3, up: THREE.Vector3, pressing: boolean): void {
    const z = out.clone().normalize();
    let y = up.clone().addScaledVector(z, -up.dot(z));
    if (y.lengthSq() < 1e-6) y = new THREE.Vector3(0, 0, -1).addScaledVector(z, z.z);
    y.normalize();
    const x = new THREE.Vector3().crossVectors(y, z);
    this.#turnTo.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    // Its palm just on the coat: the mitten's half-thickness out from the point.
    this.#to.copy(at).addScaledVector(z, this.#config.size * 0.4);
    this.#pressing = pressing;
    if (!this.#placed) {
      this.group.position.copy(this.#to);
      this.group.quaternion.copy(this.#turnTo);
      this.#placed = true;
    }
  }

  /** Puts it straight where it's aimed next time (after it's been away). */
  jump(): void {
    this.#placed = false;
  }

  update(dtS: number): void {
    const { ease, turnEase, press } = this.#config;
    this.group.position.lerp(this.#to, 1 - Math.pow(1 - ease, dtS));
    this.group.quaternion.slerp(this.#turnTo, 1 - Math.pow(1 - turnEase, dtS));
    const toward = this.#pressing ? 1 : 0;
    this.#press += (toward - this.#press) * Math.min(1, dtS * 12);
    this.#mitten.scale.set(1 + this.#press * press * 0.5, 1.2, 0.75 * (1 - this.#press * press));
  }
}
