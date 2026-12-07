import * as THREE from 'three';
import type { GameData } from '../data';
import { troughShape, type TroughShape } from './buildings';
import type { Materials } from './materials';
import { Pops } from './pops';

/** How many puffs make up the hose from the grass to her hand. */
const hosePuffs = 22;

/**
 * The trough's moving parts: its water (as high as the state says), the valve wheel (it turns as
 * she turns it), and at the trough the hose in her hand, its water arcing to where she aims and
 * splashing there. The hose and the stream are each one instanced mesh, so they cost a draw each
 * however many puffs and drops they have.
 */
export class TroughView {
  readonly group = new THREE.Group();
  readonly #shape: TroughShape;
  readonly #config: GameData['scene']['stream'];
  readonly #water: THREE.Mesh;
  readonly #wheel = new THREE.Group();
  readonly #hose: THREE.InstancedMesh;
  readonly #drops: THREE.InstancedMesh;
  readonly #splash: Pops;
  readonly #dummy = new THREE.Object3D();
  /** How far along the stream its drops have flowed (0 to 1, wrapping), and since the last splash. */
  #flow = 0;
  #splashS = 0;

  constructor(data: GameData, materials: Materials) {
    const spot = data.ranch.spots.trough;
    const colour = (part: string): string => spot.colours[part] ?? 'trim';
    this.#shape = troughShape(spot);
    this.#config = data.scene.stream;
    this.group.position.set(spot.at[0], 0, spot.at[1]);
    this.group.rotation.y = spot.yaw;

    const { water, wheel } = this.#shape;
    // The water: a slab one high from the floor up, scaled to the level.
    this.#water = new THREE.Mesh(
      new THREE.BoxGeometry(water.length, 1, water.width).translate(0, 0.5, 0),
      materials.get(colour('water'), { rim: false }),
    );
    this.#water.position.y = water.floor;
    this.group.add(this.#water);

    // The wheel: a ring and two crossed spokes, facing out the front.
    const valve = materials.get(colour('valve'));
    this.#wheel.position.copy(wheel.at);
    this.#wheel.add(new THREE.Mesh(new THREE.TorusGeometry(wheel.radius, 0.04, 8, 20), valve));
    for (const angle of [0, Math.PI / 2]) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(wheel.radius * 1.8, 0.04, 0.04), valve);
      spoke.rotation.z = angle;
      this.#wheel.add(spoke);
    }
    this.group.add(this.#wheel);

    // The hose up to her hand, and its water: shown only at the trough (they're in the world, not
    // in the trough's frame).
    this.#hose = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.05, 10, 8),
      materials.get(colour('hose')),
      hosePuffs,
    );
    this.#drops = new THREE.InstancedMesh(
      new THREE.SphereGeometry(this.#config.size / 2, 8, 6),
      materials.get(this.#config.colour, { rim: false }),
      this.#config.drops,
    );
    for (const mesh of [this.#hose, this.#drops]) {
      mesh.frustumCulled = false;
      mesh.visible = false;
    }
    this.#splash = new Pops(data.scene.splash, 'sparkle', materials);
  }

  /** What's added to the scene: the trough's parts, the hose and stream, and the splashes. */
  get objects(): THREE.Object3D[] {
    return [this.group, this.#hose, this.#drops, this.#splash.group];
  }

  /** The valve wheel's middle in the world, and its radius (m). */
  wheel(target: THREE.Vector3): { at: THREE.Vector3; radius: number } {
    this.group.updateMatrixWorld();
    return {
      at: this.group.localToWorld(target.copy(this.#shape.wheel.at)),
      radius: this.#shape.wheel.radius,
    };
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

  /** Turns the wheel round by this much (radians), as she turns it. */
  spin(radians: number): void {
    this.#wheel.rotation.z += radians;
  }

  /**
   * At the trough: the hose from the grass up to her hand (`nozzle`, its tip at `tip`), and, with
   * the valve open (`flow`, 0 to 1), its water arcing to `lands`, splashing there. Pass null to put
   * it all away.
   */
  hold(
    at: { nozzle: THREE.Vector3; tip: THREE.Vector3; lands: THREE.Vector3; flow: number } | null,
    dtS: number,
    camera: THREE.Camera,
  ): void {
    this.#hose.visible = at !== null;
    this.#drops.visible = at !== null && at.flow > 0;
    this.#splash.update(dtS, camera);
    if (!at) return;
    // The hose: from its end on the grass up to her hand, in one gentle droop.
    this.group.updateMatrixWorld();
    const end = this.group.localToWorld(this.#shape.hoseEnd.clone());
    const sag = end.clone().lerp(at.nozzle, 0.5);
    sag.y = Math.max(end.y, sag.y - this.#config.droop);
    const hose = new THREE.QuadraticBezierCurve3(end, sag, at.nozzle);
    for (let i = 0; i < hosePuffs; i++) {
      this.#dummy.position.copy(hose.getPoint(i / (hosePuffs - 1)));
      this.#dummy.updateMatrix();
      this.#hose.setMatrixAt(i, this.#dummy.matrix);
    }
    this.#hose.instanceMatrix.needsUpdate = true;
    if (at.flow <= 0) return;
    // The water: drops flowing along an arc from the nozzle's tip, up a little and down to where it
    // lands; a thinner stream when the valve's only partly open.
    const { arc, speed, drops, splashS } = this.#config;
    const top = at.tip.clone().lerp(at.lands, 0.5);
    top.y = Math.max(at.tip.y, at.lands.y) + arc;
    const stream = new THREE.QuadraticBezierCurve3(at.tip, top, at.lands);
    this.#flow = (this.#flow + dtS * speed) % 1;
    for (let i = 0; i < drops; i++) {
      const t = (i / drops + this.#flow) % 1;
      this.#dummy.position.copy(stream.getPoint(t));
      this.#dummy.scale.setScalar(0.5 + at.flow * 0.5);
      this.#dummy.updateMatrix();
      this.#drops.setMatrixAt(i, this.#dummy.matrix);
    }
    this.#dummy.scale.setScalar(1);
    this.#drops.instanceMatrix.needsUpdate = true;
    this.#splashS += dtS;
    if (this.#splashS >= splashS) {
      this.#splashS = 0;
      this.#splash.burst(at.lands);
    }
  }
}
