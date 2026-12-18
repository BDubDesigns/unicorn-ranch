import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { Seasons } from '../data';
import type { Materials } from './materials';

/**
 * The snow (data/seasons.ts `look.snow`): soft round flakes drifting down in a box just ahead of the
 * camera, wherever it is, as one draw, in the way the rain (view/rain.ts) is drawn. Every flake is an
 * instance of one little quad that faces the camera; where it is comes from the time and its own
 * four numbers in the vertex shader, so the phone does no work per flake and nothing is allocated
 * per frame. A flake that falls out of the box comes back in at the top (the box wraps round the
 * camera), a lighter fall simply draws fewer of them, and each sways a little from side to side as
 * it comes down. None falls inside the `dry` box (the greenhouse's room), or within `near` of the
 * camera (a flake that close is a blot over the screen). The game's rules never see it.
 */
export class SnowView {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  readonly #forward = new THREE.Vector3();
  readonly #depth: number;
  readonly #flakes: number;
  #time = 0;

  constructor(look: Seasons['look']['snow'], materials: Materials) {
    // One flake: a quad, its corners (-1 to 1) its own picture's coordinates.
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3),
    );
    geometry.setIndex([0, 1, 2, 1, 3, 2]);
    // Each flake's four numbers (0 to 1), fixed: where in the box it starts, and a fall and sway of
    // its own.
    const rng = new Rng('snow');
    const seeds = new Float32Array(look.flakes * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rng.next();
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = look.flakes;
    this.#depth = look.box[2];
    this.#flakes = look.flakes;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        middle: { value: new THREE.Vector3() },
        box: { value: new THREE.Vector3(...look.box) },
        fall: { value: look.fall },
        sway: { value: look.sway },
        swayHz: { value: look.swayHz },
        size: { value: look.size },
        minShare: { value: look.minShare },
        near: { value: look.near },
        dryMin: { value: new THREE.Vector3(1, 1, 1) },
        dryMax: { value: new THREE.Vector3(0, 0, 0) },
        tint: { value: new THREE.Color(materials.colour(look.colour)) },
        opacity: { value: look.opacity },
      },
      vertexShader: /* glsl */ `
        attribute vec4 seed;
        uniform float time;
        uniform vec3 middle;
        uniform vec3 box;
        uniform float fall;
        uniform float sway;
        uniform float swayHz;
        uniform float size;
        uniform float minShare;
        uniform float near;
        uniform vec3 dryMin;
        uniform vec3 dryMax;
        varying vec2 vUv;
        void main() {
          // Down from where it started (each a little faster or slower), swaying to and fro, wrapped
          // into the box round its middle.
          float dropped = time * fall * (0.7 + 0.6 * seed.w);
          float swing = sway * sin(time * swayHz * 6.2831853 * (0.6 + 0.8 * seed.z) + seed.x * 40.0);
          vec3 at = seed.xyz * box + vec3(swing, -dropped, swing * 0.7);
          at = middle + mod(at - middle + box * 0.5, box) - box * 0.5;
          float distanceToCamera = distance(at, cameraPosition);
          // No smaller than minShare of its distance, so a far flake still shows.
          float radius = max(size * (0.7 + 0.6 * seed.w), minShare * distanceToCamera);
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 corner = at + (right * position.x + up * position.y) * radius;
          gl_Position = projectionMatrix * viewMatrix * vec4(corner, 1.0);
          vUv = position.xy;
          // None falls in the dry box, or right by the camera.
          bool dry = all(greaterThan(at, dryMin)) && all(lessThan(at, dryMax));
          if (dry || distanceToCamera < near || at.y < 0.0) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          }
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 tint;
        uniform float opacity;
        varying vec2 vUv;
        void main() {
          // A soft round flake: solid in the middle, feathered at its edge.
          float d = length(vUv);
          if (d > 1.0) discard;
          gl_FragColor = vec4(tint, opacity * (1.0 - smoothstep(0.45, 1.0, d)));
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.raycast = () => undefined;
    // Before the greenhouse's glass (order 2), as the rain, so its tint is over the snow outside.
    this.mesh.renderOrder = 1;
  }

  /**
   * A frame of snow: `amount` of a full fall (0 none: not drawn), `dtS` on (the frame's clamped
   * step), in its box ahead of `camera`, and none inside `dry` (a box in the world, or null).
   */
  update(camera: THREE.Camera, dtS: number, amount: number, dry: THREE.Box3 | null): void {
    this.mesh.visible = amount > 0;
    if (amount <= 0) return;
    this.#time += dtS;
    const { uniforms } = this.mesh.material;
    const set = (name: string, value: number): void => {
      const uniform = uniforms[name];
      if (uniform) uniform.value = value;
    };
    set('time', this.#time);
    // A lighter fall draws fewer flakes (they're in no order: the first few are as good as any).
    this.mesh.geometry.instanceCount = Math.ceil(this.#flakes * Math.min(1, amount));
    camera.getWorldDirection(this.#forward);
    (uniforms['middle']?.value as THREE.Vector3)
      .setFromMatrixPosition(camera.matrixWorld)
      .addScaledVector(this.#forward, this.#depth * 0.42);
    const dryMin = uniforms['dryMin']?.value as THREE.Vector3;
    const dryMax = uniforms['dryMax']?.value as THREE.Vector3;
    if (dry) {
      dryMin.copy(dry.min);
      dryMax.copy(dry.max);
    } else {
      dryMin.set(1, 1, 1);
      dryMax.set(0, 0, 0);
    }
  }
}
