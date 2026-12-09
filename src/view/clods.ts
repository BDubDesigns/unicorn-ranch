import * as THREE from 'three';

/**
 * Clods of dirt flying (only looks), self-contained, with no game imports (a game passes its
 * numbers, material and seeded randomness in), so it can move into qc-kit: off a shovel's blade
 * onto the heaps round a hole, or tumbling in ahead of a hand pushing the dirt back.
 *
 * Ported from Empty Your Warchest's farming station (src/stations/farming/three/clods.ts): one
 * instanced draw for them all, in the soil's colours; each arcs up and lands where it was thrown,
 * lies a moment and fades. Made for a budget phone: a fixed pool (at most `most` in the air; a new
 * one takes the oldest's place), kept in flat arrays, nothing made per frame or per throw.
 */

/** How clods look and fly (m, s; colours 0xRRGGBB, sRGB). */
export interface ClodLooks {
  /** At most this many at once. */
  most: number;
  /** Across, smallest to biggest. */
  size: readonly [number, number];
  /** How high they arc over a throw (about). */
  lift: number;
  /** How long they fly, shortest to longest. */
  flightS: readonly [number, number];
  /** How long they lie where they land, fading at the end. */
  restS: number;
  /** Their colours, from the darkest to the lightest. */
  colours: { dark: number; light: number };
}

const GRAVITY = 9.8;

export class Clods {
  readonly mesh: THREE.InstancedMesh;
  readonly #looks: ClodLooks;
  readonly #random: () => number;
  /** Each clod's place, speed, spin, size, life left, floor and shade, in flat arrays. */
  readonly #at: Float32Array;
  readonly #speed: Float32Array;
  readonly #spin: Float32Array;
  readonly #size: Float32Array;
  readonly #life: Float32Array;
  readonly #floor: Float32Array;
  /** The next one thrown takes this one's place (the oldest, once they're all out). */
  #next = 0;
  #flying = 0;
  readonly #matrix = new THREE.Matrix4();
  readonly #turn = new THREE.Quaternion();
  readonly #euler = new THREE.Euler();
  readonly #place = new THREE.Vector3();
  readonly #scale = new THREE.Vector3();
  readonly #colour = new THREE.Color();
  readonly #dark = new THREE.Color();
  readonly #light = new THREE.Color();

