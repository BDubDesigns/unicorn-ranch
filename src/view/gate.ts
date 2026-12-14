import * as THREE from 'three';
import type { Ranch } from '../data';
import { box } from './buildings';
import { SwingingDoor } from './door';
import type { Materials } from './materials';
import { Parts } from './parts';
import { fenceRuns } from './scenery';

type Gate = Ranch['gate'];

/**
 * The gate she first came in by (queue 31), drawn: two posts across the lane at the ranch's left
 * edge, the kit's fence running on from each along the edge, and one leaf of rails and an X brace
 * swinging on the post at its hinge end. The rules say how far open it is (core/opening.ts:
 * `gateOpen`), so it's open only while she walks in; this swings it there, and rattles it on its
 * hinge when it's tapped shut (it doesn't open: she can't go back out that way). A tap anywhere on
 * it is the gate's (`targets`).
 */
export class GateView {
  /** What a tap on the gate hits: its posts and fence, and its leaf. */
  readonly group = new THREE.Group();
  readonly #gate: Gate;
  readonly #door: SwingingDoor;
  /** How long (s) its rattle has left to run, and how long it's been running. */
  #rattleS = 0;
  #rattledS = 0;
  /** How far open it was last drawn (0 to 1), for the test hook. */
  #open = 0;
  /** How many times it's rattled (a test hook). */
  #rattles = 0;

  constructor(gate: Gate, models: Map<string, Parts>, materials: Materials) {
    this.#gate = gate;
    const { width, post, colours } = gate;
    // The posts either side of its opening, and the fence on from each, all in one merged pile.
    const still = new Parts();
    for (const side of [-1, 1]) {
      still.add(box(post.size, post.height, post.size, 0.03), colours.post, [
        side * (width / 2 + post.size / 2),
        post.height / 2,
        0,
      ]);
      // A round cap on each, plush.
      still.add(new THREE.SphereGeometry(post.size * 0.62, 12, 8), colours.post, [
        side * (width / 2 + post.size / 2),
        post.height + post.size * 0.2,
        0,
      ]);
    }
    still.place(gate.at, gate.yaw);
    const fence = fenceRuns(gate.fence.model, gate.fence.scale, models);
    for (const line of gate.fence.lines) {
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1];
        const b = line[i];
        if (a && b) fence.run(a, b);
      }
    }
    still.take(fence.parts);
    for (const mesh of still.merge(materials)) this.group.add(mesh);
    this.#door = new SwingingDoor(gate, [leaf(gate)], materials, this.group);
    this.group.userData['gate'] = true;
  }

  /** It rattles on its hinge (a tap on it shut): looks only, and it stays shut. */
  rattle(): void {
    this.#rattleS = this.#gate.rattle.s;
    this.#rattledS = 0;
    this.#rattles += 1;
  }

  /**
   * Swings it `open` (0 shut, 1 open: into the ranch, away from her as she comes in), and on with
   * any rattle.
   */
  show(open: number, dtS: number): void {
    const { rattle, openRad } = this.#gate;
    this.#rattleS = Math.max(0, this.#rattleS - dtS);
    this.#rattledS += dtS;
    const left = this.#rattleS / rattle.s;
    const shake = left * Math.abs(Math.sin(this.#rattledS * Math.PI * 2 * rattle.hz)) * rattle.rad;
    // (Open into the ranch: the other way round from a building's door, which swings in.)
    this.#door.swing(Math.max(0, Math.min(1, open)) + shake / openRad, -openRad);
    this.#open = open;
  }

  /** The test hook's word for it: "shut", "open", or "moving" between. */
  get state(): 'shut' | 'open' | 'moving' {
    return this.#open <= 0 ? 'shut' : this.#open >= 1 ? 'open' : 'moving';
  }

  /** How many times it's rattled. */
  get rattles(): number {
    return this.#rattles;
  }
}

/**
 * Its leaf, built from its hinge (at the post on its `hinge` side) across its opening: a stile at
 * each end, `rails` rails between, and a brace from the bottom at the hinge to the top at the
 * latch (the strong way, as a farm gate's).
 */
function leaf(gate: Gate): { side: -1 | 1; hinge: readonly [number, number]; parts: Parts } {
  const { width, height, rails, colours, hinge } = gate;
  const wood = colours.wood;
  const parts = new Parts();
  const reach = width - 0.04;
  // Built along +x from the hinge; a hinge on the right is built the same, turned round.
  const lift = 0.12;
  const stile = 0.09;
  for (const x of [stile / 2, reach - stile / 2]) {
    parts.add(box(stile, height, stile, 0.025), wood, [x, lift + height / 2, 0]);
  }
  for (let i = 0; i < rails; i++) {
    const y = lift + 0.1 + ((height - 0.2) * i) / (rails - 1);
    parts.add(box(reach, 0.1, 0.06, 0.025), wood, [reach / 2, y, 0]);
  }
  const rise = height - 0.2;
  const run = reach - stile;
  const length = Math.hypot(run, rise);
  parts.add(
    box(length, 0.08, 0.05, 0.02),
    wood,
    [reach / 2, lift + height / 2, 0.04],
    [0, 0, Math.atan2(rise, run)],
  );
  if (hinge === 1) parts.place([0, 0], Math.PI);
  return { side: hinge, hinge: [hinge * (width / 2), 0], parts };
}
