import { crateRoom } from '../core/crates';
import { crateParts, crateSpots, cratesTop } from './crates';
import * as THREE from 'three';
import {
  cropStage,
  cropThirsty,
  cropTimer,
  cropWater,
  hasCropSeeds,
  spotIn,
  spotNear,
  type BedState,
  type CropState,
} from '../core/greenhouse';
import { defaultSettings, landingPx, type AimTool, type Settings } from '../core/settings';
import type { GameState } from '../core/state';
import type { Crop, GameData } from '../data';
import { box } from './buildings';
import { cropDrawing, pickedModel, type CropDrawing, type CropMount } from './crop';
import { berryMiddle } from './strawberry';
import { RimGlow } from './glow';
import { addJar, jarPockets } from './jar';
import { steppingStones } from './scenery';
import type { Materials } from './materials';
import { Parts } from './parts';
import { Pops } from './pops';
import { dropTexture, treatTexture } from './thought';

/**
 * What the greenhouse hands back to the rules: a seed planted, a crop watered, one picked (a carrot
 * tugged up, a strawberry tapped off its bush).
 */
export interface GreenhouseInput {
  plant: (bed: number, spot: number) => void;
  water: (bed: number, spot: number) => void;
  harvest: (bed: number, spot: number) => void;
}

/** The camera and the canvas's place on the page, to turn a finger into the room and back. */
export interface Screen {
  camera: THREE.PerspectiveCamera;
  rect: DOMRect;
}

/** What her finger's holding: a seed from a basket (of its crop), the can, or a carrot by its leaves. */
type Holding =
  | { kind: 'seed'; crop: string; x: number; y: number }
  | { kind: 'can'; x: number; y: number }
  | { kind: 'tug'; bed: number; spot: number; fromY: number; pull: number };

/**
 * One spot in a bed as drawn: its soil, a mound, its crop's stages (`drawing`: a carrot's sprout,
 * leaves and root; a strawberry's sprout, bush, flowers and berries), its drop.
 */
interface SpotView {
  bed: number;
  spot: number;
  crop: Crop;
  at: THREE.Vector3;
  soil: THREE.MeshToonMaterial;
  mound: THREE.Mesh;
  drawing: CropDrawing;
  /** How tall each stage's drawing stands (m), for the water drop over it. */
  heights: Map<string, number>;
  drop: THREE.Sprite;
  /** The stage drawn last, and how long since it came (its pop). */
  stage: string | null;
  popS: number;
  /** The fruit picked off it so far, by index (the view's record of which: the rules count them). */
  gone: number[];
  /** A carrot's lift as drawn (eased back down when she lets go too soon). */
  lift: number;
  /** How wet its soil looks (eased toward the crop's water). */
  wet: number;
  /** Its glow: a cue (see `greenhouse.cues`). */
  glow: RimGlow;
  /** Its countdown ring, emptying to its next job (see `greenhouse.timer`). */
  timer: THREE.Mesh;
}

/** A seed basket on the bench (one a bed), its origin at its foot: swelling as a cue, its glow. */
interface SeedBasket {
  bed: number;
  crop: string;
  group: THREE.Group;
  glow: RimGlow;
  /** The top of its heap of seeds, where her finger takes one (room frame). */
  top: THREE.Vector3;
}

/**
 * Something just picked, on its way to her crates: a strawberry pops (swells, `popS`) where it was,
 * then it arcs over (`flyS`); a carrot arcs over from where it came out.
 */
interface Flyer {
  crop: string;
  group: THREE.Group;
  from: THREE.Vector3;
  /** Where in its crop's crate it lands (the place, and where that is). */
  place: number;
  to: THREE.Vector3;
  s: number;
  popS: number;
  flyS: number;
  busy: boolean;
}

/** A soft pop: up from nothing, a little past full size, and back. */
function popIn(t: number): number {
  if (t >= 1) return 1;
  if (t <= 0) return 0;
  const u = t - 1;
  return 1 + 2.7 * u * u * u + 1.7 * u * u;
}

/**
 * The greenhouse inside (queue 34): a glass room in the plush look, built far off the ranch
 * (`greenhouse.at`). Mint glass walls and roof between white posts over a pink base, the sky and a
 * hedge outside, grass underfoot with the ranch's stepping stones, the potting bench along the back with the seed basket, three pots
 * of flowers and the watering can, the raised beds in front, and her crates on the floor.
 *
 * It draws the beds as the rules say (each spot's soil darker the wetter, a mound, a sprout, leaves,
 * a ready carrot's orange shoulders, a strawberry bush's flowers and berries, each stage popping
 * in; a water drop over a thirsty one) and handles her finger here: a seed dragged from its basket
 * to a spot in its crop's bed (it glows where it'll go), the can dragged over a bed (it tips and
 * pours, sparkles where it waters), a ready carrot tugged up by its leaves (it pops out and arcs
 * into her crates), a ripe strawberry tapped off its bush (it pops and arcs in too). Whatever's
 * next always shows, in her cues' green glow (see #drawCues). It hands what she did back as
 * `GreenhouseInput`; it never changes the state.
 */
export class GreenhouseRoom {
  readonly group = new THREE.Group();
  readonly #data: GameData;
  readonly #config: GameData['greenhouse'];
  readonly #materials: Materials;
  readonly #spots: SpotView[] = [];
  readonly #soilTop: number[];
  readonly #can = new THREE.Group();
  readonly #canHome: THREE.Vector3;
  readonly #canAt = new THREE.Vector3();
  #canTip = 0;
  /** Going back to the bench: where from, and how far (s). */
  #canBack: { from: THREE.Vector3; s: number } | null = null;
  readonly #drops: THREE.InstancedMesh;
  #dropS = 0;
  /** The can's body, swelling from its foot as a cue (the can's origin is its rose). */
  readonly #canBody = new THREE.Group();
  readonly #canGlow: RimGlow;
  readonly #seed: THREE.Mesh;
  /** The seed baskets on the bench, one a bed. */
  readonly #seedBaskets: SeedBasket[] = [];
  /** What's cued now (for the test hooks): the baskets, the can, ready crops; each spot's glow. */
  #cued: { things: string; spots: string } = { things: '', spots: '' };
  /** Each spot's countdown (for the test hooks): tenths left, 9 to 0, or "-" with none. */
  #timers = '';
  readonly #sparkles: Pops;
  #sparkleS = 0;
  /** The top of her crates' middle (to aim at them). */
  readonly #cratesTop: THREE.Vector3;
  /** What's drawn in each crop's crate: a model in each place (shown as she has them), and where. */
  readonly #inCrates = new Map<string, THREE.Group[]>();
  readonly #cratePlaces = new Map<string, THREE.Vector3[]>();
  readonly #flyers: Flyer[] = [];
  #holding: Holding | null = null;
  #pouring = false;
  #state: GameState | null = null;
  #timeS = 0;
  /** Her settings (queue 43): where the seed and the can land above her finger. */
  settings: Settings = defaultSettings();

