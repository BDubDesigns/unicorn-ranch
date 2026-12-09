import * as THREE from 'three';
import { coveredShare, dugShare, growth } from '../core/farm';
import type { PlotState } from '../core/orchard';
import type { Point } from '../core/walk';
import type { GameData } from '../data';
import { RimGlow } from './glow';
import type { Materials } from './materials';
import { dropTexture } from './thought';

/** A plot as the view shows it: what the rules say about it now. */
export interface PlotLook {
  plot: PlotState;
  /** The seed she has to plant (a name in the apples), if any: a bare plot shows its picture. */
  seed: string | null;
  /** Whether she's at it, planting it (its seed picture is in her basket, not over it). */
  here: boolean;
}

/** A clod of soil flicked out of the hole: its mesh, its speed (m/s) and how long it's flown (s). */
interface Clod {
  mesh: THREE.Mesh;
  speed: THREE.Vector3;
  t: number;
}

/**
 * One of the orchard's seed plots as she plants it (see core/farm), in its own frame (x across, y
 * up, z toward the path): the hole she digs, darker the deeper, the soil she digs out heaped beside
 * it, clods flicking out with each dig; the seed in the hole; the soil pushed back into a mound
 * that darkens as it's watered, with a water drop over it while it's thirsty and a green glow while
 * the hose waters it; then a sprout and a sapling (the tree after them is a TreeView, sized by what
 * `show` says). A bare plot shows a picture of a seed over it while she has one to plant. An
 * unseen pad over it all is what a tap on it hits.
 */
export class PlotView {
  readonly group = new THREE.Group();
  readonly #config: GameData['scene']['plot'];
  readonly #data: GameData;
  readonly #materials: Materials;
  readonly #hole: THREE.Mesh;
  readonly #heap: THREE.Mesh;
  readonly #seed: THREE.Mesh;
  readonly #mound: THREE.Mesh;
  readonly #dry: THREE.Color;
  readonly #wet: THREE.Color;
  readonly #sprout = new THREE.Group();
  readonly #sapling = new THREE.Group();
  readonly #drop: THREE.Sprite;
  readonly #marker: THREE.Sprite;
  #markerSeed: string | null = null;
  readonly #glow: RimGlow;
  readonly #clods: Clod[] = [];
  readonly #clodGeometry: THREE.SphereGeometry;
  readonly #clodMaterial: THREE.Material;
  #timeS = 0;
  /** What a tap on the plot hits: an unseen pad over the whole of it. */
  readonly pad: THREE.Mesh;

  constructor(data: GameData, materials: Materials, at: Point, index: number) {
    this.#config = data.scene.plot;
    this.#data = data;
    this.#materials = materials;
    const { hole, heap, seed, mound, sprout, sapling } = this.#config;
    this.group.position.set(at[0], 0, at[1]);
    // Just above the plot's soil (3 cm thick).
    const top = 0.032;

    this.#hole = new THREE.Mesh(
      new THREE.CircleGeometry(hole.radius, 28).rotateX(-Math.PI / 2),
      materials.get(hole.colour, { rim: false }),
    );
    this.#hole.position.y = top + 0.002;
    // Half a dome of soil, squashed to its height.
    const dome = (radius: number): THREE.SphereGeometry =>
      new THREE.SphereGeometry(radius, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const soil = data.ranch.spots.tree.colours['soil'] ?? 'soil';
    this.#heap = new THREE.Mesh(dome(heap.radius), materials.get(soil));
    this.#heap.position.set(heap.at[0], top, heap.at[2]);

    this.#seed = new THREE.Mesh(
      new THREE.SphereGeometry(seed.size / 2, 14, 10),
      new THREE.MeshToonMaterial({ color: 0xffffff }),
    );
    this.#seed.scale.set(0.75, 0.6, 1);
    this.#seed.position.y = top + seed.size * 0.2;

    this.#dry = new THREE.Color(materials.colour(soil));
    this.#wet = new THREE.Color(materials.colour(data.ranch.spots.tree.colours['soilWet'] ?? soil));
    this.#mound = new THREE.Mesh(
      dome(mound.radius),
      new THREE.MeshToonMaterial({ color: this.#dry.clone() }),
    );
    this.#mound.position.y = top;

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
    this.#sprout.position.y = top;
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
    this.#sapling.position.y = top;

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
    this.#clodGeometry = new THREE.SphereGeometry(this.#config.clods.size / 2, 8, 6);
    this.#clodMaterial = materials.get(soil);

    for (const mesh of [this.#hole, this.#heap, this.#seed, this.#mound]) mesh.visible = false;
    this.#sprout.visible = false;
    this.#sapling.visible = false;
    this.#drop.visible = false;
    this.#marker.visible = false;
    const [w, d] = data.ranch.plots.size;
    this.pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d).translate(0, 0.15, 0));
    this.pad.visible = false;
    this.pad.userData['plot'] = index;
    this.group.add(
      this.pad,
      this.#hole,
      this.#heap,
      this.#seed,
      this.#mound,
      this.#sprout,
      this.#sapling,
      this.#drop,
      this.#marker,
      this.#glow.group,
    );
  }

