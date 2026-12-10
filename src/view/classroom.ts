import * as THREE from 'three';
import { applesShown, eating, sumOf, type LessonState, type Sum } from '../core/lesson';
import type { Point } from '../core/walk';
import type { GameData } from '../data';
import { box } from './buildings';
import type { Materials } from './materials';
import { Owl } from './owl';
import { Parts } from './parts';

/** The owl's lines that he says (nodding as he does): every phase of a lesson that has one. */
const spoken = new Set<LessonState['phase']>([
  'hello',
  'have',
  'more',
  'hungry',
  'ask',
  'right',
  'star',
]);

/**
 * Inside the schoolhouse: a cosy low-poly classroom, built far off the ranch (so from in here none
 * of it's drawn, and no sky: warm walls, a ceiling and a board floor all round). Cream walls over a
 * peach dado, windows down each side, a green chalkboard in a wooden frame on the front wall with a
 * few chalk doodles, the owl on his stool in front of it, and her desk in front of her seat, its
 * apples coming and going as the owl tells each sum. Her unicorn in class stands at the far end of
 * her desk (the view puts it there), and eats the apples off it one at a time. All sizes from the
 * data (`school.room`).
 */
export class Classroom {
  readonly group = new THREE.Group();
  readonly owl: Owl;
  readonly #data: GameData;
  readonly #apples: { mesh: THREE.Group; shown: number }[] = [];
  /** The sum the apples are laid out for (a new one starts them all gone). */
  #sum: Sum | null = null;
  #phase: string | null = null;
  #wrong = 0;
  /** How many apples are on her desk, as the rules say (the test hook). */
  #count = 0;

