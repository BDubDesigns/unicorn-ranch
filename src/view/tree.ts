import * as THREE from 'three';
import type { TreeStage } from '../core/orchard';
import type { GameData } from '../data';
import { appleMiddle, appleSpots, canopyPuffs, type AppleSpot } from './canopy';
import { RimGlow } from './glow';
import type { Materials } from './materials';
import { Pops } from './pops';
import { ripeLook } from './ripen';
import { dropTexture } from './thought';

/** An apple dropping from the tree into the basket: which, from where, and how far through. */
interface Dropping {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  t: number;
}

/** The tree as the view shows it: what the rules say about it now. */
export interface TreeLook {
  /** How watered its roots are (0 to 1). */
  water: number;
  stage: TreeStage;
  /** Whether it needs watering (a water drop over it says so). */
  thirsty: boolean;
  /** How many apples are in the basket. */
  basket: number;
  /** The apple she just tapped, if she did. */
  picked: number | null;
}

/**
 * The apple tree's changing parts: the soil round its foot (darker the more it's watered, with a
 * green glow while the hose waters it), its apples (hanging on the front of its canopy, somewhere
 * new each harvest, swelling and colouring in as they grow), a water drop over it while it's
 * thirsty, and the basket at its foot, filling as she picks. A picked apple drops into the basket
 * with a bounce. In the tree's own frame (x across, y up, z out its front).
 */
export class TreeView {
  readonly group = new THREE.Group();
  readonly #config: GameData['scene']['tree'];
  readonly #canopy: GameData['ranch']['spots']['tree']['canopy'];
  readonly #soil: THREE.Mesh;
  readonly #dry: THREE.Color;
  readonly #wet: THREE.Color;
  readonly #glow: RimGlow;
  /** Where its apples hang on its canopy, and for which harvest. */
  #spots: AppleSpot[] = [];
  #harvest = -1;
  readonly #fruit: THREE.Mesh[] = [];
  /** Its apple's colour, ripe; and the one material its apples share while they grow. */
  readonly #colour: number;
  readonly #ripe: THREE.Material;
  readonly #growing: THREE.MeshToonMaterial;
  /** Apples picked since it last ripened (they're gone), and whether what's on it is ripe. */
  readonly #picked = new Set<number>();
  #apples = 0;
  #ripeNow = false;
  readonly #basketApples: THREE.Mesh[] = [];
  readonly #dropping: Dropping[] = [];
  readonly #sparkles: Pops;
  /** The water drop over it while it's thirsty, the top of its canopy, and the time (s) to bob. */
  readonly #thirsty: THREE.Sprite;
  readonly #canopyTop: number;
  #timeS = 0;

  constructor(data: GameData, materials: Materials) {
    const spot = data.ranch.spots.tree;
    const colour = (part: string): string => spot.colours[part] ?? 'trim';
    this.#config = data.scene.tree;
    this.#canopy = spot.canopy;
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

    // Its apples: hung on the canopy as each harvest comes (see #place). Growing, they share a
    // material of their own, its colour filling in as they ripen.
    const appleColour = data.apples[spot.apple]?.colour ?? 'appleRed';
    this.#colour = materials.colour(appleColour);
    this.#ripe = materials.get(appleColour);
    this.#growing = materials.custom(this.#colour, () => undefined);
    const geometry = new THREE.SphereGeometry(0.5, 14, 10);
    for (let i = 0; i < data.orchard.harvest; i++) {
      const fruit = new THREE.Mesh(geometry, this.#ripe);
      fruit.visible = false;
      fruit.userData['apple'] = i;
      this.#fruit.push(fruit);
      this.group.add(fruit);
    }

    // The water drop over its canopy while it's thirsty.
    const { thirsty } = this.#config;
    this.#thirsty = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: dropTexture(materials.colour(thirsty.colour)),
        transparent: true,
        depthWrite: false,
      }),
    );
    this.#thirsty.scale.setScalar(thirsty.size);
    this.#thirsty.renderOrder = 1;
    this.#thirsty.visible = false;
    this.group.add(this.#thirsty);
    this.#canopyTop = Math.max(...canopyPuffs(spot.canopy).map((p) => p.center.y + p.radius));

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
    return this.#ripeNow ? this.#fruit.filter((f) => f.visible) : [];
  }

  /**
   * Shows the tree as the rules say (see TreeLook). A ripe apple that's gone since last time (she
   * picked it) drops into the basket: the one she tapped, if she did.
   */
  show(look: TreeLook, dtS: number): void {
    const { water, stage, thirsty, basket } = look;
    let { picked } = look;
    this.#timeS += dtS;
    (this.#soil.material as THREE.MeshToonMaterial).color.lerpColors(this.#dry, this.#wet, water);
    // A new harvest (growing or ripe): its apples somewhere new, none picked yet.
    if (stage.kind !== 'bare' && stage.harvest !== this.#harvest) {
      this.#place(stage.harvest);
      this.#picked.clear();
    }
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
    this.#ripeNow = stage.kind === 'ripe';
    // Growing, they swell and colour in from pale; ripe, they're full size in the apple's colour.
    const growing =
      stage.kind === 'growing' ? ripeLook(this.#colour, stage.share, this.#config.ripen) : null;
    if (growing) this.#growing.color.setHex(growing.colour);
    const size = this.#config.apple * (growing?.scale ?? 1);
    for (const [i, fruit] of this.#fruit.entries()) {
      const spot = this.#spots[i];
      fruit.visible =
        spot !== undefined &&
        (stage.kind === 'growing' || (stage.kind === 'ripe' && !this.#picked.has(i)));
      if (!fruit.visible || !spot) continue;
      fruit.material = growing ? this.#growing : this.#ripe;
      fruit.scale.setScalar(size);
      // The same share of it in the leaves, however big it's grown.
      appleMiddle(spot, size, this.#config.grow.sink, fruit.position);
    }
    for (const [i, mesh] of this.#basketApples.entries())
      mesh.visible = i < basket - this.#dropping.length;
    this.#showThirsty(thirsty);
    this.#updateDrops(dtS);
  }

  /** The soil round its roots glows green while the hose waters it. */
  glow(on: boolean, dtS: number): void {
    this.#glow.show(on, dtS);
  }

  /** An apple's place on the canopy, in the world (for the tests). */
  slot(index: number, target: THREE.Vector3): THREE.Vector3 {
    this.group.updateMatrixWorld();
    const fruit = this.#fruit[index];
    return this.group.localToWorld(fruit ? target.copy(fruit.position) : target.set(0, 0, 0));
  }

  /** Sparkles move on. */
  update(dtS: number, camera: THREE.Camera): void {
    this.#sparkles.update(dtS, camera);
  }

  /** Hangs this harvest's apples on the canopy (where is seeded by the harvest, so it replays). */
  #place(harvest: number): void {
    this.#harvest = harvest;
    this.#spots = appleSpots(this.#canopy, this.#fruit.length, harvest, this.#config);
  }

  /** The water drop over its canopy while it's thirsty, bobbing gently. */
  #showThirsty(thirsty: boolean): void {
    this.#thirsty.visible = thirsty;
    if (!thirsty) return;
    const { above, bob, hz, size } = this.#config.thirsty;
    const y = this.#canopyTop + above + size / 2;
    this.#thirsty.position.set(0, y + Math.sin(this.#timeS * hz * Math.PI * 2) * bob, 0);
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
