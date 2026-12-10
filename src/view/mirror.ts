import * as THREE from 'three';
import type { MirrorLook } from '../data';
import { box } from './buildings';
import type { Materials } from './materials';
import { Parts } from './parts';

/**
 * A big storybook mirror in a room, drawn: the same piece in the stable and in Lara's room. A gold
 * border round the glass with an arch on top, and the glass showing what's in front of it: a small
 * camera behind the glass draws it into a picture, flipped as a reflection is, only while she's in
 * that room (`reflect`, each frame).
 */
export class Mirror {
  /** The glass (a tap on it goes up to the mirror). */
  readonly glass: THREE.Mesh;
  readonly #look: MirrorLook;
  /** Where the room's origin is in the world. */
  readonly #room: readonly [number, number, number];
  readonly #target: THREE.WebGLRenderTarget;
  readonly #camera: THREE.PerspectiveCamera;
  readonly #glassColour: THREE.Color;
  readonly #was = new THREE.Color();
  /** Which way it faces, into the room. */
  readonly #out = new THREE.Vector3();
  readonly #point = new THREE.Vector3();

  /** Builds it into `group` (its room's, set `room` in the world), in the room's own frame. */
  constructor(
    look: MirrorLook,
    materials: Materials,
    group: THREE.Group,
    room: readonly [number, number, number],
  ) {
    this.#look = look;
    this.#room = room;
    const [mx, my, mz] = look.at;
    const [glassWidth, glassHeight] = look.size;
    const f = look.frame;
    const out = this.#out;
    out.set(Math.sin(look.yaw), 0, Math.cos(look.yaw));
    // A step toward the room (or back from it), from the glass's middle.
    const step = (by: number, y = my): [number, number, number] => [
      mx + out.x * by,
      y,
      mz + out.z * by,
    ];
    const facing = [0, look.yaw, 0] as const;
    const parts = new Parts();
    parts.add(
      box(glassWidth + 2 * f, glassHeight + 2 * f, 0.08, 0.03),
      look.frameColour,
      step(-0.04),
      facing,
    );
    // The arch: an arc from one top corner to the other, as flat as `arch` says.
    const span = (glassWidth + f) / 2;
    const archRadius = span / Math.sin(look.arch / 2);
    const arch = new THREE.TorusGeometry(archRadius, f / 2, 8, 24, look.arch);
    parts.add(
      arch,
      look.frameColour,
      step(-0.02, my + glassHeight / 2 + f / 2 - archRadius * Math.cos(look.arch / 2)),
      [0, look.yaw, Math.PI / 2 - look.arch / 2],
    );
    for (const mesh of parts.merge(materials)) group.add(mesh);

    // The glass, just in front of the frame, facing into the room.
    this.#target = new THREE.WebGLRenderTarget(
      look.px,
      Math.round(look.px * (glassHeight / glassWidth)),
    );
    const picture = this.#target.texture;
    // A reflection: left and right swapped.
    picture.repeat.x = -1;
    picture.offset.x = 1;
    this.glass = new THREE.Mesh(
      new THREE.PlaneGeometry(glassWidth, glassHeight),
      new THREE.MeshBasicMaterial({ map: picture, fog: false }),
    );
    this.glass.position.set(...step(0.01));
    this.glass.rotation.y = look.yaw;
    group.add(this.glass);
    this.#glassColour = new THREE.Color(materials.colour(look.glass));
    // It only sees what's in front of the glass (not the wall it's on, nor its own frame).
    this.#camera = new THREE.PerspectiveCamera(
      look.fov,
      glassWidth / glassHeight,
      look.depth + 0.15,
      look.depth + 20,
    );
  }

  /**
   * Draws what's on this 3D layer in front of the glass into its picture, from behind the glass
   * looking out into the room (the picture is flipped, as a reflection is).
   */
  reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, layer: number): void {
    const [ax, ay, az] = this.#room;
    const [x, y, z] = this.#look.at;
    const glass = this.#point.set(ax + x, ay + y, az + z);
    this.#camera.position.copy(glass).addScaledVector(this.#out, -this.#look.depth);
    // A metre out in front of the glass, and down as far as its tilt says.
    const { depth, tilt } = this.#look;
    this.#camera.lookAt(glass.add(this.#out).setY(glass.y - Math.tan(tilt) * (depth + 1)));
    this.#camera.layers.set(layer);
    renderer.getClearColor(this.#was);
    const alpha = renderer.getClearAlpha();
    // Never the glass itself (it can't draw its own picture while showing it).
    this.glass.visible = false;
    renderer.setRenderTarget(this.#target);
    renderer.setClearColor(this.#glassColour);
    renderer.clear();
    renderer.render(scene, this.#camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(this.#was, alpha);
    this.glass.visible = true;
  }
}