  constructor(data: GameData, materials: Materials) {
    this.#data = data;
    const room = data.school.room;
    const c = (part: string): string => room.colours[part] ?? 'trim';
    const [width, height, depth] = room.size;
    const parts = new Parts();
    const wall = 0.12;
    // The floor, the ceiling and four walls, closed all round.
    parts.add(box(width + wall, wall, depth + wall, 0.02), c('floor'), [0, -wall / 2, 0]);
    parts.add(box(width + wall, wall, depth + wall, 0.02), c('ceiling'), [0, height + wall / 2, 0]);
    for (const side of [-1, 1]) {
      parts.add(box(wall, height, depth, 0.02), c('wall'), [
        (side * (width + wall)) / 2,
        height / 2,
        0,
      ]);
      parts.add(box(width, height, wall, 0.02), c('wall'), [
        0,
        height / 2,
        (side * (depth + wall)) / 2,
      ]);
    }
    // A peach dado round the bottom of the walls, under a white rail.
    const dado = 0.85;
    for (const side of [-1, 1]) {
      const x = side * (width / 2 - 0.02);
      parts.add(box(0.06, dado, depth, 0.02), c('dado'), [x, dado / 2, 0]);
      parts.add(box(0.09, 0.06, depth, 0.02), c('trim'), [x, dado, 0]);
      const z = side * (depth / 2 - 0.02);
      parts.add(box(width, dado, 0.06, 0.02), c('dado'), [0, dado / 2, z]);
      parts.add(box(width, 0.06, 0.09, 0.02), c('trim'), [0, dado, z]);
    }
    // Windows down each side wall, bright with the day outside.
    const { windows } = room;
    for (let i = 0; i < windows.count; i++) {
      const z = -depth / 2 + ((i + 0.5) * depth) / windows.count;
      for (const side of [-1, 1]) {
        const x = side * (width / 2 - 0.04);
        const [w, h] = windows.size;
        parts.add(box(0.08, h + 0.12, w + 0.12, 0.03), c('trim'), [x, windows.at, z]);
        parts.add(box(0.1, h, w, 0.03), c('window'), [x - side * 0.01, windows.at, z]);
        parts.add(box(0.12, 0.05, w, 0.01), c('trim'), [x - side * 0.01, windows.at, z]);
        parts.add(box(0.12, h, 0.05, 0.01), c('trim'), [x - side * 0.01, windows.at, z]);
      }
    }
    // The chalkboard: its frame, the board, and a tray of chalk along the bottom.
    const board = room.board;
    const [bw, bh] = board.size;
    const [bx, by, bz] = board.at;
    parts.add(box(bw + 0.14, bh + 0.14, 0.06, 0.03), c('frame'), [bx, by, bz]);
    parts.add(box(bw, bh, 0.07, 0.01), c('board'), [bx, by, bz + 0.01]);
    parts.add(box(bw + 0.1, 0.05, 0.12, 0.02), c('frame'), [bx, by - bh / 2 - 0.05, bz + 0.06]);
    for (const x of [-0.5, -0.38, 0.45]) {
      parts.add(box(0.1, 0.025, 0.025, 0.01), c('chalk'), [
        bx + x * bw * 0.5,
        by - bh / 2 - 0.01,
        bz + 0.07,
      ]);
    }
    // Her desk: a top on four legs.
    const desk = room.desk;
    const [dw, dh, dd] = desk.size;
    const [dx, dz] = desk.at;
    parts.add(box(dw, 0.06, dd, 0.025), c('deskTop'), [dx, dh - 0.03, dz]);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        parts.add(box(0.06, dh - 0.06, 0.06, 0.02), c('desk'), [
          dx + sx * (dw / 2 - 0.07),
          (dh - 0.06) / 2,
          dz + sz * (dd / 2 - 0.07),
        ]);
      }
    }
    // The owl's stool: a round seat on three legs.
    const perch = room.perch;
    const [px, pz] = perch.at;
    const seat = new THREE.CylinderGeometry(perch.radius, perch.radius, 0.08, 24);
    parts.add(seat, c('perch'), [px, perch.height - 0.04, pz]);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.CylinderGeometry(0.03, 0.035, perch.height - 0.08, 8);
      parts.add(leg, c('perch'), [
        px + Math.cos(a) * perch.radius * 0.6,
        (perch.height - 0.08) / 2,
        pz + Math.sin(a) * perch.radius * 0.6,
      ]);
    }
    for (const mesh of parts.merge(materials)) this.group.add(mesh);
    this.group.add(chalkDoodles(board.size, data, materials, [bx, by, bz + 0.05]));

    this.owl = new Owl(data.school.owl, materials);
    this.owl.root.position.set(px, perch.height, pz);
    this.group.add(this.owl.root);

    // The apples on her desk: enough for the most any sum puts there.
    const most = Math.max(...data.school.maths.ladder.map((rung) => rung.most));
    for (let i = 0; i < most; i++) {
      const mesh = apple(room.apples.size, c('apple'), c('stem'), c('leaf'), materials);
      mesh.visible = false;
      this.group.add(mesh);
      this.#apples.push({ mesh, shown: 0 });
    }
    this.group.position.set(room.at[0], 0, room.at[1]);
  }

  /** A point in the room's own frame, in the world. */
  world(x: number, y: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
    const [ax, az] = this.#data.school.room.at;
    return target.set(ax + x, y, az + z);
  }

  /** Where her unicorn in class stands, on the floor (x, z in the world), and which way it faces. */
  get unicornPlace(): { at: Point; heading: number } {
    const { at, heading } = this.#data.school.room.unicorn;
    const p = this.world(at[0], 0, at[1]);
    return { at: [p.x, p.z], heading };
  }

  /** Where apple `index` of this sum sits on her desk, in the world. */
  appleAt(sum: Sum, index: number, target = new THREE.Vector3()): THREE.Vector3 {
    const [x, y, z] = this.#slot(sum, index);
    return this.world(x, y, z, target);
  }

  /** How many apples are on her desk (as the rules last said). */
  get count(): number {
    return this.#count;
  }

  /** Where apple `index` sits on her desk (the room's frame) for this sum. */
  #slot(sum: Sum, index: number): [number, number, number] {
    const { apples, desk } = this.#data.school.room;
    const per = apples.perRow[sum.kind];
    const y = desk.size[1] + apples.size * 0.46;
    const more = index >= sum.have;
    const i = more ? index - sum.have : index;
    const col = i % per;
    const row = Math.floor(i / per);
    const z = apples.front[sum.kind] - row * apples.apart;
    if (sum.kind === 'take') {
      const cols = Math.min(per, sum.have);
      return [desk.at[0] + (col - (cols - 1) / 2) * apples.apart, y, z];
    }
    // Adding: hers to the left of the desk's middle, the ones that come to the right, side by side,
    // each lot growing out from the middle.
    const x = apples.gap / 2 + apples.apart / 2 + col * apples.apart;
    return [desk.at[0] + (more ? x : -x), y, z];
  }

  /**
   * Shows the lesson: the apples on her desk as the story's told (popping up as they come; as her
   * unicorn eats one, once its muzzle's on it, shrinking away into `mouth`, its muzzle), and the owl
   * talking (his beak going while one of his lines can be heard, `owlSpeaking`), tilting his head
   * at a wrong answer and flapping at a right one and the gold star.
   */
  update(
    lesson: LessonState | null,
    mouth: THREE.Vector3 | null,
    owlSpeaking: boolean,
    dtS: number,
  ): void {
    this.owl.speaking = lesson !== null && owlSpeaking;
    this.owl.update(dtS);
    const phase = lesson ? `${String(lesson.question)} ${lesson.phase}` : null;
    if (lesson && phase !== this.#phase) {
      if (spoken.has(lesson.phase)) this.owl.talk();
      if (lesson.phase === 'right' || lesson.phase === 'star') this.owl.flap();
    }
    this.#phase = phase;
    if (lesson && lesson.wrong > this.#wrong) {
      this.owl.tilt();
      this.owl.talk();
    }
    this.#wrong = lesson?.wrong ?? 0;

    const sum = sumOf(lesson);
    if (sum !== this.#sum) {
      // A new sum: its apples laid out afresh, none there yet.
      this.#sum = sum;
      for (const [index, apple] of this.#apples.entries()) {
        apple.shown = 0;
        apple.mesh.visible = false;
        if (sum) apple.mesh.position.set(...this.#slot(sum, index));
      }
    }
    const shown = applesShown(lesson, this.#data);
    this.#count = shown.have - shown.eaten + shown.more;
    if (!sum) return;
    const { popS } = this.#data.school.room.apples;
    const step = dtS / popS;
    const mouthHere = mouth ? this.group.worldToLocal(mouth.clone()) : null;
    const now = eating(lesson, this.#data);
    for (const [index, apple] of this.#apples.entries()) {
      const more = index >= sum.have;
      const there = more ? index - sum.have < shown.more : index < shown.have;
      // Her unicorn's eaten it (it's gone), or is gulping it down now.
      const gone = !more && index >= sum.have - shown.eaten;
      const gulp = now?.apple === index && now.step === 'gulp' ? now.t : null;
      apple.shown = gone ? 0 : Math.min(1, Math.max(0, apple.shown + (there ? step : -step)));
      apple.mesh.visible = apple.shown > 0.001 && (gulp ?? 0) < 1;
      if (!apple.mesh.visible) continue;
      // Popping up with a little overshoot; gulped, shrinking away into its mouth.
      const t = apple.shown;
      const back = 1.7;
      const pop = 1 + (back + 1) * (t - 1) ** 3 + back * (t - 1) ** 2;
      const home = this.#slot(sum, index);
      if (gulp !== null && mouthHere) {
        apple.mesh.scale.setScalar(Math.max(0.001, 1 - gulp));
        apple.mesh.position.set(
          home[0] + (mouthHere.x - home[0]) * gulp,
          home[1] + (mouthHere.y - home[1]) * gulp,
          home[2] + (mouthHere.z - home[2]) * gulp,
        );
      } else {
        apple.mesh.scale.setScalar(Math.max(0.001, pop));
        apple.mesh.position.set(...home);
      }
    }
  }
}

/** A round plush apple: its fruit, a stalk and a leaf (as the one she feeds from her hand). */
function apple(
  size: number,
  fruit: string,
  stem: string,
  leaf: string,
  materials: Materials,
): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(size / 2, 16, 12), materials.get(fruit));
  body.scale.set(1, 0.9, 1);
  const stalk = new THREE.Mesh(
    new THREE.CylinderGeometry(size * 0.04, size * 0.05, size * 0.3, 6),
    materials.get(stem),
  );
  stalk.position.y = size * 0.5;
  stalk.rotation.z = -0.25;
  const blade = new THREE.Mesh(new THREE.SphereGeometry(size * 0.18, 8, 6), materials.get(leaf));
  blade.scale.set(1.4, 0.35, 0.7);
  blade.position.set(size * 0.17, size * 0.52, 0);
  blade.rotation.z = 0.5;
  group.add(body, stalk, blade);
  return group;
}

