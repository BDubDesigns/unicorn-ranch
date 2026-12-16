import * as THREE from 'three';
import type { GameData } from '../data';
import type { Unicorn } from './unicorn';

/**
 * The unicorn's live portrait, for the tab in the corner: a second camera mounted on its body, in
 * front of it and three-quarters round to its side (a horse's face head-on is a long narrow wedge
 * with its eyes out of sight; from here you see both eyes, its horn and an ear), so it turns with
 * it and always sees its face, never the back of its head. It's a slightly lazy camera operator:
 * it eases round after its face, and rides part of the way when its head goes up or down, so you
 * see its head nod, dip to drink, toss and look about in the frame, and the frame catches up
 * without ever losing it. It draws only the unicorn's layer (less its tail and shadow, which a
 * headshot never shows), into a small patch of the same canvas: about fifteen draws on a few
 * thousand pixels. Each unicorn's portrait sees only its own 3D layer (its unicorn, and the
 * lights), so two side by side each show their own.
 */
export class Portrait {
  readonly #camera: THREE.PerspectiveCamera;
  readonly #config: GameData['scene']['portrait'];
  readonly #background: THREE.Color;
  readonly #unicorn: Unicorn;
  /** Its face in its resting pose, and the camera's spot, both in its body's own frame. */
  readonly #restFace: THREE.Vector3;
  readonly #rest: THREE.Vector3;
  /** Where the camera is looking and where it is now (eased), in its body's frame. */
  #looking: THREE.Vector3 | null = null;
  #at: THREE.Vector3 | null = null;

  constructor(
    config: GameData['scene']['portrait'],
    background: number,
    unicorn: Unicorn,
    lights: THREE.Object3D[],
    layer: number,
  ) {
    this.#config = config;
    this.#unicorn = unicorn;
    this.#background = new THREE.Color(background);
    this.#camera = new THREE.PerspectiveCamera(config.fov, 1, 0.05, 20);
    this.#camera.layers.set(layer);
    // Everything of it but what a headshot never shows (its tail, its shadow).
    unicorn.root.traverse((o) => {
      if (o.userData['portrait'] !== false) o.layers.enable(layer);
    });
    for (const light of lights) light.layers.enable(layer);
    unicorn.root.updateMatrixWorld(true);
    this.#restFace = this.#face(new THREE.Vector3());
    this.#rest = new THREE.Vector3(...config.from).add(this.#restFace);
  }
  /** The colour behind it (its frame's window). */
  set background(colour: number) {
    this.#background.set(colour);
  }

  /**
   * The middle of its face now (`below` of the way from its forehead to its muzzle), in its body's
   * own frame.
   */
  #face(target: THREE.Vector3): THREE.Vector3 {
    const forehead = this.#unicorn.foreheadPosition(target);
    const face = forehead.lerp(this.#unicorn.nosePosition(new THREE.Vector3()), this.#config.below);
    const local = this.#unicorn.root.worldToLocal(face);
    local.add(new THREE.Vector3(...this.#config.aim));
    return local;
  }

  /**
   * Draws the portrait into `rect` (CSS px on the canvas, which fills the window), after the frame
   * itself is drawn; `before` is handed its camera, placed, just before it draws (to turn sparkles
   * to face it).
   */
  draw(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    rect: DOMRect,
    dtS: number,
    before?: (camera: THREE.Camera) => void,
  ): void {
    if (rect.width < 1 || rect.height < 1) return;
    this.#aim(rect.width / rect.height, dtS);
    before?.(this.#camera);
    // Only its own unicorn shows here, and the frame's own render has just brought every other
    // matrix in the scene up to date: bring its unicorn's up to date (anything that's moved it
    // since) and don't walk the whole ranch again for a few thousand pixels (Dec 16: two tabs each
    // walking its ~2,600 parts were about a sixth of the petting screen's frame with the CPU slowed
    // as a budget phone's: tools/shots/skyline-perf.mjs).
    this.#unicorn.root.updateMatrixWorld();
    drawInto(renderer, scene, this.#camera, rect, this.#background, before !== undefined);
  }

  /**
   * Draws the portrait, settled (no easing), into a picture of its own: a stall door's plate in the
   * barn (queue 10), which shows it in the room.
   */
  drawTo(renderer: THREE.WebGLRenderer, scene: THREE.Scene, target: THREE.WebGLRenderTarget): void {
    this.settled(target.width / target.height);
    const before = renderer.getRenderTarget();
    renderer.getClearColor(was);
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(target);
    renderer.setClearColor(this.#background);
    renderer.clear();
    renderer.render(scene, this.#camera);
    renderer.setRenderTarget(before);
    renderer.setClearColor(was, alpha);
  }

  /**
   * Its camera placed on its face, settled (no easing), for a picture `aspect` wide to tall: the
   * plates above, and the home-screen icon (tools/icons/).
   */
  settled(aspect: number): THREE.PerspectiveCamera {
    this.#looking = null;
    this.#at = null;
    this.#aim(aspect, 0);
    return this.#camera;
  }

  /** Places its camera on its face, eased after it (all the way at once the first time). */
  #aim(aspect: number, dtS: number): void {
    // Eased after its face (all the way at once the first time), in its body's frame.
    const { followS, ride } = this.#config;
    const face = this.#face(new THREE.Vector3());
    const spot = face.clone().sub(this.#restFace).multiplyScalar(ride).add(this.#rest);
    const by = 1 - Math.exp(-dtS / followS);
    this.#looking = this.#looking ? this.#looking.lerp(face, by) : face.clone();
    this.#at = this.#at ? this.#at.lerp(spot, by) : spot;
    const root = this.#unicorn.root;
    this.#camera.position.copy(root.localToWorld(this.#at.clone()));
    this.#camera.lookAt(root.localToWorld(this.#looking.clone()));
    this.#camera.aspect = aspect;
    this.#camera.updateProjectionMatrix();
  }
}

const was = new THREE.Color();

/**
 * Draws a camera's view into `rect` (CSS px on the canvas) on a `background` of its own, after the
 * frame itself is drawn, leaving the renderer as it found it. `walk` false: what it shows is already
 * placed for this frame (the frame's render placed it, and the caller anything moved since), so the
 * scene's matrices aren't all worked out again.
 */
export function drawInto(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  rect: DOMRect,
  background: THREE.Color,
  walk = true,
): void {
  const size = renderer.getSize(new THREE.Vector2());
  // WebGL counts the viewport up from the bottom of the canvas.
  const bottom = size.y - rect.bottom;
  renderer.getClearColor(was);
  const alpha = renderer.getClearAlpha();
  renderer.setScissorTest(true);
  renderer.setViewport(rect.left, bottom, rect.width, rect.height);
  renderer.setScissor(rect.left, bottom, rect.width, rect.height);
  renderer.setClearColor(background);
  const auto = scene.matrixWorldAutoUpdate;
  scene.matrixWorldAutoUpdate = auto && walk;
  renderer.render(scene, camera);
  scene.matrixWorldAutoUpdate = auto;
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, size.x, size.y);
  renderer.setClearColor(was, alpha);
}