  /**
   * Shows the plot as the rules say, and moves its clods and bobbing pictures on by `dtS`. Says how
   * big its tree is now (a share of its full size: 0 with none yet), or null once it's grown.
   */
  show(look: PlotLook, dtS: number): number | null {
    this.#timeS += dtS;
    const { plot } = look;
    const rules = this.#data.planting;
    const tree = plot.stage === 'tree';
    // The hole and its heap: as deep and as big as it's dug (filling back in as it's covered).
    const dug = tree ? 0 : dugShare(plot, rules);
    this.#hole.visible = dug > 0;
    this.#hole.scale.setScalar(Math.max(dug, 0.001));
    this.#heap.visible = dug > 0;
    const { heap } = this.#config;
    this.#heap.scale.set(dug, (dug * heap.height) / heap.radius, dug);
    // The seed in the hole, till it's under the soil pushed back over it.
    const covered = tree ? 1 : coveredShare(plot, rules);
    this.#seed.visible = plot.stage === 'sown' && covered < 0.5;
    if (plot.stage === 'sown') {
      const colour = this.#data.apples[plot.seed]?.colour;
      if (colour)
        (this.#seed.material as THREE.MeshToonMaterial).color.setHex(
          this.#materials.colour(colour),
        );
    }
    // The mound over it, darkening as it's watered.
    const { mound } = this.#config;
    const planted = plot.stage === 'planted' || plot.stage === 'grown';
    this.#mound.visible = !tree && covered > 0;
    this.#mound.scale.set(covered, (covered * mound.height) / mound.radius, covered);
    const wet = plot.stage === 'planted' ? plot.water : planted ? 1 : 0;
    (this.#mound.material as THREE.MeshToonMaterial).color.lerpColors(this.#dry, this.#wet, wet);
    // Growing: a sprout, a sapling, then the tree's crown, growing up.
    const growing = growth(plot.stage === 'tree' ? { stage: 'bare' } : plot, rules);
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
    this.#updateClods(dtS);
    return size;
  }

  /** Whether its seed picture is showing (for the tests). */
  get marked(): boolean {
    return this.#marker.visible;
  }

  /** The soil glows green while the hose waters it. */
  glow(on: boolean, dtS: number): void {
    this.#glow.show(on, dtS);
  }

  get glowing(): boolean {
    return this.#glow.group.visible;
  }

  /** Where the hole is, in the world. */
  holeAt(target: THREE.Vector3): THREE.Vector3 {
    this.group.updateMatrixWorld();
    return this.group.localToWorld(target.set(0, 0.04, 0));
  }

  /**
   * A dig (or a stroke pushing the soil back): clods of soil flick out of the hole, up and away
   * (or, `into` it, a few tumble in from the heap).
   */
  flick(into = false): void {
    const { count, speed, up } = this.#config.clods;
    const { heap } = this.#config;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.#clodGeometry, this.#clodMaterial);
      // Spread round evenly, leaning toward the heap (the way a shovel throws it).
      const angle = Math.atan2(heap.at[2], heap.at[0]) + (i / count - 0.5) * 1.6;
      const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const from = into
        ? new THREE.Vector3(heap.at[0], heap.height, heap.at[2])
        : new THREE.Vector3(0, 0.05, 0);
      mesh.position.copy(from);
      const toward = into ? out.clone().negate() : out;
      const lift = into ? up * 0.4 : up * (0.8 + (0.4 * ((i * 7) % 5)) / 5);
      this.#clods.push({
        mesh,
        speed: toward.multiplyScalar(speed * (into ? 0.6 : 1)).setY(lift),
        t: 0,
      });
      this.group.add(mesh);
    }
  }

  /** How many clods are flying now (for the tests: soil's flicking out). */
  get flying(): number {
    return this.#clods.length;
  }

  #updateClods(dtS: number): void {
    const { fall, seconds, size } = this.#config.clods;
    for (let i = this.#clods.length - 1; i >= 0; i--) {
      const clod = this.#clods[i];
      if (!clod) continue;
      clod.t += dtS;
      clod.speed.y -= fall * dtS;
      clod.mesh.position.addScaledVector(clod.speed, dtS);
      // They land on the soil and stay a moment.
      if (clod.mesh.position.y < size / 2 + 0.03) {
        clod.mesh.position.y = size / 2 + 0.03;
        clod.speed.set(0, 0, 0);
      }
      if (clod.t >= seconds) {
        clod.mesh.removeFromParent();
        this.#clods.splice(i, 1);
      }
    }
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

/**
 * Her little shovel: a rounded blade on a wooden handle with a grip, along +y from the blade's tip
 * (in its own frame), for her hand to hold at the top.
 */
export function shovel(
  config: GameData['scene']['plot']['shovel'],
  materials: Materials,
): THREE.Group {
  const group = new THREE.Group();
  const [width, length] = config.blade;
  const c = (part: string): string => config.colours[part] ?? 'wood';
  const blade = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10), materials.get(c('blade')));
  blade.scale.set(width, length, width * 0.22);
  blade.position.y = length / 2;
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, config.handle, 8).translate(0, config.handle / 2, 0),
    materials.get(c('handle')),
  );
  handle.position.y = length * 0.8;
  const grip = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.02, width * 0.6, 4, 8).rotateZ(Math.PI / 2),
    materials.get(c('grip')),
  );
  grip.position.y = length * 0.8 + config.handle;
  group.add(blade, handle, grip);
  // Not a target for taps.
  group.traverse((o) => {
    o.raycast = () => undefined;
  });
  return group;
}
