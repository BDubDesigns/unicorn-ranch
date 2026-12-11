import * as THREE from 'three';
import { sittersOf, type FamilyPhoto } from '../core/photos';
import type { GameData } from '../data';
import { weddingArch } from './buildings';
import type { Materials } from './materials';
import { drawInto } from './portrait';
import { Unicorn } from './unicorn';

/**
 * The family photo as drawn (Brandon, Dec 11): its own little scene, the new family standing on a
 * round lawn under the wedding arch against the sky, drawn once into a picture of its own when
 * it comes on screen (as the barn's stall plates are) and never again. The three are made afresh
 * from the photo's saved copy of how they looked (never the live unicorns: a foal on the ranch
 * grows, a horn changes at the mirror, and the photo stays as it was), and are thrown away once
 * it's drawn. So a photo on the wall costs nothing a frame.
 */
export class PhotoStudio {
  readonly #data: GameData;
  readonly #materials: Materials;
  readonly #scene = new THREE.Scene();
  readonly #camera: THREE.PerspectiveCamera;
  /** Photos are drawn one at a time (each loads its three unicorns first). */
  #queue: Promise<unknown> = Promise.resolve();

  constructor(data: GameData, materials: Materials) {
    this.#data = data;
    this.#materials = materials;
    const { studio, picture } = data.photos;
    const { scene } = data;
    this.#scene.background = new THREE.Color(materials.colour(studio.sky));
    const hemi = new THREE.HemisphereLight(scene.hemi.sky, scene.hemi.ground, scene.hemi.strength);
    const sun = new THREE.DirectionalLight(0xffffff, scene.sun.strength);
    sun.position.set(...scene.sun.from);
    this.#scene.add(hemi, sun);
    const lawn = new THREE.Mesh(
      new THREE.CircleGeometry(studio.lawn / 2, 40),
      materials.get(studio.grass, { rim: false }),
    );
    lawn.rotation.x = -Math.PI / 2;
    this.#scene.add(lawn);
    // The ranch's own arch, behind them (without the owl's stump: he's not in the photo).
    const { arch } = data.ranch.spots;
    const { places } = data.wedding;
    const built = weddingArch(
      { ...arch, at: [0, -studio.archBack], yaw: 0 },
      places.stump,
      places.perch,
      false,
    );
    for (const mesh of built.merge(materials)) this.#scene.add(mesh);
    this.#camera = new THREE.PerspectiveCamera(studio.fovDeg, picture.aspect, 0.1, 40);
    this.#camera.position.set(...studio.eye);
    this.#camera.lookAt(new THREE.Vector3(...studio.look));
  }

  /**
   * A new picture of the photo (`photos.picture` px), drawn once. The caller owns it: dispose it
   * when it's no longer shown.
   */
  draw(renderer: THREE.WebGLRenderer, photo: FamilyPhoto): Promise<THREE.WebGLRenderTarget> {
    const next = this.#queue.then(() => this.#draw(renderer, photo));
    this.#queue = next.catch(() => undefined);
    return next;
  }

  async #draw(renderer: THREE.WebGLRenderer, photo: FamilyPhoto): Promise<THREE.WebGLRenderTarget> {
    const { unicorn: config, wardrobe, foals, photos } = this.#data;
    const pose = photos.poses.find((p) => p.id === photo.pose) ?? photos.poses[0];
    const sitters = sittersOf(photo);
    const models = await Promise.all(
      sitters.map((s) => Unicorn.load(config, s.look, s.looks, wardrobe.horns, this.#materials)),
    );
    const group = new THREE.Group();
    for (const [i, model] of models.entries()) {
      const [x, z, yaw] = pose?.places[i] ?? [0, 0, 0];
      model.root.position.set(x, 0, z);
      model.root.rotation.y = yaw;
      // The foal at its newborn size, as it was that day.
      if (i === 2) model.root.scale.setScalar(foals.small);
      group.add(model.root);
    }
    this.#scene.add(group);
    const { px, aspect, samples } = photos.picture;
    const target = new THREE.WebGLRenderTarget(px, Math.round(px / aspect), { samples });
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(this.#scene, this.#camera);
    renderer.setRenderTarget(before);
    // Drawn: the three are thrown away (their materials are the game's, shared, and stay).
    this.#scene.remove(group);
    group.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
    });
    return target;
  }
}

/**
 * Draws a picture (a photo's) flat into a window on the page (CSS px on the canvas, which fills
 * the window): a card's window over the game, each frame it's up. One quad: next to nothing.
 */
export class PictureDrawer {
  readonly #scene = new THREE.Scene();
  readonly #camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 2);
  readonly #material = new THREE.MeshBasicMaterial();
  readonly #background = new THREE.Color();

  constructor() {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.#material);
    quad.position.z = -1;
    this.#scene.add(quad);
  }

  draw(renderer: THREE.WebGLRenderer, picture: THREE.Texture, rect: DOMRect): void {
    if (rect.width < 1 || rect.height < 1) return;
    if (this.#material.map !== picture) {
      this.#material.map = picture;
      this.#material.needsUpdate = true;
    }
    drawInto(renderer, this.#scene, this.#camera, rect, this.#background);
  }
}
