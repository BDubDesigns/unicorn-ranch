import * as THREE from 'three';
import type { School } from '../data';
import type { Materials } from './materials';
import { Parts } from './parts';

type OwlData = School['owl'];
type Triple = readonly [number, number, number];

/** A round shape stretched along its axes: its middle and its three radii. */
interface Egg {
  at: Triple;
  radii: Triple;
}

/** How far forward (z) an egg's front is at (x, y): where something on its front sits. */
function front(egg: Egg, x: number, y: number): number {
  const [cx, cy, cz] = egg.at;
  const [rx, ry, rz] = egg.radii;
  const inside = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2;
  return cz + rz * Math.sqrt(Math.max(0, inside));
}

/**
 * John Owliver, the owl teacher, a round plush toy like Lara and the unicorns: a short egg of a
 * body with a cream belly and soft feather marks, a big head straight on it (no neck) nearly all
 * face: a cream disc round each eye inside a darker rim, big eyes close together behind round dark
 * glasses, and a small hooked beak between and just under them. Ear tufts, wings folded at his
 * sides, three toes on each foot gripping his stool, and a red bow tie under his face. Built facing
 * +z, his feet on the origin, the same either side of his middle, everything in proportion to his
 * body's radius, and every part set on the surface it sits on (the last owl's were set by eye, and
 * sank into him or floated off). He bobs as he stands, nods as he talks, his beak going while he's
 * speaking (`speaking`), tilts his head kindly at a wrong answer and flaps his wings at a right
 * one.
 */
export class Owl {
  readonly root = new THREE.Group();
  /** Whether one of his lines is playing: his beak opens and shuts while it is. */
  speaking = false;
  readonly #data: OwlData;
  readonly #body = new THREE.Group();
  readonly #head = new THREE.Group();
  /** The two halves of his beak, top and bottom, each hinged where it meets his face. */
  readonly #bill = new THREE.Group();
  readonly #jaw = new THREE.Group();
  readonly #wings: { pivot: THREE.Group; side: -1 | 1 }[] = [];
  #timeS = 0;
  #talkS = 0;
  #tiltS = 0;
  #flapS = 0;
  /** How long he's been speaking this line (s): his beak starts each one shut. */
  #spokenS = 0;

