import * as THREE from 'three';
import { palette, view, type Look, type PaletteKey } from './config';

/** Makes every material in a look, so the whole scene shares one shader (or deliberately doesn't). */
export class Materials {
  readonly #look: Look;
  readonly #gradient: THREE.DataTexture;
  readonly #cache = new Map<string, THREE.Material>();

  constructor(look: Look) {
    this.#look = look;
    // The toon shader's light steps: a few soft bands, read with nearest filtering so they stay bands.
    const steps = Uint8Array.from(view.plushSteps);
    this.#gradient = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
    this.#gradient.minFilter = THREE.NearestFilter;
    this.#gradient.magFilter = THREE.NearestFilter;
    this.#gradient.generateMipmaps = false;
    this.#gradient.needsUpdate = true;
  }

  get look(): Look {
    return this.#look;
  }

  /** The material for a palette colour; `rim` adds the shared look's soft edge light. */
  get(key: PaletteKey, options: { rim?: boolean } = {}): THREE.Material {
    const rim = options.rim ?? true;
    const id = `${key}:${String(rim)}`;
    let material = this.#cache.get(id);
    if (!material) {
      material = this.#make(palette[key], rim);
      this.#cache.set(id, material);
    }
    return material;
  }

  /**
   * A one-off material in the plush shader with the rim, changed further by `extend` (a horn's
   * rainbow, say). Not cached: each call makes its own, with its own uniforms.
   */
  custom(
    colour: number,
    extend: (shader: THREE.WebGLProgramParametersWithUniforms) => void,
  ): THREE.Material {
    const material = new THREE.MeshToonMaterial({ color: colour, gradientMap: this.#gradient });
    material.onBeforeCompile = (shader) => {
      addRim(shader);
      extend(shader);
    };
    // three.js reuses a compiled program by this key: one program per kind of extension.
    material.customProgramCacheKey = () => extend.toString();
    return material;
  }

  #make(colour: number, rim: boolean): THREE.Material {
    if (this.#look === 'pack') {
      return new THREE.MeshStandardMaterial({ color: colour, roughness: 0.8 });
    }
    const material = new THREE.MeshToonMaterial({ color: colour, gradientMap: this.#gradient });
    if (rim) material.onBeforeCompile = addRim;
    return material;
  }
}

/**
 * Adds a soft light round a shape's edges (a fresnel rim), which reads as fuzzy fabric. One shared
 * function, so three.js compiles one program for every rimmed material.
 */
function addRim(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.uniforms['rimColour'] = { value: new THREE.Color(view.rim.colour) };
  shader.uniforms['rimStrength'] = { value: view.rim.strength };
  shader.uniforms['rimPower'] = { value: view.rim.power };
  shader.fragmentShader =
    'uniform vec3 rimColour;\nuniform float rimStrength;\nuniform float rimPower;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{
        float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        outgoingLight += rimColour * pow(1.0 - facing, rimPower) * rimStrength;
      }
      #include <opaque_fragment>`,
    );
}
