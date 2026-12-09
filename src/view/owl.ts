import * as THREE from 'three';
import type { School } from '../data';
import type { Materials } from './materials';
import { Parts } from './parts';

type OwlData = School['owl'];

/**
 * John Owliver, the owl teacher, from round shapes like Lara and the unicorns (the sticker
 * sheet's owl): a round cocoa body with a cream belly, a big round head with a cream face, round
 * eyes behind round dark glasses, an orange beak, ear tufts, soft wings at his sides, orange feet,
 * and a red bow tie. Built facing +z, his feet on the origin, everything in proportion to his
 * body's radius. He bobs as he stands, nods as he talks, tilts his head kindly at a wrong answer
 * and flaps his wings at a right one.
 */
export class Owl {
  readonly root = new THREE.Group();
  readonly #data: OwlData;
  readonly #body = new THREE.Group();
  readonly #head = new THREE.Group();
  readonly #wings: { pivot: THREE.Group; side: -1 | 1 }[] = [];
  #timeS = 0;
  #talkS = 0;
  #tiltS = 0;
  #flapS = 0;

  constructor(data: OwlData, materials: Materials) {
    this.#data = data;
    const r = data.radius;
    const c = (part: string): string => data.colours[part] ?? 'trim';
    const sphere = (radius: number, detail = 20): THREE.BufferGeometry =>
      new THREE.SphereGeometry(radius, detail, Math.round(detail * 0.75));

    // The body: a round egg, its cream belly on the front, and his feet under it.
    const body = new Parts()
      .add(sphere(r, 24), c('body'), [0, r * 1.02, 0], [0, 0, 0], [1, 1.08, 0.94])
      .add(sphere(r * 0.72), c('belly'), [0, r * 0.92, r * 0.42], [0, 0, 0], [1, 1.12, 0.62]);
    for (const side of [-1, 1]) {
      body.add(
        sphere(r * 0.16, 12),
        c('feet'),
        [side * r * 0.32, r * 0.08, r * 0.5],
        [0, 0, 0],
        [1.3, 0.55, 1.5],
      );
    }
    // His bow tie, at his neck: two bows and the knot between.
    const neck = r * 1.86;
    const bow = new THREE.ConeGeometry(r * 0.17, r * 0.3, 16);
    for (const side of [-1, 1]) {
      body.add(
        bow.clone(),
        c('tie'),
        [side * r * 0.17, neck, r * 0.72],
        [0, 0, side * (Math.PI / 2)],
      );
    }
    bow.dispose();
    body.add(sphere(r * 0.085, 12), c('tie'), [0, neck, r * 0.78]);
    for (const mesh of body.merge(materials)) this.#body.add(mesh);

    // The head, on its own so it can nod and tilt: round, with a cream face of two discs, eyes,
    // glasses, beak and ear tufts.
    const h = r * 0.78;
    const head = new Parts().add(sphere(h, 24), c('body'), [0, 0, 0], [0, 0, 0], [1.08, 0.96, 1]);
    for (const side of [-1, 1]) {
      const x = side * h * 0.38;
      head.add(sphere(h * 0.46), c('face'), [x, -h * 0.02, h * 0.62], [0, 0, 0], [1, 1, 0.5]);
      head.add(sphere(h * 0.27, 16), c('eye'), [x, h * 0.02, h * 0.82], [0, 0, 0], [1, 1, 0.6]);
      head.add(
        sphere(h * 0.14, 12),
        c('pupil'),
        [x * 0.92, h * 0.0, h * 0.96],
        [0, 0, 0],
        [1, 1, 0.6],
      );
      // Round glasses: a ring round each eye, the bridge between them, and the arms back.
      const ring = new THREE.TorusGeometry(h * 0.31, h * 0.045, 8, 28);
      head.add(ring, c('glasses'), [x, h * 0.02, h * 0.92]);
      const arm = new THREE.CylinderGeometry(h * 0.03, h * 0.03, h * 0.55, 6);
      head.add(arm, c('glasses'), [side * h * 0.72, h * 0.05, h * 0.62], [Math.PI / 2, 0, 0]);
      // An ear tuft, leaning out.
      const tuft = new THREE.ConeGeometry(h * 0.2, h * 0.45, 12);
      head.add(tuft, c('body'), [side * h * 0.6, h * 0.82, h * 0.05], [0, 0, -side * 0.45]);
    }
    const bridge = new THREE.TorusGeometry(h * 0.1, h * 0.035, 6, 12, Math.PI);
    head.add(bridge, c('glasses'), [0, h * 0.06, h * 0.98]);
    const beak = new THREE.ConeGeometry(h * 0.12, h * 0.3, 12);
    head.add(beak, c('beak'), [0, -h * 0.24, h * 1.0], [Math.PI * 0.62, 0, 0]);
    for (const mesh of head.merge(materials)) this.#head.add(mesh);
    this.#head.position.set(0, r * 1.95 + h * 0.62, 0);
    this.#body.add(this.#head);

    // His wings, each turning at its shoulder.
    for (const side of [-1, 1] as const) {
      const pivot = new THREE.Group();
      pivot.position.set(side * r * 0.86, r * 1.45, 0);
      const wing = new Parts().add(
        sphere(r * 0.42, 16),
        c('body'),
        [side * r * 0.06, -r * 0.42, 0],
        [0, 0, side * 0.12],
        [0.42, 1, 0.8],
      );
      for (const mesh of wing.merge(materials)) pivot.add(mesh);
      this.#body.add(pivot);
      this.#wings.push({ pivot, side });
    }
    this.root.add(this.#body);
  }

  /** He's started a line: he nods as he says it, for `talkS`. */
  talk(): void {
    this.#talkS = this.#data.talkS;
  }

  /** A wrong answer: a kind tilt of the head, as if to say "let's look again". */
  tilt(): void {
    this.#tiltS = 1;
  }

  /** A right answer, or the gold star: he flaps his wings for `flapS`. */
  flap(): void {
    this.#flapS = this.#data.flapS;
  }

  /** Moves him on by `dtS`. */
  update(dtS: number): void {
    const d = this.#data;
    this.#timeS += dtS;
    this.#talkS = Math.max(0, this.#talkS - dtS);
    this.#tiltS = Math.max(0, this.#tiltS - dtS);
    this.#flapS = Math.max(0, this.#flapS - dtS);
    const t = this.#timeS;
    this.#body.position.y = d.bob * (1 + Math.sin(t * Math.PI * 2 * d.bobHz));
    // Nodding while he talks, easing off at the end of his line.
    const talking = Math.min(1, this.#talkS / 0.3);
    this.#head.rotation.x = talking * d.nod * Math.max(0, Math.sin(t * Math.PI * 2 * d.nodHz));
    // A tilt that swings in and settles back over a second.
    this.#head.rotation.z = d.tilt * Math.sin(Math.PI * this.#tiltS);
    const flapping = Math.min(1, this.#flapS / 0.25);
    const beat = Math.abs(Math.sin(t * Math.PI * d.flapHz));
    for (const { pivot, side } of this.#wings) {
      pivot.rotation.z = side * flapping * d.flap * beat;
    }
  }
}