  constructor(data: OwlData, materials: Materials) {
    this.#data = data;
    const r = data.radius;
    const c = (part: string): string => data.colours[part] ?? 'trim';
    const sphere = (radius: number, detail = 20): THREE.BufferGeometry =>
      new THREE.SphereGeometry(radius, detail, Math.round(detail * 0.75));
    const times = (v: Triple, by: number): Triple => [v[0] * by, v[1] * by, v[2] * by];
    /** An egg's shape, added to a pile in a colour. */
    const egg = (parts: Parts, colour: string, shape: Egg, detail = 20): void => {
      parts.add(sphere(1, detail), colour, times(shape.at, r), [0, 0, 0], times(shape.radii, r));
    };

    // The body: a short round egg, a cream belly swelling out of its front, and feather marks on
    // the belly, in rows.
    const torso: Egg = { at: [0, 0.94, 0], radii: [0.96, 0.96, 0.86] };
    const belly: Egg = { at: [0, 0.74, 0.2], radii: [0.7, 0.72, 0.73] };
    const body = new Parts();
    egg(body, c('body'), torso, 28);
    egg(body, c('belly'), belly, 24);
    for (const [y, xs] of [
      [0.98, [-0.2, 0.2]],
      [0.76, [-0.34, 0, 0.34]],
      [0.54, [-0.2, 0.2]],
    ] as const) {
      for (const x of xs) {
        // A scallop: the bottom half of a ring, lying on the belly.
        const mark = new THREE.TorusGeometry(r * 0.085, r * 0.024, 6, 12, Math.PI);
        body.add(mark, c('marks'), times([x, y, front(belly, x, y - 0.04)], r), [0, 0, Math.PI]);
      }
    }
    // His feet: three toes each, fanned out along the seat and curling over its edge.
    for (const side of [-1, 1]) {
      for (const fan of [-1, 0, 1]) {
        const turn = side * 0.12 + fan * 0.42;
        const reach = fan === 0 ? 0.3 : 0.25;
        const heel: Triple = [side * 0.34, 0.06, 0.7];
        const toe: Triple = [
          heel[0] + Math.sin(turn) * reach * 0.5,
          heel[1],
          heel[2] + Math.cos(turn) * reach * 0.5,
        ];
        body.add(
          sphere(r, 12),
          c('feet'),
          times(toe, r),
          [0, turn, 0],
          [0.075, 0.07, reach * 0.62],
        );
        const tip: Triple = [
          heel[0] + Math.sin(turn) * reach,
          0.03,
          heel[2] + Math.cos(turn) * reach,
        ];
        egg(body, c('feet'), { at: tip, radii: [0.07, 0.075, 0.07] }, 10);
      }
    }
    // His bow tie, on his chest under his face: two bows and the knot between.
    const tieY = 1.2;
    const tieZ = front(torso, 0, tieY) + 0.1;
    const bow = new THREE.ConeGeometry(r * 0.19, r * 0.34, 16);
    for (const side of [-1, 1]) {
      body.add(
        bow.clone(),
        c('tie'),
        [side * r * 0.2, r * tieY, r * (tieZ - 0.03)],
        [0, side * 0.3, side * (Math.PI / 2)],
        [1, 1, 0.6],
      );
    }
    bow.dispose();
    egg(body, c('tie'), { at: [0, tieY, tieZ], radii: [0.1, 0.1, 0.08] }, 12);
    for (const mesh of body.merge(materials)) this.#body.add(mesh);

    // The head, on its own so it can nod and tilt: big and round, wider than it's tall. Its face
    // is a cream disc round each eye, the two running together, inside a darker rim.
    const skull: Egg = { at: [0, 0, 0], radii: [1.08, 0.98, 1.0] };
    const head = new Parts();
    egg(head, c('body'), skull, 28);
    const eyeX = 0.37;
    const eyeY = 0.04;
    // (Each side's, mirrored: these are his left's.)
    const disc: Egg = { at: [0.38, -0.04, 0.72], radii: [0.64, 0.66, 0.36] };
    const rim: Egg = { at: [0.4, -0.04, 0.6], radii: [0.72, 0.76, 0.42] };
    for (const side of [-1, 1]) {
      const x = side * eyeX;
      egg(head, c('rim'), { at: [side * rim.at[0], rim.at[1], rim.at[2]], radii: rim.radii }, 32);
      const face: Egg = { at: [side * disc.at[0], disc.at[1], disc.at[2]], radii: disc.radii };
      egg(head, c('face'), face, 32);
      // A big eye on the disc, a dark pupil nearly filling it, and a glint.
      const eyeZ = front(face, x, eyeY);
      egg(head, c('eye'), { at: [x, eyeY, eyeZ - 0.03], radii: [0.25, 0.25, 0.08] }, 20);
      const pupilX = x - side * 0.03;
      egg(head, c('pupil'), { at: [pupilX, eyeY, eyeZ + 0.02], radii: [0.16, 0.16, 0.06] }, 16);
      egg(
        head,
        c('eye'),
        { at: [pupilX + 0.06, eyeY + 0.07, eyeZ + 0.065], radii: [0.05, 0.05, 0.02] },
        8,
      );
      // Round glasses: a ring in front of each eye, and an arm back to the side of his head.
      const glassZ = eyeZ + 0.09;
      const ring = new THREE.TorusGeometry(r * 0.3, r * 0.04, 8, 32);
      head.add(ring, c('glasses'), [x * r, eyeY * r, glassZ * r]);
      const from = new THREE.Vector3(x + side * 0.3, eyeY, glassZ);
      const to = new THREE.Vector3(side * 1.07, eyeY + 0.08, -0.05);
      const arm = new THREE.CylinderGeometry(r * 0.028, r * 0.028, r * from.distanceTo(to), 6);
      const along = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        to.clone().sub(from).normalize(),
      );
      const turned = new THREE.Euler().setFromQuaternion(along);
      const mid = from
        .clone()
        .add(to)
        .multiplyScalar(0.5 * r);
      head.add(arm, c('glasses'), [mid.x, mid.y, mid.z], [turned.x, turned.y, turned.z]);
      // An ear tuft, leaning out, its foot sunk in his head.
      head.add(
        sphere(r, 14),
        c('rim'),
        [side * r * 0.72, r * 0.84, 0],
        [0, 0, -side * 0.6],
        [0.22, 0.34, 0.16],
      );
    }
    // The bridge of his glasses.
    const glassZ = front(disc, eyeX, eyeY) + 0.09;
    const bridge = new THREE.TorusGeometry(r * 0.07, r * 0.032, 6, 12, Math.PI);
    head.add(bridge, c('glasses'), [0, r * (eyeY + 0.02), r * glassZ]);
    for (const mesh of head.merge(materials)) this.#head.add(mesh);
    // His beak, between and just under his eyes: small and hooked, pointing out and down from his
    // face, its two halves hinged where they meet it. Shut, the bottom half's tucked inside the
    // top; as he speaks the top lifts a little and the bottom swings down, and the dark inside of
    // his mouth shows between them.
    const beakY = -0.28;
    const hinge = new THREE.Vector3(0, beakY, front(disc, 0, beakY) - 0.04).multiplyScalar(r);
    const slope = 2.09;
    /** A point `m` along the beak from its hinge, and `up` off its middle towards its top. */
    const along = (m: number, up = 0): Triple => [
      0,
      r * (m * Math.cos(slope) + up * Math.sin(slope)),
      r * (m * Math.sin(slope) - up * Math.cos(slope)),
    ];
    const upper = new Parts().add(
      new THREE.ConeGeometry(r * 0.2, r * 0.5, 14),
      c('beak'),
      along(0.25),
      [slope, 0, 0],
    );
    for (const mesh of upper.merge(materials)) this.#bill.add(mesh);
    const lower = new Parts()
      .add(new THREE.ConeGeometry(r * 0.155, r * 0.38, 12), c('beak'), along(0.19), [slope, 0, 0])
      .add(sphere(r, 10), c('mouth'), along(0.155, 0.035), [slope, 0, 0], [0.105, 0.13, 0.09]);
    for (const mesh of lower.merge(materials)) this.#jaw.add(mesh);
    this.#bill.position.copy(hinge);
    this.#jaw.position.copy(hinge);
    this.#jaw.position.y -= r * 0.035;
    this.#head.add(this.#bill, this.#jaw);
    this.#head.position.set(0, r * 2.02, 0);
    this.#body.add(this.#head);

