import * as THREE from 'three';
import {
  cropStage,
  cropThirsty,
  cropTimer,
  cropWater,
  spotIn,
  spotNear,
  type BedState,
  type CropState,
} from '../core/greenhouse';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { box } from './buildings';
import { carrotLeaves, carrotModel } from './carrot';
import { RimGlow } from './glow';
import { steppingStones } from './scenery';
import type { Materials } from './materials';
import { Parts } from './parts';
import { Pops } from './pops';
import { dropTexture, treatTexture } from './thought';

/** What the greenhouse hands back to the rules: a seed planted, a crop watered, a carrot tugged up. */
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

/** What her finger's holding: a seed from the basket, the can, or a carrot by its leaves. */
type Holding =
  | { kind: 'seed'; x: number; y: number }
  | { kind: 'can'; x: number; y: number }
  | { kind: 'tug'; bed: number; spot: number; fromY: number; pull: number };

/** One spot in a bed as drawn: its soil, a mound, the sprout, leaves and the carrot, its drop. */
interface SpotView {
  bed: number;
  spot: number;
  at: THREE.Vector3;
  soil: THREE.MeshToonMaterial;
  mound: THREE.Mesh;
  sprout: THREE.Group;
  leaves: THREE.Group;
  carrot: THREE.Group;
  drop: THREE.Sprite;
  /** The stage drawn last, and how long since it came (its pop). */
  stage: string | null;
  popS: number;
  /** The carrot's lift as drawn (eased back down when she lets go too soon). */
  lift: number;
  /** How wet its soil looks (eased toward the crop's water). */
  wet: number;
  /** Its glow: a cue (see `greenhouse.cues`). */
  glow: RimGlow;
  /** Its countdown ring, emptying to its next job (see `greenhouse.timer`). */
  timer: THREE.Mesh;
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
 * of flowers and the watering can, the raised beds in front, and her basket on the floor.
 *
 * It draws the beds as the rules say (each spot's soil darker the wetter, a mound, a sprout, leaves,
 * a ready carrot's orange shoulders, each stage popping in; a water drop over a thirsty one) and
 * handles her finger here: a seed dragged from the basket to a spot (it glows where it'll go),
 * the can dragged over a bed (it tips and pours, sparkles where it waters), a ready carrot tugged
 * up by its leaves (it pops out and arcs into her basket). Whatever's next always shows, in her
 * cues' green glow (see #drawCues). It hands what she did back as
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
  readonly #seedsTop: THREE.Vector3;
  /** The seed basket on the bench (its origin at its foot), swelling as a cue, and its glow. */
  readonly #seedBasket = new THREE.Group();
  readonly #seedGlow: RimGlow;
  /** What's cued now (for the test hooks): the basket, the can, ready carrots; each spot's glow. */
  #cued: { things: string; spots: string } = { things: '', spots: '' };
  /** Each spot's countdown (for the test hooks): tenths left, 9 to 0, or "-" with none. */
  #timers = '';
  readonly #sparkles: Pops;
  #sparkleS = 0;
  readonly #basketAt: THREE.Vector3;
  readonly #inBasket: THREE.Group[] = [];
  readonly #flyer: THREE.Group;
  #fly: { from: THREE.Vector3; s: number } | null = null;
  #holding: Holding | null = null;
  #pouring = false;
  #state: GameState | null = null;
  #timeS = 0;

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
    // The seed basket on the bench: a round woven basket heaped with seeds, in a group of its own
    // (its origin at its foot) so it can swell as a cue, its glow round its rim.
    const seeds = config.seeds;
    const seedColour = this.#seedColour();
    const basketParts = new Parts();
    basketParts.add(
      new THREE.CylinderGeometry(seeds.radius, seeds.radius * 0.8, seeds.height, 16),
      colours.basket,
      [0, seeds.height / 2, 0],
    );
    basketParts.add(
      new THREE.TorusGeometry(seeds.radius, 0.022, 6, 20),
      colours.weave,
      [0, seeds.height, 0],
      [Math.PI / 2, 0, 0],
    );
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const r = seeds.radius * 0.75 * Math.sqrt((i + 0.5) / 14);
      basketParts.add(
        new THREE.SphereGeometry(0.03, 6, 5),
        seedColour,
        [Math.cos(a) * r, seeds.height + 0.01 + (i % 3) * 0.008, Math.sin(a) * r],
        [0, 0, 0],
        [1, 0.7, 1.4],
      );
    }
    this.#seedsTop = new THREE.Vector3(seeds.x, bh + seeds.height, bz);
    // A picture of the crop on a stick in it, so it reads as that crop's seeds.
    const stick: [number, number, number] = [
      seeds.radius * 0.55,
      seeds.height,
      -seeds.radius * 0.3,
    ];
    basketParts.add(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5), colours.benchDark, [
      stick[0],
      stick[1] + 0.1,
      stick[2],
    ]);
    for (const mesh of basketParts.merge(materials)) this.#seedBasket.add(mesh);
    const packet = new THREE.Sprite(
      // (Its clear corners drawn as nothing, so the glass behind still shows through them.)
      new THREE.SpriteMaterial({
        map: treatTexture(this.#firstName(), data, materials),
        alphaTest: 0.5,
      }),
    );
    packet.scale.setScalar(0.2);
    packet.position.set(stick[0], stick[1] + 0.3, stick[2]);
    this.#seedBasket.add(packet);
    this.#seedGlow = new RimGlow(
      data.scene.glow,
      { radius: seeds.radius + data.scene.glow.width, top: seeds.height },
      materials,
    );
    this.#seedBasket.add(this.#seedGlow.group);
    this.#seedBasket.position.set(seeds.x, bh, bz);
    this.group.add(this.#seedBasket);

    // The beds: a wooden frame round each, soil inside, a soil patch under each spot (darker the
    // wetter, its own material), and what grows there.
    this.#soilTop = [];
    for (const [bedIndex, bed] of config.beds.entries()) {
      const crop = data.crops[bed.crop];
      if (!crop) throw new Error(`No crop ${bed.crop}`);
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
        if (p) this.#spots.push(this.#spotView(bedIndex, spot, p, top, crop.colours));
      }
    }