  constructor(data: GameData, materials: Materials) {
    this.#data = data;
    const config = data.greenhouse;
    this.#config = config;
    this.#materials = materials;
    const [width, height, depth] = config.size;
    const { colours } = config;
    const back = -depth / 2;
    const front = config.front;
    const long = front - back;
    const middle = (front + back) / 2;
    const half = width / 2;
    const parts = new Parts();
    const t = 0.07;

    // Underfoot: grass as the ranch's, with the ranch path's stepping stones from the door.
    parts.add(box(width + 0.4, 0.1, long + 0.4, 0.02), config.floor.grass, [0, -0.05, middle]);
    this.group.add(steppingStones(config.floor.stones, data.ranch.paths, materials));

    // The walls: a low pink base, white posts every pane, rails along the base and the eaves; the
    // glass between (one see-through mesh, with the roof's).
    const base = config.base;
    for (const z of [back, front]) {
      parts.add(box(width, base, t * 1.4, 0.03), colours.base, [0, base / 2, z]);
    }
    for (const s of [-1, 1]) {
      parts.add(box(t * 1.4, base, long, 0.03), colours.base, [s * half, base / 2, middle]);
    }
    const posts = (length: number, from: number): number[] => {
      const panes = Math.max(1, Math.round(length / config.pane));
      return Array.from({ length: panes + 1 }, (_, i) => from + (length * i) / panes);
    };
    const backXs = posts(width, -half);
    const sideZs = posts(long, back);
    for (const x of backXs)
      parts.add(box(t, height, t, 0.02), colours.frame, [x, height / 2, back]);
    for (const z of sideZs) {
      for (const s of [-1, 1]) {
        parts.add(box(t, height, t, 0.02), colours.frame, [s * half, height / 2, z]);
      }
    }
    for (const y of [base, height]) {
      parts.add(box(width + t, t, t, 0.02), colours.frame, [0, y, back]);
      for (const s of [-1, 1]) {
        parts.add(box(t, t, long + t, 0.02), colours.frame, [s * half, y, middle]);
      }
    }
    // The roof: a ridge along the middle, rafters down each slope at every post.
    const slope = Math.atan2(config.roof, half);
    const run = Math.hypot(config.roof, half);
    parts.add(box(t, t, long + 0.1, 0.02), colours.frame, [0, height + config.roof, middle]);
    for (const z of sideZs) {
      for (const s of [-1, 1]) {
        parts.add(
          box(run + 0.08, t, t, 0.02),
          colours.frame,
          [(s * half) / 2, height + config.roof / 2, z],
          [0, 0, s * -slope],
        );
      }
    }
    const glass = new THREE.Mesh(
      this.#glass(width, height, back, front),
      new THREE.MeshBasicMaterial({
        color: materials.colour(colours.glass),
        transparent: true,
        opacity: config.glass,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    glass.renderOrder = 2;
    this.group.add(glass);
    // Outside the back wall, a hedge of soft green puffs under the sky (so the glass has something
    // behind it).
    for (let i = 0; i < 9; i++) {
      const x = -half - 0.4 + ((width + 0.8) * i) / 8;
      const r = 0.42 + (i % 3) * 0.12;
      parts.add(new THREE.SphereGeometry(r, 12, 9), colours.leaf, [x, r * 0.7, back - 0.75]);
    }

    // The potting bench along the back: a thick top on four legs and a shelf.
    const [bx, bz] = config.bench.at;
    const [bw, bh, bd] = config.bench.size;
    parts.add(box(bw, 0.07, bd, 0.025), colours.bench, [bx, bh - 0.035, bz]);
    parts.add(box(bw * 0.96, 0.04, bd * 0.8, 0.015), colours.benchDark, [bx, bh * 0.3, bz]);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        parts.add(box(0.07, bh, 0.07, 0.02), colours.bench, [
          bx + sx * (bw / 2 - 0.08),
          bh / 2,
          bz + sz * (bd / 2 - 0.06),
        ]);
      }
    }
    // Pots of flowers along it, for the look.
    const flowers = ['rainbowYellow', 'stickerPink', 'stickerLilac'];
    for (const [i, x] of config.pots.entries()) {
      const pot = new THREE.CylinderGeometry(0.09, 0.065, 0.13, 12);
      parts.add(pot, colours.pot, [x, bh + 0.065, bz]);
      parts.add(new THREE.SphereGeometry(0.1, 10, 8), colours.leaf, [x, bh + 0.19, bz]);
      const bloom = flowers[i % flowers.length] ?? colours.sparkle;
      parts.add(new THREE.SphereGeometry(0.045, 8, 6), bloom, [x + 0.03, bh + 0.27, bz + 0.03]);
    }
    // A seed basket for each bed she plants on the bench, with a picture of its crop on a stick in
    // it (none for a bed that comes planted).
    for (const [index, bed] of config.beds.entries()) {
      if (bed.seeds !== undefined) {
        this.#seedBaskets.push(this.#seedBasketFor(index, bed.crop, bed.seeds));
      }
    }

    // The beds: a wooden frame round each, soil inside (or a strawberry jar for each spot), a soil
    // patch under each spot (darker the wetter, its own material), and what grows there.
    this.#soilTop = [];
    for (const [bedIndex, bed] of config.beds.entries()) {
      const crop = data.crops[bed.crop];
      if (!crop) throw new Error(`No crop ${bed.crop}`);
      if (bed.look === 'jar') {
        const top = bed.height - config.jar.soil;
        this.#soilTop.push(top);
        for (let spot = 0; spot < bed.cols * bed.rows; spot++) {
          const p = spotIn(bedIndex, spot, data);
          if (!p) continue;
          addJar(parts, p, bed.height, config.jar, colours.soil, this.#mirrored(bedIndex, spot));
          this.#spots.push(this.#spotView(bedIndex, spot, p, top, crop));
        }
        continue;
      }
      const [cx, cz] = bed.at;
      const w = bed.cols * bed.apart;
      const d = bed.rows * bed.apart;
      const plank = 0.08;
      for (const s of [-1, 1]) {
        parts.add(box(w + plank * 2, bed.height, plank, 0.025), colours.bed, [
          cx,
          bed.height / 2,
          cz + s * (d / 2 + plank / 2),
        ]);
        parts.add(box(plank, bed.height, d, 0.025), colours.bed, [
          cx + s * (w / 2 + plank / 2),
          bed.height / 2,
          cz,
        ]);
      }
      const top = bed.height - 0.05;
      this.#soilTop.push(top);
      parts.add(box(w, top, d, 0.02), colours.soil, [cx, top / 2, cz]);
      for (let spot = 0; spot < bed.cols * bed.rows; spot++) {
        const p = spotIn(bedIndex, spot, data);
        if (p) this.#spots.push(this.#spotView(bedIndex, spot, p, top, crop));
      }
    }

    // Her crates on the floor by the beds (queue 47), one for each crop, with what she has in
    // them: a model of its crop in each place, lying (or standing) on its floor.
    const crates = config.crates;
    parts.take(crateParts(crates, colours.basket, colours.weave));
    this.#cratesTop = cratesTop(crates);
    const inCrate = config.plant.carrot * crates.item;
    for (const [column, name] of crates.kinds.entries()) {
      const crop = data.crops[name];
      if (!crop) continue;
      const places = crateSpots(column, crates, 0.03);
      const models = places.map((at, i) => {
        const model = pickedModel(crop, inCrate, materials);
        model.position.copy(at);
        if (crop.model === 'carrot') {
          // Carrots stand in it, their leafy tops up out of it (as a harvest crate's), leaning a
          // little each their own way.
          model.position.y = crates.size[1] * 0.55;
          model.rotation.set(0.18, crates.yaw + i * 1.3, 0);
        } else {
          // Strawberries lie on its floor, each turned a little its own way.
          model.rotation.set(1.35, crates.yaw + ((i % 3) - 1) * 0.25, 0.3);
        }
        model.visible = false;
        this.group.add(model);
        return model;
      });
      this.#inCrates.set(name, models);
      this.#cratePlaces.set(name, places);
    }
    // What flies to her crates as it's picked: as many at once of each crop as a quick finger can
    // pick before the first lands (a bush's berries, and one more).
    for (const [name, crop] of Object.entries(data.crops)) {
      for (let i = 0; i <= crop.picks; i++) {
        const tapped = crop.pick === 'tap';
        const group = tapped
          ? pickedModel(crop, config.plant.bush.berry / 0.62, materials)
          : pickedModel(crop, config.plant.carrot, materials, config.plant.ready * 0.7);
        group.visible = false;
        this.group.add(group);
        this.#flyers.push({
          crop: name,
          group,
          from: new THREE.Vector3(),
          place: 0,
          to: new THREE.Vector3(),
          s: 0,
          popS: tapped ? config.tap.popS : 0,
          flyS: tapped ? config.tap.flyS : config.tug.flyS,
          busy: false,
        });
      }
    }

    for (const mesh of parts.merge(materials)) this.group.add(mesh);

    // The watering can, waiting on the bench; its water drops; a seed on her finger; sparkles where
    // water lands.
    this.#canGlow = this.#buildCan();
    const rose = this.#canRose();
    this.#canHome = new THREE.Vector3(config.can.x + rose.x, bh + rose.y, bz);
    this.#canAt.copy(this.#canHome);
    this.#can.position.copy(this.#canHome);
    this.group.add(this.#can);
    const { size } = config.can;
    this.#drops = new THREE.InstancedMesh(
      new THREE.SphereGeometry(size * 0.07, 6, 5),
      materials.get(colours.water),
      config.can.drops,
    );
    this.#drops.visible = false;
    this.#drops.frustumCulled = false;
    this.group.add(this.#drops);
    this.#seed = new THREE.Mesh(
      new THREE.SphereGeometry(config.seed.size / 2, 10, 8),
      materials.get(this.#cropOf(config.beds[0]?.crop ?? '').seed),
    );
    this.#seed.scale.set(1, 0.7, 1.4);
    this.#seed.visible = false;
    this.group.add(this.#seed);
    const { sparkles } = config.plant;
    this.#sparkles = new Pops(
      {
        count: sparkles.count,
        size: sparkles.size,
        rise: 0.25,
        seconds: sparkles.s,
        colour: colours.sparkle,
        spread: 0.12,
      },
      'sparkle',
      materials,
      [colours.sparkle, colours.water],
    );
    this.group.add(this.#sparkles.group);

    this.group.position.set(...config.at);
    // Nothing in here is a target for the ranch's taps: the room finds what's under her finger.
    this.group.traverse((o) => {
      o.raycast = () => undefined;
    });
  }

  /** A crop's look, by its name (the data's checked: every bed's crop is there). */
  #cropOf(name: string): Crop {
    const crop = this.#data.crops[name];
    if (!crop) throw new Error(`No crop ${name}`);
    return crop;
  }

  /**
   * A bed's seed basket on the bench, at `x` along it: a round woven basket heaped with its crop's
   * seeds, in a group of its own (its origin at its foot) so it can swell as a cue, its glow round
   * its rim, and a picture of its crop on a stick in it, so it reads as that crop's seeds.
   */
  #seedBasketFor(bed: number, cropName: string, x: number): SeedBasket {
    const { seeds, colours, bench } = this.#config;
    const [, bz] = bench.at;
    const bh = bench.size[1];
    const materials = this.#materials;
    const crop = this.#cropOf(cropName);
    const parts = new Parts();
    parts.add(
      new THREE.CylinderGeometry(seeds.radius, seeds.radius * 0.8, seeds.height, 16),
      colours.basket,
      [0, seeds.height / 2, 0],
    );
    parts.add(
      new THREE.TorusGeometry(seeds.radius, 0.022, 6, 20),
      colours.weave,
      [0, seeds.height, 0],
      [Math.PI / 2, 0, 0],
    );
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const r = seeds.radius * 0.75 * Math.sqrt((i + 0.5) / 14);
      parts.add(
        new THREE.SphereGeometry(0.03, 6, 5),
        crop.seed,
        [Math.cos(a) * r, seeds.height + 0.01 + (i % 3) * 0.008, Math.sin(a) * r],
        [0, 0, 0],
        [1, 0.7, 1.4],
      );
    }
    const stick: [number, number, number] = [
      seeds.radius * 0.55,
      seeds.height,
      -seeds.radius * 0.3,
    ];
    parts.add(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5), colours.benchDark, [
      stick[0],
      stick[1] + 0.1,
      stick[2],
    ]);
    const group = new THREE.Group();
    for (const mesh of parts.merge(materials)) group.add(mesh);
    const packet = new THREE.Sprite(
      // (Its clear corners drawn as nothing, so the glass behind still shows through them.)
      new THREE.SpriteMaterial({
        map: treatTexture(cropName, this.#data, materials),
        alphaTest: 0.5,
      }),
    );
    packet.scale.setScalar(0.2);
    packet.position.set(stick[0], stick[1] + 0.3, stick[2]);
    group.add(packet);
    const glow = new RimGlow(
      this.#data.scene.glow,
      { radius: seeds.radius + this.#data.scene.glow.width, top: seeds.height },
      materials,
    );
    group.add(glow.group);
    group.position.set(x, bh, bz);
    this.group.add(group);
    return {
      bed,
      crop: cropName,
      group,
      glow,
      top: new THREE.Vector3(x, bh + seeds.height, bz),
    };
  }

  /** The glass: the back and side walls above the base, and both slopes of the roof. */
  #glass(width: number, height: number, back: number, front: number): THREE.BufferGeometry {
    const base = this.#config.base;
    const tall = height - base;
    const long = front - back;
    const pieces: THREE.BufferGeometry[] = [];
    const back0 = new THREE.PlaneGeometry(width, tall).translate(0, base + tall / 2, back);
    pieces.push(back0);
    for (const s of [-1, 1]) {
      const side = new THREE.PlaneGeometry(long, tall)
        .rotateY(Math.PI / 2)
        .translate((s * width) / 2, base + tall / 2, (front + back) / 2);
      pieces.push(side);
    }
    const half = width / 2;
    const slope = Math.atan2(this.#config.roof, half);
    const run = Math.hypot(this.#config.roof, half);
    for (const s of [-1, 1]) {
      const roof = new THREE.PlaneGeometry(run, long)
        .rotateX(-Math.PI / 2)
        .rotateZ(s * -slope)
        .translate((s * half) / 2, height + this.#config.roof / 2, (front + back) / 2);
      pieces.push(roof);
    }
    const shape = new THREE.Shape();
    shape.moveTo(-half, 0);
    shape.lineTo(half, 0);
    shape.lineTo(0, this.#config.roof);
    shape.closePath();
    pieces.push(new THREE.ShapeGeometry(shape).translate(0, height, back));
    const merged = new THREE.BufferGeometry();
    const positions: number[] = [];
    for (const piece of pieces) {
      const flat = piece.index ? piece.toNonIndexed() : piece;
      positions.push(...(flat.getAttribute('position').array as Float32Array));
    }
    merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return merged;
  }

  /** One spot's drawing, at its place in a bed (room frame), on soil `top` high. */
  #spotView(bed: number, spot: number, p: [number, number], top: number, crop: Crop): SpotView {
    const { plant, colours } = this.#config;
    const apart = this.#spotSize(bed);
    const at = new THREE.Vector3(p[0], top, p[1]);
    const soil = this.#materials.plain(colours.patch);
    const patch = new THREE.Mesh(new THREE.CircleGeometry(apart * 0.42, 20), soil);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(at.x, top + 0.004, at.z);
    this.group.add(patch);
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(plant.mound, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      this.#materials.get('soilDug'),
    );
    mound.scale.y = 0.55;
    mound.position.copy(at);
    const drawing = cropDrawing(crop, this.#data, this.#materials, this.#mountOf(bed, spot, top));
    const heights = new Map<string, number>();
    for (const [id, stage] of drawing.stages) {
      stage.position.copy(at);
      stage.visible = false;
      this.group.add(stage);
      const box = new THREE.Box3().setFromObject(stage);
      heights.set(id, Math.max(plant.mound, box.max.y - at.y));
    }
    heights.set('seed', plant.mound);
    const drop = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: dropTexture(this.#materials.colour(colours.water)),
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    drop.scale.setScalar(plant.drop.size);
    drop.renderOrder = 3;
    // In a jar its glow and ring lie on the jar's lip (inside it, the lip would hide them).
    const jar = this.#config.beds[bed]?.look === 'jar' ? this.#config.jar : null;
    const rimUp = jar ? jar.soil : 0;
    const glow = new RimGlow(
      this.#data.scene.glow,
      {
        radius: jar ? jar.mouth + jar.lip : apart * this.#config.cues.ring,
        top: 0.01 + rimUp,
      },
      this.#materials,
    );
    glow.group.position.copy(at);
    this.group.add(glow.group);
    const timer = this.#timerRing(jar ? (jar.mouth + jar.lip) / this.#config.timer.radius : apart);
    timer.position.set(at.x, top + rimUp + 0.012, at.z);
    this.group.add(timer);
    for (const o of [mound, drop]) {
      o.visible = false;
      this.group.add(o);
    }
    return {
      bed,
      spot,
      crop,
      at,
      soil,
      mound,
      drawing,
      heights,
      drop,
      stage: null,
      popS: Infinity,
      gone: [],
      lift: 0,
      wet: 0,
      glow,
      timer,
    };
  }

  /**
   * Where a strawberry jar's plants grow, from a spot's middle on its soil `top` m up (its lip, and
   * each pocket: see `jarPockets`); null for a wooden bed.
   */
  #mountOf(bed: number, spot: number, top: number): CropMount | null {
    const b = this.#config.beds[bed];
    if (b?.look !== 'jar') return null;
    const { jar } = this.#config;
    const mirrored = this.#mirrored(bed, spot);
    return {
      lip: { out: jar.mouth + jar.lip, up: jar.soil },
      mirrored,
      pockets: jarPockets(b.height, jar, mirrored).map(({ at, turn }) => ({
        at: new THREE.Vector3(at[0], at[1] - top, at[2]),
        turn,
        rim: jar.pocket * 0.45,
      })),
    };
  }

  /** Whether a spot's jar is mirrored: every other row from the front (see `jar.mirrorRows`). */
  #mirrored(bed: number, spot: number): boolean {
    const b = this.#config.beds[bed];
    if (b?.look !== 'jar' || !this.#config.jar.mirrorRows) return false;
    return (b.rows - 1 - Math.floor(spot / b.cols)) % 2 === 1;
  }

  /**
   * How big a bed's spots are drawn (its patch, glow and countdown ring are shares of it): the
   * space from one to the next in a wooden bed, or a jar's mouth (its soil, inside its lip).
   */
  #spotSize(bed: number): number {
    const b = this.#config.beds[bed];
    if (!b) return 0.4;
    return b.look === 'jar' ? this.#config.jar.mouth * 2 : b.apart;
  }

  /** The drawing a spot shows at a stage: its own, or (one the model doesn't draw) the one before. */
  #stageDrawing(view: SpotView, stage: string | null): THREE.Group | null {
    if (stage === null || stage === 'seed') return null;
    const own = view.drawing.stages.get(stage);
    if (own) return own;
    const order = view.crop.stages.map((s) => s.id);
    for (let i = order.indexOf(stage) - 1; i >= 0; i--) {
      const before = view.drawing.stages.get(order[i] ?? '');
      if (before) return before;
    }
    return null;
  }

  /**
   * A spot's countdown ring: flat on the soil, a soft see-through white (never the cue green),
   * starting at the top (toward the bench) and running round clockwise as seen from above; drawn
   * from its start, its end draws back round to the top as it empties.
   */
  #timerRing(apart: number): THREE.Mesh {
    const { timer } = this.#config;
    const r = apart * timer.radius;
    // (Flat, seen from above: its angle runs anticlockwise, so mirrored to run clockwise.)
    const geometry = new THREE.RingGeometry(
      r - timer.width / 2,
      r + timer.width / 2,
      timer.segments,
      1,
      Math.PI / 2,
      Math.PI * 2,
    )
      .rotateX(-Math.PI / 2)
      .scale(-1, 1, 1);
    const ring = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color: this.#materials.colour(timer.colour),
        transparent: true,
        opacity: timer.opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    ring.visible = false;
    return ring;
  }

  /**
   * The watering can: its origin is its rose (the spout's end), its body off to its right, all in
   * `#canBody` (its origin at the body's foot, so it swells from the bench as a cue). Hands back
   * its glow, a ring on the bench round its foot.
   */
  #buildCan(): RimGlow {
    const { size } = this.#config.can;
    const { can, canDeep } = this.#config.colours;
    const m = (key: string): THREE.Material => this.#materials.get(key);
    const r = size / 2;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, size * 0.9, 18), m(can));
    body.position.set(size * 0.85, -size * 0.62, 0);
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.75, r, size * 0.12, 18),
      m(canDeep),
    );
    lid.position.set(size * 0.85, -size * 0.11, 0);
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(r * 0.75, size * 0.06, 6, 16, Math.PI),
      m(canDeep),
    );
    handle.position.set(size * 0.95, -size * 0.06, 0);
    handle.rotation.z = -0.2;
    const length = Math.hypot(size * 0.6, size * 0.55);
    const spout = new THREE.Mesh(
      new THREE.CylinderGeometry(size * 0.05, size * 0.08, length, 8),
      m(can),
    );
    spout.position.set(size * 0.3, -size * 0.28, 0);
    spout.rotation.z = Math.atan2(size * 0.6, size * 0.55);
    const rose = new THREE.Mesh(
      new THREE.CylinderGeometry(size * 0.12, size * 0.07, size * 0.1, 12),
      m(canDeep),
    );
    rose.rotation.z = Math.atan2(size * 0.6, size * 0.55);
    const foot = new THREE.Vector3(size * 0.85, -size * 1.07, 0);
    for (const part of [body, lid, handle, spout, rose]) {
      part.position.sub(foot);
      this.#canBody.add(part);
    }
    this.#canBody.position.copy(foot);
    const glow = new RimGlow(
      this.#data.scene.glow,
      { radius: r * 1.05 + this.#data.scene.glow.width, top: 0 },
      this.#materials,
    );
    glow.group.position.copy(foot);
    this.#can.add(this.#canBody, glow.group);
    return glow;
  }

  /** Where the can's rose is above its body's bottom (m: x to its left, y up). */
  #canRose(): THREE.Vector2 {
    const { size } = this.#config.can;
    return new THREE.Vector2(-size * 0.85, size * 1.07);
  }

  // —— Her finger ——

  /** A point in the room's frame as it's seen on the screen (CSS px). */
  #toScreen(p: THREE.Vector3, screen: Screen): [number, number] {
    const v = p.clone().add(this.group.position).project(screen.camera);
    const { rect } = screen;
    return [rect.left + ((v.x + 1) / 2) * rect.width, rect.top + ((1 - v.y) / 2) * rect.height];
  }

  /**
   * Where her finger points on a level `y` m up in the room (its frame), aimed `liftPx` above it
   * (where things land: settings.aim); or null if it points away.
   */
  #onLevel(
    x: number,
    y: number,
    level: number,
    liftPx: number,
    screen: Screen,
  ): THREE.Vector3 | null {
    const { rect, camera } = screen;
    const ndc = new THREE.Vector2(
      ((x - rect.left) / rect.width) * 2 - 1,
      -(((y - liftPx - rect.top) / rect.height) * 2 - 1),
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(level + this.group.position.y));
    const hit = ray.ray.intersectPlane(plane, new THREE.Vector3());
    return hit ? hit.sub(this.group.position) : null;
  }

  /**
   * Where something she carries `lift` m over the soil rides under her finger: over whichever bed
   * (of `crop`, for a seed) it's over, at that bed's soil (a jar's is higher than the wooden bed's),
   * the highest first; over none, at the first bed's.
   */
  #ride(
    x: number,
    y: number,
    lift: number,
    tool: AimTool,
    screen: Screen,
    crop?: string,
  ): THREE.Vector3 | null {
    const liftPx = this.#landingPx(tool, screen);
    const beds = this.#config.beds
      .map((bed, index) => ({ bed, top: this.#soilTop[index] ?? 0.25 }))
      .filter(({ bed }) => crop === undefined || bed.crop === crop)
      .sort((a, b) => b.top - a.top);
    for (const { bed, top } of beds) {
      const at = this.#onLevel(x, y, top + lift, liftPx, screen);
      if (at && this.#overBed(at, [bed])) return at;
    }
    return this.#onLevel(x, y, (this.#soilTop[0] ?? 0.25) + lift, liftPx, screen);
  }

  /** Where a bed's seed basket, the can (its body), her basket and each spot are on the screen. */
  seedsOnScreen(screen: Screen, bed = 0): [number, number] | null {
    const basket = this.#seedBaskets.find((b) => b.bed === bed);
    return basket?.group.visible ? this.#toScreen(basket.top, screen) : null;
  }

  canOnScreen(screen: Screen): [number, number] {
    const { size } = this.#config.can;
    return this.#toScreen(
      this.#canAt.clone().add(new THREE.Vector3(size * 0.85, -size * 0.55, 0)),
      screen,
    );
  }

  basketOnScreen(screen: Screen): [number, number] {
    return this.#toScreen(this.#cratesTop, screen);
  }

  spotOnScreen(bed: number, spot: number, screen: Screen): [number, number] | null {
    const view = this.#view(bed, spot);
    return view ? this.#toScreen(view.at, screen) : null;
  }

  /**
   * Where a spot's strawberry jar's body is on the screen: its middle just under its lip (a test
   * hook's tap on a jar, nearest the jar behind it); null for a wooden bed's spot.
   */
  jarOnScreen(bed: number, spot: number, screen: Screen): [number, number] | null {
    const view = this.#view(bed, spot);
    if (!view || this.#config.beds[bed]?.look !== 'jar') return null;
    const { jar } = this.#config;
    return this.#toScreen(view.at.clone().setY(view.at.y + jar.soil - jar.lip), screen);
  }

  #view(bed: number, spot: number): SpotView | undefined {
    return this.#spots.find((s) => s.bed === bed && s.spot === spot);
  }

  /**
   * Where to put her finger for the seed she carries (`sow`) or the can's rose (`pour`) to be over a
   * spot: the spot at the height it rides, that share of the screen below it (it rides above her
   * finger).
   */
  fingerFor(
    kind: 'sow' | 'pour',
    bed: number,
    spot: number,
    screen: Screen,
  ): [number, number] | null {
    const view = this.#view(bed, spot);
    if (!view) return null;
    const { seed, can } = this.#config;
    const ride = kind === 'sow' ? seed : can;
    const at = new THREE.Vector3(view.at.x, view.at.y + ride.lift, view.at.z);
    const [x, y] = this.#toScreen(at, screen);
    return [x, y + this.#landingPx(kind === 'sow' ? 'seed' : 'can', screen)];
  }

  /** Where a crop's leaves are on the screen (what she grabs to tug it). */
  leavesOnScreen(bed: number, spot: number, screen: Screen): [number, number] | null {
    const view = this.#view(bed, spot);
    if (!view) return null;
    const up = this.#config.plant.ready * 0.45;
    return this.#toScreen(view.at.clone().add(new THREE.Vector3(0, up, 0)), screen);
  }

  /**
   * Where a ripe berry on a bush is on the screen (its middle: what she taps), the `index`th of
   * those still on it; or null if it's not ready or has none left there.
   */
  berryOnScreen(bed: number, spot: number, index: number, screen: Screen): [number, number] | null {
    const view = this.#view(bed, spot);
    if (!view || view.crop.pick !== 'tap' || view.stage !== 'ready') return null;
    const left = view.drawing.fruit.map((_, i) => i).filter((i) => !view.gone.includes(i));
    const which = left[index];
    return which === undefined ? null : this.#toScreen(this.#fruitPoint(view, which), screen);
  }

  /**
   * The middle of a spot's `index`th fruit, in the room's frame: a berry's body, below its leafy
   * top and lolling out from the bush, as it's drawn now.
   */
  #fruitPoint(view: SpotView, index: number): THREE.Vector3 {
    const fruit = view.drawing.fruit[index];
    if (!fruit) return view.at.clone();
    if (view.crop.pick !== 'tap') return view.at.clone().add(fruit.position);
    fruit.updateWorldMatrix(true, false);
    const middle = new THREE.Vector3(0, -berryMiddle * this.#config.plant.bush.berry, 0);
    return fruit.localToWorld(middle).sub(this.group.position);
  }

  /** How far above her finger (CSS px) a tool lands: the one shared distance (settings.aim). */
  #landingPx(tool: AimTool, screen: Screen): number {
    return landingPx(tool, screen.rect.height, this.settings, this.#data);
  }

  /** Where her finger is (CSS px) while it carries a seed or the can, for the aim's ring; or null. */
  get carryingAt(): [number, number] | null {
    const holding = this.#holding;
    return holding && holding.kind !== 'tug' ? [holding.x, holding.y] : null;
  }

  /** What her finger's holding now (for the tests): a seed, the can, a carrot, or nothing. */
  get holding(): 'seed' | 'can' | 'tug' | null {
    return this.#holding?.kind ?? null;
  }

  /** Whether the can's pouring now. */
  get pouring(): boolean {
    return this.#pouring;
  }

  /** How far up she's pulled the carrot she's tugging (0 to 1), or null. */
  get pull(): number | null {
    return this.#holding?.kind === 'tug' ? this.#holding.pull : null;
  }

  /**
   * Her finger goes down: on a ripe berry (within `tap.grabPx`), it's picked; on a ready carrot's
   * leaves (within `tug.grabPx`), she takes hold of it; on the can, she picks it up; on a seed
   * basket, a seed of its crop. Whether it took anything.
   */
  press(x: number, y: number, screen: Screen, input: GreenhouseInput): boolean {
    const state = this.#state;
    if (!state) return false;
    const near = (p: [number, number] | null): number =>
      p ? Math.hypot(p[0] - x, p[1] - y) : Infinity;
    // A ripe berry under her finger, picked at once: the nearest within reach (Brandon, Dec 13:
    // "you have to tap the correct spot, but a decently oversized hit box"); on a jar, only one of
    // that jar's, never the other's (the front one where they overlap on the screen).
    let on: SpotView | null = null;
    for (const view of this.#spots) {
      if (view.crop.pick !== 'tap' || !this.#onJar(view, x, y, screen)) continue;
      if (!on || view.at.z > on.at.z) on = view;
    }
    let berry: { view: SpotView; index: number; off: number } | null = null;
    for (const view of this.#spots) {
      if (view.crop.pick !== 'tap' || view.stage !== 'ready' || (on && view !== on)) continue;
      for (const index of view.drawing.fruit.keys()) {
        if (view.gone.includes(index)) continue;
        const off = near(this.#toScreen(this.#fruitPoint(view, index), screen));
        if (off <= this.#config.tap.grabPx && (!berry || off < berry.off)) {
          berry = { view, index, off };
        }
      }
    }
    if (berry) {
      this.#tapOff(berry.view, berry.index, input);
      return true;
    }
    const reach = this.#config.tug.grabPx;
    let best: { bed: number; spot: number; off: number } | null = null;
    for (const view of this.#spots) {
      const crop = state.beds[view.bed]?.[view.spot];
      if (view.crop.pick !== 'tug' || !crop || cropStage(crop, this.#data) !== 'ready') continue;
      const off = near(this.leavesOnScreen(view.bed, view.spot, screen));
      if (off <= reach && (!best || off < best.off)) best = { bed: view.bed, spot: view.spot, off };
    }
    if (best) {
      this.#holding = { kind: 'tug', bed: best.bed, spot: best.spot, fromY: y, pull: 0 };
      return true;
    }
    // The can or a seed basket on the bench, whichever's nearest her finger.
    const canOff = near(this.canOnScreen(screen));
    let basket: { crop: string; off: number } | null = null;
    for (const seeds of this.#seedBaskets) {
      if (!seeds.group.visible) continue;
      const off = near(this.#toScreen(seeds.top, screen));
      if (off <= reach && (!basket || off < basket.off)) basket = { crop: seeds.crop, off };
    }
    if (canOff <= reach && (!basket || canOff <= basket.off)) {
      this.#holding = { kind: 'can', x, y };
      this.#canBack = null;
      return true;
    }
    if (basket) {
      this.#holding = { kind: 'seed', crop: basket.crop, x, y };
      this.#seed.material = this.#materials.get(this.#cropOf(basket.crop).seed);
      return true;
    }
    return false;
  }

  /**
   * Whether a point on the screen is on a spot's strawberry jar's body as drawn: between its lip and
   * its foot, within its belly's width of the line up its middle (a wooden bed's spots have none).
   */
  #onJar(view: SpotView, x: number, y: number, screen: Screen): boolean {
    if (this.#config.beds[view.bed]?.look !== 'jar') return false;
    const { jar } = this.#config;
    const lip = view.at.clone().setY(view.at.y + jar.soil);
    const [ax, ay] = this.#toScreen(lip, screen);
    const [bx, by] = this.#toScreen(new THREE.Vector3(view.at.x, 0, view.at.z), screen);
    const [wx] = this.#toScreen(lip.clone().setX(lip.x + jar.radius), screen);
    const dx = bx - ax;
    const dy = by - ay;
    const along = dx * dx + dy * dy;
    const t = along > 0 ? ((x - ax) * dx + (y - ay) * dy) / along : -1;
    // (Above its lip is its plants', and the jar behind's, not its body.)
    if (t < 0 || t > 1) return false;
    return Math.hypot(x - (ax + t * dx), y - (ay + t * dy)) <= Math.abs(wx - ax);
  }

  /**
   * A berry tapped off its bush: gone from the bush (the view keeps which), it pops where it hung
   * with a burst of sparkles, then arcs into her basket; it's in her basket at once (the rules).
   */
  #tapOff(view: SpotView, index: number, input: GreenhouseInput): void {
    view.gone.push(index);
    const fruit = view.drawing.fruit[index];
    // (Its flyer takes its place exactly: the berry's own origin, at its leafy top, turned as it.)
    const top = fruit ? fruit.getWorldPosition(new THREE.Vector3()).sub(this.group.position) : null;
    this.#launch(view.crop, top ?? this.#fruitPoint(view, index), fruit);
    const { tap } = this.#config;
    const middle = this.#fruitPoint(view, index).add(this.group.position);
    if (tap.burst > 0) this.#sparkles.burst(middle, tap.burst);
    input.harvest(view.bed, view.spot);
  }

  /** Sends one of a crop's flyers off from `from` (turned as `like` is, if given), if one's free. */
  #launch(crop: Crop, from: THREE.Vector3, like?: THREE.Object3D): void {
    const name = Object.entries(this.#data.crops).find(([, c]) => c === crop)?.[0];
    const flyer = this.#flyers.find((f) => f.crop === name && !f.busy);
    if (!flyer) return;
    flyer.busy = true;
    flyer.s = 0;
    flyer.from.copy(from);
    // (Into the place it'll show in, in its own crop's crate: the next, once it's counted in, after
    // any still flying there; past the last, the last.)
    const have = this.#state?.basket[flyer.crop] ?? 0;
    const flying = this.#flyers.filter((f) => f.busy && f !== flyer && f.crop === flyer.crop);
    const next = Math.max(have, ...flying.map((f) => f.place + 1));
    flyer.place = Math.min(next, crateRoom(this.#config.crates) - 1);
    const place = this.#cratePlaces.get(flyer.crop)?.[flyer.place];
    flyer.to.copy(place ?? this.#cratesTop);
    flyer.group.position.copy(from);
    if (like) flyer.group.quaternion.copy(like.quaternion);
    else flyer.group.rotation.set(0, 0, 0);
    flyer.group.scale.setScalar(1);
    flyer.group.visible = true;
  }

  /** Her finger moves (what she holds goes with it; a carrot she's tugging comes up). */
  drag(x: number, y: number, screen: Screen, input: GreenhouseInput): void {
    const holding = this.#holding;
    if (!holding) return;
    if (holding.kind !== 'tug') {
      holding.x = x;
      holding.y = y;
      return;
    }
    const { rect } = screen;
    const pull =
      (holding.fromY - y) / (this.#config.tug.pullShare * Math.min(rect.width, rect.height));
    holding.pull = Math.min(1, Math.max(0, pull));
    if (holding.pull >= 1) {
      // Out it pops, and arcs into her basket.
      const view = this.#view(holding.bed, holding.spot);
      if (view) {
        const from = view.at.clone().add(new THREE.Vector3(0, this.#config.tug.rise, 0));
        this.#launch(view.crop, from);
        view.lift = 0;
        view.gone.push(0);
      }
      input.harvest(holding.bed, holding.spot);
      this.#holding = null;
    }
  }

  /** Her finger lifts: a seed over an empty spot is planted there; the can goes back to the bench. */
  lift(screen: Screen, input: GreenhouseInput): void {
    const holding = this.#holding;
    this.#holding = null;
    this.#seed.visible = false;
    if (!holding) return;
    if (holding.kind === 'can') {
      this.#canBack = { from: this.#canAt.clone(), s: 0 };
      return;
    }
    if (holding.kind !== 'seed') return;
    const target = this.#seedTarget(holding, screen);
    if (target) input.plant(target.bed, target.spot);
  }

  /** Her finger's gone (a cancelled touch): whatever she held goes back. */
  cancel(): void {
    if (this.#holding?.kind === 'can') this.#canBack = { from: this.#canAt.clone(), s: 0 };
    this.#holding = null;
    this.#seed.visible = false;
  }

  /** The empty spot (in its crop's beds) a seed let go here would go in, if any. */
  #seedTarget(
    holding: { crop: string; x: number; y: number },
    screen: Screen,
  ): { bed: number; spot: number } | null {
    const { seed } = this.#config;
    const at = this.#ride(holding.x, holding.y, seed.lift, 'seed', screen, holding.crop);
    if (!at) return null;
    const spot = spotNear([at.x, at.z], seed.reach, this.#data, holding.crop);
    if (!spot || this.#state?.beds[spot.bed]?.[spot.spot]) return null;
    return spot;
  }

  /**
   * Draws the room as the state says and moves everything on by `dtS`: the beds, what she's
   * holding, the can pouring (watering the crop under it, through `input`), what she's picked
   * flying into her basket, and what's in it.
   */
  update(state: GameState, dtS: number, screen: Screen, input: GreenhouseInput): void {
    this.#state = state;
    this.#timeS += dtS;
    this.#drawBeds(state.beds, dtS);
    this.#drawHeld(dtS, screen, input);
    this.#drawCues(state, dtS, screen);
    this.#drawFlyers(dtS);
    this.#drawCrates(state.basket);
    this.#sparkles.update(dtS, screen.camera);
  }

  /**
   * Her crates: what she has now of each crop in its own crate, the places filled in order; what's
   * still flying there (counted in already) shows as it lands.
   */
  #drawCrates(basket: Readonly<Record<string, number>>): void {
    for (const [crop, models] of this.#inCrates) {
      const have = basket[crop] ?? 0;
      const coming = new Set(
        this.#flyers.filter((f) => f.busy && f.crop === crop).map((f) => f.place),
      );
      for (const [i, model] of models.entries()) model.visible = i < have && !coming.has(i);
    }
  }

  #drawBeds(beds: BedState[], dtS: number): void {
    const { plant, tug, cues } = this.#config;
    const dry = new THREE.Color(this.#materials.colour(this.#config.colours.patch));
    const wetColour = new THREE.Color(this.#materials.colour(this.#config.colours.soilWet));
    const tugging = this.#holding?.kind === 'tug' ? this.#holding : null;
    const free = this.#holding === null;
    const timers: string[] = [];
    let hopper = 0;
    for (const view of this.#spots) {
      const crop: CropState | null = beds[view.bed]?.[view.spot] ?? null;
      const stage = crop ? cropStage(crop, this.#data) : null;
      if (stage !== view.stage) {
        view.stage = stage;
        view.popS = 0;
        view.lift = 0;
      } else view.popS += dtS;
      // Which fruit are gone: the view's own record of what she picked, kept to the rules' count
      // (a test hook can pick without her; a new crop starts with all of it).
      const picked = stage === 'ready' && crop ? crop.picked : 0;
      if (view.gone.length > picked) view.gone = view.gone.slice(0, picked);
      for (let i = 0; view.gone.length < picked && i < view.drawing.fruit.length; i++) {
        if (!view.gone.includes(i)) view.gone.push(i);
      }
      const pop = popIn(view.popS / plant.popS);
      const wet = crop ? Math.min(1, cropWater(crop, this.#data) * 1.6) : 0;
      view.wet += (wet - view.wet) * Math.min(1, dtS * 4);
      view.soil.color.copy(dry).lerp(wetColour, view.wet);
      view.mound.visible = stage !== null && stage !== 'ready';
      if (stage === 'seed') view.mound.scale.set(pop, 0.55 * pop, pop);
      else view.mound.scale.set(1, 0.55, 1);
      const shown = this.#stageDrawing(view, stage);
      for (const group of view.drawing.stages.values()) group.visible = group === shown;
      // (A carrot pops up out of the soil as it's ready, so its group stays full size; each of a
      // jar's plants pops in where it grows, its berries with it.)
      if (shown && view.crop.pick === 'tap') {
        for (const plant of shown.children) plant.scale.setScalar(pop);
      } else if (shown) shown.scale.setScalar(stage === 'ready' ? 1 : pop);
      for (const [i, fruit] of view.drawing.fruit.entries()) {
        fruit.visible = !view.gone.includes(i);
      }
      if (stage === 'ready') {
        const hop = free ? this.#hop(hopper) : 0;
        hopper += 1;
        if (view.crop.pick === 'tug') {
          // A ready carrot: its shoulders just out of the soil, popping up; tugged, it comes up
          // after her finger, wobbling; let go too soon, it settles back. With her hands free it
          // hops now and then, one after another: tug me.
          const pulled =
            tugging && tugging.bed === view.bed && tugging.spot === view.spot ? tugging.pull : 0;
          view.lift += (pulled - view.lift) * Math.min(1, dtS * (pulled > view.lift ? 30 : 8));
          const carrot = view.drawing.fruit[0];
          const rest = view.drawing.fruitAt[0];
          if (carrot && rest) {
            carrot.position.set(rest.x, rest.y + view.lift * tug.rise + hop * cues.hop, rest.z);
            const wobble = (tug.wobbleDeg * Math.PI) / 180;
            carrot.rotation.z =
              pulled > 0
                ? Math.sin(this.#timeS * 28) * wobble * (0.4 + pulled)
                : hop * wobble * 0.5;
            carrot.scale.setScalar(pop);
          }
        } else {
          // Ripe berries bob up in turn round the bush (tap me), with her hands free.
          for (const [i, fruit] of view.drawing.fruit.entries()) {
            const rest = view.drawing.fruitAt[i];
            const bob = free ? this.#hop(hopper + i) : 0;
            if (rest) fruit.position.set(rest.x, rest.y + bob * cues.hop, rest.z);
          }
          hopper += view.drawing.fruit.length;
        }
      }
      // Its countdown: the ring empties as the wait to its next job runs out (none for an empty
      // spot, a thirsty one or a ready one: their green cue shows instead).
      const left = crop ? cropTimer(crop, this.#data) : null;
      const steps = left === null ? 0 : Math.ceil(left * this.#config.timer.segments);
      view.timer.visible = steps > 0;
      view.timer.geometry.setDrawRange(0, steps * 6);
      timers.push(left === null ? '-' : String(Math.min(9, Math.floor(left * 10))));
      // The water drop over a thirsty one, bobbing.
      view.drop.visible = crop !== null && cropThirsty(crop, this.#data);
      if (view.drop.visible) {
        const { above, bob } = plant.drop;
        const tall = view.heights.get(stage ?? 'seed') ?? plant.mound;
        view.drop.position.set(
          view.at.x,
          view.at.y + tall + above + Math.sin(this.#timeS * 3) * bob,
          view.at.z,
        );
      }
    }
    this.#timers = timers.join('');
  }

  /**
   * A ready crop's hop now (0 to 1 and back), the `index`th ready thing's: one every `hopEveryS`,
   * each a little after the last, so they take turns.
   */
  #hop(index: number): number {
    const { hopS, hopEveryS } = this.#config.cues;
    const t = (this.#timeS + index * hopS * 0.6) % hopEveryS;
    return t < hopS ? Math.sin((t / hopS) * Math.PI) : 0;
  }

  /**
   * What to touch next (Brandon, Dec 12): with her hands free, a seed basket swells and glows while
   * its bed has an empty spot, the can while a crop's thirsty (the thirsty spots glowing too), and a
   * ready crop's spot glows under its hop. Carrying a seed, the empty spots of its crop's beds glow
   * faint and the one it'll go in full; carrying the can, the thirsty ones faint and the one under
   * it full.
   */
  #drawCues(state: GameState, dtS: number, screen: Screen): void {
    const { beds } = state;
    const holding = this.#holding;
    const { cues, can } = this.#config;
    const free = holding === null && this.#canBack === null;
    // Where a seed carried now would go, and the spot under the can's rose.
    const sowing = holding?.kind === 'seed' ? this.#seedTarget(holding, screen) : null;
    const under =
      holding?.kind === 'can'
        ? spotNear([this.#canAt.x, this.#canAt.z], can.reach, this.#data)
        : null;
    const emptyBeds = new Set<number>();
    let thirsty = false;
    const ready = { tug: false, tap: false };
    const spots: string[] = [];
    for (const view of this.#spots) {
      const crop = beds[view.bed]?.[view.spot] ?? null;
      const stage = crop ? cropStage(crop, this.#data) : null;
      const dry = crop !== null && cropThirsty(crop, this.#data);
      if (crop === null) emptyBeds.add(view.bed);
      thirsty ||= dry;
      if (stage === 'ready') ready[view.crop.pick] = true;
      const here = (s: { bed: number; spot: number } | null): boolean =>
        s !== null && s.bed === view.bed && s.spot === view.spot;
      const ofSeed = holding?.kind === 'seed' && this.#bedCrop(view) === holding.crop;
      let strength = 0;
      if (holding?.kind === 'seed') {
        if (ofSeed && crop === null) strength = here(sowing) ? 1 : cues.faint;
      } else if (holding?.kind === 'can' && crop !== null && stage !== 'ready') {
        if (here(under) && this.#pouring) strength = 1;
        else if (dry) strength = cues.faint;
      } else if (free && stage === 'ready') strength = 1;
      else if (free && dry) strength = cues.faint;
      // A ripe jar glows on its lip like a ready carrot's spot (Brandon, Dec 13: "I don't think
      // it's highlighting the strawberries when they are done like it does with the carrots"), its
      // berries bobbing in turn as well.
      view.glow.show(strength > 0, dtS, strength);
      // The hook reads the glow as drawn, so a cue hidden on screen can't pass as shown.
      const drawn = view.glow.group.visible ? strength : 0;
      spots.push(drawn === 0 ? '-' : drawn === 1 ? 'O' : 'o');
    }
    // The seed baskets and the can swell like the wedding's garland, glowing round their feet.
    const swell = 1 + cues.pulse * Math.max(0, Math.sin((this.#timeS * Math.PI * 2) / cues.pulseS));
    let seeds = false;
    for (const basket of this.#seedBaskets) {
      // On the bench once she's won its seeds in the sticker book (queue 41), for good.
      const won = hasCropSeeds(state, basket.crop);
      const on = won && free && emptyBeds.has(basket.bed);
      seeds ||= on;
      basket.group.scale.setScalar(on ? swell : 1);
      basket.glow.show(on, dtS);
      // A crop that stays (strawberry bushes) is planted once: with its bed full, its seeds go.
      const stays = this.#cropOf(basket.crop).regrows !== undefined;
      basket.group.visible = won && (!stays || emptyBeds.has(basket.bed));
    }
    const water = free && thirsty;
    this.#canBody.scale.setScalar(water ? swell : 1);
    this.#canGlow.show(water, dtS);
    const things = [
      seeds && 'seeds',
      water && 'can',
      free && ready.tug && 'tug',
      free && ready.tap && 'tap',
    ].filter(Boolean);
    this.#cued = { things: things.join(' '), spots: spots.join('') };
  }

  /** The crop a spot's bed grows. */
  #bedCrop(view: SpotView): string {
    return this.#config.beds[view.bed]?.crop ?? '';
  }

  /** What's cued now (for the test hooks): `things` (seeds, can, tug, tap), each spot's glow (-, o, O). */
  get cued(): { things: string; spots: string } {
    return this.#cued;
  }

  /** Each spot's countdown ring (for the test hooks): tenths of its wait left (9 to 0), or "-". */
  get timers(): string {
    return this.#timers;
  }

  #drawHeld(dtS: number, screen: Screen, input: GreenhouseInput): void {
    const holding = this.#holding;
    const { can, seed } = this.#config;
    // A seed on her finger (the spot it'll go in glows: see #drawCues).
    this.#seed.visible = holding?.kind === 'seed';
    if (holding?.kind === 'seed') {
      const at = this.#ride(holding.x, holding.y, seed.lift, 'seed', screen, holding.crop);
      if (at) this.#seed.position.copy(at);
    }
    // The can: on her finger (its rose where she points), tipping over a bed; going back; or home.
    let over = false;
    if (holding?.kind === 'can') {
      const at = this.#ride(holding.x, holding.y, can.lift, 'can', screen);
      if (at) this.#canAt.copy(at);
      over = this.#overBed(this.#canAt);
    } else if (this.#canBack) {
      const back = this.#canBack;
      back.s += dtS;
      const t = Math.min(1, back.s / can.homeS);
      const eased = t * t * (3 - 2 * t);
      this.#canAt.lerpVectors(back.from, this.#canHome, eased);
      this.#canAt.y += Math.sin(t * Math.PI) * 0.15;
      if (t >= 1) this.#canBack = null;
    }
    const tipTo = over ? (can.tipDeg * Math.PI) / 180 : 0;
    const step = ((can.tipDeg * Math.PI) / 180) * (dtS / can.tipS);
    this.#canTip += Math.max(-step, Math.min(step, tipTo - this.#canTip));
    this.#can.position.copy(this.#canAt);
    this.#can.rotation.z = this.#canTip;
    this.#pouring = over && this.#canTip >= ((can.tipDeg * Math.PI) / 180) * 0.7;
    // Pouring: drops fall from the rose to the soil, and the crop under it drinks.
    this.#drops.visible = this.#pouring;
    if (this.#pouring) {
      this.#dropS += dtS;
      const spot = spotNear([this.#canAt.x, this.#canAt.z], can.reach, this.#data);
      const soil = (spot && this.#soilTop[spot.bed]) ?? this.#soilTop[0] ?? 0.25;
      const fall = this.#canAt.y - soil;
      const matrix = new THREE.Matrix4();
      for (let i = 0; i < can.drops; i++) {
        const t = (((this.#dropS * 2.2 + i / can.drops) % 1) + 1) % 1;
        const spread = can.size * 0.25;
        const a = i * 2.4;
        matrix.makeTranslation(
          this.#canAt.x + Math.cos(a) * spread * t,
          this.#canAt.y - fall * t * t,
          this.#canAt.z + Math.sin(a) * spread * t,
        );
        this.#drops.setMatrixAt(i, matrix);
      }
      this.#drops.instanceMatrix.needsUpdate = true;
      const crop = spot ? this.#state?.beds[spot.bed]?.[spot.spot] : null;
      // The first drop on a thirsty crop waters it all the way (a burst of sparkles); pouring on
      // over a growing one keeps the sparkles coming, the reward for watering.
      if (spot && crop && cropStage(crop, this.#data) !== 'ready') {
        const thirsty = cropThirsty(crop, this.#data);
        if (thirsty) input.water(spot.bed, spot.spot);
        this.#sparkleS += dtS;
        if (thirsty || this.#sparkleS >= can.sparkleS) {
          this.#sparkleS = 0;
          const p = spotIn(spot.bed, spot.spot, this.#data);
          if (p) {
            this.#sparkles.burst(
              new THREE.Vector3(p[0], soil + 0.05, p[1]).add(this.group.position),
              thirsty ? can.burst : 1,
            );
          }
        }
      }
    }
  }

  /** Whether a point (room frame) is over a bed (with a little to spare round it). */
  #overBed(at: THREE.Vector3, beds = this.#config.beds): boolean {
    const spare = this.#config.can.reach * 0.6;
    return beds.some((bed) => {
      const w = (bed.cols * bed.apart) / 2 + spare;
      const d = (bed.rows * bed.apart) / 2 + spare;
      return Math.abs(at.x - bed.at[0]) <= w && Math.abs(at.z - bed.at[1]) <= d;
    });
  }

  /**
   * What she's picked on its way to her basket: a strawberry swells where it hung (`tap.popScale`
   * over `tap.popS`) and settles back, then each arcs up and over (`tug.arc` m at the top), turning.
   */
  #drawFlyers(dtS: number): void {
    const { tap, tug } = this.#config;
    for (const flyer of this.#flyers) {
      if (!flyer.busy) continue;
      flyer.s += dtS;
      if (flyer.s < flyer.popS) {
        const t = flyer.s / flyer.popS;
        flyer.group.scale.setScalar(1 + (tap.popScale - 1) * Math.sin(t * Math.PI));
        continue;
      }
      flyer.group.scale.setScalar(1);
      const t = Math.min(1, (flyer.s - flyer.popS) / flyer.flyS);
      flyer.group.position.lerpVectors(flyer.from, flyer.to, t);
      flyer.group.position.y += Math.sin(t * Math.PI) * tug.arc;
      flyer.group.rotation.z = t * Math.PI * 1.5;
      if (t >= 1) {
        flyer.busy = false;
        flyer.group.visible = false;
      }
    }
  }

  /** Whether anything she's picked is still on its way to her basket (for the test hooks). */
  get flying(): boolean {
    return this.#flyers.some((f) => f.busy);
  }

  /** A point in the room's frame, in the world (for the camera: x across, y up, z toward it). */
  point(x: number, y: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
    return target.set(x, y, z).add(this.group.position);
  }
}
