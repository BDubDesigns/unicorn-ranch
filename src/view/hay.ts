import * as THREE from 'three';
import type { GameData } from '../data';
import { mangerShape, type MangerShape } from './buildings';
import type { Materials } from './materials';
import { RimGlow } from './glow';
import { Pops } from './pops';
import { blobShadow } from './shadow';

/** A forkful falling from her fork: where it is, how fast it's falling, and where it lands. */
interface Falling {
  mesh: THREE.Mesh;
  speed: number;
  /** Where it fell from and where it lands (on the hay, or the grass), and if that's in the manger. */
  from: THREE.Vector3;
  to: THREE.Vector3;
  into: boolean;
}

/** How high the heap's lumps stand, for each `heap.lumps` (a share of its height per unit). */
const lumpDepth = 0.3;
/** How far over what it lies on a shadow is drawn (m), so it never flickers into it. */
const shadowLift = 0.008;

/**
 * The manger's moving parts and her pitchfork: the heap of hay in the manger (as high as the state
 * says, squashing and springing back as each forkful lands), the pitchfork (standing in the pile,
 * or in her hand with a forkful on its tines), forkfuls falling from it, and the straw that puffs
 * out where they land or where she scoops one. While she carries a forkful, its shadow shows where
 * it would land, and over the manger (with room in it) the rim glows green. A few draws: the heap,
 * the fork, a forkful or two, the straw, the shadow (in two halves) and the glow.
 */
export class HayView {
  readonly group = new THREE.Group();
  readonly #config: GameData['scene']['hay'];
  readonly #fork: GameData['camera']['hay']['fork'];
  readonly #shape: MangerShape;
  readonly #pile: GameData['ranch']['spots']['feed']['pile'];
  readonly #heap: THREE.Mesh;
  /** The heap's squash (a share of its height; below 0 it's squashed) and how fast that's changing. */
  #squash = 0;
  #squashV = 0;
  #level = 0;
  /** The fork: in the world, its handle along +y from her hand (0) to its tines (`fork.length`). */
  readonly forkGroup = new THREE.Group();
  readonly #load: THREE.Mesh;
  /** How far it's picked up (0 standing in the pile, 1 in her hand), and her hand's last hold. */
  #held = 0;
  readonly #inHand = new THREE.Matrix4();
  readonly #falling: Falling[] = [];
  readonly #fallingGeometry: THREE.BufferGeometry;
  readonly #hay: THREE.Material;
  readonly #puffs: Pops;
  /**
   * A carried forkful's shadow, in two halves: on the grass round the manger, and on its top (the
   * rim and the hay, in the manger's frame); and the glow round the rim while it'd go in.
   */
  readonly #shadow: THREE.Mesh;
  readonly #topShadow: THREE.Mesh;
  /** Half the shadow's size (m), round. */
  readonly #shadowHalf: number;
  readonly #glow: RimGlow;
  /** The guides' green cue round the hay pile (queue 39: "scoop some up"). */
  readonly #pileGlow: RimGlow;
  #glowing = false;

