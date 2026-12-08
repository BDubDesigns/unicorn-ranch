import * as THREE from 'three';
import type { TreeStage } from '../core/orchard';
import type { GameData } from '../data';
import { RimGlow } from './glow';
import type { Materials } from './materials';
import { Pops } from './pops';

/** An apple dropping from the tree into the basket: which, from where, and how far through. */
interface Dropping {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  t: number;
}

/**
 * The apple tree's changing parts: the soil round its foot (darker the more it's watered, with a
 * green glow while the hose waters it), what grows on it (blossoms, then little green apples, then
 * ripe ones) and the basket at its foot, filling as she picks. A picked apple drops into the
 * basket with a bounce. In the tree's own frame (x across, y up, z out its front).
 */
export class TreeView {
  readonly group = new THREE.Group();
  readonly #config: GameData['scene']['tree'];
  readonly #soil: THREE.Mesh;
  readonly #dry: THREE.Color;
  readonly #wet: THREE.Color;
  readonly #glow: RimGlow;
  /** Where its apples grow, on the front of its canopy, and what's there now. */
  readonly #slots: THREE.Vector3[] = [];
  readonly #fruit: THREE.Mesh[] = [];
  readonly #ripe: THREE.Material;
  readonly #unripe: THREE.Material;
  readonly #blossom: THREE.Material;
  /** Slots picked since it last ripened (their apples are gone). */
  readonly #picked = new Set<number>();
  #apples = 0;
  readonly #basketApples: THREE.Mesh[] = [];
  readonly #dropping: Dropping[] = [];
  readonly #sparkles: Pops;

