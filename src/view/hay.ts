import * as THREE from 'three';
import type { GameData } from '../data';
import { mangerShape, type MangerShape } from './buildings';
import type { Materials } from './materials';
import { Pops } from './pops';
import { blobShadow } from './shadow';

/** A forkful falling from her fork: where it is, how fast it's falling, and where it lands. */
interface Falling {
  mesh: THREE.Mesh;
  speed: number;
  /** The height it lands at (the heap's top, or the grass), and whether that's in the manger. */
  floor: number;
  into: boolean;
}

/**
 * The manger's moving parts and her pitchfork: the heap of hay in the manger (as high as the state
 * says, squashing and springing back as each forkful lands), the pitchfork (standing in the pile,
 * or in her hand with a forkful on its tines), forkfuls falling from it, and the straw that puffs
 * out where they land or where she scoops one. While she carries a forkful, its shadow shows where
 * it would land, and over the manger (with room in it) the rim glows green. A few draws: the heap, the fork, a
 * forkful or two, the straw, the shadow and the glow.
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
  /** Where a carried forkful would land, and the glow round the rim while that's in the manger. */
  readonly #shadow: THREE.Mesh;
  readonly #glow = new THREE.Group();
  #glowS = 0;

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
        p.setY(i, y + (bump * lump) / 0.3);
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

    this.#shadow = blobShadow(this.#config.forkful.size, data, materials, this.#config.shadow);
    this.#shadow.visible = false;
    // The glow: a band round the top of the manger's walls.
    const [outerLength, , outerWidth] = spot.size;
    const { width: band } = this.#config.glow;
    // Unlit and see-through, so it reads as light round the rim rather than paint on it.
    const glow = new THREE.MeshBasicMaterial({
      color: materials.colour(this.#config.glow.colour),
      transparent: true,
      opacity: this.#config.glow.opacity,
      depthWrite: false,
    });
    const top = this.#shape.rim + band / 2;
    for (const side of [-1, 1]) {
      const along = new THREE.Mesh(new THREE.BoxGeometry(outerLength + band, band, band), glow);
      along.position.set(0, top, (side * outerWidth) / 2);
      const across = new THREE.Mesh(new THREE.BoxGeometry(band, band, outerWidth + band), glow);
      across.position.set((side * outerLength) / 2, top, 0);
      this.#glow.add(along, across);
    }
    this.#glow.visible = false;
    this.group.add(this.#glow);
  }

  /**
   * While she carries a forkful: where it would land (`at`, on whatever's under it, null when
   * she isn't carrying one), and whether that's in the manger (the rim glows, pulsing).
   */
  aim(at: THREE.Vector3 | null, into: boolean, dtS: number): void {
    this.#shadow.visible = at !== null;
    if (at) this.#shadow.position.set(at.x, at.y + 0.008, at.z);
    this.#glow.visible = at !== null && into;
    this.#glowS = this.#glow.visible ? this.#glowS + dtS : 0;
    const pulse = 1 + 0.45 * Math.sin(this.#glowS * Math.PI * 2 * this.#config.glow.hz);
    // Thicker and thinner, not longer: each band's length is along x (along) or z (across).
    for (const [index, band] of this.#glow.children.entries()) {
      if (index % 2 === 0) band.scale.set(1, pulse, pulse);
      else band.scale.set(pulse, pulse, 1);
    }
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

  /** Whether her fork is all the way up in her hand. */
  get inHand(): boolean {
    return this.#held >= 1;
  }

  /** Puts the fork away (she's left the manger). */
  putAway(): void {
    this.forkGroup.visible = false;
    this.#held = 0;
    this.aim(null, false, 0);
  }

  /**
   * A forkful drops from `from` (her tines, in the world), straight down: into the manger (`into`)
   * onto the heap's top at `floor`, or onto the grass. `landed` is called when it gets there.
   */
  drop(from: THREE.Vector3, floor: number, into: boolean): void {
    const mesh = new THREE.Mesh(this.#fallingGeometry, this.#hay);
    mesh.position.copy(from);
    this.group.parent?.add(mesh);
    this.#falling.push({ mesh, speed: 0, floor, into });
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
      f.mesh.position.y -= f.speed * dtS;
      if (f.mesh.position.y > f.floor) continue;
      f.mesh.position.y = f.floor;
      f.mesh.removeFromParent();
      this.#falling.splice(i, 1);
      this.#puffs.burst(f.mesh.position, f.into ? 1 : 0.7);
      landed.push({ at: f.mesh.position.clone(), into: f.into });
    }
    this.#puffs.update(dtS, camera);
    return landed;
  }
}
