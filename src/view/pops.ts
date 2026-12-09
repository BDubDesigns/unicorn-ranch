import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Scene } from '../data';
import type { Materials } from './materials';

/** One heart in flight: its mesh, where it started, which way it drifts, and how far through it is. */
interface Flying {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  drift: THREE.Vector3;
  t: number;
  /** Its size, and how high it floats, as shares of the data's. */
  scale: number;
  rise: number;
  /** How far it's turned in the screen's plane (straws tumble; hearts stay upright). */
  spin: number;
}

/**
 * How a kind of pop looks and moves: how many in a burst, how big, how high and long they float (a
 * `rise` below zero falls), and how far out they drift (m; a quarter metre unless it's given).
 */
type PopLook = Pick<Scene['hearts'], 'count' | 'size' | 'rise' | 'seconds' | 'colour'> & {
  spread?: number;
};

/**
 * Plush hearts (or sparkles) that pop up where she strokes a unicorn: each pops in, floats up with
 * a little sway, and shrinks away (no fading, so no transparency to cost a budget phone). A small
 * pool of meshes is reused; they always face the camera.
 */
export class Pops {
  readonly group = new THREE.Group();
  readonly #config: PopLook;
  readonly #pool: THREE.Mesh[] = [];
  readonly #flying: Flying[] = [];
  #seed = 0;

  readonly #tumble: boolean;

  /**
   * `colours`: palette names to take turns through (a rainbow burst), instead of the one colour.
   * `pool`: how many can be flying at once (four bursts' worth, unless it's given).
   */
  constructor(
    config: PopLook,
    shape: 'heart' | 'sparkle' | 'straw' | 'tuft',
    materials: Materials,
    colours: readonly string[] = [config.colour],
    pool = config.count * 4,
  ) {
    this.#config = config;
    this.#tumble = shape === 'straw';
    const geometry =
      shape === 'heart'
        ? heart(config.size)
        : shape === 'sparkle'
          ? sparkle(config.size)
          : shape === 'tuft'
            ? tuft(config.size)
            : straw(config.size);
    const looks = colours.map((key) => materials.get(key));
    for (let i = 0; i < pool; i++) {
      const mesh = new THREE.Mesh(geometry, looks[i % looks.length]);
      mesh.visible = false;
      this.#pool.push(mesh);
      this.group.add(mesh);
    }
  }

  /**
   * Sends a burst up from a point (where she's stroking), at a share of their size; they float up a
   * share `rise` of the usual height (as much as their size, unless it's given).
   */
  burst(at: THREE.Vector3, scale = 1, count = this.#config.count, rise = scale): void {
    for (let i = 0; i < count; i++) {
      const mesh = this.#pool.find((m) => !m.visible);
      if (!mesh) return;
      // Spread round the point, a little different every burst (looks only, so no seeded RNG).
      const angle = (this.#seed++ * 2.4 + i * ((Math.PI * 2) / count)) % (Math.PI * 2);
      const drift = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(
        (this.#config.spread ?? 0.25) * scale,
      );
      const spin = this.#tumble ? angle * 1.7 : 0;
      this.#flying.push({ mesh, from: at.clone(), drift, t: -i * 0.08, scale, rise, spin });
      mesh.visible = true;
      mesh.scale.setScalar(0);
    }
  }

  /** Shows them to a camera that sees only this 3D layer too (a unicorn's portrait). */
  layer(layer: number): void {
    for (const mesh of this.#pool) mesh.layers.enable(layer);
  }

  /** Turns every one in the air to face this camera (for a second view of them: a portrait). */
  face(camera: THREE.Camera): void {
    for (const heart of this.#flying) {
      heart.mesh.quaternion.copy(camera.quaternion);
      if (heart.spin !== 0) heart.mesh.rotateZ(heart.spin + Math.max(0, heart.t) * 2);
    }
  }

  /** Moves every heart on, facing the camera. */
  update(dtS: number, camera: THREE.Camera): void {
    const { rise, seconds } = this.#config;
    for (let i = this.#flying.length - 1; i >= 0; i--) {
      const heart = this.#flying[i];
      if (!heart) continue;
      heart.t += dtS / seconds;
      const t = Math.max(0, heart.t);
      if (t >= 1) {
        heart.mesh.visible = false;
        this.#flying.splice(i, 1);
        continue;
      }
      // Pop in fast with a little overshoot, hold, then shrink away.
      const size =
        t < 0.2 ? Math.sin((t / 0.2) * Math.PI * 0.6) * 1.15 : t > 0.7 ? (1 - t) / 0.3 : 1;
      heart.mesh.scale.setScalar(Math.max(0, size) * heart.scale);
      heart.mesh.position
        .copy(heart.from)
        .addScaledVector(heart.drift, t)
        .add(
          new THREE.Vector3(
            Math.sin(t * Math.PI * 3) * 0.05 * heart.scale,
            rise * heart.rise * (1 - (1 - t) * (1 - t)),
            0,
          ),
        );
      heart.mesh.quaternion.copy(camera.quaternion);
      if (heart.spin !== 0) heart.mesh.rotateZ(heart.spin + t * 2);
    }
  }
}

/** A puffy heart, this wide (m), facing +z, centred on the origin. */
function heart(size: number): THREE.BufferGeometry {
  const s = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, -s);
  shape.bezierCurveTo(-s * 0.2, -s * 0.55, -s, -s * 0.25, -s, s * 0.25);
  shape.bezierCurveTo(-s, s * 0.8, -s * 0.2, s * 0.9, 0, s * 0.4);
  shape.bezierCurveTo(s * 0.2, s * 0.9, s, s * 0.8, s, s * 0.25);
  shape.bezierCurveTo(s, -s * 0.25, s * 0.2, -s * 0.55, 0, -s);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.12,
    bevelEnabled: true,
    bevelThickness: size * 0.12,
    bevelSize: size * 0.1,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geometry.center();
  return geometry;
}

/** A strand of straw: a thin rounded stick, `size` long. */
function straw(size: number): THREE.BufferGeometry {
  return new THREE.CapsuleGeometry(size * 0.07, size, 3, 6);
}

/** A soft tuft of fluff, about this wide (m): three little round puffs together, one draw. */
function tuft(size: number): THREE.BufferGeometry {
  const r = size * 0.3;
  const puffs = (
    [
      [0, 0.08, 1.1],
      [-0.3, -0.12, 0.85],
      [0.3, -0.1, 0.9],
    ] as const
  ).map(([x, y, k]) => new THREE.SphereGeometry(r * k, 8, 6).translate(x * size, y * size, 0));
  const geometry = mergeGeometries(puffs);
  geometry.center();
  return geometry;
}

/** A plump four-pointed sparkle, this wide (m), facing +z, centred on the origin. */
export function sparkle(size: number): THREE.BufferGeometry {
  const s = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, s);
  for (const [x, y] of [
    [s, 0],
    [0, -s],
    [-s, 0],
    [0, s],
  ] as const) {
    shape.quadraticCurveTo(0, 0, x, y);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.1,
    bevelEnabled: true,
    bevelThickness: size * 0.08,
    bevelSize: size * 0.06,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geometry.center();
  return geometry;
}
