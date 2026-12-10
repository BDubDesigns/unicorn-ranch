import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Colour } from '../core/mixing';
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
 * `rise` below zero falls), and how far out they drift (m; a quarter metre unless it's given); a
 * wisp of hair's strands (see `wisp`); and how much darker than their colours they're shaded (a
 * share; none unless it's given).
 */
type PopLook = Pick<Scene['hearts'], 'count' | 'size' | 'rise' | 'seconds'> & {
  colour: Colour;
  spread?: number;
  wisp?: WispLook;
  shade?: number;
};
type WispLook = Scene['brush']['tufts']['wisp'];

/**
 * Which way a burst flies, instead of all round: `ahead` (a unit vector), fanned up to `fan`
 * radians either side toward `side` (a unit vector square to it).
 */
export interface Aim {
  ahead: THREE.Vector3;
  side: THREE.Vector3;
  fan: number;
}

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
  /** Its colours' materials, by palette name. */
  readonly #looks = new Map<Colour, THREE.Material>();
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
    colours: readonly Colour[] = [config.colour],
    pool = config.count * 4,
  ) {
    this.#config = config;
    // Straws and wisps of hair tumble as they go; hearts and sparkles stay upright.
    this.#tumble = shape === 'straw' || shape === 'tuft';
    const geometry =
      shape === 'heart'
        ? heart(config.size)
        : shape === 'sparkle'
          ? sparkle(config.size)
          : shape === 'tuft'
            ? wisp(config.size, wispOf(config))
            : straw(config.size);
    // Shaded a little darker than their colours, if they're to be (so a white wisp shows against
    // the white coat it came off): their own materials, made once.
    const { shade } = config;
    const looks = colours.map((key) => {
      if (shade === undefined) return materials.get(key);
      const material = materials.plain(key);
      material.color.multiplyScalar(1 - shade);
      return material;
    });
    for (const [index, key] of colours.entries()) {
      const look = looks[index];
      if (look) this.#looks.set(key, look);
    }
    for (let i = 0; i < pool; i++) {
      const mesh = new THREE.Mesh(geometry, looks[i % looks.length]);
      mesh.visible = false;
      this.#pool.push(mesh);
      this.group.add(mesh);
    }
  }

  /**
   * Sends a burst up from a point (where she's stroking), at a share of their size; they float up a
   * share `rise` of the usual height (as much as their size, unless it's given), all in `colour`
   * (one of its colours) if it's given, otherwise taking turns through them.
   */
  burst(
    at: THREE.Vector3,
    scale = 1,
    count = this.#config.count,
    rise = scale,
    colour?: Colour,
    aim?: Aim,
  ): void {
    const look = colour === undefined ? undefined : this.#looks.get(colour);
    for (let i = 0; i < count; i++) {
      const mesh = this.#pool.find((m) => !m.visible);
      if (!mesh) return;
      if (look) mesh.material = look;
      // Spread round the point, a little different every burst (looks only, so no seeded RNG);
      // aimed, fanned either side of the way it's aimed instead.
      const angle = (this.#seed++ * 2.4 + i * ((Math.PI * 2) / count)) % (Math.PI * 2);
      const way = aim
        ? aim.ahead
            .clone()
            .multiplyScalar(Math.cos(aim.fan * Math.sin(angle)))
            .addScaledVector(aim.side, Math.sin(aim.fan * Math.sin(angle)))
        : new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const drift = way.multiplyScalar((this.#config.spread ?? 0.25) * scale);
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

/** A wisp's strands, from its look (a wisp needs them). */
function wispOf(config: PopLook): WispLook {
  if (!config.wisp) throw new Error('A wisp of hair needs its strands');
  return config.wisp;
}

/**
 * A little wisp of hair, `size` m long: `strands` thin tubes, `thick` of its length across at the
 * root and tapering to a point, fanned `fan` radians apart from one root, each curling `curl` of its
 * length to the side (in turn a C and an S), one draw. Low-poly: a handful of rings of 4 sides.
 */
function wisp(size: number, look: WispLook): THREE.BufferGeometry {
  const { strands, thick, fan, curl } = look;
  const rings = 6;
  const sides = 4;
  const strand = (k: number): THREE.BufferGeometry => {
    const bend = curl * size * (k % 2 === 0 ? 1 : -1);
    const s = k % 2 === 0;
    const curve = new THREE.CatmullRomCurve3(
      [0, 0.33, 0.66, 1].map(
        (t) =>
          new THREE.Vector3(
            bend * (s ? Math.sin(t * Math.PI * 2) * 0.5 : Math.sin(t * Math.PI)),
            t * size,
            0,
          ),
      ),
    );
    const tube = new THREE.TubeGeometry(curve, rings, (thick * size) / 2, sides, false);
    // Tapered: each ring drawn in toward the curve, from its root to its tip.
    const position = tube.getAttribute('position');
    for (let j = 0; j <= rings; j++) {
      const middle = curve.getPointAt(j / rings);
      const taper = 1 - (j / rings) * 0.85;
      for (let i = 0; i <= sides; i++) {
        const index = j * (sides + 1) + i;
        const p = new THREE.Vector3().fromBufferAttribute(position, index);
        p.sub(middle).multiplyScalar(taper).add(middle);
        position.setXYZ(index, p.x, p.y, p.z);
      }
    }
    tube.computeVertexNormals();
    return tube.rotateZ(fan * (k - (strands - 1) / 2));
  };
  const geometry = mergeGeometries(Array.from({ length: strands }, (_, k) => strand(k)));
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
