import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { horns, unicorn, type HornLook, type HornName } from './config';
import type { Materials } from './materials';

type RainbowLook = Extract<HornLook, { kind: 'rainbow' }>;

/**
 * The unicorn's horn: a cone with a groove spiralling up it, whose look (a solid colour or a rainbow) can change
 * while the game runs, so a unicorn can earn and wear new horns. Its base sits at the mesh's origin
 * and it points up its local y.
 */
export class Horn {
  readonly mesh: THREE.Mesh;
  readonly #length: number;
  readonly #materials: Materials;
  readonly #rainbows = new Map<HornName, THREE.Material>();
  /** The rainbow's clock, in rainbows travelled (kept in 0 to 1), shared by every rainbow horn. */
  readonly #time = { value: 0 };
  #look: HornLook = horns.classic;

  constructor(radius: number, length: number, materials: Materials) {
    this.#length = length;
    this.#materials = materials;
    const { segments, rows, turns, groove } = unicorn.horn;
    const cone = new THREE.ConeGeometry(radius, length, segments, rows);
    cone.translate(0, length / 2, 0);
    // One smooth surface (the seam's doubled points joined), so the groove shades softly all round.
    cone.deleteAttribute('normal');
    cone.deleteAttribute('uv');
    const geometry = mergeVertices(cone);
    cone.dispose();
    // A groove winds up the horn `turns` times: each point sinks in by how close it is to the groove,
    // measured round the horn along the twist (the rainbow shader measures it the same way).
    const position = geometry.getAttribute('position');
    const point = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      const up = point.y / length;
      const round = Math.atan2(point.z, point.x) / (Math.PI * 2) - up * turns;
      const ridge = 0.5 + 0.5 * Math.cos(round * Math.PI * 2);
      const sink = 1 - groove * (1 - ridge) ** 3;
      position.setXYZ(i, point.x * sink, point.y, point.z * sink);
    }
    geometry.computeVertexNormals();
    this.mesh = new THREE.Mesh(geometry);
    this.wear('classic');
  }

  /** Puts on a horn from the list. */
  wear(name: HornName): void {
    const look: HornLook = horns[name];
    this.#look = look;
    if (look.kind === 'solid') {
      this.mesh.material = this.#materials.get(look.colour);
      return;
    }
    let material = this.#rainbows.get(name);
    if (!material) {
      material = this.#rainbow(look);
      this.#rainbows.set(name, material);
    }
    this.mesh.material = material;
  }

  /** Moves a rainbow horn's colours along and spins it. */
  update(dtS: number): void {
    if (this.#look.kind !== 'rainbow') return;
    this.#time.value = (this.#time.value + dtS * this.#look.speed) % 1;
    this.mesh.rotateY(this.#look.spin * Math.PI * 2 * dtS);
  }

  /**
   * The rainbow: the plush toon shader and rim, coloured on the graphics card by where each point is
   * on the horn. Going round the horn follows its twist, so the colours spiral up the facets.
   */
  #rainbow(look: RainbowLook): THREE.Material {
    const uniforms = {
      hornTime: this.#time,
      hornLength: { value: this.#length },
      hornTurns: { value: unicorn.horn.turns },
      hornStripes: { value: look.stripes },
      hornBands: { value: look.bands },
      hornPastel: { value: look.pastel },
      hornGlow: { value: look.glow },
    };
    return this.#materials.custom(0xffffff, (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vHornAt;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHornAt = position;');
      shader.fragmentShader =
        `varying vec3 vHornAt;
        uniform float hornTime, hornLength, hornTurns, hornStripes, hornBands, hornPastel, hornGlow;
        vec3 hornHue(float h) {
          return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
        }\n` +
        shader.fragmentShader
          .replace(
            'vec4 diffuseColor = vec4( diffuse, opacity );',
            `float hornUp = clamp(vHornAt.y / hornLength, 0.0, 1.0);
            // Round the horn, measured along its twist (one facet keeps one value base to tip).
            float hornRound = atan(vHornAt.z, vHornAt.x) / 6.2831853 - hornUp * hornTurns;
            float hornH = fract(hornRound * hornStripes + hornUp * hornBands - hornTime);
            vec4 diffuseColor = vec4(diffuse * mix(hornHue(hornH), vec3(1.0), hornPastel), opacity);`,
          )
          .replace(
            '#include <opaque_fragment>',
            'outgoingLight += diffuseColor.rgb * hornGlow;\n#include <opaque_fragment>',
          );
    });
  }
}
