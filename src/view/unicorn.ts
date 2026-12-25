import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { bytesOf, type OnBytes } from './scenery';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  lookParts,
  type FocusPart,
  type GameData,
  type Levels,
  type Traits,
  type UnicornData,
  type Wardrobe,
} from '../data';
import type { Colour, Looks } from '../core/mixing';
import type { Reaction } from '../core/reactions';
import { Horn } from './horn';
import { markGeometry } from './mark';
import type { Materials } from './materials';

/** How it reacts to rain (src/data/weather.ts's `reactions`). */
export type RainReactions = GameData['weather']['reactions'];

/** How a whinny tosses its head (src/data/sounds.ts's `whinny.toss`). */
export type WhinnyToss = GameData['sounds']['whinny']['toss'];

/**
 * Quaternius's white horse (CC0), made one particular unicorn: coloured from its traits (its coat,
 * muzzle, hooves and a striped mane and tail), given its horn and plush proportions.
 */
export class Unicorn {
  readonly root = new THREE.Group();
  /** Who it is: its traits' name in the herd. */
  look = '';
  readonly #mixer: THREE.AnimationMixer;
  readonly #clips: THREE.AnimationClip[];
  /** The plush look lowers the body after every pose (its hooves stay put): the legs come out short. */
  #body: THREE.Bone | undefined;
  readonly #drop = new THREE.Vector3();
  #action: THREE.AnimationAction | undefined;
  #horn: Horn | undefined;
  readonly #gait: UnicornData['gait'];
  readonly #nuzzle: UnicornData['nuzzle'];
  readonly #toss: UnicornData['toss'];
  /** The neck and head bones a lean or a toss turns, from the shoulders up. */
  #neck: THREE.Bone[] = [];
  /**
   * Each of those bones' pose before it was bent last frame. The bend is laid on top of whatever
   * the clip sets, but a clip with no keys for a bone (Eating has none for Neck3) never sets it:
   * so each frame they go back to this first, or the bend piles up and spins its head round.
   */
  #unbent: THREE.Quaternion[] = [];
  /**
   * Leaning its head to her: how far in it is (0 to 1, easing toward 1 while held), how much longer
   * it's held (s), and the point it turns to.
   */
  #lean = 0;
  #leanHoldS = 0;
  /** How far its head's dipped, rubbing (radians): see `rub`. */
  #rub = 0;
  /** How steady it holds its neck (0 to 1, eased), and whether it should: see `steady`. */
  #steady = 0;
  #steadyTo = false;
  /** Each neck bone's pose at the start of its resting clip, to hold steady at. */
  #steadyAt: (THREE.Quaternion | null)[] | null = null;
  readonly #leanAt = new THREE.Vector3();
  readonly #eyesData: UnicornData['eyes'];
  /**
   * Its eyes (the model's, each with its own colour) and the happy closed ones (^ ^): while it's
   * content its eyes take its coat's colour, like lids (hiding them would leave holes in its head),
   * and the arcs show over them.
   */
  #openEyes: { mesh: THREE.Mesh; open: THREE.Material }[] = [];
  #closedEyes: THREE.Object3D[] = [];
  #lid: THREE.Material | undefined;
  /** How much longer (s) its eyes stay closed. */
  #contentS = 0;
  /** How much it droops its head, thirsty (0 to 1, eased), and how much it should. */
  #droop = 0;
  #droopTo = 0;
  /** Whether it's walking (it only droops standing), and how far its head's up for it (0 to 1). */
  #walking = false;
  #stride = 0;
  readonly #droopData: UnicornData['droop'];
  /** How far down into the trough its head is, drinking (0 to 1, eased), and its lapping. */
  #drink = 0;
  /** The height (m, in the world) of the water it's drinking, or null when it isn't. */
  #drinkTo: number | null = null;
  /** How far (radians) it bends its neck to get its muzzle in the water, worked out as it drinks. */
  #reach = 0;
  #lapS = 0;
  /** The apple it's eating (in the world), or null; drinking's reach takes its muzzle down to it. */
  #eatAt: THREE.Vector3 | null = null;
  /**
   * Eating, how far (radians) it turns its head toward the apple, and how far (m) it leans its
   * weight forward (back, less than 0), worked out as it eats so its muzzle lands on it.
   */
  #eatTurn = 0;
  #shift = 0;
  readonly #eatData: UnicornData['eat'];
  /** The tip of its muzzle, riding on its head. */
  readonly #nose = new THREE.Object3D();
  readonly #drinkData: UnicornData['drink'];
  /** How far through a happy toss of its head (s left). */
  #tossS = 0;
  /**
   * Whinnying (queue 45): how long since it began (s), how fast its whinny plays (its pitch: the
   * toss keeps time with it), and the toss's shape; null when it isn't.
   */
  #whinny: { s: number; rate: number; shape: WhinnyToss } | null = null;
  /** Its body as it wiggles (between the root, which stands where the rules say, and the model). */
  readonly #rocker = new THREE.Group();
  readonly #wiggle: UnicornData['wiggle'];
  readonly #decline: UnicornData['decline'];
  /** How far through politely declining a treat (s gone), or null when it isn't. */
  #declineS: number | null = null;
  /** How far through a happy wiggle (s left). */
  #wiggleS = 0;
  /**
   * Shaking off the rain, or shivering in it (core/reactions.ts): which, how long since it began (s)
   * and how it goes; null when it isn't. Its head's swing, body's roll and turn (radians) and hop
   * (m) this frame are set as it updates, so nothing is allocated.
   */
  #wet: { kind: Reaction; s: number; shape: RainReactions } | null = null;
  #wetHead = 0;
  #wetRoll = 0;
  #wetTurn = 0;
  #wetHop = 0;
  readonly #hopData: UnicornData['hop'];
  /** How far through its hop over the fence (0 to 1), or null on the ground. */
  #hopT: number | null = null;
  readonly #rearData: UnicornData['rear'];
  readonly #height: number;
  /** How long since it began a rear-up (s; its delay first), or null when it isn't. */
  #rearS: number | null = null;
  /** Its hooves (the ends of its lower legs), for sparkles to twinkle at. */
  #hooves: THREE.Object3D[] = [];
  /**
   * The puffs of its mane and tail, from its forehead back to the tail's tip, each in its own
   * material (its stripe's colour), so a gleam can light them one after another.
   */
  #puffs: Puff[] = [];
  /** Whether its mane shimmers (level 4), and how far (s) into the shimmer's cycle it is. */
  #shimmer: Levels['shimmer'] | null = null;
  #shimmerS = 0;

