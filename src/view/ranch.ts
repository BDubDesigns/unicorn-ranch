import * as THREE from 'three';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { feed, house, school, stable, trough } from './buildings';
import { HeroDoll } from './hero';
import { Materials } from './materials';
import { Parts } from './parts';
import { fence, loadNature, paths, scenery } from './scenery';
import { Unicorn } from './unicorn';

/** What one frame cost to draw: for the ?hud readout and budget-phone checks. */
export interface FrameStats {
  calls: number;
  triangles: number;
  pixelRatio: number;
}

/**
 * The ranch, drawn in the plush look: its six spots, the trees and flowers round them, and the hero
 * and her unicorn in the yard. It draws the game state and never changes it: when the state says
 * she's wearing something new, the view puts it on.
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
    statics: Parts,
  ) {
    this.#host = host;
    this.#data = data;
    this.#renderer = renderer;
    this.#unicorn = unicorn;
    const { scene } = data;

    this.#camera = new THREE.PerspectiveCamera(scene.fit.verticalDeg, 1, 0.1, scene.fog.far + 10);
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
    // The edge of the world fades into the sky instead of ending.
    this.#scene.fog = new THREE.Fog(materials.colour(scene.sky), scene.fog.near, scene.fog.far);
    // Everything that never moves, one mesh per colour.
    for (const mesh of statics.merge(materials)) this.#scene.add(mesh);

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
    const [unicorn, nature] = await Promise.all([
      Unicorn.load(data.unicorn, data.wardrobe.horns, materials),
      loadNature(data.ranch.nature),
    ]);
    unicorn.play(data.unicorn.clips[0] ?? 'Idle');
    const { spots } = data.ranch;
    const statics = new Parts()
      .take(stable(spots.stable))
      .take(house(spots.house))
      .take(school(spots.school))
      .take(trough(spots.trough))
      .take(feed(spots.feed))
      .take(fence(spots.field, nature))
      .take(paths(data.ranch))
      .take(scenery(data.ranch, nature));
    return new RanchView(host, data, renderer, materials, unicorn, statics);
  }

  /** Fits the canvas to its host, with the pixel ratio capped for cheap phones. */
  resize(): void {
    const { scene } = this.#data;
    const width = Math.max(1, this.#host.clientWidth);
    const height = Math.max(1, this.#host.clientHeight);
    this.#renderer.setPixelRatio(Math.min(window.devicePixelRatio, scene.maxPixelRatio));
    this.#renderer.setSize(width, height, false);
    this.#camera.aspect = width / height;
    // Wide enough across and tall enough up and down, whichever the screen's shape limits.
    const { verticalDeg, horizontalDeg } = scene.fit;
    const across = Math.tan(THREE.MathUtils.degToRad(horizontalDeg) / 2) / this.#camera.aspect;
    this.#camera.fov = Math.max(verticalDeg, THREE.MathUtils.radToDeg(2 * Math.atan(across)));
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