    // Her basket on the floor by the beds, with the carrots she's picked in it.
    const basket = config.basket;
    const [kx, kz] = basket.at;
    parts.add(
      new THREE.CylinderGeometry(basket.radius, basket.radius * 0.8, basket.height, 16),
      colours.basket,
      [kx, basket.height / 2, kz],
    );
    parts.add(
      new THREE.TorusGeometry(basket.radius, 0.025, 6, 20),
      colours.weave,
      [kx, basket.height, kz],
      [Math.PI / 2, 0, 0],
    );
    parts.add(new THREE.TorusGeometry(basket.radius * 0.85, 0.02, 6, 20, Math.PI), colours.weave, [
      kx,
      basket.height,
      kz,
    ]);
    this.#basketAt = new THREE.Vector3(kx, basket.height, kz);
    const shown = this.#firstCrop();
    for (let i = 0; i < basket.shown; i++) {
      const carrot = carrotModel(config.plant.carrot * 0.8, shown, materials);
      const a = i * 2.3;
      const r = basket.radius * 0.5 * Math.sqrt((i + 0.5) / basket.shown);
      carrot.position.set(kx + Math.cos(a) * r, basket.height - 0.02 + (i % 2) * 0.02, kz);
      carrot.position.z += Math.sin(a) * r;
      carrot.rotation.set(1.1, a, 0.3);
      carrot.visible = false;
      this.#inBasket.push(carrot);
      this.group.add(carrot);
    }
    this.#flyer = carrotModel(config.plant.carrot, shown, materials, config.plant.ready * 0.7);
    this.#flyer.visible = false;
    this.group.add(this.#flyer);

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
      materials.get(seedColour),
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

  /** The crop the basket's seeds and her basket's carrots are drawn as: the first bed's. */
  #firstName(): string {
    return this.#config.beds[0]?.crop ?? '';
  }

