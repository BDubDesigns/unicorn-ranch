import * as THREE from 'three';
import type { GameData } from '../data';
import { box } from './buildings';
import type { Materials } from './materials';
import { Parts } from './parts';

type Stable = GameData['stable'];

/**
 * Inside the stable, drawn: a little barn room (wooden floor, its walls, beams across the top), two
 * stalls along the back wall with hay in them, and the big gold-framed mirror in the back
 * right-hand corner. It's built under the ranch (`stable.at`), where the ground hides it from above, and merged
 * into one mesh per colour. The mirror's glass shows the unicorn at it: a small camera behind the
 * glass draws it into a picture, flipped as a reflection is, only while she's inside.
 */
export class StableRoom {
  readonly group = new THREE.Group();
  /** The mirror's glass (a tap on it goes up to the mirror). */
  readonly glass: THREE.Mesh;
  readonly #stable: Stable;
  readonly #target: THREE.WebGLRenderTarget;
  readonly #camera: THREE.PerspectiveCamera;
  readonly #glassColour: THREE.Color;
  readonly #was = new THREE.Color();
  /** Which way the mirror faces, into the room. */
  readonly #out = new THREE.Vector3();

  constructor(data: GameData, materials: Materials) {
    const stable = data.stable;
    this.#stable = stable;
    const [width, height, depth] = stable.size;
    const { colours } = stable;
    const parts = new Parts();
    const wall = 0.12;
    parts.add(box(width, 0.1, depth, 0.03), colours.floor, [0, -0.05, 0]);
    parts.add(box(width, height, wall, 0.04), colours.wall, [0, height / 2, -depth / 2]);
    for (const side of [-1, 1]) {
      parts.add(box(wall, height, depth, 0.04), colours.wall, [(side * width) / 2, height / 2, 0]);
      // A post in each back corner.
      parts.add(box(0.2, height, 0.2, 0.05), colours.beam, [
        side * (width / 2 - 0.12),
        height / 2,
        -depth / 2 + 0.12,
      ]);
    }
    // Beams across the top, front to back.
    for (const z of [-depth / 2 + 0.3, 0, depth / 2 - 0.3]) {
      parts.add(box(width, 0.18, 0.18, 0.05), colours.beam, [0, height - 0.12, z]);
    }
    // The stalls: a low partition either side of each, along the back wall, with hay at the back.
    const [length, tall, thick] = stable.stalls.partition;
    const xs = [...stable.stalls.at].sort((a, b) => a - b);
    const apart = xs.length > 1 ? (xs[1] ?? 0) - (xs[0] ?? 0) : 1.4;
    const edges = new Set<number>();
    for (const x of xs) {
      edges.add(Number((x - apart / 2).toFixed(3)));
      edges.add(Number((x + apart / 2).toFixed(3)));
    }
    for (const x of edges) {
      parts.add(box(thick, tall, length, 0.03), colours.stall, [x, tall / 2, stable.stalls.z]);
      // A rail along its top.
      parts.add(box(thick * 1.6, 0.08, length + 0.06, 0.03), colours.beam, [
        x,
        tall,
        stable.stalls.z,
      ]);
    }
    for (const x of xs) {
      const hay = new THREE.SphereGeometry(0.5, 12, 8);
      parts.add(hay, colours.hay, [x, 0.05, -depth / 2 + 0.45], [0, 0, 0], [1.2, 0.45, 0.7]);
    }
    // The mirror's frame: a gold border round the glass, with an arch on top (a storybook mirror).
    const { mirror } = stable;
    const [mx, my, mz] = mirror.at;
    const [glassWidth, glassHeight] = mirror.size;
    const f = mirror.frame;
    // Which way it faces (into the room), and a step that way or back.
    const out = this.#out;
    out.set(Math.sin(mirror.yaw), 0, Math.cos(mirror.yaw));
    const step = (by: number, y = my): [number, number, number] => [
      mx + out.x * by,
      y,
      mz + out.z * by,
    ];
    const facing = [0, mirror.yaw, 0] as const;
    parts.add(
      box(glassWidth + 2 * f, glassHeight + 2 * f, 0.08, 0.03),
      mirror.frameColour,
      step(-0.04),
      facing,
    );
    const arch = new THREE.TorusGeometry(glassWidth / 2 + f / 2, f / 2, 8, 24, Math.PI);
    parts.add(arch, mirror.frameColour, step(-0.02, my + glassHeight / 2), facing);
    for (const mesh of parts.merge(materials)) this.group.add(mesh);

    // The glass, just in front of the frame, facing into the room.
    this.#target = new THREE.WebGLRenderTarget(
      mirror.px,
      Math.round(mirror.px * (glassHeight / glassWidth)),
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
    this.glass.rotation.y = mirror.yaw;
    this.group.add(this.glass);
    this.#glassColour = new THREE.Color(materials.colour(mirror.glass));
    this.#camera = new THREE.PerspectiveCamera(mirror.fov, glassWidth / glassHeight, 0.05, 20);
    this.group.position.set(...stable.at);
  }

  /** A point in the room's own frame, in the world. */
  point(x: number, y: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
    const [ax, ay, az] = this.#stable.at;
    return target.set(ax + x, ay + y, az + z);
  }

  /** A place in the room (its spot: x, z in the room's frame), as the ranch's ground takes one. */
  ground(at: readonly [number, number]): [number, number] {
    const [ax, , az] = this.#stable.at;
    return [ax + at[0], az + at[1]];
  }

  /** How high the room's floor is in the world. */
  get floor(): number {
    return this.#stable.at[1];
  }

  /**
   * Draws the unicorn on this 3D layer into the mirror's picture, from behind the glass looking
   * out into the room (the picture is flipped, as a reflection is).
   */
  reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, layer: number): void {
    const { at, depth } = this.#stable.mirror;
    const glass = this.point(at[0], at[1], at[2]);
    this.#camera.position.copy(glass).addScaledVector(this.#out, -depth);
    this.#camera.lookAt(glass.add(this.#out));
    this.#camera.layers.set(layer);
    renderer.getClearColor(this.#was);
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.#target);
    renderer.setClearColor(this.#glassColour);
    renderer.clear();
    renderer.render(scene, this.#camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(this.#was, alpha);
  }
}
