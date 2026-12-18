import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { Seasons } from '../data';
import type { Materials } from './materials';

/** One bulb: where it hangs (the world's x, y, z) and its palette colour. */
export interface Bulb {
  at: readonly [number, number, number];
  colour: string;
  /** On the tree: its lights are the switch (a tap on the tree), the buildings' strings never are. */
  tree?: boolean;
}

/**
 * Where the bulbs on a string go (data/seasons.ts `lights`): along `path` (points joined in a row),
 * split into scallops about `scallopM` long, each hanging `sag` m below the straight line between its
 * ends (a parabola: the most in the middle), with a bulb about every `bulbM` m (a whole number to a
 * scallop, so one always sits at each end). Pure maths: no drawing.
 */
export function stringBulbs(
  path: readonly (readonly [number, number, number])[],
  bulbM: number,
  scallopM: number,
  sag: number,
): [number, number, number][] {
  const bulbs: [number, number, number][] = [];
  for (let s = 0; s + 1 < path.length; s++) {
    const from = path[s];
    const to = path[s + 1];
    if (!from || !to) continue;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const scallops = Math.max(1, Math.round(length / scallopM));
    const at = (t: number): [number, number, number] => [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      from[2] + (to[2] - from[2]) * t,
    ];
    for (let k = 0; k < scallops; k++) {
      const a = at(k / scallops);
      const b = at((k + 1) / scallops);
      const count = Math.max(
        1,
        Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / bulbM),
      );
      for (let j = 0; j < count; j++) {
        const t = j / count;
        bulbs.push([
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
          a[2] + (b[2] - a[2]) * t,
        ]);
      }
    }
  }
  const last = path[path.length - 1];
  if (last) bulbs.push([last[0], last[1], last[2]]);
  return bulbs;
}

/**
 * Every fairy light in the season, as ONE draw: each bulb an instance of a little quad that always
 * faces the camera, a solid coloured core with a soft halo round it. Where each hangs, its colour and
 * its own twinkle (a phase and a rate) are fixed attributes; the brightness comes from the time in the
 * vertex shader, so the phone does no work per bulb and nothing is allocated per frame. They twinkle
 * softly (a bulb dims by `twinkle.depth` of its glow, never goes out), each at its own pace.
 *
 * The tree's bulbs are a switch (`setTree`): a uniform scales their glow, so turning them off costs
 * nothing (no draw is added or dropped), the bulbs left as dim glass in their colour, and on again
 * they flare a moment and settle.
 */
export class FairyLights {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  readonly #tree: Seasons['look']['tree'];
  /** Whether the tree's lights are switched on, how lit they are now (0 to 1) and the flare. */
  #on = true;
  #level = 1;
  #flare = 0;

  constructor(
    bulbs: readonly Bulb[],
    look: Seasons['look']['lights'],
    tree: Seasons['look']['tree'],
    materials: Materials,
  ) {
    this.#tree = tree;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3),
    );
    geometry.setIndex([0, 1, 2, 1, 3, 2]);
    const at = new Float32Array(bulbs.length * 3);
    const tint = new Float32Array(bulbs.length * 3);
    const twinkle = new Float32Array(bulbs.length * 2);
    const onTree = new Float32Array(bulbs.length);
    const rng = new Rng('fairy-lights');
    const colour = new THREE.Color();
    bulbs.forEach((bulb, i) => {
      at.set(bulb.at, i * 3);
      colour.set(materials.colour(bulb.colour));
      tint.set([colour.r, colour.g, colour.b], i * 3);
      onTree[i] = bulb.tree ? 1 : 0;
      // Its phase (0 to 1 round a cycle) and its rate (radians a second).
      twinkle[i * 2] = rng.next();
      twinkle[i * 2 + 1] = rng.range(look.twinkle.hz[0], look.twinkle.hz[1]) * Math.PI * 2;
    });
    geometry.setAttribute('at', new THREE.InstancedBufferAttribute(at, 3));
    geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
    geometry.setAttribute('twinkle', new THREE.InstancedBufferAttribute(twinkle, 2));
    geometry.setAttribute('onTree', new THREE.InstancedBufferAttribute(onTree, 1));
    geometry.instanceCount = bulbs.length;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        glowM: { value: look.glowM },
        core: { value: look.bulbM / look.glowM },
        glow: { value: look.glow },
        depth: { value: look.twinkle.depth },
        // How lit the tree's bulbs are (1 as the others; 0 off; over 1 in the flare), and how much of
        // their colour an unlit one keeps.
        treeLit: { value: 1 },
        dim: { value: tree.dim },
      },
      vertexShader: /* glsl */ `
        attribute vec3 at;
        attribute vec3 tint;
        attribute vec2 twinkle;
        attribute float onTree;
        uniform float time;
        uniform float glowM;
        uniform float depth;
        uniform float treeLit;
        varying vec2 vUv;
        varying vec3 vTint;
        varying float vLit;
        void main() {
          // 1 at its brightest, 1 - depth at its dimmest; the tree's, scaled by its switch.
          vLit = 1.0 - depth * (0.5 + 0.5 * sin(time * twinkle.y + twinkle.x * 6.2831853));
          vLit *= mix(1.0, treeLit, onTree);
          vUv = position.xy;
          vTint = tint;
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 corner = at + (right * position.x + up * position.y) * glowM;
          gl_Position = projectionMatrix * viewMatrix * vec4(corner, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float core;
        uniform float glow;
        uniform float dim;
        varying vec2 vUv;
        varying vec3 vTint;
        varying float vLit;
        void main() {
          float d = length(vUv);
          if (d > 1.0) discard;
          // The bulb, solid, hotter at its middle as it brightens; the halo fading out from it. One
          // switched off (its brightness gone) is dim glass in its colour, with no halo.
          float bulb = 1.0 - smoothstep(core * 0.75, core, d);
          float halo = pow(1.0 - d, 2.0) * glow * vLit;
          vec3 base = vTint * mix(dim, 1.0, clamp(vLit, 0.0, 1.0));
          vec3 hot = mix(base, vec3(1.0), 0.55 * min(vLit, 1.0) * max(0.0, 1.0 - d / core));
          gl_FragColor = vec4(mix(base, hot, bulb), max(bulb, halo));
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => undefined;
    // After the opaque ranch, with the weather's drops and flakes over it.
    this.mesh.renderOrder = 1;
  }

  /** Switches the tree's lights on or off (they ease over `fadeS`; on, they flare). */
  setTree(on: boolean): void {
    if (on === this.#on) return;
    this.#on = on;
    if (on) this.#flare = 1;
  }

  /** Whether the tree's lights are switched on. */
  get treeOn(): boolean {
    return this.#on;
  }

  /** The twinkle's clock: `timeS` s into the game, and the switch's fade, `dtS` on. */
  update(timeS: number, dtS: number): void {
    const { uniforms } = this.mesh.material;
    const time = uniforms['time'];
    if (time) time.value = timeS;
    const tree = this.#tree;
    const step = dtS / tree.fadeS;
    this.#level = this.#on ? Math.min(1, this.#level + step) : Math.max(0, this.#level - step);
    this.#flare = this.#on ? Math.max(0, this.#flare - dtS / tree.flashS) : 0;
    const lit = uniforms['treeLit'];
    if (lit) lit.value = this.#level * (1 + tree.flash * this.#flare);
  }
}
