import * as THREE from 'three';
import { dugShare, growth } from '../core/farm';
import type { PlotState } from '../core/orchard';
import { Rng } from '../core/rng';
import type { Point } from '../core/walk';
import type { GameData } from '../data';
import { Clods } from './clods';
import { RimGlow } from './glow';
import type { Materials } from './materials';
import { SoilPatch, type HeapSpot } from '@qcfailed/kit/dig/soil';
import { dropTexture } from './thought';

/** A plot as the view shows it: what the rules say about it now. */
export interface PlotLook {
  plot: PlotState;
  /** The seed she has to plant (a name in the apples), if any: a bare plot shows its picture. */
  seed: string | null;
  /** Whether she's at it, planting it (its seed picture is in her basket, not over it). */
  here: boolean;
}

/** A plot material's program key: one program for every plot's soil and clods (see Materials). */
const plain = (): void => undefined;

/**
 * One of the orchard's seed plots as she plants it (see core/farm and kit/dig), in its own frame
 * (x across, y up, z toward the path). Its soil is one bent grid over the bed (see SoilPatch,
 * ported from Empty Your Warchest): the hole she digs bent down into it, darker the deeper, the
 * dirt she digs out in heaps all round its rim, growing as she digs, clods flying off her blade onto
 * them; the seed in the hole; the heaps pushed back in, clods tumbling ahead of her hand, then a
 * mound that darkens as it's watered, with a water drop over it while it's thirsty and a green
 * glow while the hose waters it; then a sprout and a sapling (the tree after them is a TreeView,
 * sized by what `show` says). The soil catches up with the rules smoothly (eased), so a stroke
 * digs a little at a time, never in jumps. A bare plot shows a picture of a seed over it while she
 * has one to plant. An unseen pad over it all is what a tap on it hits.
 */
export class PlotView {
  readonly group = new THREE.Group();
  readonly #config: GameData['scene']['plot'];
  readonly #data: GameData;
  readonly #materials: Materials;
  readonly #soil: SoilPatch;
  readonly #soilMaterial: THREE.MeshToonMaterial;
  readonly #clods: Clods;
  readonly #seed: THREE.Mesh;
  /** The watered soil's tint (its wet colour over its dry one), from white (dry). */
  readonly #wet: THREE.Color;
  readonly #white = new THREE.Color(0xffffff);
  readonly #sprout = new THREE.Group();
  readonly #sapling = new THREE.Group();
  readonly #drop: THREE.Sprite;
  readonly #marker: THREE.Sprite;
  #markerSeed: string | null = null;
  readonly #glow: RimGlow;
  #timeS = 0;
  /** The soil as drawn: eased toward what the rules say (null till it's first shown). */
  #drawn: { dug: number; open: number; rise: number; heaps: Float32Array } | null = null;
  /** What the rules said last frame: how dug, and the dirt left round the rim (for the clods). */
  #dug = 0;
  #left = 0;
  /** Dug and pushed since the last clods flew (shares of the hole, and heaps). */
  #dugSince = 0;
  #pushedSince = 0;
  /** Where her shovel's blade or her hand is working, from the plot's middle (m), if it is. */
  #tool: HeapSpot | null = null;
  readonly #toolAt: HeapSpot = { x: 0, z: 0 };
  readonly #spot: HeapSpot = { x: 0, z: 0 };
  readonly #random: () => number;
  /** How many times clods have flown, all told (for the tests). */
  #throws = 0;
  /** What a tap on the plot hits: an unseen pad over the whole of it. */
  readonly pad: THREE.Mesh;

