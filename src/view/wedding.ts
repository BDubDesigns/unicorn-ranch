import * as THREE from 'three';
import { archPoint } from '../core/wedding';
import type { Wedding } from '../core/wedding';
import type { GameData } from '../data';
import type { Materials } from './materials';
import { Owl } from './owl';
import { Pops } from './pops';

/** What the wedding view needs of each of the couple as drawn: where its head is. */
export interface Partner {
  forehead: THREE.Vector3;
  /** Where it stands (its hooves' middle). */
  at: THREE.Vector3;
}

/**
 * The wedding as drawn (queue 24): John Owliver, who hops up onto his stump in front of the arch
 * as they come and nods along to his lines; the flower garland, waiting in front of the couple
 * (pulsing, with the see-through green of her cues round it) till she taps it or drags it onto
 * them, then gliding over both their necks and staying there; petals bursting as it lands; hearts
 * swirling between them before the pop; and the pop where their foal appears. Looks only: the
 * rules (core/wedding.ts) say what's happening.
 */
export class WeddingView {
  readonly group = new THREE.Group();
  readonly owl: Owl;
  readonly #data: GameData;
  readonly #garland = new THREE.Group();
  readonly #flowers: THREE.Mesh[] = [];
  readonly #glow: THREE.Mesh;
  readonly #petals: Pops;
  readonly #hearts: Pops;
  readonly #pop: Pops;
  /** Where the owl sits on his stump, and how far through his hop up (s). */
  readonly #perch: THREE.Vector3;
  #hopS = Infinity;
  #timeS = 0;
  /** Where the garland is, 0 waiting to 1 over their necks, and the phase drawn last. */
  #placed = 0;
  #phase: Wedding['phase'] | null = null;
  /** Dragged by her finger (in the world), or null. */
  #held: THREE.Vector3 | null = null;
  #heartS = 0;

  constructor(data: GameData, materials: Materials) {
    this.#data = data;
    const { garland, places } = data.wedding;
    const [sx, sz] = archPoint(0, places.stump, data);
    this.#perch = new THREE.Vector3(sx, 0.3, sz);
    this.owl = new Owl(data.school.owl, materials);
    this.owl.root.position.copy(this.#perch);
    this.owl.root.rotation.y = data.ranch.spots.arch.yaw;
    this.group.add(this.owl.root);
    // The garland: a ring of flowers, a leaf behind each, laid out (and stretched) as it's shown.
    const flower = new THREE.IcosahedronGeometry(garland.flower, 1);
    const leaf = new THREE.IcosahedronGeometry(garland.leaf, 0);
    for (let i = 0; i < garland.count; i++) {
      const colour = garland.colours[i % garland.colours.length] ?? 'cloud';
      const bloom = new THREE.Mesh(flower, materials.get(colour));
      const green = new THREE.Mesh(leaf, materials.get(garland.leafColour));
      green.position.set(garland.flower * 0.7, -garland.flower * 0.5, -garland.flower * 0.4);
      bloom.add(green);
      this.#flowers.push(bloom);
      this.#garland.add(bloom);
    }
    const { glow } = data.scene;
    this.#glow = new THREE.Mesh(
      new THREE.TorusGeometry(garland.radius, garland.flower * 1.6, 8, 32),
      new THREE.MeshBasicMaterial({
        color: materials.colour(glow.colour),
        transparent: true,
        opacity: glow.opacity * 0.6,
        depthWrite: false,
      }),
    );
    this.#garland.add(this.#glow);
    this.group.add(this.#garland);
    this.#petals = new Pops({ ...data.wedding.petals }, 'sparkle', materials, [
      data.wedding.petals.colour,
      ...garland.colours,
    ]);
    this.#hearts = new Pops({ ...data.wedding.hearts }, 'heart', materials);
    this.#pop = new Pops({ ...data.wedding.pop }, 'sparkle', materials);
    this.group.add(this.#petals.group, this.#hearts.group, this.#pop.group);
    this.group.visible = false;
  }

  /** The garland's meshes, for a tap to hit while it waits for her. */
  get garlandTargets(): THREE.Object3D[] {
    return this.#phase === 'garland' && this.#held === null ? [this.#garland] : [];
  }

  /** Where the garland is (its middle, in the world). */
  garlandAt(target: THREE.Vector3): THREE.Vector3 {
    return this.#garland.getWorldPosition(target);
  }

  /** Her finger has the garland, here (in the world), or has let it go (null). */
  hold(at: THREE.Vector3 | null): void {
    this.#held = at?.clone() ?? null;
  }

  get holding(): boolean {
    return this.#held !== null;
  }

