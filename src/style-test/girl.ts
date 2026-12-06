import * as THREE from 'three';
import { girl as config } from './config';
import type { Materials } from './materials';

/**
 * The hero as a plush doll, built from round shapes (no pack has a child; the base characters are
 * teens and adults). Her look is all palette keys, so a customer's kid is a config change: hair
 * colour and style, outfit colours. The public demo's hero is made up.
 */
export class Girl {
  readonly root = new THREE.Group();
  readonly #body = new THREE.Group();
  readonly #head = new THREE.Group();
  readonly #eyes: THREE.Object3D[] = [];

  constructor(materials: Materials) {
    const m = (key: Parameters<Materials['get']>[0]): THREE.Material => materials.get(key);
    const add = (
      parent: THREE.Object3D,
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      position: readonly [number, number, number],
      scale: readonly [number, number, number] = [1, 1, 1],
      rotation: readonly [number, number, number] = [0, 0, 0],
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      mesh.rotation.set(...rotation);
      parent.add(mesh);
      return mesh;
    };
    const sphere = (r: number): THREE.SphereGeometry => new THREE.SphereGeometry(r, 20, 14);
    const capsule = (r: number, length: number): THREE.CapsuleGeometry =>
      new THREE.CapsuleGeometry(r, length, 6, 14);

    this.root.add(this.#body);

    // Legs (her unicorn pants) and shoes.
    for (const side of [-1, 1]) {
      add(this.#body, capsule(0.075, 0.14), m('pants'), [side * 0.075, 0.17, 0]);
      add(this.#body, sphere(0.085), m('shoes'), [side * 0.078, 0.055, 0.03], [1, 0.65, 1.35]);
    }
    // Body: a soft, round shirt.
    add(this.#body, capsule(0.16, 0.12), m('shirt'), [0, 0.42, 0], [1, 1, 0.85]);
    // Arms hang a little out from her sides, with round mitten hands.
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.15, 0.53, 0);
      arm.rotation.z = side * 0.38;
      this.#body.add(arm);
      add(arm, capsule(0.052, 0.13), m('shirt'), [0, -0.1, 0]);
      add(arm, sphere(0.058), m('skin'), [0, -0.21, 0]);
    }

    // The head: big and round, as plush toys are.
    this.#head.position.set(0, 0.79, 0);
    this.#body.add(this.#head);
    add(this.#head, sphere(0.27), m('skin'), [0, 0, 0], [1, 0.95, 0.95]);
    // Hair: a cap over the top and back, bangs in front, and two pigtails with pink ties.
    const cap = new THREE.SphereGeometry(0.285, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    add(this.#head, cap, m('hair'), [0, 0.01, -0.01], [1, 1, 1], [-0.42, 0, 0]);
    add(this.#head, sphere(0.2), m('hair'), [0, 0.15, 0.13], [1.2, 0.42, 0.62], [0.35, 0, 0]);
    for (const side of [-1, 1]) {
      add(this.#head, sphere(0.1), m('hair'), [side * 0.28, -0.01, -0.06], [0.85, 1.15, 0.85]);
      add(this.#head, sphere(0.035), m('shoes'), [side * 0.235, 0.06, -0.06]);
    }
    // Face: dark oval eyes with a white glint, pink cheeks and a small smile.
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(side * 0.09, -0.01, 0.235);
      this.#head.add(eye);
      add(eye, sphere(0.036), materials.get('eyeDark', { rim: false }), [0, 0, 0], [0.8, 1.1, 0.5]);
      add(eye, sphere(0.012), materials.get('eyeLight', { rim: false }), [0.01, 0.016, 0.015]);
      this.#eyes.push(eye);
      add(
        this.#head,
        sphere(0.045),
        materials.get('cheeks', { rim: false }),
        [side * 0.155, -0.075, 0.2],
        [1, 0.6, 0.35],
      );
    }
    const smile = new THREE.TorusGeometry(0.035, 0.009, 6, 12, Math.PI);
    add(
      this.#head,
      smile,
      materials.get('eyeDark', { rim: false }),
      [0, -0.1, 0.245],
      [1, 1, 1],
      [0, 0, Math.PI],
    );

    this.root.position.set(...config.position);
    this.root.rotation.y = config.yaw;
    this.root.scale.setScalar(config.scale);
  }

  /** Breathes, sways her head a little, and blinks. */
  update(timeS: number): void {
    const breathe = Math.sin(timeS * Math.PI * 2 * config.breathe.hz);
    this.#body.scale.set(
      1 - breathe * config.breathe.amount * 0.5,
      1 + breathe * config.breathe.amount,
      1,
    );
    this.#head.rotation.z = Math.sin(timeS * 0.9) * 0.06;
    this.#head.rotation.x = Math.sin(timeS * 0.6) * 0.04;
    const blinking = timeS % config.blink.everyS < config.blink.forS;
    for (const eye of this.#eyes) eye.scale.y = blinking ? 0.12 : 1;
  }
}
