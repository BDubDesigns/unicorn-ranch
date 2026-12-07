import * as THREE from 'three';
import type { GameState } from '../core/state';
import type { Point } from '../core/walk';
import { spotNames, type GameData, type SpotName } from '../data';
import { feed, house, school, stable, trough } from './buildings';
import { Hearts } from './hearts';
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

/** What a tap on the ranch landed on: a spot, a unicorn, or a patch of grass. */
export type Tap =
  | { kind: 'spot'; spot: SpotName }
  | { kind: 'unicorn'; index: number }
  | { kind: 'ground'; at: Point };

/** Which view the camera is in: following Lara up close, or the whole ranch (the map). */
export type CameraMode = 'follow' | 'map';

/** A tap is a press that lifts this soon (ms), having moved less than this far (px). */
const tapMs = 600;
const tapPx = 14;

/** Someone on the ranch as drawn: their model and soft shadow, turning smoothly to their heading. */
class Character {
  #heading: number | undefined;

  constructor(readonly root: THREE.Object3D) {}

  /** Stands them where the state says; returns how far they moved (m). */
  place(at: Point, heading: number, dtS: number): number {
    const moved = Math.hypot(at[0] - this.root.position.x, at[1] - this.root.position.z);
    this.root.position.set(at[0], 0, at[1]);
    // Turn the short way round, quickly but not in one frame.
    const current = this.#heading ?? heading;
    const turn = Math.atan2(Math.sin(heading - current), Math.cos(heading - current));
    this.#heading = current + turn * Math.min(1, dtS * 10);
    this.root.rotation.y = this.#heading;
    return moved;
  }
}

/**
 * The ranch, drawn in the plush look: its six spots, the trees and flowers round them, and the hero
 * and her unicorn. It draws the game state and never changes it: taps are handed back as `Tap`s for
 * the rules to act on, and when the state says she's wearing something new, the view puts it on.
 * The camera follows her up close, or shows the whole ranch as a map.
 */
export class RanchView {
  readonly #renderer: THREE.WebGLRenderer;
  readonly #scene = new THREE.Scene();
  readonly #camera: THREE.PerspectiveCamera;
  readonly #host: HTMLElement;
  readonly #data: GameData;
  readonly #hero: HeroDoll;
  readonly #heroBody: Character;
  readonly #unicorn: Unicorn;
  readonly #unicornBody: Character;
  /** Each spot's pieces in a group of its own, so a tap can tell which was hit. */
  readonly #spots: THREE.Group[] = [];
  readonly #ground: THREE.Mesh;
  readonly #raycaster = new THREE.Raycaster();
  readonly #hearts: Hearts;
  /** Each unicorn's hearts as last drawn: when the state's go up, hearts pop. */
  #heartsSeen: number[] | undefined;
  /** The unicorn's pace as last drawn: when it rises, it's setting off to meet her. */
  #pace = 1;
  /** The view's own clock (s): breathing, blinking and swinging hair. Looks only. */
  #timeS = 0;

  #mode: CameraMode = 'follow';
  /** Where the camera is and what it looks at now, and where a swoop between views started. */
  readonly #eye = new THREE.Vector3();
  readonly #look = new THREE.Vector3();
  readonly #fromEye = new THREE.Vector3();
  readonly #fromLook = new THREE.Vector3();
  /** How far through a swoop between views (s); past `camera.swoopS` it's done. */
  #swoopS = Infinity;
  #placed = false;

  private constructor(
    host: HTMLElement,
    data: GameData,
    renderer: THREE.WebGLRenderer,
    materials: Materials,
    unicorn: Unicorn,
    spots: Map<SpotName, Parts>,
    rest: Parts,
  ) {
    this.#host = host;
    this.#data = data;
    this.#renderer = renderer;
    this.#unicorn = unicorn;
    const { scene } = data;

    this.#camera = new THREE.PerspectiveCamera(scene.fit.verticalDeg, 1, 0.1, scene.fog.far + 10);

    this.#scene.add(
      new THREE.HemisphereLight(scene.hemi.sky, scene.hemi.ground, scene.hemi.strength),
    );
    const sun = new THREE.DirectionalLight(0xffffff, scene.sun.strength);
    sun.position.set(...scene.sun.from);
    this.#scene.add(sun);