  constructor(data: GameData, materials: Materials, at: Point, index: number) {
    this.#config = data.scene.plot;
    this.#data = data;
    this.#materials = materials;
    const { seed, sprout, sapling, soil, hole, heaps, mound, clods } = this.#config;
    this.group.position.set(at[0], 0, at[1]);
    const rng = new Rng(`plot:${String(index)}`);
    this.#random = () => rng.next();
    const { size, furrows } = data.ranch.plots;
    const colour = (key: string): number => materials.colour(key);
    // The soil's own shading added to the plush one (see SoilPatch.shade), once it's made.
    let patch: SoilPatch | undefined;
    this.#soilMaterial = materials.custom(0xffffff, (shader) => {
      patch?.shade(shader);
    });
    this.#soil = patch = new SoilPatch(
      {
        size,
        segments: soil.segments,
        top: soil.top,
        tilth: soil.tilth,
        lumps: soil.lumps,
        ridges: { count: furrows, height: soil.ridges },
        dark: soil.dark,
        hole,
        heaps,
        mound,
        colours: {
          dry: colour(soil.colours.dry),
          ridge: colour(soil.colours.ridge),
          dug: colour(soil.colours.dug),
        },
      },
      this.#soilMaterial,
      this.#random,
    );
    this.#soil.mesh.raycast = () => undefined;
    const dry = new THREE.Color(colour(soil.colours.dry));
    const wet = new THREE.Color(colour(soil.colours.wet));
    this.#wet = new THREE.Color(wet.r / dry.r, wet.g / dry.g, wet.b / dry.b);
    this.#clods = new Clods(
      {
        most: clods.most,
        size: clods.size,
        lift: clods.lift,
        flightS: clods.flightS,
        restS: clods.restS,
        colours: { dark: colour(soil.colours.wet), light: colour(soil.colours.dug) },
      },
      materials.custom(0xffffff, plain),
      this.#random,
    );
    const top = soil.top;

    this.#seed = new THREE.Mesh(
      new THREE.SphereGeometry(seed.size / 2, 14, 10),
      new THREE.MeshToonMaterial({ color: 0xffffff }),
    );
    this.#seed.scale.set(0.75, 0.6, 1);
    this.#seed.raycast = () => undefined;

    // A sprout: a little stem with two round leaves either side of its tip.
    const leaf = materials.get(sprout.colour);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.012, sprout.height, 8).translate(0, sprout.height / 2, 0),
      leaf,
    );
    this.#sprout.add(stem);
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.SphereGeometry(sprout.leaf / 2, 12, 8), leaf);
      blade.scale.set(1, 0.35, 0.6);
      blade.position.set((side * sprout.leaf) / 2, sprout.height, 0);
      blade.rotation.z = side * 0.4;
      this.#sprout.add(blade);
    }
    this.#sprout.position.y = top + mound.height * 0.85;
    // A sapling: a thin trunk and one leafy puff.
    const bark = materials.get(data.ranch.spots.tree.colours['bark'] ?? 'bark');
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.03, sapling.height, 8).translate(
        0,
        sapling.height / 2,
        0,
      ),
      bark,
    );
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(sapling.puff / 2, 16, 12),
      materials.get(data.ranch.spots.tree.colours['leaf'] ?? 'leaf'),
    );
    puff.position.y = sapling.height;
    this.#sapling.add(trunk, puff);
    this.#sapling.position.y = top + mound.height * 0.85;

    // A water drop over it while it's planted and thirsty, as over the red tree.
    const { thirsty } = data.scene.tree;
    this.#drop = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: dropTexture(materials.colour(thirsty.colour)),
        transparent: true,
        depthWrite: false,
      }),
    );
    this.#drop.scale.setScalar(thirsty.size);
    this.#drop.renderOrder = 1;
    // Over a bare plot, a picture of the seed she has to plant there (drawn once she has one).
    this.#marker = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, depthWrite: false }),
    );
    this.#marker.scale.setScalar(this.#config.marker.size);
    this.#marker.renderOrder = 1;

    this.#glow = new RimGlow(
      data.scene.glow,
      { radius: data.planting.roots, top: top + 0.01 },
      materials,
    );

    for (const mesh of [this.#seed]) mesh.visible = false;
    this.#sprout.visible = false;
    this.#sapling.visible = false;
    this.#drop.visible = false;
    this.#marker.visible = false;
    // The whole square is the target, and its wooden edge and a little past it (Brandon, Dec 9: a
    // small target in the middle confuses a child, and the far plot was hard to hit); and the
    // seed picture over it too, wherever it floats.
    const [w, d] = size;
    const reach = this.#config.pad;
    this.pad = new THREE.Mesh(
      new THREE.BoxGeometry(w + reach * 2, 0.3, d + reach * 2).translate(0, 0.15, 0),
    );
    this.pad.visible = false;
    this.pad.userData['plot'] = index;
    this.#marker.userData['plot'] = index;
    this.group.add(
      this.pad,
      this.#soil.mesh,
      this.#clods.mesh,
      this.#seed,
      this.#sprout,
      this.#sapling,
      this.#drop,
      this.#marker,
      this.#glow.group,
    );
  }

  /**
   * Where her shovel's blade or her hand is working the plot (m from its middle), or null when
   * neither is: clods fly from there as she digs, and tumble in from there as she pushes.
   */
  tool(at: HeapSpot | null): void {
    if (!at) this.#tool = null;
    else {
      this.#toolAt.x = at.x;
      this.#toolAt.z = at.z;
      this.#tool = this.#toolAt;
    }
  }

  /**
   * Shows the plot as the rules say, and moves its soil, clods and bobbing pictures on by `dtS`.
   * Says how big its tree is now (a share of its full size: 0 with none yet), or null once it's
   * grown.
   */
  show(look: PlotLook, dtS: number): number | null {
    this.#timeS += dtS;
    const { plot } = look;
    const rules = this.#data.planting;
    const tree = plot.stage === 'tree';
    this.#shapeSoil(plot, dtS);
    // The seed down in the hole, till the dirt's pushed back over it.
    const drawn = this.#drawn;
    this.#seed.visible = plot.stage === 'sown' && (drawn?.open ?? 0) > 0.3;
    if (plot.stage === 'sown') {
      const colour = this.#data.apples[plot.seed]?.colour;
      if (colour)
        (this.#seed.material as THREE.MeshToonMaterial).color.setHex(
          this.#materials.colour(colour),
        );
      if (this.#seed.visible) {
        this.#seed.position.y = this.#soil.heightAt(0, 0) + this.#config.seed.size * 0.2;
      }
    }
    // Watered, its soil darkens.
    const wet = plot.stage === 'planted' ? plot.water : tree ? plot.tree.water : 0;
    this.#soilMaterial.color.lerpColors(this.#white, this.#wet, wet);
    // Growing: a sprout, a sapling, then the tree's crown, growing up.
    const growing = growth(tree ? { stage: 'bare' } : plot, rules);
    const stage = growing?.stage ?? null;
    const through = growing?.through ?? 0;
    this.#sprout.visible = stage === 'sprout';
    this.#sprout.scale.setScalar(0.35 + 0.65 * through);
    this.#sapling.visible = stage === 'sapling';
    this.#sapling.scale.setScalar(0.45 + 0.55 * through);
    const from = this.#config.tree.from;
    const size = tree ? null : stage === 'tree' ? from + (1 - from) * through : 0;
    // A water drop over it while it's planted and thirsty (a grown tree has its own).
    const { thirsty } = this.#data.scene.tree;
    this.#drop.visible = plot.stage === 'planted' && plot.water < 1;
    const bob = (above: number, size: number, b: number, hz: number): number =>
      above + size / 2 + Math.sin(this.#timeS * hz * Math.PI * 2) * b;
    if (this.#drop.visible) {
      this.#drop.position.y = bob(thirsty.above + 0.1, thirsty.size, thirsty.bob, thirsty.hz);
    }
    // Bare, with a seed to plant and her not here yet: its picture over it.
    const { marker } = this.#config;
    const seed = plot.stage === 'bare' && !look.here ? look.seed : null;
    this.#marker.visible = seed !== null;
    if (seed !== null) {
      if (seed !== this.#markerSeed) this.#drawMarker(seed);
      this.#marker.position.y = bob(marker.above, marker.size, marker.bob, marker.hz);
    }
    this.#clods.update(dtS);
    return size;
  }

  /**
   * The soil as the rules say, eased there (a stroke digs it smoothly, never in jumps): the hole as
   * dug and as open as it is, the dirt round its rim, the mound once it's covered (rising over
   * `mound.riseS`). Clods fly as it's dug and pushed: off her blade onto the heaps, and in ahead of
   * her hand.
   */
  #shapeSoil(plot: PlotState, dtS: number): void {
    const rules = this.#data.planting;
    const { sectors } = rules.cover;
    const planted = plot.stage === 'planted' || plot.stage === 'grown' || plot.stage === 'tree';
    const dug = plot.stage === 'bare' ? 0 : plot.stage === 'digging' ? plot.dug : 1;
    const open = planted ? 0 : plot.stage === 'sown' ? dugShare(plot, rules) : 1;
    const heaps = plot.stage === 'sown' ? plot.heaps : null;
    const left = planted ? 0 : heaps ? total(heaps) : sectors;
    let drawn = this.#drawn;
    if (!drawn) {
      // First shown (a new game, or a save loaded): as it is, no easing in.
      drawn = { dug, open, rise: planted ? 1 : 0, heaps: new Float32Array(sectors) };
      for (let i = 0; i < sectors; i++) drawn.heaps[i] = planted ? 0 : (heaps?.[i] ?? 1);
      this.#drawn = drawn;
      this.#dug = dug;
      this.#left = left;
    }
    // Clods: off her blade onto the heaps as it's dug, and in ahead of her hand as it's pushed.
    const { clods } = this.#config;
    this.#dugSince += Math.max(0, dug - this.#dug);
    this.#pushedSince += Math.max(0, this.#left - left);
    this.#dug = dug;
    this.#left = left;
    const tool = this.#tool;
    if (tool && plot.stage === 'digging') {
      while (this.#dugSince >= clods.every) {
        this.#dugSince -= clods.every;
        this.#throwOnHeap(tool);
      }
    } else this.#dugSince = Math.min(this.#dugSince, clods.every);
    if (tool && (plot.stage === 'sown' || planted)) {
      while (this.#pushedSince >= clods.pushEvery) {
        this.#pushedSince -= clods.pushEvery;
        this.#throwIn(tool);
      }
    } else this.#pushedSince = Math.min(this.#pushedSince, clods.pushEvery);
    // Eased toward the rules (the mound rises at its own pace).
    const k = 1 - Math.exp(-this.#config.soil.ease * dtS);
    drawn.dug += (dug - drawn.dug) * k;
    drawn.open += (open - drawn.open) * k;
    const riseBy = dtS / this.#config.mound.riseS;
    drawn.rise = planted ? Math.min(1, drawn.rise + riseBy) : Math.max(0, drawn.rise - riseBy);
    for (let i = 0; i < sectors; i++) {
      const to = planted ? 0 : (heaps?.[i] ?? 1);
      const at = drawn.heaps[i] ?? 1;
      drawn.heaps[i] = at + (to - at) * k;
    }
    // Settled to a hair: exactly there (so the soil stops redrawing).
    if (Math.abs(drawn.dug - dug) < 1e-3) drawn.dug = dug;
    if (Math.abs(drawn.open - open) < 1e-3) drawn.open = open;
    for (let i = 0; i < sectors; i++) {
      const to = planted ? 0 : (heaps?.[i] ?? 1);
      if (Math.abs((drawn.heaps[i] ?? 0) - to) < 1e-3) drawn.heaps[i] = to;
    }
    this.#soil.update(drawn);
  }

  /** A few clods off her blade (at `from`), up and over onto a heap round the rim. */
  #throwOnHeap(from: HeapSpot): void {
    const { clods } = this.#config;
    const soil = this.#soil;
    const sectors = this.#data.planting.cover.sectors;
    const heap = Math.floor(this.#random() * sectors) % sectors;
    const to = soil.heapSpot(heap, this.#spot);
    const fy = soil.heightAt(from.x, from.z) + 0.02;
    const ty = soil.heightAt(to.x, to.z);
    const spread = Math.max(soil.holeRadius * this.#config.heaps.width * 0.6, 0.03);
    this.#clods.throw(from.x, fy, from.z, to.x, ty, to.z, clods.count, spread);
    this.#throws += 1;
  }

  /** A couple of clods tumbling in ahead of her hand (at `from`), toward the hole's middle. */
  #throwIn(from: HeapSpot): void {
    const { clods } = this.#config;
    const soil = this.#soil;
    const r = Math.hypot(from.x, from.z);
    // Ahead of her hand, a hand's width on toward the middle.
    const ahead = r > 1e-3 ? Math.max(0, r - 0.08) / r : 0;
    const fx = from.x * ahead;
    const fz = from.z * ahead;
    const fy = soil.heightAt(fx, fz) + 0.03;
    const ty = soil.heightAt(fx * 0.25, fz * 0.25);
    this.#clods.throw(fx, fy, fz, fx * 0.25, ty, fz * 0.25, clods.pushCount, 0.04);
    this.#throws += 1;
  }

  /** The soil's top at (x, z) from the plot's middle (m above the grass). */
  soilAt(x: number, z: number): number {
    return this.#soil.heightAt(x, z);
  }

  /** Where heap `index` round the hole is now (m from the plot's middle), into `target`. */
  heapSpot(index: number, target: HeapSpot): HeapSpot {
    return this.#soil.heapSpot(index, target);
  }

  /** What a tap on it hits: its pad, and its seed picture while that's showing. */
  get targets(): THREE.Object3D[] {
    return this.#marker.visible ? [this.pad, this.#marker] : [this.pad];
  }

  /** Whether its seed picture is showing (for the tests). */
  get marked(): boolean {
    return this.#marker.visible;
  }

  /** The soil glows green while the hose waters it (or, at `strength`, while a guide cues it). */
  glow(on: boolean, dtS: number, strength = 1): void {
    this.#glow.show(on, dtS, strength);
  }

  get glowing(): boolean {
    return this.#glow.group.visible;
  }

  /** Where the hole is (its bottom's middle), in the world. */
  holeAt(target: THREE.Vector3): THREE.Vector3 {
    this.group.updateMatrixWorld();
    return this.group.localToWorld(target.set(0, this.#soil.heightAt(0, 0), 0));
  }

  /** How many clods are out now (for the tests: soil's flying). */
  get flying(): number {
    return this.#clods.flying;
  }

  /** How many times clods have flown, all told (for the tests). */
  get throws(): number {
    return this.#throws;
  }

  /** The seed picture: a seed in its apple's colour on a soft white round, to read from afar. */
  #drawMarker(seed: string): void {
    this.#markerSeed = seed;
    const key = this.#data.apples[seed]?.colour;
    const colour = new THREE.Color(key ? this.#materials.colour(key) : 0xffffff);
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const draw = canvas.getContext('2d');
    if (draw) {
      draw.beginPath();
      draw.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
      draw.fillStyle = 'rgba(255, 255, 255, 0.92)';
      draw.fill();
      draw.lineWidth = size * 0.03;
      draw.strokeStyle = 'rgba(0, 0, 0, 0.12)';
      draw.stroke();
      // A little mound of soil along the bottom (so it reads as a seed to plant, not a water drop).
      const soil = new THREE.Color(this.#materials.colour('soil'));
      draw.beginPath();
      draw.ellipse(size / 2, size * 0.76, size * 0.3, size * 0.11, 0, Math.PI, Math.PI * 2);
      draw.closePath();
      draw.fillStyle = `#${soil.getHexString()}`;
      draw.fill();
      // An apple pip on it, its point up: round at the bottom, narrowing to its tip.
      const cx = size / 2;
      const cy = size * 0.55;
      const r = size * 0.17;
      draw.beginPath();
      draw.moveTo(cx, size * 0.2);
      draw.bezierCurveTo(cx + r * 0.9, size * 0.32, cx + r, cy - r * 0.3, cx + r, cy);
      draw.arc(cx, cy, r, 0, Math.PI);
      draw.bezierCurveTo(cx - r, cy - r * 0.3, cx - r * 0.9, size * 0.32, cx, size * 0.2);
      draw.closePath();
      draw.fillStyle = `#${colour.getHexString()}`;
      draw.fill();
      draw.lineWidth = size * 0.035;
      draw.strokeStyle = `#${colour.clone().multiplyScalar(0.6).getHexString()}`;
      draw.stroke();
      draw.beginPath();
      draw.ellipse(cx - r * 0.38, cy - r * 0.25, r * 0.16, r * 0.32, -0.35, 0, Math.PI * 2);
      draw.fillStyle = 'rgba(255, 255, 255, 0.8)';
      draw.fill();
    }
    const material = this.#marker.material;
    material.map?.dispose();
    material.map = new THREE.CanvasTexture(canvas);
    material.map.colorSpace = THREE.SRGBColorSpace;
    material.needsUpdate = true;
  }
}

/** All the dirt left round a hole (in heaps): added up without making anything (every frame). */
export function total(heaps: readonly number[]): number {
  let sum = 0;
  for (const heap of heaps) sum += heap;
  return sum;
}
