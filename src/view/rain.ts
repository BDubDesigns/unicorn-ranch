import * as THREE from 'three';
import type { WeatherData } from '../data';
import type { Materials } from './materials';

/**
 * The rain (data/weather.ts): thin streaks falling in a box just ahead of the camera, wherever it
 * is, as one draw. Every drop is an instance of one little quad; where it is comes from the time
 * and its own three numbers in the vertex shader, so the phone does no work per drop. A drop that
 * falls out of the box comes back in at the top (the box wraps round the camera), and a lighter
 * shower simply draws fewer of them. Nothing falls inside the `dry` box (the greenhouse's room:
 * she sees the rain through its glass, falling all round).
 */
export class RainView {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  readonly #forward = new THREE.Vector3();
  readonly #depth: number;
  #time = 0;

  constructor(look: WeatherData['look'], materials: Materials) {
    // One streak: a quad from its head (y 0) back up its fall to its tail (y 1).
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3),
    );
    geometry.setIndex([0, 1, 2, 1, 3, 2]);
    // Each drop's three numbers (0 to 1), fixed: where in the box it starts. Looks only, so a
    // plain even scatter from its index, not the game's seeded random numbers.
    const seeds = new Float32Array(look.drops * 3);
    for (let i = 0; i < look.drops; i++) {
      for (let k = 0; k < 3; k++) {
        const x = Math.sin((i * 3 + k + 1) * 12.9898) * 43758.5453;
        seeds[i * 3 + k] = x - Math.floor(x);
      }
    }
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 3));
    geometry.instanceCount = look.drops;
    this.#depth = look.box[2];
    const material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        amount: { value: 0 },
        middle: { value: new THREE.Vector3() },
        box: { value: new THREE.Vector3(...look.box) },
        fall: { value: look.fall },
        slant: { value: look.slant },
        near: { value: look.near },
        reach: { value: look.reach },
        size: { value: new THREE.Vector2(look.width, look.length) },
        dryMin: { value: new THREE.Vector3(1, 1, 1) },
        dryMax: { value: new THREE.Vector3(0, 0, 0) },
        tint: { value: new THREE.Color(materials.colour(look.colour)) },
        opacity: { value: look.opacity },
      },
      vertexShader: `
        attribute vec3 seed;
        uniform float time;
        uniform float amount;
        uniform vec3 middle;
        uniform vec3 box;
        uniform float fall;
        uniform float slant;
        uniform float near;
        uniform float reach;
        uniform vec2 size;
        uniform vec3 dryMin;
        uniform vec3 dryMax;
        void main() {
          // Where it started, on down its slanted fall (each a little faster or slower), wrapped
          // into the box round its middle.
          float dropped = time * fall * (0.85 + 0.3 * seed.z);
          vec3 at = seed * box + vec3(slant * dropped, -dropped, 0.0);
          at = middle + mod(at - middle + box * 0.5, box) - box * 0.5;
          vec3 along = normalize(vec3(-slant, 1.0, 0.0));
          vec3 across = normalize(cross(along, cameraPosition - at));
          // No streak longer than reach of its distance, so a near one is a short dash, not a line
          // across the screen (the map camera is high, so near alone leaves drops close by).
          float streak = min(size.y, reach * distance(at, cameraPosition));
          vec3 corner = at + along * (position.y * streak) + across * (position.x * size.x);
          gl_Position = projectionMatrix * viewMatrix * vec4(corner, 1.0);
          // A lighter shower draws fewer drops; none falls in the dry box, or right by the camera
          // (a drop that near is a stripe across the screen).
          bool dry = all(greaterThan(at, dryMin)) && all(lessThan(at, dryMax));
          bool close = distance(at, cameraPosition) < near;
          if (seed.x * 0.37 + seed.y * 0.63 > amount || dry || close) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          }
        }`,
      fragmentShader: `
        uniform vec3 tint;
        uniform float opacity;
        void main() {
          gl_FragColor = vec4(tint, opacity);
        }`,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.raycast = () => undefined;
    // Before the greenhouse's glass (order 2), so its tint is over the rain outside.
    this.mesh.renderOrder = 1;
  }

  /**
   * A frame of rain: `amount` of a full shower (0 none: not drawn), `dtS` on (the frame's clamped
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
    set('amount', amount);
    // The box sits ahead of the camera: its drops are in view, not behind her.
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
