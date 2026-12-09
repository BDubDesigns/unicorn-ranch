import * as THREE from 'three';
import type { Focus } from '../data';
import { drawInto } from './portrait';
import type { Unicorn } from './unicorn';

/** Where the card's camera is framing: the part, and how it lands in the window. */
export interface Framing {
  part: Focus['part'];
  /** Where the middle of the part's box lands in the window (-1 to 1 each way: 0, 0 is centred). */
  centre: [number, number];
  /** How far out the farthest of it lands (from the window's middle; the round window is 1). */
  reach: number;
}

/**
 * The level-up card's camera on its unicorn (Brandon, Dec 8: zoomed in, centred on the new thing):
 * it frames a part of the unicorn (`focus`: its head and horn, its mane, or all of it), aiming at
 * the middle of the box round that part from `focus.from` in the unicorn's own frame, as close as
 * puts the farthest of it `focus.fill` of the way to the round window's edge. It eases after the
 * part as it moves (the rear-up), in the unicorn's frame, so it turns with it. Unlike its tab's
 * portrait it sees all of it, tail and shadow too (`whole`, a 3D layer only it sees, has them).
 */
export class Stage {
  readonly #camera: THREE.PerspectiveCamera;
  readonly #background: THREE.Color;
  readonly #unicorn: Unicorn;
  #focus: Focus | null = null;
  /** Where it's looking and where it is (eased), in the unicorn's own frame; null to jump there. */
  #looking: THREE.Vector3 | null = null;
  #at: THREE.Vector3 | null = null;
  readonly #box = new THREE.Box3();

  /** `layer`: its portrait's 3D layer; `whole`: one more for it alone, with all of the unicorn. */
  constructor(
    background: number,
    unicorn: Unicorn,
    lights: THREE.Object3D[],
    layer: number,
    whole: number,
  ) {
    this.#unicorn = unicorn;
    this.#background = new THREE.Color(background);
    this.#camera = new THREE.PerspectiveCamera(30, 1, 0.05, 30);
    this.#camera.layers.set(layer);
    this.#camera.layers.enable(whole);
    unicorn.root.traverse((o) => {
      o.layers.enable(whole);
    });
    for (const light of lights) light.layers.enable(whole);
  }

  /** The colour behind it (its frame's window). */
  set background(colour: number) {
    this.#background.set(colour);
  }

  /** What it frames (a new focus is jumped to, not eased to). */
  set focus(focus: Focus) {
    if (focus === this.#focus) return;
    this.#focus = focus;
    this.#looking = null;
    this.#at = null;
  }

  /**
   * Draws it into `rect` (CSS px on the canvas: its card's window), after the frame itself is
   * drawn; `before` is handed its camera, placed, just before it draws (to turn sparkles to face
   * it).
   */
  draw(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    rect: DOMRect,
    dtS: number,
    before?: (camera: THREE.Camera) => void,
  ): void {
    const focus = this.#focus;
    if (!focus || rect.width < 1 || rect.height < 1) return;
    const root = this.#unicorn.root;
    const camera = this.#camera;
    const points = this.#unicorn.focusPoints(focus.part);
    const box = this.#box.setFromPoints(points);
    camera.fov = focus.fov;
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
    // In its own frame: the middle of the part, and the camera back along `from` as far as puts
    // the farthest of it `fill` of the way out (from far enough to see all of it, round it a
    // ball, then in as far as the part's shape from this side allows: twice, as a point's reach
    // isn't quite in proportion to the distance).
    const middle = box.getCenter(new THREE.Vector3());
    const centre = root.localToWorld(middle.clone());
    const toward = new THREE.Vector3(...focus.from).normalize();
    const radius = box.getSize(new THREE.Vector3()).length() / 2;
    const half = THREE.MathUtils.degToRad(focus.fov / 2);
    let away = radius / Math.sin(Math.atan(focus.fill * Math.tan(half)));
    for (let i = 0; i < 2; i++) {
      camera.position.copy(root.localToWorld(toward.clone().multiplyScalar(away).add(middle)));
      camera.lookAt(centre);
      camera.updateMatrixWorld();
      away *= reachOf(points, root, camera) / focus.fill;
    }
    const spot = toward.multiplyScalar(away).add(middle);
    const by = 1 - Math.exp(-dtS / focus.followS);
    this.#looking = this.#looking ? this.#looking.lerp(middle, by) : middle;
    this.#at = this.#at ? this.#at.lerp(spot, by) : spot;
    camera.position.copy(root.localToWorld(this.#at.clone()));
    camera.lookAt(root.localToWorld(this.#looking.clone()));
    camera.updateMatrixWorld();
    before?.(this.#camera);
    drawInto(renderer, scene, this.#camera, rect, this.#background);
  }

  /** Where its part lands in the window as last drawn (for the tests), or null before it's drawn. */
  framing(): Framing | null {
    const focus = this.#focus;
    if (!focus || !this.#at) return null;
    const points = this.#unicorn.focusPoints(focus.part);
    const box = this.#box.setFromPoints(points);
    const root = this.#unicorn.root;
    const centre = root.localToWorld(box.getCenter(new THREE.Vector3())).project(this.#camera);
    const reach = reachOf(points, root, this.#camera);
    return { part: focus.part, centre: [centre.x, centre.y], reach };
  }
}

/**
 * How far out (from the middle of the view; its edge is 1) the farthest of these points, in a
 * unicorn's own frame (its `root`'s), lands.
 */
function reachOf(
  points: readonly THREE.Vector3[],
  root: THREE.Object3D,
  camera: THREE.Camera,
): number {
  let reach = 0;
  const at = new THREE.Vector3();
  for (const point of points) {
    at.copy(point).applyMatrix4(root.matrixWorld).project(camera);
    reach = Math.max(reach, Math.hypot(at.x, at.y));
  }
  return reach;
}
