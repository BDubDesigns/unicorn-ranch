import * as THREE from 'three';
import type { GameData } from '../data';
import { RimGlow } from './glow';
import type { Materials } from './materials';

/**
 * An apple in her hand in the care view: a round plush apple of its colour with a stem and a leaf,
 * held where the view puts it. Over the unicorn's mouth, a ring glows round its muzzle, as big as
 * the rules' reach for it (a yes, never a no). Fed, it goes the last of the way into its mouth and
 * is gone.
 */
export class TreatView {
  readonly group = new THREE.Group();
  readonly #data: GameData;
  readonly #materials: Materials;
  readonly #apple: THREE.Mesh;
  readonly #glow: RimGlow;
  /** The apple colour it's showing (a name in the apples), or null while there's none in her hand. */
  #showing: string | null = null;
  /** A gulp: the apple from where she let go to the mouth, and how far through (s). */
  #gulp: { from: THREE.Vector3; to: THREE.Vector3; s: number } | null = null;
  readonly #gulped: THREE.Mesh;

  constructor(data: GameData, materials: Materials) {
    this.#data = data;
    this.#materials = materials;
    const { apple, stem, leaf } = data.scene.treat;
    const make = (): THREE.Mesh => {
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(apple / 2, 16, 12), undefined);
      fruit.scale.set(1, 0.92, 1);
      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(apple * 0.04, apple * 0.05, apple * 0.28, 6),
        materials.get(stem),
      );
      stalk.position.y = apple * 0.5;
      stalk.rotation.z = -0.25;
      const blade = new THREE.Mesh(
        new THREE.SphereGeometry(apple * 0.17, 8, 6),
        materials.get(leaf),
      );
      blade.scale.set(1.4, 0.35, 0.7);
      blade.position.set(apple * 0.16, apple * 0.52, 0);
      blade.rotation.z = 0.5;
      fruit.add(stalk, blade);
      fruit.visible = false;
      // Not a target for taps (her hand finds the unicorn under it), nor in the portrait.
      fruit.traverse((o) => {
        o.raycast = () => undefined;
        o.userData['portrait'] = false;
      });
      return fruit;
    };
    this.#apple = make();
    this.#gulped = make();
    this.#glow = new RimGlow(data.scene.glow, { radius: data.treats.mouth, top: 0 }, materials);
    this.group.add(this.#apple, this.#gulped, this.#glow.group);
  }

  /** Whether the ring round its mouth is glowing (an apple over it). */
  get glowing(): boolean {
    return this.#glow.group.visible;
  }

  /** Whether an apple's on its way into its mouth now. */
  get gulping(): boolean {
    return this.#gulp !== null;
  }

  /**
   * The apple in her hand (a name in the apples), centred at `at` and turned to face the camera,
   * or none (null).
   */
  hold(apple: string | null, at: THREE.Vector3, camera: THREE.Camera): void {
    this.#show(this.#apple, apple);
    this.#showing = apple;
    this.#apple.visible = apple !== null;
    if (apple === null) return;
    this.#apple.position.copy(at);
    this.#apple.quaternion.copy(camera.quaternion);
  }

  /**
   * Glows round its mouth (at `mouth`, facing the camera so it reads as a ring round its muzzle) or
   * not.
   */
  glow(on: boolean, mouth: THREE.Vector3, camera: THREE.Camera, dtS: number): void {
    if (on) {
      this.#glow.group.position.copy(mouth);
      // The ring lies in its group's x-z plane: turn its up (+y) to the camera.
      const toCamera = camera.position.clone().sub(mouth).normalize();
      this.#glow.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), toCamera);
    }
    this.#glow.show(on, dtS);
  }

  /** It eats the apple in her hand: from where she let go (`from`) into its mouth (`to`). */
  gulp(apple: string, from: THREE.Vector3, to: THREE.Vector3): void {
    this.#show(this.#gulped, apple);
    this.#gulped.visible = true;
    this.#gulped.position.copy(from);
    this.#gulped.scale.set(1, 0.92, 1);
    this.#gulp = { from: from.clone(), to: to.clone(), s: 0 };
  }

  /** Moves a gulp on: the apple slides into its mouth and shrinks away. */
  update(dtS: number, camera: THREE.Camera): void {
    const gulp = this.#gulp;
    if (!gulp) return;
    gulp.s += dtS;
    const t = Math.min(1, gulp.s / this.#data.scene.treat.gulpS);
    this.#gulped.position.lerpVectors(gulp.from, gulp.to, t * (2 - t));
    const size = 1 - t * t;
    this.#gulped.scale.set(size, size * 0.92, size);
    this.#gulped.quaternion.copy(camera.quaternion);
    if (t >= 1) {
      this.#gulped.visible = false;
      this.#gulp = null;
    }
  }

  /** Colours an apple mesh as the apple called `apple` (its own colour from the data). */
  #show(mesh: THREE.Mesh, apple: string | null): void {
    if (apple === null || (mesh === this.#apple && apple === this.#showing)) return;
    const look = this.#data.apples[apple];
    if (look) mesh.material = this.#materials.get(look.colour);
  }
}
