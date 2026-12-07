import * as THREE from 'three';
import type { Scene } from '../data';
import type { Materials } from './materials';

/** One heart in flight: its mesh, where it started, which way it drifts, and how far through it is. */
interface Flying {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  drift: THREE.Vector3;
  t: number;
  /** Its size, as a share of the data's. */
  scale: number;
}

/**
 * Plush hearts that pop up from a unicorn when it's petted: each pops in, floats up with a little
 * sway, and shrinks away (no fading, so no transparency to cost a budget phone). A small pool of
 * meshes is reused; they always face the camera.
 */
export class Hearts {
  readonly group = new THREE.Group();
  readonly #config: Scene['hearts'];
  readonly #pool: THREE.Mesh[] = [];
  readonly #flying: Flying[] = [];
  #seed = 0;

  constructor(config: Scene['hearts'], materials: Materials) {
    this.#config = config;
    const geometry = heart(config.size);
    const material = materials.get(config.colour);
    for (let i = 0; i < config.count * 4; i++) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      this.#pool.push(mesh);
      this.group.add(mesh);
    }
  }

  /** Sends a burst of hearts up from a point (where she's stroking), at a share of their size. */
  burst(at: THREE.Vector3, scale = 1): void {
    for (let i = 0; i < this.#config.count; i++) {
      const mesh = this.#pool.find((m) => !m.visible);
      if (!mesh) return;
      // Spread round the point, a little different every burst (looks only, so no seeded RNG).
      const angle = (this.#seed++ * 2.4 + i * ((Math.PI * 2) / this.#config.count)) % (Math.PI * 2);
      const drift = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(
        0.25 * scale,
      );
      this.#flying.push({ mesh, from: at.clone(), drift, t: -i * 0.08, scale });
      mesh.visible = true;
      mesh.scale.setScalar(0);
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
            rise * heart.scale * (1 - (1 - t) * (1 - t)),
            0,
          ),
        );
      heart.mesh.quaternion.copy(camera.quaternion);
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
