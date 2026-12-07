import * as THREE from 'three';
import type { GameData } from '../data';
import { troughShape, type TroughShape } from './buildings';
import type { Materials } from './materials';
import { Pops } from './pops';

/** How many puffs make up the hose from the grass to her hand. */
const hosePuffs = 22;

/** How far round (radians) the gauge's scale goes, shut to full. */
const sweep = Math.PI * 1.5;

/**
 * The trough's moving parts: its water (as high as the state says); the valve wheel, turned as far
 * as the valve's open (wiggling when she pushes it past a stop), with a turning arrow round it while
 * it's shut, to show which way opens it; the pressure gauge's needle; and at the trough the hose in
 * her hand (brass where it meets the nozzle), its water arcing to where she aims and splashing there, fuller the more it's open. The hose and the stream are each one instanced mesh, so they cost a draw each
 * however many puffs and drops they have.
 */
export class TroughView {
  readonly group = new THREE.Group();
  readonly #shape: TroughShape;
  readonly #config: GameData['scene']['stream'];
  readonly #water: THREE.Mesh;
  readonly #wheel = new THREE.Group();
  readonly #turns: number;
  /** How much longer (s) the wheel wiggles, pushed against a stop. */
  #wiggleS = 0;
  readonly #needle = new THREE.Group();
  readonly #hint = new THREE.Group();
  readonly #hose: THREE.InstancedMesh;
  /** The brass collar where the hose meets the nozzle in her hand. */
  readonly #collar: THREE.Mesh;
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
    this.#turns = data.water.valve.turns;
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

    // The gauge on top of the post: a white face, a blue arc from shut to full, and a needle.
    const { gauge } = this.#shape;
    const face = new THREE.Group();
    face.position.copy(gauge.at);
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(gauge.radius, gauge.radius, 0.04, 24).rotateX(Math.PI / 2),
      materials.get(colour('gauge')),
    );
    const rim = new THREE.Mesh(new THREE.TorusGeometry(gauge.radius, 0.018, 8, 28), valve);
    const scale = new THREE.Mesh(
      new THREE.TorusGeometry(gauge.radius * 0.72, 0.014, 6, 24, sweep).rotateZ(
        -sweep / 2 - Math.PI / 2 + Math.PI,
      ),
      materials.get(colour('water'), { rim: false }),
    );
    scale.position.z = 0.021;
    this.#needle.position.z = 0.026;
    const needle = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, gauge.radius * 0.75, 0.01).translate(0, gauge.radius * 0.33, 0),
      valve,
    );
    this.#needle.add(needle, new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), valve));
    face.add(disc, rim, scale, this.#needle);
    this.group.add(face);

    // The hint: an arrow curling round the wheel the way that opens it (anticlockwise, as she
    // looks at it), turning that way itself.
    const hintColour = materials.get(colour('hint'), { rim: false });
    const around = wheel.radius * 1.4;
    const bend = Math.PI * 1.4;
    this.#hint.add(new THREE.Mesh(new THREE.TorusGeometry(around, 0.016, 6, 24, bend), hintColour));
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 10), hintColour);
    // At the arc's end (anticlockwise from +x by `bend`), pointing on round.
    head.position.set(Math.cos(bend) * around, Math.sin(bend) * around, 0);
    head.rotation.z = bend;
    this.#hint.add(head);
    this.#hint.position.copy(wheel.at).setZ(wheel.at.z + 0.05);
    this.#hint.visible = false;
    this.group.add(this.#hint);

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
    // A little bigger than the hose, so it covers the hose's last puff (green there read as water
    // bunched up in the hose).
    this.#collar = new THREE.Mesh(
      new THREE.SphereGeometry(0.058, 12, 8),
      materials.get(colour('coupling')),
    );
    this.#collar.visible = false;
    for (const mesh of [this.#hose, this.#drops]) {
      mesh.frustumCulled = false;
      mesh.visible = false;
    }
    this.#splash = new Pops(data.scene.splash, 'sparkle', materials);
  }

  /** What's added to the scene: the trough's parts, the hose and stream, and the splashes. */
  get objects(): THREE.Object3D[] {
    return [this.group, this.#hose, this.#collar, this.#drops, this.#splash.group];
  }

  /** The valve wheel's middle in the world, and its radius (m). */
  wheel(target: THREE.Vector3): { at: THREE.Vector3; radius: number } {
    this.group.updateMatrixWorld();
    return {
      at: this.group.localToWorld(target.copy(this.#shape.wheel.at)),
      radius: this.#shape.wheel.radius,
    };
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
   * Shows the valve this far open (0 to 1): the wheel turned anticlockwise that far, the gauge's
   * needle swung that far round, and the arrow showing the way to open it while it's shut.
   */
  valve(open: number, hint: boolean, dtS: number): void {
    this.#wiggleS = Math.max(0, this.#wiggleS - dtS);
    const wiggle = Math.sin(this.#wiggleS * 40) * this.#wiggleS * 0.4;
    this.#wheel.rotation.z = open * this.#turns * Math.PI * 2 + wiggle;
    // From shut (pointing down-left) round clockwise to full (down-right), like a car's gauge.
    this.#needle.rotation.z = sweep / 2 - open * sweep;
    this.#hint.visible = hint;
    if (hint) this.#hint.rotation.z += dtS * 1.6;
  }

  /** A wiggle of the wheel: she's turning it past a stop. */
  bump(): void {
    this.#wiggleS = Math.max(this.#wiggleS, 0.25);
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
    this.#collar.visible = at !== null;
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
    this.#collar.position.copy(at.nozzle);
    if (at.flow <= 0) return;
    // The water: drops flowing along an arc from the nozzle's tip, up a little and down to where it
    // lands; a thinner stream when the valve's only partly open.
    // A trickle that barely arcs when it's only a little open; a big, fast arc all the way open.
    const { arc, speed, drops, splashS } = this.#config;
    const top = at.tip.clone().lerp(at.lands, 0.5);
    top.y = Math.max(at.tip.y, at.lands.y) + arc * (0.2 + 0.8 * at.flow);
    const stream = new THREE.QuadraticBezierCurve3(at.tip, top, at.lands);
    this.#flow = (this.#flow + dtS * speed * (0.4 + 0.6 * at.flow)) % 1;
    for (let i = 0; i < drops; i++) {
      const t = (i / drops + this.#flow) % 1;
      this.#dummy.position.copy(stream.getPoint(t));
      this.#dummy.scale.setScalar(0.35 + at.flow * 0.65);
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
