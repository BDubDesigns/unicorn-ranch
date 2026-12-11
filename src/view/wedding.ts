import * as THREE from 'three';
import { archPoint } from '../core/wedding';
import type { Wedding } from '../core/wedding';
import type { GameData } from '../data';
import type { Materials } from './materials';
import { Owl } from './owl';
import { Pops } from './pops';

/** What the wedding view needs of each of the couple as drawn: where it stands, its head, its neck. */
export interface Partner {
  forehead: THREE.Vector3;
  /** The middle of its neck (inside it). */
  neck: THREE.Vector3;
  /** Where it stands (its hooves' middle). */
  at: THREE.Vector3;
}

/** How many points round a loop its line is worked out at, and a glow's tube is built from. */
const AROUND = 64;
/** How many sides a glow's tube has. */
const SIDES = 6;
/** The turn from one flower to the next round the garland's line (the golden angle: never in rows). */
const WIND = 2.4;

/**
 * The wedding as drawn (queue 24): John Owliver, who flutters down onto his tall stump under the
 * arch as they come and nods along to his lines; the flower garland, a lei packed with flowers,
 * waiting in front of the couple (a pulsing ring in the see-through green of her cues, and the
 * same green round both their necks, where it goes) till she taps it or drags it onto them, then
 * gliding over both their necks and staying there, draped, as they nuzzle; petals bursting as it
 * lands; hearts swirling between them before the pop; and the pop where their foal appears. Looks
 * only: the rules (core/wedding.ts) say what's happening.
 */
export class WeddingView {
  readonly group = new THREE.Group();
  readonly owl: Owl;
  readonly #data: GameData;
  readonly #garland = new THREE.Group();
  /** The garland's flowers, a mesh of instances for each colour, and its leaves. */
  readonly #blooms: THREE.InstancedMesh[] = [];
  readonly #leaves: THREE.InstancedMesh;
  /** The green of her cues: round the garland as it waits, and round both necks, where it goes. */
  readonly #glow: Tube;
  readonly #target: Tube;
  readonly #petals: Pops;
  readonly #hearts: Pops;
  readonly #pop: Pops;
  /** Where the owl sits on his stump, and how far through fluttering down onto it (s). */
  readonly #perch: THREE.Vector3;
  #hopS = Infinity;
  #timeS = 0;
  /** Where the garland is, 0 waiting to 1 over their necks, and the phase drawn last. */
  #placed = 0;
  #phase: Wedding['phase'] | null = null;
  /** Dragged by her finger (in the world), or null. */
  #held: THREE.Vector3 | null = null;
  #heartS = 0;
  /** The garland's middle, and how far out its flowers are from it as it waits (m), as drawn. */
  readonly #middle = new THREE.Vector3();
  #reach = 0;
  /** The garland's line as it waits and as it lies draped, `AROUND` points round each. */
  readonly #ring = points(AROUND);
  readonly #drape = points(AROUND);