  constructor(looks: ClodLooks, material: THREE.Material, random: () => number) {
    this.#looks = looks;
    this.#random = random;
    const most = Math.max(1, looks.most);
    this.#at = new Float32Array(most * 3);
    this.#speed = new Float32Array(most * 3);
    this.#spin = new Float32Array(most * 3);
    this.#size = new Float32Array(most);
    this.#life = new Float32Array(most);
    this.#floor = new Float32Array(most);
    this.#dark.setHex(looks.colours.dark);
    this.#light.setHex(looks.colours.light);
    this.mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0), material, most);
    // Each its own shade between the two, set as it's thrown.
    for (let i = 0; i < most; i++) this.mesh.setColorAt(i, this.#dark);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => undefined;
  }

  /** How many are out now (flying or lying). */
  get flying(): number {
    return this.#flying;
  }

  /**
   * Throws `count` clods from (fx, fy, fz) to land round (tx, ty, tz), `spread` m about it, each
   * stopping where it lands (ty, the ground there).
   */
  throw(
    fx: number,
    fy: number,
    fz: number,
    tx: number,
    ty: number,
    tz: number,
    count: number,
    spread: number,
  ): void {
    const looks = this.#looks;
    const most = this.#life.length;
    const range = this.#range;
    for (let n = 0; n < count; n++) {
      const i = this.#next;
      this.#next = (i + 1) % most;
      const lx = tx + range(-spread, spread);
      const lz = tz + range(-spread, spread);
      const time = range(looks.flightS[0], looks.flightS[1]);
      const up = looks.lift * range(0.7, 1.3);
      const sx = fx + range(-0.02, 0.02);
      const sz = fz + range(-0.02, 0.02);
      this.#at[i * 3] = sx;
      this.#at[i * 3 + 1] = fy;
      this.#at[i * 3 + 2] = sz;
      // Up and over onto (lx, ty, lz) in `time` seconds, arcing about `up` above the higher end.
      this.#speed[i * 3] = (lx - sx) / time;
      this.#speed[i * 3 + 1] = (ty - fy + 0.5 * GRAVITY * time * time) / time + up;
      this.#speed[i * 3 + 2] = (lz - sz) / time;
      this.#spin[i * 3] = range(-9, 9);
      this.#spin[i * 3 + 1] = range(-9, 9);
      this.#spin[i * 3 + 2] = range(-9, 9);
      this.#size[i] = range(looks.size[0], looks.size[1]);
      this.#life[i] = time * 1.6 + looks.restS;
      this.#floor[i] = ty;
      this.mesh.setColorAt(i, this.#colour.copy(this.#dark).lerp(this.#light, this.#random()));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** A number from `a` to `b`, from the seeded randomness. */
  readonly #range = (a: number, b: number): number => a + this.#random() * (b - a);

  /** Moves them on by `dtS`: falling, landing, lying and fading. */
  update(dtS: number): void {
    const most = this.#life.length;
    const fade = Math.max(0.05, Math.min(0.3, this.#looks.restS));
    let shown = 0;
    for (let i = 0; i < most; i++) {
      const life = (this.#life[i] ?? 0) - dtS;
      if (life <= 0) {
        this.#life[i] = 0;
        continue;
      }
      this.#life[i] = life;
      const j = i * 3;
      let y = this.#at[j + 1] ?? 0;
      let vy = this.#speed[j + 1] ?? 0;
      const floor = this.#floor[i] ?? 0;
      if (y > floor || vy > 0) {
        vy -= GRAVITY * dtS;
        this.#at[j] = (this.#at[j] ?? 0) + (this.#speed[j] ?? 0) * dtS;
        y += vy * dtS;
        this.#at[j + 2] = (this.#at[j + 2] ?? 0) + (this.#speed[j + 2] ?? 0) * dtS;
        if (y < floor && vy < 0) {
          y = floor;
          vy = 0;
          this.#speed[j] = 0;
          this.#speed[j + 2] = 0;
        }
        this.#at[j + 1] = y;
        this.#speed[j + 1] = vy;
      }
      const size = (this.#size[i] ?? 0) * Math.min(1, life / fade);
      const moving = vy !== 0 ? life : 0;
      this.#euler.set(
        (this.#spin[j] ?? 0) * moving,
        (this.#spin[j + 1] ?? 0) * moving,
        (this.#spin[j + 2] ?? 0) * moving,
      );
      this.#turn.setFromEuler(this.#euler);
      this.#place.set(this.#at[j] ?? 0, y + size * 0.3, this.#at[j + 2] ?? 0);
      this.#scale.set(size, size * 0.8, size);
      this.#matrix.compose(this.#place, this.#turn, this.#scale);
      // Drawn in order of their slots: the colours stay with their clods.
      this.mesh.setMatrixAt(i, this.#matrix);
      shown = i + 1;
    }
    let out = 0;
    for (let i = 0; i < most; i++) if ((this.#life[i] ?? 0) > 0) out++;
    this.#flying = out;
    // The slots past the last one out aren't drawn; those before it that aren't out are drawn at
    // no size.
    for (let i = 0; i < shown; i++) {
      if ((this.#life[i] ?? 0) > 0) continue;
      this.#scale.set(0, 0, 0);
      this.#matrix.compose(this.#place.set(0, -10, 0), this.#turn.identity(), this.#scale);
      this.mesh.setMatrixAt(i, this.#matrix);
    }
    this.mesh.count = shown;
    if (shown > 0) this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** None out any more. */
  clear(): void {
    this.#life.fill(0);
    this.#flying = 0;
    this.mesh.count = 0;
  }
}