  #firstCrop(): GameData['crops'][string] {
    const name = this.#firstName();
    const crop = this.#data.crops[name];
    if (!crop) throw new Error(`No crop ${name}`);
    return crop;
  }

  #seedColour(): string {
    return this.#firstCrop().seed;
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
  #spotView(
    bed: number,
    spot: number,
    p: [number, number],
    top: number,
    look: GameData['crops'][string]['colours'],
  ): SpotView {
    const { plant, colours, beds } = this.#config;
    const apart = beds[bed]?.apart ?? 0.4;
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
    const sprout = carrotLeaves(
      plant.ready * plant.sprout,
      look.leaf,
      look.light,
      this.#materials,
      2,
    );
    sprout.position.copy(at);
    const leaves = carrotLeaves(plant.ready * plant.leaves, look.leaf, look.light, this.#materials);
    leaves.position.copy(at);
    const crop = this.#data.crops[this.#config.beds[bed]?.crop ?? ''];
    const carrot = crop
      ? carrotModel(plant.carrot, crop, this.#materials, plant.ready)
      : new THREE.Group();
    carrot.position.copy(at);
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
    const glow = new RimGlow(
      this.#data.scene.glow,
      { radius: apart * this.#config.cues.ring, top: 0.01 },
      this.#materials,
    );
    glow.group.position.copy(at);
    this.group.add(glow.group);
    const timer = this.#timerRing(apart);
    timer.position.set(at.x, top + 0.012, at.z);
    this.group.add(timer);
    for (const o of [mound, sprout, leaves, carrot, drop]) {
      o.visible = false;
      this.group.add(o);
    }
    return {
      bed,
      spot,
      at,
      soil,
      mound,
      sprout,
      leaves,
      carrot,
      drop,
      stage: null,
      popS: Infinity,
      lift: 0,
      wet: 0,
      glow,
      timer,
    };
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
   * Where her finger points on a level `y` m up in the room (its frame), aimed `aboveUp` of the
   * screen's height above it; or null if it points away.
   */
  #onLevel(
    x: number,
    y: number,
    level: number,
    aboveUp: number,
    screen: Screen,
  ): THREE.Vector3 | null {
    const { rect, camera } = screen;
    const ndc = new THREE.Vector2(
      ((x - rect.left) / rect.width) * 2 - 1,
      -(((y - aboveUp * rect.height - rect.top) / rect.height) * 2 - 1),
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(level + this.group.position.y));
    const hit = ray.ray.intersectPlane(plane, new THREE.Vector3());
    return hit ? hit.sub(this.group.position) : null;
  }

  /** The soil's height in the beds (the first bed's). */
  get #soil(): number {
    return this.#soilTop[0] ?? 0.25;
  }

  /** Where the seed basket, the can (its body), her basket and each spot are on the screen. */
  seedsOnScreen(screen: Screen): [number, number] {
    return this.#toScreen(this.#seedsTop, screen);
  }

  canOnScreen(screen: Screen): [number, number] {
    const { size } = this.#config.can;
    return this.#toScreen(
      this.#canAt.clone().add(new THREE.Vector3(size * 0.85, -size * 0.55, 0)),
      screen,
    );
  }

  basketOnScreen(screen: Screen): [number, number] {
    return this.#toScreen(this.#basketAt, screen);
  }

  spotOnScreen(bed: number, spot: number, screen: Screen): [number, number] | null {
    const view = this.#spots.find((s) => s.bed === bed && s.spot === spot);
    return view ? this.#toScreen(view.at, screen) : null;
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
    const view = this.#spots.find((s) => s.bed === bed && s.spot === spot);
    if (!view) return null;
    const { seed, can } = this.#config;
    const ride = kind === 'sow' ? seed : can;
    const at = new THREE.Vector3(view.at.x, this.#soil + ride.lift, view.at.z);
    const [x, y] = this.#toScreen(at, screen);
    return [x, y + ride.aboveUp * screen.rect.height];
  }

  /** Where a crop's leaves are on the screen (what she grabs to tug it). */
  leavesOnScreen(bed: number, spot: number, screen: Screen): [number, number] | null {
    const view = this.#spots.find((s) => s.bed === bed && s.spot === spot);
    if (!view) return null;
    const up = this.#config.plant.ready * 0.45;
    return this.#toScreen(view.at.clone().add(new THREE.Vector3(0, up, 0)), screen);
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
   * Her finger goes down: on a ready carrot's leaves (within `tug.grabPx`), she takes hold of it;
   * on the can, she picks it up; on the seed basket, a seed. Whether it took anything.
   */
  press(x: number, y: number, screen: Screen): boolean {
    const state = this.#state;
    if (!state) return false;
    const reach = this.#config.tug.grabPx;
    const near = (p: [number, number] | null): number =>
      p ? Math.hypot(p[0] - x, p[1] - y) : Infinity;
    let best: { bed: number; spot: number; off: number } | null = null;
    for (const view of this.#spots) {
      const crop = state.beds[view.bed]?.[view.spot];
      if (!crop || cropStage(crop, this.#data) !== 'ready') continue;
      const off = near(this.leavesOnScreen(view.bed, view.spot, screen));
      if (off <= reach && (!best || off < best.off)) best = { bed: view.bed, spot: view.spot, off };
    }
    if (best) {
      this.#holding = { kind: 'tug', bed: best.bed, spot: best.spot, fromY: y, pull: 0 };
      return true;
    }
    if (near(this.canOnScreen(screen)) <= reach) {
      this.#holding = { kind: 'can', x, y };
      this.#canBack = null;
      return true;
    }
    if (near(this.seedsOnScreen(screen)) <= reach) {
      this.#holding = { kind: 'seed', x, y };
      return true;
    }
    return false;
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
      const view = this.#spots.find((s) => s.bed === holding.bed && s.spot === holding.spot);
      if (view) {
        this.#fly = {
          from: view.at.clone().add(new THREE.Vector3(0, this.#config.tug.rise, 0)),
          s: 0,
        };
        view.lift = 0;
        view.carrot.visible = false;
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
    const target = this.#seedTarget(holding.x, holding.y, screen);
    if (target) input.plant(target.bed, target.spot);
  }

  /** Her finger's gone (a cancelled touch): whatever she held goes back. */
  cancel(): void {
    if (this.#holding?.kind === 'can') this.#canBack = { from: this.#canAt.clone(), s: 0 };
    this.#holding = null;
    this.#seed.visible = false;
  }

  /** The empty spot a seed let go here would go in, if any. */
  #seedTarget(x: number, y: number, screen: Screen): { bed: number; spot: number } | null {
    const { seed } = this.#config;
    const at = this.#onLevel(x, y, this.#soil + seed.lift, seed.aboveUp, screen);
    if (!at) return null;
    const spot = spotNear([at.x, at.z], seed.reach, this.#data);
    if (!spot || this.#state?.beds[spot.bed]?.[spot.spot]) return null;
    return spot;
  }

  /**
   * Draws the room as the state says and moves everything on by `dtS`: the beds, what she's
   * holding, the can pouring (watering the crop under it, through `input`), the carrot flying into
   * her basket.
   */
  update(state: GameState, dtS: number, screen: Screen, input: GreenhouseInput): void {
    this.#state = state;
    this.#timeS += dtS;
    this.#drawBeds(state.beds, dtS);
    this.#drawHeld(dtS, screen, input);
    this.#drawCues(state.beds, dtS, screen);
    this.#drawFly(dtS);
    const carrots = Object.keys(this.#data.crops).reduce((n, c) => n + (state.basket[c] ?? 0), 0);
    for (const [i, carrot] of this.#inBasket.entries()) carrot.visible = i < carrots;
    this.#sparkles.update(dtS, screen.camera);
  }

  #drawBeds(beds: BedState[], dtS: number): void {
    const { plant, tug } = this.#config;
    const dry = new THREE.Color(this.#materials.colour(this.#config.colours.patch));
    const wetColour = new THREE.Color(this.#materials.colour(this.#config.colours.soilWet));
    const tugging = this.#holding?.kind === 'tug' ? this.#holding : null;
    const timers: string[] = [];
    for (const [index, view] of this.#spots.entries()) {
      const crop: CropState | null = beds[view.bed]?.[view.spot] ?? null;
      const stage = crop ? cropStage(crop, this.#data) : null;
      if (stage !== view.stage) {
        view.stage = stage;
        view.popS = 0;
        view.lift = 0;
      } else view.popS += dtS;
      const pop = popIn(view.popS / plant.popS);
      const wet = crop ? Math.min(1, cropWater(crop, this.#data) * 1.6) : 0;
      view.wet += (wet - view.wet) * Math.min(1, dtS * 4);
      view.soil.color.copy(dry).lerp(wetColour, view.wet);
      view.mound.visible = stage !== null && stage !== 'ready';
      view.sprout.visible = stage === 'sprout';
      view.leaves.visible =
        stage !== null && stage !== 'seed' && stage !== 'sprout' && stage !== 'ready';
      view.carrot.visible = stage === 'ready';
      if (stage === 'seed') view.mound.scale.set(pop, 0.55 * pop, pop);
      else view.mound.scale.set(1, 0.55, 1);
      view.sprout.scale.setScalar(pop);
      view.leaves.scale.setScalar(pop);
      // A ready carrot: its shoulders just out of the soil, popping up; tugged, it comes up after
      // her finger, wobbling; let go too soon, it settles back.
      const pulled =
        tugging && tugging.bed === view.bed && tugging.spot === view.spot ? tugging.pull : 0;
      view.lift += (pulled - view.lift) * Math.min(1, dtS * (pulled > view.lift ? 30 : 8));
      // (Its top quarter out of the soil, its shoulders showing; tugged, it comes up `tug.rise`.
      // With her hands free it hops now and then, one after another: tug me.)
      const hop = stage === 'ready' && this.#holding === null ? this.#hop(index) : 0;
      view.carrot.position.set(
        view.at.x,
        view.at.y + plant.carrot * 0.25 + view.lift * tug.rise + hop * this.#config.cues.hop,
        view.at.z,
      );
      const wobble = (tug.wobbleDeg * Math.PI) / 180;
      view.carrot.rotation.z =
        pulled > 0 ? Math.sin(this.#timeS * 28) * wobble * (0.4 + pulled) : hop * wobble * 0.5;
      view.carrot.scale.setScalar(stage === 'ready' ? pop : 1);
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
        const tall =
          stage === 'seed'
            ? plant.mound
            : stage === 'sprout'
              ? plant.ready * plant.sprout
              : plant.ready * plant.leaves;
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
   * A ready carrot's hop now (0 to 1 and back), the `index`th spot's: one every `hopEveryS`, each
   * spot a little after the last, so they take turns.
   */
  #hop(index: number): number {
    const { hopS, hopEveryS } = this.#config.cues;
    const t = (this.#timeS + index * hopS * 0.6) % hopEveryS;
    return t < hopS ? Math.sin((t / hopS) * Math.PI) : 0;
  }

  /**
   * What to touch next (Brandon, Dec 12): with her hands free, the seed basket swells and glows
   * while there's an empty spot, the can while a crop's thirsty (the thirsty spots glowing too), and
   * a ready carrot's spot glows under its hop. Carrying a seed, the empty spots glow faint and the
   * one it'll go in full; carrying the can, the thirsty ones faint and the one under it full.
   */
  #drawCues(beds: BedState[], dtS: number, screen: Screen): void {
    const holding = this.#holding;
    const { cues, can } = this.#config;
    const free = holding === null && this.#canBack === null && this.#fly === null;
    // Where a seed carried now would go, and the spot under the can's rose.
    const sowing = holding?.kind === 'seed' ? this.#seedTarget(holding.x, holding.y, screen) : null;
    const under =
      holding?.kind === 'can'
        ? spotNear([this.#canAt.x, this.#canAt.z], can.reach, this.#data)
        : null;
    let empty = false;
    let thirsty = false;
    let ready = false;
    const spots: string[] = [];
    for (const view of this.#spots) {
      const crop = beds[view.bed]?.[view.spot] ?? null;
      const stage = crop ? cropStage(crop, this.#data) : null;
      const dry = crop !== null && cropThirsty(crop, this.#data);
      empty ||= crop === null;
      thirsty ||= dry;
      ready ||= stage === 'ready';
      const here = (s: { bed: number; spot: number } | null): boolean =>
        s !== null && s.bed === view.bed && s.spot === view.spot;
      let strength = 0;
      if (holding?.kind === 'seed' && crop === null) strength = here(sowing) ? 1 : cues.faint;
      else if (holding?.kind === 'can' && crop !== null && stage !== 'ready') {
        if (here(under) && this.#pouring) strength = 1;
        else if (dry) strength = cues.faint;
      } else if (free && stage === 'ready') strength = 1;
      else if (free && dry) strength = cues.faint;
      view.glow.show(strength > 0, dtS, strength);
      spots.push(strength === 0 ? '-' : strength === 1 ? 'O' : 'o');
    }
    // The seed basket and the can swell like the wedding's garland, glowing round their feet.
    const swell = 1 + cues.pulse * Math.max(0, Math.sin((this.#timeS * Math.PI * 2) / cues.pulseS));
    const seeds = free && empty;
    const water = free && thirsty;
    this.#seedBasket.scale.setScalar(seeds ? swell : 1);
    this.#seedGlow.show(seeds, dtS);
    this.#canBody.scale.setScalar(water ? swell : 1);
    this.#canGlow.show(water, dtS);
    const things = [seeds && 'seeds', water && 'can', free && ready && 'tug'].filter(Boolean);
    this.#cued = { things: things.join(' '), spots: spots.join('') };
  }

  /** What's cued now (for the test hooks): `things` (seeds, can, tug), each spot's glow (-, o, O). */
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
      const at = this.#onLevel(holding.x, holding.y, this.#soil + seed.lift, seed.aboveUp, screen);
      if (at) this.#seed.position.copy(at);
    }
    // The can: on her finger (its rose where she points), tipping over a bed; going back; or home.
    let over = false;
    if (holding?.kind === 'can') {
      const at = this.#onLevel(holding.x, holding.y, this.#soil + can.lift, can.aboveUp, screen);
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
      const fall = this.#canAt.y - this.#soil;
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
      const spot = spotNear([this.#canAt.x, this.#canAt.z], can.reach, this.#data);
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
              new THREE.Vector3(p[0], this.#soil + 0.05, p[1]).add(this.group.position),
              thirsty ? can.burst : 1,
            );
          }
        }
      }
    }
  }

  /** Whether a point (room frame) is over a bed (with a little to spare round it). */
  #overBed(at: THREE.Vector3): boolean {
    const spare = this.#config.can.reach * 0.6;
    return this.#config.beds.some((bed) => {
      const w = (bed.cols * bed.apart) / 2 + spare;
      const d = (bed.rows * bed.apart) / 2 + spare;
      return Math.abs(at.x - bed.at[0]) <= w && Math.abs(at.z - bed.at[1]) <= d;
    });
  }

  /** A carrot she's tugged out arcs up and over into her basket. */
  #drawFly(dtS: number): void {
    const fly = this.#fly;
    this.#flyer.visible = fly !== null;
    if (!fly) return;
    fly.s += dtS;
    const t = Math.min(1, fly.s / this.#config.tug.flyS);
    this.#flyer.position.lerpVectors(fly.from, this.#basketAt, t);
    this.#flyer.position.y += Math.sin(t * Math.PI) * 0.45;
    this.#flyer.rotation.z = t * Math.PI * 1.5;
    if (t >= 1) this.#fly = null;
  }

  /** A point in the room's frame, in the world (for the camera: x across, y up, z toward it). */
  point(x: number, y: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
    return target.set(x, y, z).add(this.group.position);
  }
}