  constructor(data: GameData, materials: Materials) {
    this.#data = data;
    const { garland, places } = data.wedding;
    const [sx, sz] = archPoint(0, places.stump, data);
    this.#perch = new THREE.Vector3(sx, places.perch, sz);
    this.owl = new Owl(data.school.owl, materials);
    this.owl.root.position.copy(this.#perch);
    this.owl.root.rotation.y = data.ranch.spots.arch.yaw;
    this.group.add(this.owl.root);
    // The garland: a big flower and a small one in turn all the way round, each colour's flowers
    // one mesh of instances (a lei is hundreds of petals; this is five draw calls), placed each
    // frame along its line (see `#showGarland`).
    const flower = new THREE.IcosahedronGeometry(1, 1);
    const each = Math.ceil((garland.count * 2) / garland.colours.length);
    for (const colour of garland.colours) {
      const mesh = new THREE.InstancedMesh(flower, materials.get(colour), each);
      mesh.frustumCulled = false;
      this.#blooms.push(mesh);
      this.#garland.add(mesh);
    }
    this.#leaves = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      materials.get(garland.leafColour),
      garland.count,
    );
    this.#leaves.frustumCulled = false;
    this.#garland.add(this.#leaves);
    const { glow } = data.scene;
    const green = new THREE.MeshBasicMaterial({
      color: materials.colour(glow.colour),
      transparent: true,
      opacity: glow.opacity * 0.6,
      depthWrite: false,
    });
    this.#glow = new Tube(green);
    this.#target = new Tube(green);
    this.#garland.add(this.#glow.mesh, this.#target.mesh);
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

  /** The garland's flowers, for a tap to hit while it waits for her. */
  get garlandTargets(): THREE.Object3D[] {
    return this.#phase === 'garland' && this.#held === null ? [...this.#blooms] : [];
  }

  /** Where the garland is (its middle, in the world). */
  garlandAt(target: THREE.Vector3): THREE.Vector3 {
    return target.copy(this.#middle);
  }

  /** How far out from its middle the garland's flowers reach as it waits (m): all of it's hers to tap. */
  get garlandReach(): number {
    return this.#reach;
  }
  /** Whether the garland's drawn (from the owl asking for it till their foal pops). */
  get garlandShown(): boolean {
    return this.#garland.visible;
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
    // The owl flutters down onto his stump as they come.
    if (was !== phase && phase === 'walk') {
      this.#hopS = 0;
      this.owl.flap();
    }
    this.#hopS += dtS;
    const hopT = Math.min(1, this.#hopS / 0.6);
    this.owl.root.position.copy(this.#perch);
    this.owl.root.position.y += (1 - hopT) * (1 - hopT) * 0.7;
    this.owl.root.visible = this.#hopS > 0;
    if (was !== phase && phase === 'vows') this.owl.flap();
    this.owl.update(dtS);
    this.#showGarland(phase, couple, dtS);
    // Petals burst as it lands on them; hearts swirl between them; the pop as their foal comes.
    const [a, b] = couple;
    const between = a && b ? a.neck.clone().lerp(b.neck, 0.5) : null;
    if (was === 'garland' && phase === 'nuzzle' && between) {
      this.#petals.burst(between.clone().setY(between.y + 0.6), 1, undefined, 1);
    }
    if (phase === 'hearts' && between) {
      this.#heartS -= dtS;
      if (this.#heartS <= 0) {
        this.#heartS = 0.3;
        this.#hearts.burst(between.clone().setY(between.y + 0.2), 1, 3, 1);
      }
    }
    if (was === 'hearts' && phase === 'reveal' && foalAt) {
      this.#pop.burst(foalAt.clone().setY(0.4), 1.4);
    }
  }

  /**
   * The garland: waiting in front of them (a ring, facing her, pulsing in its green glow, the same
   * green round both their necks where it goes), or in her finger, or gliding over both their
   * necks and staying there, draped: lying from behind one's neck to behind the other's, on top of
   * their manes, hanging lower along its sides. It follows their necks as they nuzzle, and through
   * the hearts; it's gone as their foal pops.
   */
  #showGarland(phase: Wedding['phase'], couple: readonly Partner[], dtS: number): void {
    const { garland } = this.#data.wedding;
    const waiting = phase === 'garland';
    // Not till the owl asks for it; and over their necks only once she's placed it.
    const before = phase === 'walk' || phase === 'vows';
    // And gone as their foal pops: under the sparkles, the view going in to the foal's card (never
    // stretched between them as they step apart, nor slipping onto one of them).
    const after = phase === 'reveal' || phase === 'naming';
    this.#garland.visible = !before && !after;
    if (before || after) {
      this.#glow.mesh.visible = false;
      this.#target.mesh.visible = false;
      return;
    }
    if (!waiting) this.#placed = Math.min(1, this.#placed + dtS / garland.placeS);
    const t = this.#placed * this.#placed * (3 - 2 * this.#placed);
    const pulse = waiting
      ? 1 + garland.pulse * Math.max(0, Math.sin((this.#timeS * Math.PI * 2) / garland.pulseS))
      : 1;
    // Its line as it waits: a ring, upright, facing out of the arch's front.
    const wait = this.#held ?? this.waiting(new THREE.Vector3());
    const yaw = this.#data.ranch.spots.arch.yaw;
    const across = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const radius = garland.radius * pulse;
    for (const [i, p] of this.#ring.entries()) {
      const angle = (i / AROUND) * Math.PI * 2;
      p.copy(wait).addScaledVector(across, Math.cos(angle) * radius);
      p.y += Math.sin(angle) * radius;
    }
    // And draped: an oval round both necks, high over each neck, lower along its sides.
    const [a, b] = couple;
    const draped = a !== undefined && b !== undefined;
    const middle = wait.clone();
    if (draped) {
      const along = b.neck.clone().sub(a.neck).setY(0);
      const far = b.neck;
      const long = far.distanceTo(a.neck) / 2 + garland.over;
      along.normalize();
      const side = new THREE.Vector3(-along.z, 0, along.x);
      const over = a.neck.clone().lerp(far, 0.5);
      for (const [i, p] of this.#drape.entries()) {
        const angle = (i / AROUND) * Math.PI * 2;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        p.copy(over)
          .addScaledVector(along, cos * long)
          .addScaledVector(side, sin * garland.wide);
        p.y = THREE.MathUtils.lerp(a.neck.y, far.y, (cos + 1) / 2);
        p.y += garland.lift - garland.sag * sin * sin;
      }
      middle.lerp(over.setY(over.y + garland.lift - garland.sag / 2), t);
    }
    this.#middle.copy(middle);
    this.#reach = radius + garland.flower;
    // Its flowers, evenly along it (a real lei's the same length waiting or worn: no gaps opening
    // as it's stretched round them), each a little off its line, winding round it.
    const ring = evenly(this.#ring);
    const drape = draped ? evenly(this.#drape) : ring;
    const count = garland.count * 2;
    const place = new THREE.Matrix4();
    const at = new THREE.Vector3();
    const out = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const still = new THREE.Quaternion();
    const used = this.#blooms.map(() => 0);
    let leaves = 0;
    for (let j = 0; j < count; j++) {
      const u = j / count;
      at.lerpVectors(ring(u), drape(u), t);
      out.copy(at).sub(middle).normalize();
      const turn = j * WIND;
      at.addScaledVector(out, Math.cos(turn) * garland.thick);
      at.addScaledVector(up, Math.sin(turn) * garland.thick);
      const big = j % 2 === 0;
      const size = garland.flower * (big ? 1 : garland.small);
      // (Big ones in turn through the colours; each small one the colour two on from its big one.)
      const colour = (Math.floor(j / 2) + (big ? 0 : 2)) % this.#blooms.length;
      const mesh = this.#blooms[colour];
      const index = used[colour] ?? 0;
      if (mesh && index < mesh.count) {
        mesh.setMatrixAt(index, place.compose(at, still, new THREE.Vector3(size, size, size)));
        used[colour] = index + 1;
      }
      if (big && leaves < this.#leaves.count) {
        // A leaf under each big flower, toward the garland's inside.
        at.addScaledVector(out, -garland.flower * 0.8).addScaledVector(up, -garland.flower * 0.5);
        const leaf = garland.leaf;
        this.#leaves.setMatrixAt(
          leaves++,
          place.compose(at, still, new THREE.Vector3(leaf, leaf, leaf)),
        );
      }
    }
    for (const [i, mesh] of this.#blooms.entries()) {
      // (Any left over, tucked away to nothing.)
      for (let k = used[i] ?? 0; k < mesh.count; k++) mesh.setMatrixAt(k, place.makeScale(0, 0, 0));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
    }
    this.#leaves.instanceMatrix.needsUpdate = true;
    // Her cues, while it waits: round it, and round both necks, where it goes.
    this.#glow.mesh.visible = waiting;
    this.#target.mesh.visible = waiting && draped && this.#held === null;
    if (waiting) this.#glow.along(this.#ring, garland.flower * 1.6);
    if (waiting && draped) this.#target.along(this.#drape, garland.target * pulse);
  }
}

/** `count` points, to be set. */
function points(count: number): THREE.Vector3[] {
  return Array.from({ length: count }, () => new THREE.Vector3());
}

/**
 * A closed line through `line`'s points, by how far round it (0 to 1, by length: evenly spaced
 * shares are evenly spaced along it, however it's stretched).
 */
function evenly(line: readonly THREE.Vector3[]): (u: number) => THREE.Vector3 {
  const lengths = [0];
  for (const [i, p] of line.entries()) {
    const next = line[(i + 1) % line.length] ?? p;
    lengths.push((lengths[i] ?? 0) + p.distanceTo(next));
  }
  const whole = lengths[line.length] ?? 1;
  const at = new THREE.Vector3();
  let i = 0;
  // (Asked in order round it, so the search carries on from the last.)
  return (u) => {
    const d = (u % 1) * whole;
    if ((lengths[i] ?? 0) > d) i = 0;
    while (i < line.length - 1 && (lengths[i + 1] ?? whole) < d) i++;
    const from = lengths[i] ?? 0;
    const span = (lengths[i + 1] ?? whole) - from || 1;
    const a = line[i] ?? at;
    const b = line[(i + 1) % line.length] ?? a;
    return at.lerpVectors(a, b, (d - from) / span);
  };
}

/** A see-through tube along a closed line that changes every frame (one of her green cues). */
class Tube {
  readonly mesh: THREE.Mesh;
  readonly #at: THREE.BufferAttribute;

  constructor(material: THREE.Material) {
    const geometry = new THREE.BufferGeometry();
    this.#at = new THREE.BufferAttribute(new Float32Array(AROUND * SIDES * 3), 3);
    this.#at.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.#at);
    const index: number[] = [];
    for (let i = 0; i < AROUND; i++) {
      for (let k = 0; k < SIDES; k++) {
        const a = i * SIDES + k;
        const b = i * SIDES + ((k + 1) % SIDES);
        const c = ((i + 1) % AROUND) * SIDES + k;
        const d = ((i + 1) % AROUND) * SIDES + ((k + 1) % SIDES);
        index.push(a, c, b, b, c, d);
      }
    }
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    // (A cue, not a thing: a tap goes to what it's round.)
    this.mesh.raycast = () => undefined;
  }

  /** Lays it along `line` (`AROUND` points, in the world), `thick` m thick. */
  along(line: readonly THREE.Vector3[], thick: number): void {
    const middle = new THREE.Vector3();
    for (const p of line) middle.addScaledVector(p, 1 / line.length);
    const ahead = new THREE.Vector3();
    const out = new THREE.Vector3();
    const across = new THREE.Vector3();
    for (const [i, p] of line.entries()) {
      const next = line[(i + 1) % line.length] ?? p;
      const last = line[(i + line.length - 1) % line.length] ?? p;
      ahead.copy(next).sub(last).normalize();
      out.copy(p).sub(middle);
      out.addScaledVector(ahead, -out.dot(ahead)).normalize();
      across.crossVectors(ahead, out);
      for (let k = 0; k < SIDES; k++) {
        const angle = (k / SIDES) * Math.PI * 2;
        this.#at.setXYZ(
          i * SIDES + k,
          p.x + (out.x * Math.cos(angle) + across.x * Math.sin(angle)) * thick,
          p.y + (out.y * Math.cos(angle) + across.y * Math.sin(angle)) * thick,
          p.z + (out.z * Math.cos(angle) + across.z * Math.sin(angle)) * thick,
        );
      }
    }
    this.#at.needsUpdate = true;
  }
}