    this.#ground = new THREE.Mesh(
      new THREE.CircleGeometry(scene.groundRadius, 48),
      materials.get(scene.ground, { rim: false }),
    );
    this.#ground.rotation.x = -Math.PI / 2;
    this.#scene.add(this.#ground);
    // The edge of the world fades into the sky instead of ending.
    this.#scene.fog = new THREE.Fog(materials.colour(scene.sky), scene.fog.near, scene.fog.far);

    // Each spot merged on its own (one mesh per colour), so the phone skips drawing the ones off
    // screen; the trees, flowers and paths all together.
    for (const [spot, parts] of spots) {
      const group = new THREE.Group();
      group.userData['spot'] = spot;
      for (const mesh of parts.merge(materials)) group.add(mesh);
      this.#spots.push(group);
      this.#scene.add(group);
    }
    for (const mesh of rest.merge(materials)) this.#scene.add(mesh);

    this.#hero = new HeroDoll(data.hero, data.wardrobe, materials);
    this.#hero.root.add(blobShadow(scene.blobShadow.hero, data, materials));
    this.#heroBody = new Character(this.#hero.root);
    this.#scene.add(this.#hero.root);

    unicorn.root.add(blobShadow(scene.blobShadow.unicorn, data, materials));
    this.#unicornBody = new Character(unicorn.root);
    this.#scene.add(unicorn.root);

    this.#hearts = new Hearts(scene.hearts, materials);
    this.#scene.add(this.#hearts.group);

    this.resize();
  }

  /** Builds the ranch into `host`, once the models have loaded. */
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
    const built = new Map<SpotName, Parts>([
      ['stable', stable(spots.stable)],
      ['house', house(spots.house)],
      ['school', school(spots.school)],
      ['trough', trough(spots.trough)],
      ['feed', feed(spots.feed)],
      ['field', fence(spots.field, nature)],
    ]);
    const rest = new Parts().take(paths(data.ranch)).take(scenery(data.ranch, nature));
    return new RanchView(host, data, renderer, materials, unicorn, built, rest);
  }

  /** The canvas, for listening to taps on. */
  get canvas(): HTMLCanvasElement {
    return this.#renderer.domElement;
  }

  get mode(): CameraMode {
    return this.#mode;
  }

  /**
   * Switches between following Lara and the whole-ranch map, swooping from one to the other. Test
   * hook: <body>'s data-camera changes in the frame the swoop starts.
   */
  setMode(mode: CameraMode): void {
    if (mode === this.#mode) return;
    this.#mode = mode;
    this.#fromEye.copy(this.#eye);
    this.#fromLook.copy(this.#look);
    this.#swoopS = 0;
    document.body.dataset['camera'] = mode;
    delete document.body.dataset['mapReady'];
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

  /**
   * Calls `onTap` with what each tap on the canvas lands on. A press that drags or lingers isn't a
   * tap, so a finger resting on the screen does nothing, except on a unicorn: rubbing a finger
   * across it touches it again every `rubPx` of the rub (petting it, when she can reach).
   */
  listen(onTap: (tap: Tap) => void, rubPx: number): void {
    let down: { x: number; y: number; t: number } | undefined;
    let rub: { tap: Tap; x: number; y: number; px: number } | undefined;
    const canvas = this.canvas;
    canvas.addEventListener('pointerdown', (event) => {
      down = { x: event.clientX, y: event.clientY, t: performance.now() };
      const hit = this.#hit(event.clientX, event.clientY);
      rub =
        hit?.kind === 'unicorn'
          ? { tap: hit, x: event.clientX, y: event.clientY, px: 0 }
          : undefined;
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!rub) return;
      rub.px += Math.hypot(event.clientX - rub.x, event.clientY - rub.y);
      rub.x = event.clientX;
      rub.y = event.clientY;
      for (; rub.px >= rubPx; rub.px -= rubPx) onTap(rub.tap);
    });
    canvas.addEventListener('pointercancel', () => {
      down = undefined;
      rub = undefined;
    });
    canvas.addEventListener('pointerup', (event) => {
      if (!down) return;
      const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      const quick = performance.now() - down.t < tapMs;
      down = undefined;
      rub = undefined;
      if (moved > tapPx || !quick) return;
      const tap = this.#hit(event.clientX, event.clientY);
      if (tap) onTap(tap);
    });
  }

  /** What's under a point on the screen: a unicorn, a spot (any part of it), or the grass. */
  #hit(clientX: number, clientY: number): Tap | null {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.#raycaster.setFromCamera(ndc, this.#camera);
    const hits = this.#raycaster.intersectObjects([this.#unicorn.root, ...this.#spots], true);
    for (const hit of hits) {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
        if (o === this.#unicorn.root) return { kind: 'unicorn', index: 0 };
        const spot = o.userData['spot'] as SpotName | undefined;
        if (spot) return { kind: 'spot', spot };
      }
    }
    const ground = this.#raycaster.intersectObject(this.#ground)[0];
    return ground ? { kind: 'ground', at: [ground.point.x, ground.point.z] } : null;
  }

  /** Puts on whatever the state says is worn, moves everything on by `dtS` and draws a frame. */
  render(state: GameState, dtS: number): void {
    this.#dress(state);
    this.#timeS += dtS;
    const walked = this.#heroBody.place(state.hero.at, state.hero.heading, dtS);
    this.#hero.walk(walked, dtS);
    const unicorn = state.unicorns[0];
    if (unicorn) {
      const moved = this.#unicornBody.place(unicorn.at, unicorn.heading, dtS);
      this.#unicorn.move(dtS > 0 ? moved / dtS : 0);
    }
    this.#petted(state);
    this.#hero.update(this.#timeS, dtS);
    this.#unicorn.update(dtS);
    this.#frame(state, dtS);
    this.#hearts.update(dtS, this.#camera);
    this.#renderer.render(this.#scene, this.#camera);
  }

  /**
   * When a unicorn's hearts go up, hearts pop up where she's petting it, it nuzzles her and she
   * reaches up to pet it. (Not for the hearts it already had when the game loaded.)
   */
  #petted(state: GameState): void {
    // Stepping out to meet her: a happy toss of its head, as it sets off.
    const pace = state.unicorns[0]?.pace ?? 1;
    if (pace > 1 && this.#pace <= 1) this.#unicorn.toss();
    this.#pace = pace;
    const given = state.unicorns.map((u) => u.hearts);
    const seen = this.#heartsSeen;
    this.#heartsSeen = given;
    if (!seen) return;
    for (const [index, hearts] of given.entries()) {
      if (hearts <= (seen[index] ?? hearts)) continue;
      // From where she's petting: between her hand and its head.
      const at = this.#unicorn.root.position.clone().lerp(this.#hero.root.position, 0.5);
      at.y = this.#data.scene.hearts.from;
      this.#hearts.burst(at);
      // It turns its head to hers.
      this.#unicorn.nuzzle(this.#hero.root.position.clone().setY(0.8));
      this.#hero.reach();
    }
  }

  /** Where a point on the ranch (x, z, this high) is on the screen, in CSS pixels. */
  screenOf(at: Point, height = 0.8): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    const p = new THREE.Vector3(at[0], height, at[1]).project(this.#camera);
    return [rect.left + ((p.x + 1) / 2) * rect.width, rect.top + ((1 - p.y) / 2) * rect.height];
  }

  /**
   * Points the camera: up close it eases after Lara from a fixed angle (so the ranch never spins
   * round); as a map it shows the whole ranch. Between the two it swoops, easing in and out.
   */
  #frame(state: GameState, dtS: number): void {
    const { camera, scene } = this.#data;
    const eye = new THREE.Vector3();
    const look = new THREE.Vector3();
    if (this.#mode === 'map') {
      eye.set(...scene.camera);
      look.set(...scene.target);
    } else {
      const [x, z] = state.hero.at;
      look.set(x, camera.follow.lookAt, z);
      eye.set(x, camera.follow.lookAt + camera.follow.height, z + camera.follow.back);
    }
    if (!this.#placed) {
      this.#eye.copy(eye);
      this.#look.copy(look);
      this.#placed = true;
      document.body.dataset['camera'] = this.#mode;
    } else if (this.#swoopS < camera.swoopS) {
      this.#swoopS += dtS;
      const t = Math.min(1, this.#swoopS / camera.swoopS);
      const eased = t * t * (3 - 2 * t);
      this.#eye.lerpVectors(this.#fromEye, eye, eased);
      this.#look.lerpVectors(this.#fromLook, look, eased);
      if (t >= 1 && this.#mode === 'map') this.#markMap();
    } else {
      const follow = 1 - Math.pow(1 - camera.follow.ease, dtS);
      this.#eye.lerp(eye, follow);
      this.#look.lerp(look, follow);
    }
    this.#camera.position.copy(this.#eye);
    this.#camera.lookAt(this.#look);
  }

  /**
   * Test hook, once the map has swooped into place: each spot's middle on the screen (CSS px), as
   * <body>'s data-map-<spot>="x,y", and data-map-ready.
   */
  #markMap(): void {
    this.#camera.position.copy(this.#eye);
    this.#camera.lookAt(this.#look);
    this.#camera.updateMatrixWorld();
    const rect = this.canvas.getBoundingClientRect();
    for (const spot of spotNames) {
      const [x, z] = this.#data.ranch.spots[spot].at;
      const p = new THREE.Vector3(x, 0.5, z).project(this.#camera);
      const sx = rect.left + ((p.x + 1) / 2) * rect.width;
      const sy = rect.top + ((1 - p.y) / 2) * rect.height;
      document.body.dataset[`map${spot[0]?.toUpperCase() ?? ''}${spot.slice(1)}`] =
        `${sx.toFixed(0)},${sy.toFixed(0)}`;
    }
    document.body.dataset['mapReady'] = '';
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

/**
 * A soft round shadow on the ground under someone (a child of them, so it follows and turns with
 * them): far cheaper than a shadow map on a budget phone. Longer front to back, as they face +z.
 */
function blobShadow(radius: number, data: GameData, materials: Materials): THREE.Mesh {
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
    new THREE.PlaneGeometry(radius * 1.4, radius * 2),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      color: materials.colour(data.scene.shadow),
      transparent: true,
      opacity: data.scene.blobShadow.opacity,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  // Not a target for taps: a tap on the grass under someone is the grass.
  shadow.raycast = () => undefined;
  return shadow;
}