  /** Where the garland waits for her (in the world). */
  waiting(target: THREE.Vector3): THREE.Vector3 {
    const { wait } = this.#data.wedding.garland;
    const [x, z] = archPoint(wait[0], wait[2], this.#data);
    return target.set(x, wait[1], z);
  }

  /**
   * Draws the wedding as it is now: hidden with none (or only the picker up), the owl hopping up
   * as the couple come, the garland waiting for her or over their necks, the bursts.
   */
  show(
    wedding: Wedding | null,
    couple: readonly Partner[],
    foalAt: THREE.Vector3 | null,
    camera: THREE.Camera,
    dtS: number,
  ): void {
    const phase = wedding?.phase ?? null;
    const on = phase !== null && phase !== 'pick' && phase !== 'family';
    this.group.visible = on;
    const was = this.#phase;
    this.#phase = phase;
    this.#timeS += dtS;
    this.#petals.update(dtS, camera);
    this.#hearts.update(dtS, camera);
    this.#pop.update(dtS, camera);
    if (!on) {
      this.#placed = 0;
      this.#held = null;
      this.#hopS = Infinity;
      return;
    }
    // The owl hops up onto his stump as they come.
    if (was !== phase && phase === 'walk') this.#hopS = 0;
    this.#hopS += dtS;
    const hopT = Math.min(1, this.#hopS / 0.5);
    this.owl.root.position.copy(this.#perch);
    this.owl.root.position.y += Math.sin(hopT * Math.PI) * 0.35 - (1 - hopT) * 0.3;
    this.owl.root.visible = this.#hopS > 0;
    if (was !== phase && phase === 'vows') this.owl.flap();
    this.owl.update(dtS);
    this.#showGarland(phase, couple, dtS);
    // Petals burst as it lands on them; hearts swirl between them; the pop as their foal comes.
    const middle = midpoint(couple);
    if (was === 'garland' && phase === 'nuzzle' && middle) {
      this.#petals.burst(
        middle.clone().setY(this.#data.wedding.garland.neck + 0.5),
        1,
        undefined,
        1,
      );
    }
    if (phase === 'hearts' && middle) {
      this.#heartS -= dtS;
      if (this.#heartS <= 0) {
        this.#heartS = 0.3;
        const swirl = middle.clone().setY(this.#data.wedding.garland.neck + 0.2);
        this.#hearts.burst(swirl, 1, 3, 1);
      }
    }
    if (was === 'hearts' && phase === 'reveal' && foalAt) {
      this.#pop.burst(foalAt.clone().setY(0.4), 1.4);
    }
  }

  /**
   * The garland: waiting in front of them (round, facing her, pulsing in its green glow), or in her
   * finger, or gliding over both their necks and staying there (stretched long, lying round them).
   */
  #showGarland(phase: Wedding['phase'], couple: readonly Partner[], dtS: number): void {
    const { garland } = this.#data.wedding;
    const waiting = phase === 'garland';
    // Not till the owl asks for it; and over their necks only once she's placed it.
    const before = phase === 'walk' || phase === 'vows';
    this.#garland.visible = !before;
    if (before) return;
    if (!waiting) this.#placed = Math.min(1, this.#placed + dtS / garland.placeS);
    const t = this.#placed * this.#placed * (3 - 2 * this.#placed);
    const wait = this.#held ?? this.waiting(new THREE.Vector3());
    const [a, b] = couple;
    const necks: [THREE.Vector3, THREE.Vector3] | null =
      a && b ? [neck(a, garland.neck), neck(b, garland.neck)] : null;
    const over = necks ? necks[0].clone().lerp(necks[1], 0.5) : wait;
    this.#garland.position.lerpVectors(wait, over, t);
    // Round and upright while it waits; long and lying flat round both necks once it's on.
    const span = necks ? necks[0].distanceTo(necks[1]) / 2 / garland.radius + 1 : garland.stretch;
    const long = 1 + (span - 1) * t;
    const yaw = necks ? Math.atan2(-(necks[1].z - necks[0].z), necks[1].x - necks[0].x) : 0;
    this.#garland.rotation.set(
      (Math.PI / 2) * t,
      yaw * t + this.#data.ranch.spots.arch.yaw * (1 - t),
      0,
      'YXZ',
    );
    const pulse = waiting
      ? 1 + garland.pulse * Math.max(0, Math.sin((this.#timeS * Math.PI * 2) / garland.pulseS))
      : 1;
    this.#garland.scale.setScalar(pulse);
    for (const [i, bloom] of this.#flowers.entries()) {
      const angle = (i / this.#flowers.length) * Math.PI * 2;
      bloom.position.set(
        Math.cos(angle) * garland.radius * long,
        Math.sin(angle) * garland.radius,
        0,
      );
    }
    this.#glow.visible = waiting;
    this.#glow.scale.set(1, 1, 1);
  }
}

/** The middle of the couple, on the ground. */
function midpoint(couple: readonly Partner[]): THREE.Vector3 | null {
  const [a, b] = couple;
  return a && b ? a.at.clone().lerp(b.at, 0.5) : null;
}

/** Where a garland goes round one's neck: under its forehead, back toward its body, `y` m up. */
function neck(partner: Partner, y: number): THREE.Vector3 {
  return partner.forehead.clone().lerp(partner.at, 0.35).setY(y);
}
