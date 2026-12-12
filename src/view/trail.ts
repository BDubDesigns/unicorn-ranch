import * as THREE from 'three';
import type { Levels } from '../data';
import type { Materials } from './materials';
import { sparkle } from './pops';
import type { Unicorn } from './unicorn';

/** One sparkle in the air: where it started, how far through its life it is, and its drift. */
interface Mote {
  from: THREE.Vector3;
  t: number;
  drift: THREE.Vector3;
  spin: number;
}

/**
 * A unicorn's sparkles (level 2's reward): they drift up off its back all the time, and twinkle at
 * its hooves as it walks, in its own sparkle colour. Each pops in, floats up turning, and shrinks
 * away (no fading, so no transparency). All of them are one instanced mesh: one draw however many
 * are in the air, cheap on a budget phone.
 */
export class SparkleTrail {
  readonly mesh: THREE.InstancedMesh;
  readonly #look: Levels['sparkles'];
  readonly #motes: Mote[] = [];
  #backS = 0;
  #hoofS = 0;
  /** Sparkly hooves (a trait: Honeydrop's), a sparkle every this many s at all times, or null. */
  readonly #hoofEveryS: number | null;
  #sparklyS = 0;
  /** Which hoof twinkles next, and a counter for the spread (looks only, so no seeded RNG). */
  #hoof = 0;
  #seed = 0;
  readonly #matrix = new THREE.Matrix4();
  readonly #at = new THREE.Vector3();
  readonly #turn = new THREE.Quaternion();
  readonly #size = new THREE.Vector3();
  readonly #zAxis = new THREE.Vector3(0, 0, 1);

  constructor(
    look: Levels['sparkles'],
    colour: string,
    materials: Materials,
    hoofSparkle?: { everyS: number },
  ) {
    this.#look = look;
    this.#hoofEveryS = hoofSparkle?.everyS ?? null;
    this.mesh = new THREE.InstancedMesh(sparkle(look.size), materials.get(colour), look.pool);
    this.mesh.count = 0;
    // They're spread round the unicorn, not round the mesh's own origin.
    this.mesh.frustumCulled = false;
  }

  /** Shows them to a camera that sees only this 3D layer too (its portrait, its level-up card). */
  layer(layer: number): void {
    this.mesh.layers.enable(layer);
  }

  /**
   * Moves them on by `dtS`, facing the camera, and, while `on` (it's wearing its sparkles), lets
   * new ones off its back and, walking, at its hooves. Sparkly hooves twinkle whatever it's doing.
   */
  update(unicorn: Unicorn, on: boolean, dtS: number, camera: THREE.Camera): void {
    const look = this.#look;
    if (this.#hoofEveryS !== null && unicorn.root.visible) {
      this.#sparklyS += dtS;
      while (this.#sparklyS >= this.#hoofEveryS) {
        this.#sparklyS -= this.#hoofEveryS;
        this.#emit(unicorn.hoofPosition(this.#hoof++, new THREE.Vector3()), 0.6);
      }
    }
    if (on && unicorn.root.visible) {
      this.#backS += dtS;
      while (this.#backS >= look.everyS) {
        this.#backS -= look.everyS;
        this.#emit(this.#offBack(unicorn), 1);
      }
      this.#hoofS = unicorn.walking ? this.#hoofS + dtS : 0;
      while (this.#hoofS >= look.hoofEveryS) {
        this.#hoofS -= look.hoofEveryS;
        this.#emit(unicorn.hoofPosition(this.#hoof++, new THREE.Vector3()), 0.6);
      }
    }
    for (let i = this.#motes.length - 1; i >= 0; i--) {
      const mote = this.#motes[i];
      if (!mote) continue;
      mote.t += dtS / look.seconds;
      if (mote.t >= 1) this.#motes.splice(i, 1);
    }
    this.#place(camera);
  }

  /** Puts each one where it's got to, facing the camera. */
  #place(camera: THREE.Camera): void {
    const look = this.#look;
    for (const [index, mote] of this.#motes.entries()) {
      const t = mote.t;
      // Pop in with a little overshoot, hold, then shrink away (as the other sparkles do).
      const size =
        t < 0.15 ? Math.sin((t / 0.15) * Math.PI * 0.6) * 1.15 : t > 0.65 ? (1 - t) / 0.35 : 1;
      this.#at
        .copy(mote.from)
        .addScaledVector(mote.drift, t)
        .setY(mote.from.y + look.rise * (1 - (1 - t) * (1 - t)));
      this.#turn
        .copy(camera.quaternion)
        .multiply(new THREE.Quaternion().setFromAxisAngle(this.#zAxis, mote.spin + t * 3));
      this.#size.setScalar(Math.max(0, size));
      this.#matrix.compose(this.#at, this.#turn, this.#size);
      this.mesh.setMatrixAt(index, this.#matrix);
    }
    this.mesh.count = this.#motes.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Turns every one in the air to face this camera (for a second view of them: its card). */
  face(camera: THREE.Camera): void {
    this.#place(camera);
  }

  /** Clears every sparkle in the air (it's gone from the ranch). */
  clear(): void {
    this.#motes.length = 0;
    this.mesh.count = 0;
  }

  /** A point somewhere along its back, in the world. */
  #offBack(unicorn: Unicorn): THREE.Vector3 {
    const { spread, up } = this.#look;
    const k = this.#seed++;
    // A low-discrepancy spread along it and across it, so they never bunch up.
    const along = ((k * 0.618034) % 1) * 2 - 1;
    const across = ((k * 0.754878) % 1) * 2 - 1;
    return unicorn.root.localToWorld(new THREE.Vector3(across * 0.18, up, along * spread));
  }

  /** Lets one off at a point, drifting a little outward. */
  #emit(at: THREE.Vector3, drift: number): void {
    if (this.#motes.length >= this.#look.pool) return;
    const angle = (this.#seed++ * 2.39996) % (Math.PI * 2);
    this.#motes.push({
      from: at,
      t: 0,
      drift: new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(0.15 * drift),
      spin: angle,
    });
  }
}