  constructor(data: GameData, materials: Materials) {
    const spot = data.ranch.spots.feed;
    const colour = (part: string): string => spot.colours[part] ?? 'trim';
    this.#config = data.scene.hay;
    this.#fork = data.camera.hay.fork;
    this.#shape = mangerShape(spot);
    this.#pile = spot.pile;
    this.group.position.set(spot.at[0], 0, spot.at[1]);
    this.group.rotation.y = spot.yaw;
    this.#hay = materials.get(colour('hay'));

    // The heap: a lumpy dome one high from the manger's floor, scaled to how full it is.
    const dome = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const lump = this.#config.heap.lumps;
    const p = dome.attributes['position'];
    if (p) {
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const z = p.getZ(i);
        const y = p.getY(i);
        // Lumps (looks only, so a fixed pattern rather than the seeded RNG), none at the rim.
        const bump = Math.sin(x * 9.1 + z * 4.3) * Math.cos(z * 7.7 - x * 2.9) * y;
        p.setY(i, y + (bump * lump) / lumpDepth);
      }
      dome.computeVertexNormals();
    }
    this.#heap = new THREE.Mesh(dome, this.#hay);
    this.#heap.position.y = this.#shape.floor;
    this.#heap.visible = false;
    this.group.add(this.#heap);

    // The pitchfork: a wooden handle, a crossbar and three long tines, brass at the joint.
    const { length } = this.#fork;
    const wood = materials.get(colour('wood'));
    const metal = materials.get('silver');
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, length * 0.72, 10).translate(0, length * 0.36, 0),
      wood,
    );
    const bar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.018, 0.16, 4, 8)
        .rotateZ(Math.PI / 2)
        .translate(0, length * 0.74, 0),
      metal,
    );
    this.forkGroup.add(handle, bar);
    for (const x of [-0.08, 0, 0.08]) {
      const tine = new THREE.Mesh(
        new THREE.CylinderGeometry(0.009, 0.004, length * 0.26, 6).translate(x, length * 0.87, 0),
        metal,
      );
      this.forkGroup.add(tine);
    }
    // The forkful on its tines.
    const { size } = this.#config.forkful;
    this.#fallingGeometry = new THREE.SphereGeometry(size / 2, 12, 8).scale(1.2, 0.7, 1);
    this.#load = new THREE.Mesh(this.#fallingGeometry, this.#hay);
    this.#load.position.set(0, length * 0.9, 0.04);
    this.#load.visible = false;
    this.forkGroup.add(this.#load);
    this.forkGroup.visible = false;

    this.#puffs = new Pops(this.#config.puffs, 'straw', materials);

    // Its shadow, the forkful's size round (what counts as over the manger: see mangerLanding), as
    // the sun straight above would cast it: the half on the grass cut away over the manger, and
    // the half on the manger's top cut away beyond it (clipping planes, in the world: no shadow
    // map). Under the manger, the grass's half would be hidden, so it reads as falling across its
    // edge.
    const shadow = (): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> => {
      const mesh = blobShadow(size, data, materials, this.#config.shadow, true);
      mesh.visible = false;
      return mesh;
    };
    const ground = shadow();
    const top = shadow();
    this.#shadowHalf = ground.geometry.parameters.width / 2;
    this.group.updateMatrixWorld();
    const [outerLength, outerWidth] = this.#shape.outer;
    const sides: [THREE.Vector3, number][] = [
      [new THREE.Vector3(1, 0, 0), outerLength / 2],
      [new THREE.Vector3(-1, 0, 0), outerLength / 2],
      [new THREE.Vector3(0, 0, 1), outerWidth / 2],
      [new THREE.Vector3(0, 0, -1), outerWidth / 2],
    ];
    // Facing out of each side (kept beyond any one of them), and in (kept inside all four).
    const out = sides.map(([normal, half]) =>
      new THREE.Plane().setFromNormalAndCoplanarPoint(
        normal.clone().transformDirection(this.group.matrixWorld),
        this.group.localToWorld(normal.clone().multiplyScalar(half)),
      ),
    );
    ground.material.clippingPlanes = out;
    ground.material.clipIntersection = true;
    top.material.clippingPlanes = out.map((plane) => plane.clone().negate());
    this.#shadow = ground;
    this.#topShadow = top;
    this.group.add(top);
    // The glow round the manger's rim, while a forkful's over it with room to go in.
    const [outer, , across] = spot.size;
    this.#glow = new RimGlow(
      data.scene.glow,
      { length: outer, width: across, top: this.#shape.rim },
      materials,
    );
    this.group.add(this.#glow.group);
    // The cue round the pile's foot: a ring of the shared glow, a little wider than the pile.
    const { pile } = data.ranch.spots.feed;
    this.#pileGlow = new RimGlow(
      data.scene.glow,
      { radius: pile.radius + 0.1, top: 0.02 },
      materials,
    );
    this.#pileGlow.group.position.set(pile.at, 0, 0);
    this.group.add(this.#pileGlow.group);
  }

  /**
   * The guides' green cue (queue 39): the manger's rim (to tap it, or to drop a forkful in) or the
   * hay pile (to scoop) glowing at `strength`, or neither (the rim's own glow as she aims is left
   * as `aim` set it). Called after `aim`, each frame.
   */
  cue(on: 'manger' | 'pile' | null, strength: number, dtS: number): void {
    if (on === 'manger') this.#glow.show(true, dtS, strength);
    else if (!this.#glowing) this.#glow.show(false, dtS);
    this.#pileGlow.show(on === 'pile', dtS, strength);
  }

  /**
   * While she carries a forkful (`over`, where it is in the world; null when she isn't carrying
   * one): its shadow, on the grass or the pile (`ground` m up) round the manger, and on the
   * manger's rim and hay over it. Where it counts as going in, the shadow on the manger's top is
   * where it'll land instead (`into`, on the hay). `glow`: the rim glows, pulsing.
   */
  aim(
    over: THREE.Vector3 | null,
    ground: number,
    into: THREE.Vector3 | null,
    glow: boolean,
    dtS: number,
  ): void {
    const half = this.#shadowHalf;
    const [outerLength, outerWidth] = this.#shape.outer;
    // Where each half would be, in the manger's frame: on the grass, unless it's all over the
    // manger; on the manger's top, if any of it is.
    const local = (p: THREE.Vector3): THREE.Vector3 => this.group.worldToLocal(p.clone());
    const under = over && local(over);
    this.#shadow.visible =
      under !== null &&
      (Math.abs(under.x) > outerLength / 2 - half || Math.abs(under.z) > outerWidth / 2 - half);
    if (over) this.#shadow.position.set(over.x, ground + shadowLift, over.z);
    const onTop = into ? local(into) : under;
    this.#topShadow.visible =
      onTop !== null &&
      Math.abs(onTop.x) < outerLength / 2 + half &&
      Math.abs(onTop.z) < outerWidth / 2 + half;
    if (onTop) this.#topShadow.position.set(onTop.x, this.#shadowTop(onTop), onTop.z);
    this.#glow.show(over !== null && glow, dtS);
    this.#glowing = over !== null && glow;
  }

  /**
   * How high the shadow on the manger's top lies, over a point in its frame: on the rim, or on the
   * hay where that stands higher, at its highest under the shadow (so none of it sinks into it).
   */
  #shadowTop(at: THREE.Vector3): number {
    const off = Math.hypot(at.x, at.z);
    const inward = off > this.#shadowHalf ? (off - this.#shadowHalf) / off : 0;
    return Math.max(this.#shape.rim, this.#hayTop(at.x * inward, at.z * inward)) + shadowLift;
  }

  /** How high the hay's top is (m) over a point in the manger's frame: the floor where there's none. */
  #hayTop(x: number, z: number): number {
    const { floor } = this.#shape;
    if (!this.#heap.visible) return floor;
    const { x: across, y: height, z: deep } = this.#heap.scale;
    const dome = 1 - (x / across) ** 2 - (z / deep) ** 2;
    if (dome <= 0) return floor;
    return floor + Math.sqrt(dome) * height * (1 + this.#config.heap.lumps / lumpDepth);
  }

  /** How high the hay's top is (m, in the world) over a point in the world, as drawn now. */
  hayTopAt(at: THREE.Vector3): number {
    const { x, z } = this.group.worldToLocal(at.clone());
    return this.#hayTop(x, z);
  }

  /** What's added to the scene: the manger's heap, the fork, and the straw. */
  get objects(): THREE.Object3D[] {
    return [this.group, this.forkGroup, this.#puffs.group, this.#shadow];
  }

  /** The manger's shape, in its own frame. */
  get shape(): MangerShape {
    return this.#shape;
  }

  /** How high the hay's top is (m, in the world) when the manger is this full (0 to 1). */
  top(level: number): number {
    const { floor, rim } = this.#shape;
    return floor + (rim - floor + this.#config.heap.over) * level;
  }

  /** Shows the heap this full (0 to 1); a forkful landing (it rose) squashes it, to spring back. */
  fill(level: number, dtS: number): void {
    if (level > this.#level + 1e-6) this.#squashV -= this.#config.bounce.kick;
    this.#level = level;
    const { stiffness, damping, spread } = this.#config.bounce;
    // A damped spring: squashed, it pushes back past level and settles.
    this.#squashV += (-stiffness * this.#squash - damping * this.#squashV) * dtS;
    this.#squash += this.#squashV * dtS;
    this.#heap.visible = level > 0.005;
    const height = this.top(level) - this.#shape.floor;
    const across = 1 - this.#squash * spread;
    this.#heap.scale.set(
      (this.#shape.length / 2) * across,
      Math.max(0.001, height * (1 + this.#squash)),
      (this.#shape.width / 2) * across,
    );
  }

  /**
   * Where her fork is: in her hand (`grip`, the fork's frame there: its handle along +y to the
   * tines) or, with none, standing in the pile; eased between over `fork.pickS`. `loaded` shows a
   * forkful on its tines.
   */
  hold(grip: THREE.Matrix4 | null, loaded: boolean, dtS: number): void {
    this.forkGroup.visible = true;
    if (grip) this.#inHand.copy(grip);
    this.#held = Math.min(1, Math.max(0, this.#held + ((grip ? 1 : -1) * dtS) / this.#fork.pickS));
    const held = this.#held * this.#held * (3 - 2 * this.#held);
    // Standing in the pile: its tines in the heap, its handle up and leaning toward her (+z).
    this.group.updateMatrixWorld();
    const { length, lean } = this.#fork;
    const tines = this.group.localToWorld(
      new THREE.Vector3(this.#pile.at, this.#pile.height * 0.55, 0),
    );
    const up = new THREE.Vector3(0, Math.cos(lean), Math.sin(lean)).applyQuaternion(
      this.group.quaternion,
    );
    // Its frame runs from her hand up to the tines, so standing in the pile it's upside down.
    const standing = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      up.clone().negate(),
    );
    const standAt = tines.clone().addScaledVector(up, length * 0.9);
    const handAt = new THREE.Vector3();
    const handTurn = new THREE.Quaternion();
    this.#inHand.decompose(handAt, handTurn, new THREE.Vector3());
    this.forkGroup.position.lerpVectors(standAt, handAt, held);
    this.forkGroup.quaternion.slerpQuaternions(standing, handTurn, held);
    this.#load.visible = loaded && held > 0.5;
  }

  /** Whether the manger's rim is glowing (a forkful over it, with room). */
  get glowing(): boolean {
    return this.#glowing;
  }

  /** Whether her fork is all the way up in her hand. */
  get inHand(): boolean {
    return this.#held >= 1;
  }

  /** Puts the fork away (she's left the manger). */
  putAway(): void {
    this.forkGroup.visible = false;
    this.#held = 0;
    this.aim(null, 0, null, false, 0);
  }

  /**
   * A forkful drops from `from` (her tines, in the world) to `to`: into the manger (`into`) onto
   * the hay, drifting in over it as it falls if she let go over the rim, or straight down onto the
   * grass. Update hands it back when it gets there.
   */
  drop(from: THREE.Vector3, to: THREE.Vector3, into: boolean): void {
    const mesh = new THREE.Mesh(this.#fallingGeometry, this.#hay);
    mesh.position.copy(from);
    this.group.parent?.add(mesh);
    this.#falling.push({ mesh, speed: 0, from: from.clone(), to: to.clone(), into });
  }

  /** Straw puffs out of the pile as she scoops a forkful (at her tines). */
  scoop(at: THREE.Vector3): void {
    this.#puffs.burst(at, 0.7, 4, 0.6);
  }

  /** Moves falling forkfuls on; returns those that landed this frame (where, and if in). */
  update(dtS: number, camera: THREE.Camera): { at: THREE.Vector3; into: boolean }[] {
    const landed: { at: THREE.Vector3; into: boolean }[] = [];
    for (let i = this.#falling.length - 1; i >= 0; i--) {
      const f = this.#falling[i];
      if (!f) continue;
      f.speed += this.#config.forkful.fall * dtS;
      const y = f.mesh.position.y - f.speed * dtS;
      if (y > f.to.y) {
        // Across as far as it's fallen, so it comes down on where it lands.
        const drop = f.from.y - f.to.y;
        const t = drop > 0 ? (f.from.y - y) / drop : 1;
        f.mesh.position.lerpVectors(f.from, f.to, t).setY(y);
        continue;
      }
      f.mesh.position.copy(f.to);
      f.mesh.removeFromParent();
      this.#falling.splice(i, 1);
      this.#puffs.burst(f.mesh.position, f.into ? 1 : 0.7);
      landed.push({ at: f.mesh.position.clone(), into: f.into });
    }
    this.#puffs.update(dtS, camera);
    return landed;
  }
}
