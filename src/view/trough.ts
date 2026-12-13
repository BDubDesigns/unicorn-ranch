import * as THREE from 'three';
import type { GameData } from '../data';
import { troughShape, type TroughShape } from './buildings';
import { RimGlow } from './glow';
import { Hose } from './hose';
import type { Materials } from './materials';

/**
 * The trough's moving parts: its water (as high as the state says), its rim's glow while she fills
 * it, and its tap and hose (the shared Hose, as at the orchard's tap).
 */
export class TroughView {
  readonly group = new THREE.Group();
  readonly #shape: TroughShape;
  readonly #water: THREE.Mesh;
  /** Its tap, on the post past its end, and the hose. */
  readonly hose: Hose;
  /** Its rim glows while she's filling it (the shared aiming glow). */
  readonly #glow: RimGlow;
  #glowing = false;

  constructor(data: GameData, materials: Materials) {
    const spot = data.ranch.spots.trough;
    const colour = (part: string): string => spot.colours[part] ?? 'trim';
    this.#shape = troughShape(spot);
    this.group.position.set(spot.at[0], 0, spot.at[1]);
    this.group.rotation.y = spot.yaw;

    const { water } = this.#shape;
    // The water: a slab one high from the floor up, scaled to the level.
    this.#water = new THREE.Mesh(
      new THREE.BoxGeometry(water.length, 1, water.width).translate(0, 0.5, 0),
      materials.get(colour('water'), { rim: false }),
    );
    this.#water.position.y = water.floor;
    this.group.add(this.#water);

    this.hose = new Hose(spot, this.#shape, data.camera.water.hose, data, materials);
    const [length, , width] = spot.size;
    this.#glow = new RimGlow(data.scene.glow, { length, width, top: this.#shape.rim }, materials);
    this.group.add(this.#glow.group);
  }

  /** What's added to the scene: the trough's parts, and its tap and hose. */
  get objects(): THREE.Object3D[] {
    return [this.group, ...this.hose.objects];
  }

  /** The height of the top of its walls, and of its floor inside (m). */
  get rim(): number {
    return this.#shape.rim;
  }

  get floor(): number {
    return this.#shape.water.floor;
  }

  /** The water's surface height (m) at this level, and whether there's any to see. */
  surface(level: number): number {
    const { floor, top } = this.#shape.water;
    return floor + (top - floor) * level;
  }

  /** Shows the water at this level (0 to 1). */
  fill(level: number): void {
    const height = this.surface(level) - this.#shape.water.floor;
    this.#water.visible = level > 0.005;
    this.#water.scale.y = Math.max(0.001, height);
  }

  /**
   * Its rim glows green while she's filling it: the hose in her hand aimed into it, the valve open
   * and room left. It stops once it's full. (And on the ranch while the opening cues it, at
   * `strength` of its full glow.)
   */
  glow(on: boolean, dtS: number, strength = 1): void {
    this.#glow.show(on, dtS, strength);
    this.#glowing = on;
  }

  /** Whether its rim is glowing now. */
  get glowing(): boolean {
    return this.#glowing;
  }
}
