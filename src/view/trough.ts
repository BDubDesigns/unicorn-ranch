import * as THREE from 'three';
import type { GameData } from '../data';
import { troughShape, type TroughShape } from './buildings';
import { RimGlow } from './glow';
import type { Materials } from './materials';
import { Pops } from './pops';

/** How many puffs make up the hose from the grass to her hand. */
const hosePuffs = 22;

/** How far round (radians) the gauge's scale goes, shut to full. */
const sweep = Math.PI * 1.5;

/** The brass collar's radius, where the hose meets the nozzle (a little over the hose's 0.05). */
const collarR = 0.058;

/** Where the hose lies put down: its nozzle on the grass, and where its water lands there (all the way open). */
export interface HoseRest {
  at: THREE.Vector3;
  sprays: THREE.Vector3;
}

/**
 * The trough's moving parts: its water (as high as the state says); the valve wheel, turned as far
 * as the valve's open (wiggling when she pushes it past a stop), with a turning arrow round it while
 * it's shut, to show which way opens it; the pressure gauge's needle; and at the trough the hose,
 * its brass nozzle in her hand or put down on the grass, its water arcing from it (to where she aims,
 * or along the grass) and splashing there, fuller the more it's open. The hose and the stream are
 * each one instanced mesh, so they cost a draw each however many puffs and drops they have.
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
  readonly #rest: GameData['camera']['water']['hose'];
  /**
   * The nozzle, with the brass collar where the hose meets it, in its own frame: +y along it from
   * the collar, its tip `#tipY` along.
   */
  readonly #nozzle = new THREE.Group();
  readonly #tipY: number;
  /** How far it's picked up (0 on the grass, 1 in her hand), and her hand's grip when it last had it. */
  #held = 0;
  readonly #grip = new THREE.Matrix4();
  /** Where its water lands now (in the world). */
  readonly #lands = new THREE.Vector3();
  readonly #drops: THREE.InstancedMesh;
  /** Its rim glows while she's filling it (the shared aiming glow). */
  readonly #glow: RimGlow;
  #glowing = false;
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
    this.#rest = data.camera.water.hose;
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
    // The nozzle, brass like a real hose's, narrowing to its tip; its collar a little bigger than
    // the hose, so it covers the hose's last puff (green there read as water bunched up in it).
    const { size, nozzle, nozzleColour } = data.camera.hand;
    this.#tipY = size * 0.25 + nozzle;
    this.#nozzle.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(size * 0.16, size * 0.22, nozzle, 12).translate(
          0,
          size * 0.25 + nozzle / 2,
          0,
        ),
        materials.get(nozzleColour),
      ),
      new THREE.Mesh(new THREE.SphereGeometry(collarR, 12, 8), materials.get(colour('coupling'))),
    );
    this.#nozzle.visible = false;
    for (const mesh of [this.#hose, this.#drops]) {
      mesh.frustumCulled = false;
      mesh.visible = false;
    }
    this.#splash = new Pops(data.scene.splash, 'sparkle', materials);
    const [length, , width] = spot.size;
    this.#glow = new RimGlow(data.scene.glow, { length, width, top: this.#shape.rim }, materials);
    this.group.add(this.#glow.group);
  }

  /** What's added to the scene: the trough's parts, the hose and stream, and the splashes. */
  get objects(): THREE.Object3D[] {
    return [this.group, this.#hose, this.#nozzle, this.#drops, this.#splash.group];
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

  /**
   * Its rim glows green while she's filling it: the hose in her hand aimed into it, the valve open
   * and room left. It stops once it's full.
   */
  glow(on: boolean, dtS: number): void {
    this.#glow.show(on, dtS);
    this.#glowing = on;
  }

  /** Whether its rim is glowing now. */
  get glowing(): boolean {
    return this.#glowing;
  }

  /** A wiggle of the wheel: she's turning it past a stop. */
  bump(): void {
    this.#wiggleS = Math.max(this.#wiggleS, 0.25);
  }

  /** Whether the hose is all the way up in her hand (only then does its water go where she aims). */
  get inHand(): boolean {
    return this.#held >= 1;
  }

  /** Where the hose's water lands now (in the world). */
  get lands(): THREE.Vector3 {
    return this.#lands;
  }

  /**
   * At the trough: the hose from its end on the grass to its nozzle, in her hand (`grip`, the
   * nozzle's frame there) or, with no grip, put down on the grass (`rest`), eased between over
   * `pickS`. With the valve open (`flow`, 0 to 1) its water arcs from the nozzle's tip: in her hand,
   * to `aim`; on the grass, toward `rest.sprays`, landing nearer the less it's open. Pass null to
   * put it all away (it starts on the grass next time).
   */
  hose(
    at: { grip: THREE.Matrix4 | null; rest: HoseRest; aim: THREE.Vector3; flow: number } | null,
    dtS: number,
    camera: THREE.Camera,
  ): void {
    this.#hose.visible = at !== null;
    this.#nozzle.visible = at !== null;
    this.#drops.visible = at !== null && at.flow > 0;
    this.#splash.update(dtS, camera);
    if (!at) {
      this.#held = 0;
      return;
    }
    const { pickS, tiltDeg, curl } = this.#rest;
    if (at.grip) this.#grip.copy(at.grip);
    this.#held = Math.min(1, Math.max(0, this.#held + ((at.grip ? 1 : -1) * dtS) / pickS));
    const held = this.#held * this.#held * (3 - 2 * this.#held);
    // Lying on the grass: on its collar, tipped up a little, pointing where its water goes.
    const along = at.rest.sprays.clone().sub(at.rest.at).setY(0).normalize();
    const tilt = THREE.MathUtils.degToRad(tiltDeg);
    const lying = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      along.clone().multiplyScalar(Math.cos(tilt)).setY(Math.sin(tilt)),
    );
    const inHand = new THREE.Vector3();
    const turned = new THREE.Quaternion();
    this.#grip.decompose(inHand, turned, new THREE.Vector3());
    this.#nozzle.position.lerpVectors(at.rest.at.clone().setY(collarR), inHand, held);
    this.#nozzle.quaternion.slerpQuaternions(lying, turned, held);
    this.#nozzle.updateMatrixWorld();
    const join = this.#nozzle.position;
    const tip = this.#nozzle.localToWorld(new THREE.Vector3(0, this.#tipY, 0));
    // The hose: from its end on the grass to the nozzle, in one gentle droop; lying on the grass,
    // bowed toward her, as a dropped hose lies.
    this.group.updateMatrixWorld();
    const end = this.group.localToWorld(this.#shape.hoseEnd.clone());
    const sag = end.clone().lerp(join, 0.5);
    sag.y = Math.max(end.y, sag.y - this.#config.droop);
    const across = new THREE.Vector3(join.z - end.z, 0, end.x - join.x).normalize();
    if (across.dot(camera.position.clone().sub(sag)) < 0) across.negate();
    sag.addScaledVector(across, curl * (1 - held));
    const hose = new THREE.QuadraticBezierCurve3(end, sag, join);
    for (let i = 0; i < hosePuffs; i++) {
      this.#dummy.position.copy(hose.getPoint(i / (hosePuffs - 1)));
      this.#dummy.updateMatrix();
      this.#hose.setMatrixAt(i, this.#dummy.matrix);
    }
    this.#hose.instanceMatrix.needsUpdate = true;
    // Where it lands: on the grass ahead of it (a trickle nearer, all the way open at `sprays`), or
    // where she aims, eased between as she picks it up or puts it down.
    const onGrass = at.rest.at
      .clone()
      .lerp(at.rest.sprays, 0.35 + 0.65 * at.flow)
      .setY(0);
    this.#lands.lerpVectors(onGrass, at.aim, held);
    if (at.flow <= 0) return;
    // The water: drops flowing along an arc from the nozzle's tip, up a little and down to where it
    // lands; a trickle that barely arcs when it's only a little open, a big, fast arc all the way.
    const { arc, speed, drops, splashS } = this.#config;
    const top = tip.clone().lerp(this.#lands, 0.5);
    top.y = Math.max(tip.y, this.#lands.y) + arc * (0.2 + 0.8 * at.flow);
    const stream = new THREE.QuadraticBezierCurve3(tip, top, this.#lands);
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
      this.#splash.burst(this.#lands);
    }
  }
}