  private constructor(model: THREE.Object3D, clips: THREE.AnimationClip[], config: UnicornData) {
    this.#rocker.add(model);
    this.root.add(this.#rocker);
    this.#wiggle = config.wiggle;
    this.#decline = config.decline;
    this.#mixer = new THREE.AnimationMixer(model);
    this.#clips = clips;
    this.#gait = config.gait;
    this.#nuzzle = config.nuzzle;
    this.#toss = config.toss;
    this.#eyesData = config.eyes;
    this.#droopData = config.droop;
    this.#drinkData = config.drink;
    this.#eatData = config.eat;
    this.#hopData = config.hop;
    this.#rearData = config.rear;
    this.#height = config.height;
  }

  /** The horse as loaded, once (each unicorn is made from its own copy), by its path. */
  static readonly #loading = new Map<
    string,
    Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>
  >();

  /**
   * Loads the model (from public/, under the site's base path), once however many unicorns there
   * are, and makes a copy of it a plush unicorn: the one called `look` in the herd, with these
   * `traits`. Its clips are its own copies too (fitting its reach bends them).
   */
  static async load(
    config: UnicornData,
    look: string,
    traits: Looks,
    horns: Wardrobe['horns'],
    materials: Materials,
    onBytes?: OnBytes,
  ): Promise<Unicorn> {
    const url = `${import.meta.env.BASE_URL}${config.model}`;
    let loading = Unicorn.#loading.get(url);
    if (!loading) {
      loading = new GLTFLoader().loadAsync(url, bytesOf(config.model, onBytes));
      Unicorn.#loading.set(url, loading);
    }
    const gltf = await loading;
    const model = cloneSkinned(gltf.scene);
    // The pack ships every clip twice (bare names and "AnimalArmature|" names): keep the bare ones.
    const clips = config.clips.map((name) => {
      const clip = gltf.animations.find((c) => c.name === name);
      if (!clip) throw new Error(`The horse has no clip ${name}`);
      return clip.clone();
    });
    const unicorn = new Unicorn(model, clips, config);
    unicorn.look = look;
    // A part its traits colour (its mane by its first colour), or else a palette colour.
    const parts: readonly string[] = lookParts;
    const colourOf = (key: string): Colour => {
      if (!parts.includes(key)) return key;
      if (key === 'mane') return traits.mane[0] ?? key;
      return traits[key as Exclude<(typeof lookParts)[number], 'mane'>];
    };

    const bone = (name: string): THREE.Bone => {
      // The loader strips characters three.js reserves (the dot in "FrontUpperLeg.L").
      const found = model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name));
      if (!(found instanceof THREE.Bone)) throw new Error(`The horse has no bone ${name}`);
      return found as THREE.Bone;
    };
    const meshes: THREE.SkinnedMesh[] = [];
    model.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) meshes.push(o as THREE.SkinnedMesh);
    });

    const { plush } = config;
    bone('Body').scale.setScalar(plush.body);
    bone('Head').scale.setScalar(plush.head);
    for (const side of ['L', 'R']) {
      bone(`FrontUpperLeg.${side}`).scale.set(...plush.upperLegs);
      bone(`BackUpperLeg.${side}`).scale.set(...plush.upperLegs);
    }
    for (const name of ['IKFrontLeg.L', 'IKFrontLeg.R', 'IKBackLeg.L', 'IKBackLeg.R'])
      bone(name).scale.setScalar(plush.lowerLegs);

    const eyes: THREE.SkinnedMesh[] = [];
    for (const mesh of meshes) {
      const source = mesh.material;
      const name = Array.isArray(source) ? '' : source.name;
      const part = config.materials[name];
      if (!part) throw new Error(`No colour for the horse's material ${name}`);
      const key = colourOf(part);
      const eye = key === 'eyeDark' || key === 'eyeLight';
      if (eye) eyes.push(mesh);
      mesh.material = materials.get(key, { rim: !eye });
      // Its hair (the model's own forelock), for brushing: its mane, not its coat.
      mesh.userData['hair'] = part === 'mane';
      // Smooth the facets away (welding the pack's split normals): plush, not low-poly.
      const welded = mergeVertices(mesh.geometry.clone().deleteAttribute('normal'), 1e-4);
      welded.computeVertexNormals();
      mesh.geometry = welded;
    }

    unicorn.#play(0);
    unicorn.#mixer.update(0);
    model.updateMatrixWorld(true);

    // Size and turn it from what it measures in its first pose, then stand it on the ground.
    const box = new THREE.Box3().setFromObject(model, true);
    model.scale.multiplyScalar(config.height / (box.max.y - box.min.y));
    const tail = bone('Tail1').getWorldPosition(new THREE.Vector3());
    const head = bone('Head').getWorldPosition(new THREE.Vector3());
    const facing = Math.atan2(-(head.z - tail.z), head.x - tail.x);
    // Head to +z, as every character on the ranch faces at a yaw of 0.
    model.rotation.y -= facing + Math.PI / 2;
    model.updateMatrixWorld(true);
    // The drop, in the body bone's parent's frame (the armature is scaled and turned).
    const body = bone('Body');
    const parent = body.parent;
    if (!parent) throw new Error('The body bone has no parent');
    const at = body.getWorldPosition(new THREE.Vector3());
    const lowered = parent.worldToLocal(at.clone().setY(at.y - plush.drop * config.height));
    unicorn.#drop.copy(lowered).sub(parent.worldToLocal(at));
    unicorn.#body = body;
    unicorn.#settle();
    model.updateMatrixWorld(true);
    box.setFromObject(model, true);
    model.position.y -= box.min.y;
    model.updateMatrixWorld(true);

    const points = skinPoints(meshes);
    const shape = measureHead(bone('Head'), points, config.horn.band);
    const { horn, tip: hornTip } = addHorn(bone('Head'), shape, config, horns, materials);
    unicorn.#horn = horn;
    horn.wear(traits.horn);
    unicorn.#puffs = addFluff(bone, meshes, points, shape, config, traits.mane, materials);
    unicorn.#hooves = [
      'FrontLowerLeg.L',
      'FrontLowerLeg.R',
      'BackLowerLeg.L',
      'BackLowerLeg.R',
    ].map((name) => {
      const end = model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(`${name}_end`));
      if (!end) throw new Error(`The horse has no hoof at ${name}`);
      return end;
    });
    addMarks(meshes, unicorn.#hooves, traits.mark, config, materials);
    unicorn.#fitReach(model, bone, [...(points.get(bone('Head')) ?? []), hornTip], config.reach);
    unicorn.#neck = config.nuzzle.bones.map(bone);
    unicorn.#nose.position.copy(shape.nose);
    bone('Head').attach(unicorn.#nose);
    unicorn.#reach = THREE.MathUtils.degToRad(config.drink.dipDeg);
    unicorn.#openEyes = eyes.map((mesh) => ({ mesh, open: mesh.material as THREE.Material }));
    unicorn.#lid = materials.get(colourOf(config.eyes.lid));
    unicorn.#closedEyes = addClosedEyes(bone('Head'), eyes, shape, config.eyes, materials);
    return unicorn;
  }

  /** Plays one of its clips by name. Returns its name. */
  play(name: string): string {
    const index = this.#clips.findIndex((clip) => clip.name === name);
    if (index < 0) throw new Error(`No clip ${name} in the list`);
    return this.#play(index);
  }

  /**
   * Walks at this speed (m/s), playing its walk clip in time with the ground going by, or, at a
   * standstill, its resting clip.
   */
  move(speed: number): void {
    const hopping = this.#hopT !== null;
    const walking = speed > 0.05 && !hopping;
    this.#walking = walking;
    const resting = this.#clips[0]?.name ?? this.#gait.clip;
    const clip = hopping ? this.#hopData.clip : walking ? this.#gait.clip : resting;
    if (this.#action?.getClip().name !== clip) this.play(clip);
    if (this.#action) this.#action.timeScale = walking ? speed / this.#gait.speed : 1;
  }

  /**
   * Hopping the fence, `t` of the way over (0 to 1): its legs going, nose up rising and down coming
   * down. Null: on the ground. (Where it is in the air is the rules': see `wildPose`.)
   */
  hop(t: number | null): void {
    this.#hopT = t;
  }

  /**
   * Leans its head to her (turned toward `to`, a little low) and holds it there a while: called
   * again, it only holds longer, so it never starts over with a jerk.
   */
  lean(to: THREE.Vector3): void {
    this.#leanHoldS = this.#nuzzle.holdS;
    this.#leanAt.copy(to);
  }

  /** Lets go of a lean now (its head eases back straight), rather than holding it a while. */
  straighten(): void {
    this.#leanHoldS = 0;
  }

  /**
   * Dips its head this far (radians; below 0, lifts it) on top of its pose: rubbing its head and
   * neck against another's (a nuzzle, at their wedding). 0 lets it go.
   */
  rub(dip: number): void {
    this.#rub = dip;
  }

  /**
   * Holds its neck and head steady (at the start of its resting clip's pose, easing there) rather
   * than swaying with the clip: cheek to cheek with another, a sway of a few cm each would put
   * one's head through the other's. Its body still breathes.
   */
  steady(on: boolean): void {
    this.#steadyTo = on;
  }

  /** Where the middle of its neck is (the bone inside it), in the world. */
  neckPosition(target: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    const bone = this.#neck[Math.floor(this.#neck.length / 2)];
    return bone ? bone.getWorldPosition(target) : this.foreheadPosition(target);
  }

  /**
   * Drinks from water whose surface is this high (m, in the world): its head down till its muzzle's
   * in it (a procedural bend, not a clip, aimed at the water as it goes, so it reaches however full
   * the trough is, whatever its proportions), bobbing as it laps. Null lifts it out again.
   */
  drink(surface: number | null): void {
    this.#drinkTo = surface;
    this.#eatAt = null;
    // At water, straight down to it (not turned or leant as it last ate).
    if (surface !== null) {
      this.#eatTurn = 0;
      this.#shift = 0;
    }
  }

  /**
   * Eats an apple at `at` (in the world): its head down and turned toward it, as it drinks, its
   * neck reaching (and its weight leaning) till its muzzle's on it, bobbing as it munches. Null
   * lifts its head again.
   */
  eat(at: THREE.Vector3 | null): void {
    this.#drinkTo = at ? at.y + this.#drinkData.sink : null;
    if (at) (this.#eatAt ??= new THREE.Vector3()).copy(at);
    else this.#eatAt = null;
  }

  /** Where the tip of its muzzle is, in the world. */
  nosePosition(target: THREE.Vector3): THREE.Vector3 {
    return this.#nose.getWorldPosition(target);
  }

  /** Droops its head a little (it's thirsty), or holds it up again. */
  droop(drooping: boolean): void {
    this.#droopTo = drooping ? 1 : 0;
  }

  /** Closes its eyes happily (^ ^) for a moment: it loves being stroked. Again, it stays closed. */
  content(): void {
    this.#contentS = this.#eyesData.openS;
  }

  /** A happy toss of its head (it's stepping out to meet her). */
  toss(): void {
    this.#tossS = this.#toss.seconds;
  }

  /**
   * Whinnies (queue 45): its head tosses up as the whinny starts, held with a little shake through
   * its trill, and back down as it trails off, all `rate` times as quick (its whinny's pitch: a
   * higher one plays faster). Looks only.
   */
  whinny(shape: WhinnyToss, rate: number): void {
    this.#whinny = { s: 0, rate, shape };
  }

  /** Whether it's whinnying now (its toss going). */
  get whinnying(): boolean {
    return this.#whinny !== null;
  }

  /**
   * A happy wiggle (it's been fed its favourite apple): it rocks side to side with little hops,
   * then settles. Looks only: it stays where the rules stand it.
   */
  /**
   * Politely declines a treat: it shakes its head side to side, a couple of times (it's just had
   * one; a wild one, offered the wrong apple, does the same). Looks only.
   */
  decline(): void {
    this.#declineS = 0;
  }

  /** Whether it's declining a treat now. */
  get declining(): boolean {
    return this.#declineS !== null;
  }

  wiggle(): void {
    this.#wiggleS = this.#wiggle.seconds;
  }

  /**
   * A reaction to the rain (core/reactions.ts): a wet-dog shake of its head, its body rolling a
   * little with it, or a quick little shiver all over, fading out. Looks only.
   */
  rainReact(kind: Reaction, shape: RainReactions): void {
    this.#wet = { kind, s: 0, shape };
  }

  /** Which rain reaction it's doing now, or null. */
  get rainReaction(): Reaction | null {
    return this.#wet?.kind ?? null;
  }

  /** Sets this frame's wet shake or shiver (the head's swing, the body's roll, turn and hop). */
  #drip(dtS: number): void {
    this.#wetHead = 0;
    this.#wetRoll = 0;
    this.#wetTurn = 0;
    this.#wetHop = 0;
    const wet = this.#wet;
    if (!wet) return;
    wet.s += dtS;
    const { kind, s, shape } = wet;
    const { seconds } = kind === 'shake' ? shape.shake : shape.shiver;
    if (s >= seconds) {
      this.#wet = null;
      return;
    }
    const u = s / seconds;
    const rad = THREE.MathUtils.degToRad;
    if (kind === 'shake') {
      const { shakes, headDeg, rollDeg } = shape.shake;
      // Quick in, easing out, so the last shake is the smallest.
      const fade = Math.sqrt(Math.sin(u * Math.PI));
      const phase = u * shakes * Math.PI * 2;
      this.#wetHead = Math.sin(phase) * fade * rad(headDeg);
      this.#wetRoll = Math.sin(phase + 1.2) * fade * rad(rollDeg);
      return;
    }
    const { hz, rollDeg, turnDeg, hop } = shape.shiver;
    const fade = Math.min(1, u * 8) * (1 - u) * (1 - u);
    const phase = s * hz * Math.PI * 2;
    this.#wetRoll = Math.sin(phase) * fade * rad(rollDeg);
    this.#wetTurn = Math.sin(phase * 0.8 + 1) * fade * rad(turnDeg);
    this.#wetHop = Math.abs(Math.sin(phase / 2)) * fade * hop;
  }

  /** A little rear-up (it's gone up a level), about its hind hooves. Looks only. */
  rear(): void {
    this.#rearS = 0;
  }

  /** Whether it's rearing up now (its delay too). */
  get rearing(): boolean {
    return this.#rearS !== null;
  }

  /** Whether it's walking now (not hopping). */
  get walking(): boolean {
    return this.#walking;
  }

  /** Where one of its hooves is, in the world (0 to 3: front left, front right, back left, back right). */
  hoofPosition(index: number, target: THREE.Vector3): THREE.Vector3 {
    const hoof = this.#hooves[index % this.#hooves.length];
    return hoof ? hoof.getWorldPosition(target) : target.copy(this.root.position);
  }

  /**
   * Its mane's shimmer (level 4): on (with how it looks), a gleam sweeps through its mane every so
   * often; null, its mane's plain.
   */
  shimmer(look: Levels['shimmer'] | null): void {
    if (look === this.#shimmer) return;
    this.#shimmer = look;
    this.#shimmerS = 0;
    // Each puff's colour in the gleam: its own hue, as full and bright as the shimmer says.
    if (look) {
      for (const { colour, band } of this.#puffs) {
        const { h } = colour.getHSL({ h: 0, s: 0, l: 0 });
        band.setHSL(h, look.saturation, look.lightness);
      }
    }
    if (!look) this.#shine(-Infinity);
  }

  /** Whether a gleam is sweeping through its mane now. */
  get gleaming(): boolean {
    return this.#shimmer !== null && this.#shimmerS < this.#shimmer.sweepS;
  }

  /**
   * Lights its puffs round a point `at` along its mane (in puffs, from its forehead): those nearest
   * turn their gleam colour and glow with it; the rest are plain. Colour only: their shape never
   * changes (Brandon, Dec 8).
   */
  #shine(at: number): void {
    const look = this.#shimmer;
    for (const [index, { material, colour, band }] of this.#puffs.entries()) {
      const near = look ? Math.max(0, 1 - Math.abs(index - at) / look.width) : 0;
      const lit = near * near * (3 - 2 * near);
      material.color.lerpColors(colour, band, lit);
      material.emissive.copy(band).multiplyScalar(lit * (look?.glow ?? 0));
    }
  }

  /**
   * Points marking out a part of it, in its own frame (its root's, so they turn with it), for the
   * level-up card's camera to frame: its `head` (muzzle, forehead and its horn's box, so the whole
   * horn), its `mane` (its forehead and every puff of its mane, forehead to withers), or its whole
   * `body` (hooves, muzzle, horn, and every puff of its mane and tail). A puff or the horn adds the
   * corners of its box.
   */
  focusPoints(part: FocusPart): THREE.Vector3[] {
    this.root.updateWorldMatrix(true, true);
    const toOwn = this.root.matrixWorld.clone().invert();
    const points: THREE.Vector3[] = [];
    const add = (world: THREE.Vector3): void => {
      points.push(world.applyMatrix4(toOwn));
    };
    const addMesh = (mesh: THREE.Mesh): void => {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox;
      if (!box) return;
      const to = toOwn.clone().multiply(mesh.matrixWorld);
      for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z])
            points.push(new THREE.Vector3(x, y, z).applyMatrix4(to));
        }
      }
    };
    const horn = this.#horn?.mesh;
    if (part !== 'mane' && horn) addMesh(horn);
    add(this.foreheadPosition(new THREE.Vector3()));
    if (part !== 'mane') add(this.nosePosition(new THREE.Vector3()));
    if (part === 'head') return points;
    for (const puff of this.#puffs) if (part === 'body' || !puff.tail) addMesh(puff.mesh);
    if (part === 'body') {
      for (const index of this.#hooves.keys()) add(this.hoofPosition(index, new THREE.Vector3()));
    }
    return points;
  }

  /** Whether it's wiggling now. */
  get wiggling(): boolean {
    return this.#wiggleS > 0;
  }

  /** Where its forehead is (the horn's base), in the world. */
  foreheadPosition(target: THREE.Vector3): THREE.Vector3 {
    return this.#horn ? this.#horn.mesh.getWorldPosition(target) : target.copy(this.root.position);
  }

  /** The horn it has on (a name in the wardrobe). */
  get horn(): string {
    return this.#horn?.worn ?? '';
  }

  /** Puts on a horn from the wardrobe (a reward, say). */
  wearHorn(name: string): void {
    this.#horn?.wear(name);
  }

  update(dtS: number): void {
    this.#leanHoldS = Math.max(0, this.#leanHoldS - dtS);
    const toward = this.#leanHoldS > 0 ? 1 : 0;
    const by = dtS / this.#nuzzle.easeS;
    this.#lean = toward > this.#lean ? Math.min(1, this.#lean + by) : Math.max(0, this.#lean - by);
    this.#contentS = Math.max(0, this.#contentS - dtS);
    this.#steady = this.#steadyTo ? Math.min(1, this.#steady + by) : Math.max(0, this.#steady - by);
    const stride = dtS / this.#gait.easeS;
    this.#stride = this.#walking
      ? Math.min(1, this.#stride + stride)
      : Math.max(0, this.#stride - stride);
    const dip = dtS / (this.#eatAt ? this.#eatData.easeS : this.#drinkData.easeS);
    const drinking = this.#drinkTo !== null;
    this.#drink = drinking ? Math.min(1, this.#drink + dip) : Math.max(0, this.#drink - dip);
    this.#lapS += dtS;
    const sag = dtS / this.#droopData.easeS;
    // Only standing: walking, its walk carries its head (a droop on top of the walk's own nod
    // would put its nose in the grass).
    const droopTo = this.#walking ? 0 : this.#droopTo;
    this.#droop =
      droopTo > this.#droop ? Math.min(1, this.#droop + sag) : Math.max(0, this.#droop - sag);
    const closed = this.#contentS > 0;
    for (const { mesh, open } of this.#openEyes)
      mesh.material = closed ? (this.#lid ?? open) : open;
    for (const eye of this.#closedEyes) eye.visible = closed;
    this.#tossS = Math.max(0, this.#tossS - dtS);
    if (this.#whinny) {
      this.#whinny.s += dtS;
      const { upS, holdS, downS } = this.#whinny.shape;
      if (this.#whinny.s * this.#whinny.rate >= upS + holdS + downS) this.#whinny = null;
    }
    this.#wiggleS = Math.max(0, this.#wiggleS - dtS);
    this.#drip(dtS);
    if (this.#rearS !== null) {
      this.#rearS += dtS;
      if (this.#rearS >= this.#rearData.delayS + this.#rearData.seconds) this.#rearS = null;
    }
    const look = this.#shimmer;
    if (look) {
      this.#shimmerS = (this.#shimmerS + dtS) % look.everyS;
      // The gleam runs from before its first puff to past its last, over `sweepS`.
      const t = this.#shimmerS / look.sweepS;
      const span = this.#puffs.length - 1 + look.width * 2;
      this.#shine(t <= 1 ? t * span - look.width : -Infinity);
    }
    if (this.#declineS !== null) {
      this.#declineS += dtS;
      if (this.#declineS >= this.#decline.seconds) this.#declineS = null;
    }
    this.#rock();
    for (const [index, bone] of this.#neck.entries()) {
      const unbent = this.#unbent[index];
      if (unbent) bone.quaternion.copy(unbent);
    }
    this.#mixer.update(dtS);
    this.#settle();
    for (const [index, bone] of this.#neck.entries()) {
      (this.#unbent[index] ??= new THREE.Quaternion()).copy(bone.quaternion);
    }
    this.#holdSteady();
    this.#bend();
    this.#aimDrink(dtS);
    this.#horn?.update(dtS);
  }

  /**
   * Its happy wiggle: side to side (a rock and a swing round), each way with a little hop off its
   * hooves, fading out as it ends.
   */
  #rock(): void {
    const { seconds, hz, rollDeg, turnDeg, hop } = this.#wiggle;
    const left = this.#wiggleS / seconds;
    const phase = (seconds - this.#wiggleS) * hz * Math.PI * 2;
    // Easing out: the last of it settles rather than stopping dead.
    const fade = left * left * (3 - 2 * left);
    const sway = Math.sin(phase) * fade;
    // Hopping: nose up as it rises, down as it comes down.
    const hopT = this.#hopT;
    const hopPitch =
      hopT === null
        ? 0
        : -THREE.MathUtils.degToRad(this.#hopData.pitchDeg) * Math.cos(Math.PI * hopT);
    // Rearing up: nose up and back down, eased, about its hind hooves (so they stay on the grass).
    const rearing = this.#rearData;
    const into =
      this.#rearS === null
        ? 0
        : Math.min(1, Math.max(0, (this.#rearS - rearing.delayS) / rearing.seconds));
    const rear = -THREE.MathUtils.degToRad(rearing.liftDeg) * Math.sin(Math.PI * into) ** 2;
    const pitch = hopPitch + rear;
    // Eating off her desk: its weight leant forward or back, as its head is down.
    const eaten = this.#drink * this.#drink * (3 - 2 * this.#drink);
    this.#rocker.rotation.set(
      pitch,
      THREE.MathUtils.degToRad(turnDeg) * sway + this.#wetTurn,
      THREE.MathUtils.degToRad(rollDeg) * sway + this.#wetRoll,
    );
    const hind = rearing.hindShare * this.#height;
    this.#rocker.position.set(
      0,
      Math.abs(Math.sin(phase)) * hop * fade - hind * Math.sin(rear) + this.#wetHop,
      -hind + hind * Math.cos(rear) + this.#shift * eaten,
    );
  }

  /**
   * How far into declining a treat it is: `away`, how much it's busy shaking its head (0 to 1:
   * swelling in quickly and easing out by the end), and `shake`, where its head is in the shake
   * (-1 to 1, side to side, `shakes` times over, its size following `away`).
   */
  #declining(): { shake: number; away: number } {
    const t = this.#declineS;
    if (t === null) return { shake: 0, away: 0 };
    const { seconds, shakes } = this.#decline;
    const u = Math.min(1, t / seconds);
    const away = Math.sqrt(Math.sin(u * Math.PI));
    return { shake: Math.sin(u * shakes * 2 * Math.PI) * away, away };
  }

  /**
   * Where its whinny's toss is now: how far its head's lifted (radians) and turned in its little
   * shake (radians), both 0 when it isn't whinnying. Up eased over `upS`, held (shaking `shakes`
   * times) for `holdS`, down eased over `downS`, on its whinny's clock (`rate` times as quick).
   */
  #whinnying(): { lift: number; turn: number } {
    const whinny = this.#whinny;
    if (!whinny) return { lift: 0, turn: 0 };
    const { liftDeg, upS, holdS, downS, shakeDeg, shakes } = whinny.shape;
    const t = whinny.s * whinny.rate;
    const ease = (u: number): number => {
      const x = Math.min(1, Math.max(0, u));
      return x * x * (3 - 2 * x);
    };
    const up = t < upS ? ease(t / upS) : t < upS + holdS ? 1 : 1 - ease((t - upS - holdS) / downS);
    const held = holdS > 0 ? (t - upS) / holdS : -1;
    const shake = held > 0 && held < 1 ? Math.sin(held * shakes * 2 * Math.PI) : 0;
    return {
      lift: THREE.MathUtils.degToRad(liftDeg) * up,
      turn: THREE.MathUtils.degToRad(shakeDeg) * shake,
    };
  }

  /** Holds its neck bones toward their pose at the start of its resting clip (see `steady`). */
  #holdSteady(): void {
    if (this.#steady === 0) return;
    this.#steadyAt ??= this.#neck.map((bone) => {
      const track = this.#clips[0]?.tracks.find((t) => t.name === `${bone.name}.quaternion`);
      return track ? new THREE.Quaternion().fromArray(track.values) : null;
    });
    const by = this.#steady * this.#steady * (3 - 2 * this.#steady);
    for (const [index, bone] of this.#neck.entries()) {
      const at = this.#steadyAt[index];
      if (at) bone.quaternion.slerp(at, by);
    }
  }

  /**
   * Turns its neck and head on top of whatever clip is playing: toward her and down a little in a
   * lean (easing in, holding, easing out), and up in a toss. The turn is shared between the neck
   * bones, so the neck curves rather than kinking at one joint.
   */
  #bend(): void {
    const nuzzle = this.#lean * this.#lean * (3 - 2 * this.#lean);
    const toss = this.#tossS > 0 ? Math.sin((1 - this.#tossS / this.#toss.seconds) * Math.PI) : 0;
    const droop = this.#droop * this.#droop * (3 - 2 * this.#droop);
    const drink = this.#drink * this.#drink * (3 - 2 * this.#drink);
    const walk = this.#stride * this.#stride * (3 - 2 * this.#stride);
    const { bobDeg, hz } = this.#drinkData;
    const lap = Math.sin(this.#lapS * Math.PI * 2 * hz) * bobDeg;
    const { shake, away } = this.#declining();
    const whinny = this.#whinnying();
    if (
      whinny.lift === 0 &&
      nuzzle === 0 &&
      this.#rub === 0 &&
      toss === 0 &&
      droop === 0 &&
      drink === 0 &&
      walk === 0 &&
      shake === 0 &&
      away === 0 &&
      this.#wetHead === 0
    )
      return;
    this.root.updateMatrixWorld(true);
    // Its forward and the way to her, on the ground.
    const heading = this.root.rotation.y;
    const toHer = Math.atan2(
      this.#leanAt.x - this.root.position.x,
      this.#leanAt.z - this.root.position.z,
    );
    const limit = THREE.MathUtils.degToRad(this.#nuzzle.turnDeg);
    const herWay = Math.atan2(Math.sin(toHer - heading), Math.cos(toHer - heading));
    // Declining, it shakes its head side to side (and while it does it isn't also leaning to her,
    // which would swing its head off to one side).
    const turn =
      THREE.MathUtils.clamp(herWay, -limit, limit) * nuzzle * (1 - away) +
      THREE.MathUtils.degToRad(this.#decline.shakeDeg) * shake +
      whinny.turn +
      this.#wetHead +
      this.#eatTurn * drink;
    const dip =
      THREE.MathUtils.degToRad(this.#nuzzle.dipDeg) * nuzzle * (1 - away) +
      this.#rub +
      THREE.MathUtils.degToRad(this.#droopData.dipDeg) * droop -
      THREE.MathUtils.degToRad(this.#gait.liftDeg) * walk -
      THREE.MathUtils.degToRad(this.#toss.liftDeg) * toss -
      whinny.lift;
    // Drinking's own bend, shared its own way (mostly low down, so its neck reaches).
    const drinkDip = (this.#reach + THREE.MathUtils.degToRad(lap)) * drink;
    // Down is a turn about the axis across its body (up × forward).
    const across = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
    const up = new THREE.Vector3(0, 1, 0);
    const share = 1 / this.#neck.length;
    const world = new THREE.Quaternion();
    const parent = new THREE.Quaternion();
    for (const [index, bone] of this.#neck.entries()) {
      const down = dip * share + drinkDip * (this.#drinkData.share[index] ?? 0);
      world
        .setFromAxisAngle(up, turn * share)
        .multiply(new THREE.Quaternion().setFromAxisAngle(across, down));
      // The world turn, in the bone's parent's frame, before the bone's own pose.
      bone.parent?.getWorldQuaternion(parent);
      const local = parent.clone().invert().multiply(world).multiply(parent);
      bone.quaternion.premultiply(local);
      bone.updateMatrixWorld(true);
    }
  }

  /**
   * Drinking, with its head all the way down: bends its neck more or less for next frame, by how far
   * its muzzle is now above or below where it should be (`sink` under the water), so it finds the
   * water and follows it down as the trough empties. Only once it's all the way down, so the
   * easing in doesn't count as missing.
   */
  #aimDrink(dtS: number): void {
    if (this.#drinkTo === null || this.#drink < 1) return;
    const { sink, aim, reachDeg } = this.#drinkData;
    const nose = this.#nose.getWorldPosition(new THREE.Vector3());
    const off = nose.y - (this.#drinkTo - sink);
    const most = THREE.MathUtils.degToRad(reachDeg);
    this.#reach = THREE.MathUtils.clamp(
      this.#reach + THREE.MathUtils.degToRad(aim) * off * dtS,
      0,
      most,
    );
    // Eating an apple: its head turned toward it, and its weight leant, till its muzzle's on it
    // across (its turn) and along (its lean) as well as down.
    const at = this.#eatAt;
    if (!at) return;
    const { turnAim, turnDeg, shiftAim, shiftM } = this.#eatData;
    const heading = this.root.rotation.y;
    const toward = at.clone().sub(nose);
    const across = toward.x * Math.cos(heading) - toward.z * Math.sin(heading);
    const along = toward.x * Math.sin(heading) + toward.z * Math.cos(heading);
    const widest = THREE.MathUtils.degToRad(turnDeg);
    this.#eatTurn = THREE.MathUtils.clamp(
      this.#eatTurn + THREE.MathUtils.degToRad(turnAim) * across * dtS,
      -widest,
      widest,
    );
    this.#shift = THREE.MathUtils.clamp(this.#shift + shiftAim * along * dtS, -shiftM, shiftM);
  }

  /**
   * Bends the neck less in any clip that would put the head (`probes`: points on it, in world space
   * now) into the ground. Each clip gets one amount, found by halving: the largest share of its own
   * neck turn that keeps every probe above the ground in every sampled pose.
   */
  #fitReach(
    model: THREE.Object3D,
    bone: (name: string) => THREE.Bone,
    probes: THREE.Vector3[],
    reach: UnicornData['reach'],
  ): void {
    const head = bone('Head');
    const local = probes.map((p) => head.worldToLocal(p.clone()));
    const idle = this.#clips[0];
    if (!idle) throw new Error('No clips');
    const trackOf = (clip: THREE.AnimationClip, name: string): THREE.KeyframeTrack | undefined =>
      clip.tracks.find(
        (t) => t.name === `${THREE.PropertyBinding.sanitizeNodeName(name)}.quaternion`,
      );
    this.#mixer.stopAllAction();
    this.#action = undefined;
    const at = new THREE.Vector3();
    for (const clip of this.#clips) {
      // Each neck track's keys, and the Idle pose's first key for that bone (where a share of 0 lands).
      const tracks = reach.bones.flatMap((name) => {
        const track = trackOf(clip, name);
        const rest = trackOf(idle, name);
        if (!track || !rest) return [];
        return [
          { values: track.values, keys: track.values.slice(), rest: rest.values.slice(0, 4) },
        ];
      });
      const q = new THREE.Quaternion();
      const from = new THREE.Quaternion();
      const bend = (share: number): void => {
        for (const { values, keys, rest } of tracks) {
          for (let i = 0; i < keys.length; i += 4) {
            q.fromArray(keys, i);
            from.fromArray(rest).slerp(q, share).toArray(values, i);
          }
        }
      };
      const action = this.#mixer.clipAction(clip);
      const lowest = (): number => {
        action.reset().play();
        let low = Infinity;
        for (let s = 0; s < reach.samples; s++) {
          action.time = (clip.duration * s) / reach.samples;
          this.#mixer.update(0);
          this.#settle();
          model.updateMatrixWorld(true);
          for (const p of local) low = Math.min(low, at.copy(p).applyMatrix4(head.matrixWorld).y);
        }
        action.stop();
        return low;
      };
      if (tracks.length === 0 || lowest() >= reach.clearance) continue;
      let ok = 0;
      let bad = 1;
      for (let i = 0; i < 12; i++) {
        const share = (ok + bad) / 2;
        bend(share);
        if (lowest() >= reach.clearance) ok = share;
        else bad = share;
      }
      bend(ok);
      console.info(`${clip.name}: neck bends ${(ok * 100).toFixed(0)}% as far (the plush legs)`);
    }
    this.#play(0);
    this.#mixer.update(0);
    this.#settle();
    model.updateMatrixWorld(true);
  }

  #settle(): void {
    this.#body?.position.add(this.#drop);
  }

  #play(index: number): string {
    const clip = this.#clips[index];
    if (!clip) throw new Error(`No clip ${String(index)}`);
    const next = this.#mixer.clipAction(clip);
    next.reset().play();
    if (this.#action && this.#action !== next) this.#action.crossFadeTo(next, 0.3, false);
    this.#action = next;
    return clip.name;
  }
}

/**
 * One puff of its mane or tail: its mesh in its own material, whether it's its tail's, and its
 * colour, plain and in the shimmer's gleam (`band`, set when it shimmers).
 */
interface Puff {
  mesh: THREE.Mesh;
  material: THREE.MeshToonMaterial;
  tail: boolean;
  colour: THREE.Color;
  band: THREE.Color;
}

/**
 * Its mark on each side, in the middle of its barrel (Brandon, Dec 24: centred on its side, not over
 * its hip): a flat shape in its mark's colour, just proud of its coat, fixed to the bone under it so
 * it moves with it. Where that is comes from the mesh as it stands now, its plush drop included (a
 * share of `height`, which is from before the drop, floated it over its back): `along` of the way
 * from its hind hooves to its front ones, and `up` of the way from its belly to its back there.
 */
function addMarks(
  meshes: THREE.SkinnedMesh[],
  hooves: readonly THREE.Object3D[],
  mark: Traits['mark'],
  config: UnicornData,
  materials: Materials,
): void {
  const { size, along, up, out } = config.mark;
  const far = config.height * 2;
  const ray = new THREE.Raycaster();
  const hit = (from: THREE.Vector3, to: THREE.Vector3): THREE.Intersection | undefined => {
    ray.set(from, to);
    return ray.intersectObjects(meshes, false)[0];
  };
  const zs = hooves.map((hoof) => hoof.getWorldPosition(new THREE.Vector3()).z);
  const z = THREE.MathUtils.lerp(Math.min(...zs), Math.max(...zs), along);
  const back = hit(new THREE.Vector3(0, far, z), new THREE.Vector3(0, -1, 0));
  const belly = hit(new THREE.Vector3(0, -far, z), new THREE.Vector3(0, 1, 0));
  if (!back || !belly) throw new Error('Found no side for its mark');
  const y = THREE.MathUtils.lerp(belly.point.y, back.point.y, up);
  const geometry = markGeometry(mark.shape, size);
  const material = materials.get(mark.colour);
  const corners = geometry.getAttribute('position');
  for (const side of [1, -1]) {
    const inward = new THREE.Vector3(-side, 0, 0);
    const middle = hit(new THREE.Vector3(far * side, y, z), inward);
    const coat = meshes.find((mesh) => mesh === middle?.object);
    if (!middle?.face || !coat) throw new Error('Found no side for its mark');
    // Out past the widest of its coat behind the shape, so none of it sinks in.
    let widest = middle.point.x * side;
    for (let i = 0; i < corners.count; i++) {
      const at = new THREE.Vector3(far * side, y + corners.getY(i), z - corners.getX(i) * side);
      widest = Math.max(widest, (hit(at, inward)?.point.x ?? 0) * side);
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set((widest + out) * side, y, z);
    // Facing out from its side, upright.
    mesh.rotation.y = (side * Math.PI) / 2;
    boneUnder(coat, middle.face.a).attach(mesh);
  }
}

/** The bone that carries this vertex most. */
function boneUnder(mesh: THREE.SkinnedMesh, vertex: number): THREE.Bone {
  const joints = mesh.geometry.getAttribute('skinIndex');
  const weights = mesh.geometry.getAttribute('skinWeight');
  let best = 0;
  for (let k = 1; k < 4; k++)
    if (weights.getComponent(vertex, k) > weights.getComponent(vertex, best)) best = k;
  const bone = mesh.skeleton.bones[joints.getComponent(vertex, best)];
  if (!bone) throw new Error('No bone under its mark');
  return bone;
}

/** Where the mesh is, in world space, sorted by the bone that carries each vertex most. */
function skinPoints(meshes: THREE.SkinnedMesh[]): Map<THREE.Bone, THREE.Vector3[]> {
  const points = new Map<THREE.Bone, THREE.Vector3[]>();
  for (const mesh of meshes) {
    const joints = mesh.geometry.getAttribute('skinIndex');
    const weights = mesh.geometry.getAttribute('skinWeight');
    for (let i = 0; i < joints.count; i++) {
      let best = 0;
      for (let k = 1; k < 4; k++)
        if (weights.getComponent(i, k) > weights.getComponent(i, best)) best = k;
      const bone = mesh.skeleton.bones[joints.getComponent(i, best)];
      if (!bone) continue;
      const list = points.get(bone) ?? [];
      list.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
      points.set(bone, list);
    }
  }
  return points;
}

/**
 * The head's measurements: the muzzle's tip (farthest from the bone), the top (an ear's tip), its
 * length (the two apart), forward, and the face's profile: the top of the head along its middle
 * (between the ears), from the back of the skull (0) to the nose (1).
 */
interface HeadShape {
  nose: THREE.Vector3;
  top: THREE.Vector3;
  length: number;
  forward: THREE.Vector3;
  profile: (share: number) => THREE.Vector3;
}

function measureHead(
  head: THREE.Bone,
  points: Map<THREE.Bone, THREE.Vector3[]>,
  band: number,
): HeadShape {
  const origin = head.getWorldPosition(new THREE.Vector3());
  let nose: THREE.Vector3 | undefined;
  let top: THREE.Vector3 | undefined;
  for (const v of points.get(head) ?? []) {
    if (!nose || v.distanceTo(origin) > nose.distanceTo(origin)) nose = v;
    if (!top || v.y > top.y) top = v;
  }
  if (!nose || !top) throw new Error('Found no head on the horse');
  // Forward from the bone (which runs down the head's middle) to the nose; an ear's tip is off to one side.
  const forward = nose.clone().sub(origin).setY(0).normalize();
  const length = nose.distanceTo(top);
  // Along the head (forward) and across it (side), from the bone.
  const side = new THREE.Vector3(0, 1, 0).cross(forward);
  const along = (v: THREE.Vector3): number => v.clone().sub(origin).dot(forward);
  const across = (v: THREE.Vector3): number => Math.abs(v.clone().sub(origin).dot(side));
  const all = points.get(head) ?? [];
  const back = Math.min(...all.map(along));
  const front = along(nose);
  // The highest point in a thin slice across the head, near its middle: the ears stand to the side.
  const profile = (share: number): THREE.Vector3 => {
    const at = back + (front - back) * share;
    let best: THREE.Vector3 | undefined;
    for (const v of all) {
      if (Math.abs(along(v) - at) > band * length || across(v) > band * length) continue;
      if (!best || v.y > best.y) best = v;
    }
    if (!best) throw new Error(`Found no face ${String(share)} of the way to the nose`);
    return best.clone();
  };
  return { nose, top, length, forward, profile };
}

/**
 * Puts a twisted horn on the forehead, in front of the ears, standing square to the face and so
 * leaning toward the muzzle, as a drawn unicorn's does. Where that is comes from the mesh itself, so
 * it fits any proportions. Returns the horn and where its tip is now.
 */
function addHorn(
  head: THREE.Bone,
  shape: HeadShape,
  config: UnicornData,
  horns: Wardrobe['horns'],
  materials: Materials,
): { horn: Horn; tip: THREE.Vector3 } {
  const { at, lean } = config.horn;
  const length = shape.length * config.horn.length;
  const radius = shape.length * config.horn.radius;
  // The face's line, from the forehead down to the top of the muzzle; the horn stands square to it.
  const forehead = shape.profile(at);
  const face = shape.profile(config.horn.face).sub(forehead).normalize();
  const square = new THREE.Vector3().crossVectors(face, new THREE.Vector3(0, 1, 0)).normalize();
  const axis = face
    .clone()
    .applyAxisAngle(square, Math.PI / 2 + lean)
    .normalize();
  // Sunk into the forehead a little, so its base never shows a gap.
  const base = forehead.addScaledVector(axis, -radius * 0.6);

  const horn = new Horn(radius, length, config.horn, horns, materials);
  horn.mesh.position.copy(base);
  horn.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  // Keep where it is in the world now, and follow the head from here on.
  head.attach(horn.mesh);
  return { horn, tip: base.clone().addScaledVector(axis, length) };
}

/** The top of its head, in the middle, `mane.poll` of the head's length back from its horn. */
function crownOf(
  meshes: THREE.SkinnedMesh[],
  shape: HeadShape,
  config: UnicornData,
): THREE.Vector3 | undefined {
  const from = shape
    .profile(config.horn.at)
    .addScaledVector(shape.forward, -shape.length * config.mane.poll)
    .setX(0)
    .setY(config.height * 2);
  const ray = new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0));
  return ray.intersectObjects(meshes, false)[0]?.point;
}

/**
 * A fluffy mane and tail from round puffs, each fixed to the bone it sits on so it moves with every
 * clip: along the crest of the neck (each neck bone's highest point, dropped into the neck a little
 * and pushed back) and down the tail (the middle of each tail bone's part of the mesh). Its mane's
 * colours run once along the mane, from its forehead back, and once down the tail, so a rainbow
 * mane reads as one rainbow.
 */
function addFluff(
  bone: (name: string) => THREE.Bone,
  meshes: THREE.SkinnedMesh[],
  points: Map<THREE.Bone, THREE.Vector3[]>,
  shape: HeadShape,
  config: UnicornData,
  stripes: readonly string[],
  materials: Materials,
): Puff[] {
  const { mane, tail } = config;
  /** The colour of the `index`th of `count` puffs along a run (the mane, or the tail). */
  const stripe = (index: number, count: number): string => {
    const key = stripes[Math.floor((index * stripes.length) / count)];
    if (key === undefined) throw new Error('A mane needs a colour');
    return key;
  };
  // Each puff in its own material (the plush shader, so they all share one program), so its
  // shimmer can light them one at a time. Its mane's puffs first, from its forehead back.
  const made: { mesh: THREE.Mesh; material: THREE.MeshToonMaterial; order: number }[] = [];
  const puff = (
    b: THREE.Bone,
    at: THREE.Vector3,
    radius: number,
    key: string,
    order: number,
  ): THREE.Mesh => {
    const material = materials.plain(key);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 9), material);
    mesh.position.copy(at);
    // Brushing it counts as its mane (see RanchView's brushing), this share of the way along its
    // run of colours (the mane's from its forehead, or the tail's): its tufts' band (tuftColour).
    mesh.userData['hair'] = true;
    mesh.userData['hairShare'] =
      order < count ? order / count : (order - count) / tail.bones.length;
    b.attach(mesh);
    made.push({ mesh, material, order });
    return mesh;
  };
  // Each neck bone's crest: its highest point, dropped into the neck a little and pushed back.
  const crests = mane.bones.map((name, index) => {
    const b = bone(name);
    let top: THREE.Vector3 | undefined;
    for (const v of points.get(b) ?? []) if (!top || v.y > top.y) top = v;
    // The highest point its head bone carries is its brow, off to one side (its ears and the top of
    // its head ride on other bones), which hung a puff over that eye. So its head's crest is found
    // from above instead: the top of its head, in the middle, just behind its horn.
    if (name === 'Head') top = crownOf(meshes, shape, config);
    if (!top) throw new Error(`No mesh on ${name}`);
    const radius = shape.length * (mane.radius[index] ?? 0.25);
    const at = top
      .clone()
      .addScaledVector(shape.forward, -radius * mane.back)
      .setY(top.y - radius * mane.drop);
    return { bone: b, at, radius };
  });
  // A puff on each crest and one between each pair, so the mane reads as one fluffy ridge. The
  // crests run from its withers to its head; its colours run from its forehead back.
  const count = crests.length * 2 - 1;
  const fromHead = (made: number): number => count - 1 - made;
  for (const [index, crest] of crests.entries()) {
    const at = fromHead(index * 2);
    puff(crest.bone, crest.at, crest.radius, stripe(at, count), at);
    const next = crests[index + 1];
    if (next)
      puff(
        crest.bone,
        crest.at.clone().lerp(next.at, 0.5),
        (crest.radius + next.radius) / 2,
        stripe(fromHead(index * 2 + 1), count),
        fromHead(index * 2 + 1),
      );
  }
  for (const [index, name] of tail.bones.entries()) {
    const b = bone(name);
    const list = points.get(b) ?? [];
    if (list.length === 0) throw new Error(`No mesh on ${name}`);
    const middle = list
      .reduce((sum, v) => sum.add(v), new THREE.Vector3())
      .divideScalar(list.length);
    // Never in its portrait (a headshot): no need to draw it there.
    const radius = shape.length * (tail.radius[index] ?? 0.25);
    puff(b, middle, radius, stripe(index, tail.bones.length), count + index).userData['portrait'] =
      false;
  }
  return made
    .sort((a, b) => a.order - b.order)
    .map(({ mesh, material, order }) => {
      const colour = material.color.clone();
      return { mesh, material, tail: order >= count, colour, band: colour.clone() };
    });
}

/**
 * Happy closed eyes (^ ^): an arc over each of the model's eyes, fixed to the head and hidden until
 * it's content. Each eye is found from the model's own eye meshes (one each side of the head), so
 * the arcs sit where its eyes are whatever its proportions.
 */
function addClosedEyes(
  head: THREE.Bone,
  eyes: THREE.SkinnedMesh[],
  shape: HeadShape,
  config: UnicornData['eyes'],
  materials: Materials,
): THREE.Object3D[] {
  const origin = head.getWorldPosition(new THREE.Vector3());
  const up = new THREE.Vector3(0, 1, 0);
  const side = up.clone().cross(shape.forward).normalize();
  const sides = new Map<number, THREE.Vector3[]>([
    [1, []],
    [-1, []],
  ]);
  for (const mesh of eyes) {
    const count = mesh.geometry.getAttribute('position').count;
    for (let i = 0; i < count; i++) {
      const v = mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
      sides.get(v.clone().sub(origin).dot(side) >= 0 ? 1 : -1)?.push(v);
    }
  }
  const material = materials.get(config.colour, { rim: false });
  const arcs: THREE.Object3D[] = [];
  for (const [sign, points] of sides) {
    if (points.length === 0) throw new Error('Found no eye on one side of the horse');
    const box = new THREE.Box3().setFromPoints(points);
    const middle = box.getCenter(new THREE.Vector3());
    const height = box.max.y - box.min.y;
    const radius = (height * config.width) / 2;
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(radius, height * config.thickness, 6, 14, Math.PI),
      material,
    );
    // Facing out from its side of the head and partly forward (it's seen from in front, in the
    // care view), the arc's bump up; just proud of the eye.
    const out = side
      .clone()
      .multiplyScalar(sign)
      .addScaledVector(shape.forward, config.forward)
      .normalize();
    arc.position
      .copy(middle)
      .addScaledVector(out, height * 0.25)
      .addScaledVector(up, height * config.raise);
    arc.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(up.clone().cross(out), up, out),
    );
    arc.visible = false;
    head.attach(arc);
    arcs.push(arc);
  }
  return arcs;
}
