import * as THREE from 'three';
import type { GameData } from '../data';
import type { Unicorn } from './unicorn';

/** The 3D layer only the portrait's camera sees: the unicorn (and the lights). */
const layer = 1;

/**
 * The unicorn's live portrait, for the tab in the corner: a second camera mounted on its head like
 * a selfie stick, set once (in its resting pose) beside its face and a little forward (a horse's
 * face shows best near side on: its eye, ear, horn and mane; and a nod turns its head about an axis
 * across it, so a camera beside it barely moves, where one out in front would swing down into its
 * chest), looking at the middle of its face. From then on it moves exactly with its head, so however it turns, walks, nods, drinks
 * or droops, its face stays put in the portrait (over a plain background, the tilt doesn't show).
 * It draws only the unicorn's layer (less its tail and shadow, which a headshot never shows), into
 * a small patch of the same canvas: about fifteen draws on a few thousand pixels.
 */
export class Portrait {
  readonly #camera: THREE.PerspectiveCamera;
  readonly #background: THREE.Color;
  /** Where the camera rides on its head. */
  readonly #mount = new THREE.Object3D();
  readonly #was = new THREE.Color();

  constructor(
    config: GameData['scene']['portrait'],
    background: number,
    unicorn: Unicorn,
    lights: THREE.Object3D[],
  ) {
    this.#background = new THREE.Color(background);
    this.#camera = new THREE.PerspectiveCamera(config.fov, 1, 0.05, 20);
    this.#camera.layers.set(layer);
    // Everything of it but what a headshot never shows (its tail, its shadow).
    unicorn.root.traverse((o) => {
      if (o.userData['portrait'] !== false) o.layers.enable(layer);
    });
    for (const light of lights) light.layers.enable(layer);

    // Set up in its resting pose: `from` (turned with its body) from the middle of its face
    // (`below` of the way from its forehead to its muzzle), looking at it, then fixed to its head.
    unicorn.root.updateMatrixWorld(true);
    const forehead = unicorn.foreheadPosition(new THREE.Vector3());
    const face = forehead.lerp(unicorn.nosePosition(new THREE.Vector3()), config.below);
    const turn = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      unicorn.root.rotation.y,
    );
    const eye = new THREE.Vector3(...config.from).applyQuaternion(turn).add(face);
    this.#mount.position.copy(eye);
    this.#mount.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().lookAt(eye, face, new THREE.Vector3(0, 1, 0)),
    );
    unicorn.root.add(this.#mount);
    this.#mount.updateMatrixWorld(true);
    unicorn.mountOnHead(this.#mount);
  }

  /**
   * Draws the portrait into `rect` (CSS px on the canvas, which fills the window), after the frame
   * itself is drawn.
   */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, rect: DOMRect): void {
    if (rect.width < 1 || rect.height < 1) return;
    this.#mount.updateWorldMatrix(true, false);
    this.#mount.matrixWorld.decompose(
      this.#camera.position,
      this.#camera.quaternion,
      new THREE.Vector3(),
    );
    this.#camera.aspect = rect.width / rect.height;
    this.#camera.updateProjectionMatrix();
    const size = renderer.getSize(new THREE.Vector2());
    // WebGL counts the viewport up from the bottom of the canvas.
    const bottom = size.y - rect.bottom;
    renderer.getClearColor(this.#was);
    const alpha = renderer.getClearAlpha();
    renderer.setScissorTest(true);
    renderer.setViewport(rect.left, bottom, rect.width, rect.height);
    renderer.setScissor(rect.left, bottom, rect.width, rect.height);
    renderer.setClearColor(this.#background);
    renderer.render(scene, this.#camera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, size.x, size.y);
    renderer.setClearColor(this.#was, alpha);
  }
}