    // His wings, folded at his sides, each turning at its shoulder.
    for (const side of [-1, 1] as const) {
      const pivot = new THREE.Group();
      pivot.position.set(side * r * 0.8, r * 1.42, 0);
      const wing = new Parts().add(
        sphere(r, 16),
        c('rim'),
        [side * r * 0.14, -r * 0.56, -r * 0.02],
        [0, 0, side * 0.14],
        [0.2, 0.66, 0.5],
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

  /** How far open his beak is, as drawn (radians; 0 is shut). */
  get beakOpen(): number {
    return this.#jaw.rotation.x;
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
    // His beak: while he's speaking, open and shut `hz` times a second, from shut, each opening
    // as wide as a slower wave makes it (so no two are quite alike); once his line ends, shut again
    // within `shutS`. The top half lifts `lift` of what the bottom drops.
    const { gape, lift, hz, vary, varyHz, shutS } = d.beak;
    if (this.speaking) {
      this.#spokenS += dtS;
      const open = 0.5 - 0.5 * Math.cos(this.#spokenS * Math.PI * 2 * hz);
      const wide = 1 - vary * (0.5 + 0.5 * Math.sin(this.#spokenS * Math.PI * 2 * varyHz));
      this.#jaw.rotation.x = gape * open * wide;
    } else {
      this.#spokenS = 0;
      this.#jaw.rotation.x = Math.max(0, this.#jaw.rotation.x - (gape * dtS) / shutS);
    }
    this.#bill.rotation.x = -lift * this.#jaw.rotation.x;
  }
}
