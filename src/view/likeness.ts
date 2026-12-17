import * as THREE from 'three';
import type { GameData } from '../data';
import { HeroDoll } from './hero';
import type { Materials } from './materials';

/**
 * Lara's picture for a unicorn's thought bubble when it wants her: her own doll, head and
 * shoulders, straight on, drawn into a small picture by a camera of its own. It's her as she looks
 * now (a doll of her own, dressed in whatever she has on), drawn again only when her hair or shirt
 * changes: one draw of a few dozen shapes now and then, never per frame. Never a photo.
 */
export class Likeness {
  readonly #target: THREE.WebGLRenderTarget;
  readonly #scene = new THREE.Scene();
  readonly #camera: THREE.OrthographicCamera;
  readonly #doll: HeroDoll;
  /** What she had on when the picture was last drawn ('' before it's drawn). */
  #drawn = '';
  readonly #was = new THREE.Color();

  constructor(data: GameData, materials: Materials) {
    const { px, at, half } = data.scene.thought.her;
    const scale = data.hero.doll.scale;
    // Smoothed edges (several samples a pixel), and see-through round her.
    this.#target = new THREE.WebGLRenderTarget(px, px, { samples: 4 });
    this.#doll = dollStudio(this.#scene, data, materials);
    const [x, y] = [at[0] * scale, at[1] * scale];
    const h = half * scale;
    this.#camera = new THREE.OrthographicCamera(-h, h, h, -h, 0.1, 10);
    this.#camera.position.set(x, y, 5);
    this.#camera.lookAt(x, y, 0);
  }

  /** What she had on when the picture was last drawn ("hair shirt"; '' before it's drawn). */
  get drawn(): string {
    return this.#drawn;
  }

  /** The picture (its edges are premultiplied by how see-through they are). */
  get texture(): THREE.Texture {
    return this.#target.texture;
  }

  /** Draws the picture again if she's changed her hair or shirt since it was last drawn. */
  draw(renderer: THREE.WebGLRenderer, hair: string, shirt: string): void {
    const now = `${hair} ${shirt}`;
    if (now === this.#drawn) return;
    if (hair !== this.#doll.hair) this.#doll.wearHair(hair);
    if (shirt !== this.#doll.shirt) this.#doll.wearShirt(shirt);
    renderer.getClearColor(this.#was);
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.#target);
    renderer.setClearColor(0x000000, 0);
    renderer.render(this.#scene, this.#camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(this.#was, alpha);
    this.#drawn = now;
  }
}

/**
 * A doll of her of her own in `scene`, lit as she is on the ranch, for a picture of her (her
 * likeness in a bubble, her clothes on the mirror's buttons).
 */
export function dollStudio(scene: THREE.Scene, data: GameData, materials: Materials): HeroDoll {
  const doll = new HeroDoll(data.hero, data.wardrobe, data.umbrella, materials);
  const { hemi, sun } = data.scene;
  const sky = new THREE.HemisphereLight(hemi.sky, hemi.ground, hemi.strength);
  const light = new THREE.DirectionalLight(0xffffff, sun.strength);
  light.position.set(...sun.from);
  scene.add(doll.root, sky, light);
  return doll;
}
