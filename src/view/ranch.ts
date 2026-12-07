import * as THREE from 'three';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { HeroDoll } from './hero';
import { Materials } from './materials';
import { Unicorn } from './unicorn';

/** What one frame cost to draw: for the ?hud readout and budget-phone checks. */
export interface FrameStats {
  calls: number;
  triangles: number;
  pixelRatio: number;
}

/**
 * The ranch, drawn in the plush look: the hero and her unicorn on the grass. It draws the game
 * state and never changes it: when the state says she's wearing something new, the view puts it on.
 */
export class RanchView {
  readonly #renderer: THREE.WebGLRenderer;
  readonly #scene = new THREE.Scene();
  readonly #camera: THREE.PerspectiveCamera;
  readonly #host: HTMLElement;
  readonly #data: GameData;
  readonly #hero: HeroDoll;
  readonly #unicorn: Unicorn;
  /** The view's own clock (s): breathing, blinking and swinging hair. Looks only. */
  #timeS = 0;

  private constructor(
    host: HTMLElement,
    data: GameData,
    renderer: THREE.WebGLRenderer,
    materials: Materials,
    unicorn: Unicorn,
  ) {
    this.#host = host;
    this.#data = data;
    this.#renderer = renderer;
    this.#unicorn = unicorn;
    const { scene } = data;

    this.#camera = new THREE.PerspectiveCamera(scene.cameraFovDeg, 1, 0.1, 50);
    this.#camera.position.set(...scene.camera);
    this.#camera.lookAt(...scene.target);

    this.#scene.add(
      new THREE.HemisphereLight(scene.hemi.sky, scene.hemi.ground, scene.hemi.strength),
    );
    const sun = new THREE.DirectionalLight(0xffffff, scene.sun.strength);
    sun.position.set(...scene.sun.from);
    this.#scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(scene.groundRadius, 48),
      materials.get(scene.ground, { rim: false }),
    );
    ground.rotation.x = -Math.PI / 2;
    this.#scene.add(ground);

    this.#hero = new HeroDoll(data.hero, data.wardrobe, materials);
    place(this.#hero.root, data.ranch.hero);
    this.#scene.add(this.#hero.root);
    this.#scene.add(blobShadow(scene.blobShadow.hero, this.#hero.root, data, materials));

    place(unicorn.root, data.ranch.unicorn);
    this.#scene.add(unicorn.root);
    this.#scene.add(blobShadow(scene.blobShadow.unicorn, unicorn.root, data, materials));

    this.resize();
  }

  /** Builds the ranch into `host`, once the unicorn's model has loaded. */
  static async create(host: HTMLElement, data: GameData): Promise<RanchView> {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    const materials = new Materials(data.palette, data.scene);
    renderer.setClearColor(materials.colour(data.scene.sky));
    host.appendChild(renderer.domElement);
    const unicorn = await Unicorn.load(data.unicorn, data.wardrobe.horns, materials);
    unicorn.play(data.unicorn.clips[0] ?? 'Idle');
    return new RanchView(host, data, renderer, materials, unicorn);
  }

  /** Fits the canvas to its host, with the pixel ratio capped for cheap phones. */
  resize(): void {
    const { scene } = this.#data;
    const width = Math.max(1, this.#host.clientWidth);
    const height = Math.max(1, this.#host.clientHeight);
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, scene.maxPixelRatio));
    this.#renderer.setSize(width, height, false);
    this.#camera.aspect = width / height;
    // Portrait screens: widen the view so both characters fit across.
    const { aspect, maxWiden } = scene.portrait;
    this.#camera.fov =
      width < height
        ? scene.cameraFovDeg * Math.min(maxWiden, height / width / aspect)
        : scene.cameraFovDeg;
    this.#camera.updateProjectionMatrix();
  }

  /** Puts on whatever the state says is worn, moves everything on by `dtS` and draws a frame. */
  render(state: GameState, dtS: number): void {
    this.#dress(state);
    this.#timeS += dtS;
    this.#unicorn.update(dtS);
    this.#hero.update(this.#timeS);
    this.#renderer.render(this.#scene, this.#camera);
  }

  get stats(): FrameStats {
    const { calls, triangles } = this.#renderer.info.render;
    return { calls, triangles, pixelRatio: this.#renderer.getPixelRatio() };
  }

  /**
   * Changes clothes to match the state. Test hook: <body>'s data-hair, data-shirt and data-horn
   * change in the frame the new one is put on.
   */
  #dress(state: GameState): void {
    const worn = document.body.dataset;
    if (state.hero.hair !== this.#hero.hair) this.#hero.wearHair(state.hero.hair);
    if (state.hero.shirt !== this.#hero.shirt) this.#hero.wearShirt(state.hero.shirt);
    const horn = state.unicorns[0]?.horn;
    if (horn !== undefined && horn !== this.#unicorn.horn) this.#unicorn.wearHorn(horn);
    worn['hair'] = this.#hero.hair;
    worn['shirt'] = this.#hero.shirt;
    worn['horn'] = this.#unicorn.horn;
  }
}

/** Stands a character where the ranch's layout says. */
function place(
  root: THREE.Object3D,
  at: { position: readonly [number, number, number]; yaw: number },
): void {
  root.position.set(...at.position);
  root.rotation.y = at.yaw;
}

/** A soft round shadow on the ground: far cheaper than a shadow map on a budget phone. */
function blobShadow(
  radius: number,
  at: THREE.Object3D,
  data: GameData,
  materials: Materials,
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(0,0,0,1)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 1.4),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      color: materials.colour(data.scene.shadow),
      transparent: true,
      opacity: data.scene.blobShadow.opacity,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(at.position.x, 0.005, at.position.z);
  shadow.rotation.z = -at.rotation.y;
  return shadow;
}
