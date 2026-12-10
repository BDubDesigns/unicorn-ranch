import * as THREE from 'three';
import type { Colour } from '../core/mixing';
import type { Palette, Scene } from '../data';

/**
 * Makes every material, so the whole ranch shares one plush shader: soft toon light steps and a
 * fuzzy rim. Colours come from the palette by name, or are a foal's own blended colour (0xRRGGBB).
 */
export class Materials {
  readonly #palette: Palette;
  readonly #rim: Scene['rim'];
  readonly #gradient: THREE.DataTexture;
  readonly #cache = new Map<string, THREE.Material>();

  constructor(palette: Palette, scene: Scene) {
    this.#palette = palette;
    this.#rim = scene.rim;
    // The toon shader's light steps: a few soft bands, read with nearest filtering so they stay bands.
    const steps = Uint8Array.from(scene.plushSteps);
    this.#gradient = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
    this.#gradient.minFilter = THREE.NearestFilter;
    this.#gradient.magFilter = THREE.NearestFilter;
    this.#gradient.generateMipmaps = false;
    this.#gradient.needsUpdate = true;
  }

  /**
   * A palette colour by name (checked against the palette when the data loads), or a foal's own
   * colour as it is.
   */
  colour(key: Colour): number {
    if (typeof key === 'number') return key;
    const value = this.#palette[key];
    if (value === undefined) throw new Error(`No palette colour ${key}`);
    return value;
  }

  /** The material for a palette colour; `rim` adds the soft edge light. */
  get(key: Colour, options: { rim?: boolean } = {}): THREE.Material {
    const rim = options.rim ?? true;
    const id = `${String(key)}:${String(rim)}`;
    let material = this.#cache.get(id);
    if (!material) {
      material = new THREE.MeshToonMaterial({
        color: this.colour(key),
        gradientMap: this.#gradient,
      });
      if (rim) material.onBeforeCompile = this.#addRim;
      this.#cache.set(id, material);
    }
    return material;
  }

  /**
   * A palette colour's material of its own (not shared, so its own glow can change: a puff of a
   * shimmering mane), in the plush shader with the rim (the same program as the shared ones).
   */
  plain(key: Colour): THREE.MeshToonMaterial {
    const material = new THREE.MeshToonMaterial({
      color: this.colour(key),
      gradientMap: this.#gradient,
    });
    material.onBeforeCompile = this.#addRim;
    return material;
  }

  /**
   * A one-off material in the plush shader with the rim, changed further by `extend` (a horn's
   * rainbow, say). Not cached: each call makes its own, with its own uniforms.
   */
  custom(
    colour: number,
    extend: (shader: THREE.WebGLProgramParametersWithUniforms) => void,
  ): THREE.MeshToonMaterial {
    const material = new THREE.MeshToonMaterial({ color: colour, gradientMap: this.#gradient });
    material.onBeforeCompile = (shader) => {
      this.#addRim(shader);
      extend(shader);
    };
    // three.js reuses a compiled program by this key: one program per kind of extension.
    material.customProgramCacheKey = () => extend.toString();
    return material;
  }

  /**
   * Adds a soft light round a shape's edges (a fresnel rim), which reads as fuzzy fabric. One shared
   * function, so three.js compiles one program for every rimmed material.
   */
  readonly #addRim = (shader: THREE.WebGLProgramParametersWithUniforms): void => {
    shader.uniforms['rimColour'] = { value: new THREE.Color(this.#rim.colour) };
    shader.uniforms['rimStrength'] = { value: this.#rim.strength };
    shader.uniforms['rimPower'] = { value: this.#rim.power };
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
  };
}