/**
 * A few chalk doodles on the board, drawn once onto a see-through texture: "1 2 3" and "a b c",
 * an apple and a star, in soft chalk.
 */
function chalkDoodles(
  size: readonly [number, number],
  data: GameData,
  materials: Materials,
  at: readonly [number, number, number],
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * size[1]) / size[0]);
  const g = canvas.getContext('2d');
  const chalk = `#${materials
    .colour(data.school.room.colours['chalk'] ?? 'trim')
    .toString(16)
    .padStart(6, '0')}`;
  if (g) {
    const h = canvas.height;
    g.strokeStyle = chalk;
    g.fillStyle = chalk;
    g.globalAlpha = 0.85;
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.font = `700 ${String(Math.round(h * 0.26))}px "Comic Sans MS", "Chalkboard", system-ui, sans-serif`;
    g.textBaseline = 'middle';
    g.fillText('1 2 3', canvas.width * 0.08, h * 0.3);
    g.fillText('a b c', canvas.width * 0.08, h * 0.7);
    // An apple: a round body, a stalk and a leaf.
    const ax = canvas.width * 0.72;
    const ay = h * 0.52;
    const r = h * 0.2;
    g.beginPath();
    g.arc(ax - r * 0.35, ay, r, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(ax - r * 0.35, ay - r);
    g.lineTo(ax - r * 0.2, ay - r * 1.45);
    g.stroke();
    g.beginPath();
    g.ellipse(ax + r * 0.1, ay - r * 1.25, r * 0.3, r * 0.14, -0.4, 0, Math.PI * 2);
    g.stroke();
    // A star.
    const sx = canvas.width * 0.9;
    const sy = h * 0.25;
    const sr = h * 0.11;
    g.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? sr : sr * 0.45;
      const x = sx + Math.cos(a) * rr;
      const y = sy + Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size[0] * 0.92, size[1] * 0.88),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  mesh.position.set(...at);
  return mesh;
}