  constructor(data: GameData, materials: Materials) {
    const spot = data.ranch.spots.tree;
    const colour = (part: string): string => spot.colours[part] ?? 'trim';
    this.#config = data.scene.tree;
    this.group.position.set(spot.at[0], 0, spot.at[1]);
    this.group.rotation.y = spot.yaw;

    // The soil round its foot: a low round mound, its colour from dry to wet.
    this.#dry = new THREE.Color(materials.colour(colour('soil')));
    this.#wet = new THREE.Color(materials.colour(colour('soilWet')));
    this.#soil = new THREE.Mesh(
      new THREE.CylinderGeometry(spot.roots, spot.roots * 1.08, 0.05, 32).translate(0, 0.025, 0),
      new THREE.MeshToonMaterial({ color: this.#dry.clone() }),
    );
    this.group.add(this.#soil);
    this.#glow = new RimGlow(data.scene.glow, { radius: spot.roots, top: 0.05 }, materials);
    this.group.add(this.#glow.group);

    // Its apples' places: spread across the front of its canopy, a little in front of its surface.
    const apple = data.apples[spot.apple];
    this.#ripe = materials.get(apple?.colour ?? 'appleRed');
    this.#unripe = materials.get(colour('unripe'));
    this.#blossom = materials.get(colour('blossom'));
    const { canopy } = spot;
    const n = data.orchard.harvest;
    const geometry = new THREE.SphereGeometry(0.5, 14, 10);
    for (let i = 0; i < n; i++) {
      const across = n === 1 ? 0 : -this.#config.spread + (2 * this.#config.spread * i) / (n - 1);
      const up = (i % 2 === 0 ? -0.15 : 0.2) * canopy.radius;
      // Out on the leaves, not sunk in them (the crown's puffs reach past its radius).
      const out = canopy.radius * 1.08 + this.#config.apple * 0.3;
      this.#slots.push(
        new THREE.Vector3(Math.sin(across) * out, canopy.at + up, Math.cos(across) * out),
      );
      const fruit = new THREE.Mesh(geometry, this.#ripe);
      fruit.position.copy(this.#slots[i] ?? new THREE.Vector3());
      fruit.visible = false;
      fruit.userData['apple'] = i;
      this.#fruit.push(fruit);
      this.group.add(fruit);
    }

    // The basket at its foot: an open round basket, and the apples in it.
    const { at, radius, height } = this.#config.basket;
    const wood = materials.get(colour('basket'));
    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.8, height, 18, 1, true).translate(
        0,
        height / 2,
        0,
      ),
      // Its own copy of the wood, seen from inside too (the shared one stays one-sided).
      wood.clone(),
    );
    basket.material.side = THREE.DoubleSide;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.8, 18).rotateX(-Math.PI / 2),
      wood,
    );
    floor.position.y = 0.01;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.02, 6, 24).rotateX(Math.PI / 2),
      wood,
    );
    rim.position.y = height;
    const holder = new THREE.Group();
    holder.position.set(...at);
    holder.add(basket, floor, rim);
    this.group.add(holder);
    // Up to eight apples heaped in it.
    const size = this.#config.apple;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const ring = i < 5 ? radius * 0.5 : radius * 0.15;
      const mesh = new THREE.Mesh(geometry, this.#ripe);
      mesh.scale.setScalar(size);
      mesh.position.set(
        at[0] + Math.cos(angle) * ring,
        (i < 5 ? height * 0.55 : height * 0.95) + at[1],
        at[2] + Math.sin(angle) * ring,
      );
      mesh.visible = false;
      this.#basketApples.push(mesh);
      this.group.add(mesh);
    }
    this.#sparkles = new Pops({ ...data.scene.sparkles, colour: 'sparkle' }, 'sparkle', materials);
  }

  /** What's added to the scene: the tree's changing parts and the sparkles of a pick. */
  get objects(): THREE.Object3D[] {
    return [this.group, this.#sparkles.group];
  }

  /** Its apples you can tap (the ripe ones on it now). */
  get apples(): THREE.Object3D[] {
    return this.#fruit.filter((f) => f.visible && f.material === this.#ripe);
  }

  /**
   * Shows the tree as the rules say: how watered its roots are (0 to 1), what's growing on it, and
   * how many apples are in the basket. A ripe apple that's gone since last time (she picked it) drops
   * into the basket; `picked` names which one she tapped, if she did.
   */
  show(water: number, stage: TreeStage, basket: number, picked: number | null, dtS: number): void {
    (this.#soil.material as THREE.MeshToonMaterial).color.lerpColors(this.#dry, this.#wet, water);
    const ripe = stage.kind === 'ripe' ? stage.apples : 0;
    if (ripe > this.#apples && ripe === this.#fruit.length) this.#picked.clear();
    // Fewer ripe apples than showing: she picked one, the one she tapped (else any).
    while (ripe < this.#fruit.length - this.#picked.size && ripe < this.#apples) {
      const index =
        picked !== null && !this.#picked.has(picked)
          ? picked
          : this.#fruit.findIndex((_, i) => !this.#picked.has(i));
      if (index < 0) break;
      this.#picked.add(index);
      this.#drop(index);
      picked = null;
    }
    this.#apples = ripe;
    const { apple, blossom } = this.#config;
    for (const [i, fruit] of this.#fruit.entries()) {
      if (stage.kind === 'ripe') {
        fruit.visible = !this.#picked.has(i);
        fruit.material = this.#ripe;
        fruit.scale.setScalar(apple);
      } else if (stage.kind === 'growing') {
        fruit.visible = true;
        fruit.material = stage.green ? this.#unripe : this.#blossom;
        // Blossoms open, then little green apples swell toward ripe.
        const grow = stage.green
          ? 0.45 + 0.55 * stage.share
          : 0.5 + 0.5 * Math.min(1, stage.share * 3);
        fruit.scale.setScalar((stage.green ? apple : blossom) * grow);
      } else fruit.visible = false;
    }
    for (const [i, mesh] of this.#basketApples.entries())
      mesh.visible = i < basket - this.#dropping.length;
    this.#updateDrops(dtS);
  }

  /** The soil round its roots glows green while the hose waters it. */
  glow(on: boolean, dtS: number): void {
    this.#glow.show(on, dtS);
  }

  /** An apple's place on the canopy, in the world (for the tests). */
  slot(index: number, target: THREE.Vector3): THREE.Vector3 {
    this.group.updateMatrixWorld();
    return this.group.localToWorld(target.copy(this.#slots[index] ?? new THREE.Vector3()));
  }

  /** Sparkles move on. */
  update(dtS: number, camera: THREE.Camera): void {
    this.#sparkles.update(dtS, camera);
  }

  #drop(index: number): void {
    const fruit = this.#fruit[index];
    if (!fruit) return;
    const mesh = new THREE.Mesh(fruit.geometry, this.#ripe);
    mesh.scale.setScalar(this.#config.apple);
    mesh.position.copy(fruit.position);
    this.group.add(mesh);
    this.#dropping.push({ mesh, from: fruit.position.clone(), t: 0 });
    this.group.updateMatrixWorld();
    this.#sparkles.burst(this.group.localToWorld(fruit.position.clone()), 0.6, 3, 0.5);
  }

  /** Falling apples: an arc down into the basket, and a little bounce as they land. */
  #updateDrops(dtS: number): void {
    const [bx, by, bz] = this.#config.basket.at;
    const into = new THREE.Vector3(bx, by + this.#config.basket.height * 0.9, bz);
    for (let i = this.#dropping.length - 1; i >= 0; i--) {
      const d = this.#dropping[i];
      if (!d) continue;
      d.t += dtS / this.#config.dropS;
      const t = Math.min(1, d.t);
      d.mesh.position.lerpVectors(d.from, into, t);
      // Up a little, then down (an arc), and a bounce as it lands.
      d.mesh.position.y += Math.sin(t * Math.PI) * 0.15;
      if (t >= 1) {
        const bounce = Math.max(0, 1 - (d.t - 1) * 4);
        d.mesh.position.y = into.y + Math.abs(Math.sin((d.t - 1) * 14)) * 0.08 * bounce;
        if (d.t >= 1.25) {
          d.mesh.removeFromParent();
          this.#dropping.splice(i, 1);
        }
      }
    }
  }
}
