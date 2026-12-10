import * as THREE from 'three';
import { Rng } from '../core/rng';
import { stallX, type GameData } from '../data';
import { box, horseshoe, horseshoeShapes } from './buildings';
import type { Materials } from './materials';
import { Mirror } from './mirror';
import { Parts } from './parts';
import { instanced, slat, softDot } from './roomKit';

type Stable = GameData['stable'];

/**
 * Inside the stable, drawn: a barn room the camera stands inside (Brandon, Dec 9), so every way it
 * looks is barn. Warm vertical planks on the walls, boards underfoot with straw scattered on them,
 * rafters under a pitched roof, a hayloft along the back with bales and a ladder, a hanging
 * lantern, and the horseshoe vent high in the back with a soft beam of daylight through it. Down
 * its left side a lower lean-to aisle holds the stall row (queue 10): a stall for each unicorn
 * resting, with hay at the back and a half door across the front with its portrait on a plate,
 * and the big gold-framed mirror in the back right-hand corner. It's built under the ranch
 * (`stable.at`), where the ground hides it from above: the beams and loft merged into one mesh per
 * colour, each stall (and each stall's door) one more, and the planks, boards and straw each one
 * instanced mesh. The mirror's glass shows the unicorn at it: a small camera behind
 * the glass draws it into a picture, flipped as a reflection is, only while she's inside.
 */
export class StableRoom {
  readonly group = new THREE.Group();
  /** The mirror's glass (a tap on it goes up to the mirror). */
  readonly glass: THREE.Mesh;
  readonly #stable: Stable;
  readonly #mirror: Mirror;
  /** Each stall (its partitions and hay), shown as she has unicorns resting. */
  readonly #stalls: THREE.Group[] = [];
  /** Each stall's half door, turning on its hinge (its left post). */
  readonly #doors: THREE.Group[] = [];
  /** Each door's portrait plate: the picture of the unicorn resting there. */
  readonly #plates: THREE.WebGLRenderTarget[] = [];

  constructor(data: GameData, materials: Materials) {
    const stable = data.stable;
    this.#stable = stable;
    const [width, height, depth] = stable.size;
    const { colours, wing, wingDrop } = stable;
    const back = -depth / 2;
    const front = stable.front;
    const long = front - back;
    const middle = (front + back) / 2;
    const rise = stable.roofRise;
    const half = width / 2;
    const slope = Math.hypot(half, rise);
    const tilt = Math.atan2(rise, half);
    const parts = new Parts();
    // Behind the planks (the seams between them show it): the walls, the back gable, the floor
    // and the roof's two slabs, each running on past the camera.
    const shell = new Parts();
    const thick = 0.12;
    // The lean-to: from the room's left wall line out to its own outer wall (`far`), its roof
    // sloping down from the main roof's eave to `low` there.
    const far = -half - wing;
    const low = height - wingDrop;
    shell.add(box(width + wing + thick * 2, height, thick, 0.02), colours.seam, [
      -wing / 2,
      height / 2,
      back - thick / 2,
    ]);
    const gable = new THREE.Shape();
    gable.moveTo(-half, 0);
    gable.lineTo(half, 0);
    gable.lineTo(0, rise);
    gable.closePath();
    const gableSlab = new THREE.ExtrudeGeometry(gable, { depth: thick, bevelEnabled: false });
    shell.add(gableSlab, colours.seam, [0, height - 0.01, back - thick]);
    shell.add(box(thick, low, long, 0.02), colours.seam, [far - thick / 2, low / 2, middle]);
    if (wing > 0) {
      const lean = Math.atan2(wingDrop, wing);
      const [nx, ny] = [-Math.sin(lean), Math.cos(lean)];
      shell.add(
        box(Math.hypot(wing, wingDrop) + 0.3, thick, long + 0.3, 0.02),
        colours.seam,
        [far + wing / 2 + (nx * thick) / 2, low + wingDrop / 2 + (ny * thick) / 2, middle],
        [0, 0, lean],
      );
    }
    for (const side of [-1, 1]) {
      if (side === 1) {
        shell.add(box(thick, height, long, 0.02), colours.seam, [
          half + thick / 2,
          height / 2,
          middle,
        ]);
      }
      // A roof slab: its underside along the slope from the eave to the ridge, past both.
      const [nx, ny] = [side * Math.sin(tilt), Math.cos(tilt)];
      shell.add(
        box(slope + 0.4, thick, long + 0.3, 0.02),
        colours.seam,
        [(side * half) / 2 + (nx * thick) / 2, height + rise / 2 + (ny * thick) / 2, middle],
        [0, 0, -side * tilt],
      );
    }
    shell.add(box(width + wing + 0.4, 0.1, long + 0.2, 0.02), colours.seam, [
      -wing / 2,
      -0.05,
      middle,
    ]);
    // The big plain surfaces without the plush rim: seen edge on, it would glow white.
    for (const mesh of shell.merge(materials)) {
      mesh.material = materials.get(colours.seam, { rim: false });
      this.group.add(mesh);
    }

    // The planks: up the back wall (to the roof's slope) and along both side walls, and the
    // boards underfoot, every other one a shade darker.
    const { planks } = stable;
    const walls: THREE.Matrix4[] = [];
    const across = Math.floor(width / planks.wall);
    for (let i = 0; i < across; i++) {
      const x = -half + planks.wall * (i + 0.5) + (width - across * planks.wall) / 2;
      const top = height + rise * (1 - (Math.abs(x) + planks.wall / 2) / half);
      walls.push(slat([x, top / 2, back + 0.02], [planks.wall - planks.seam, top, 0.04]));
    }
    // On along the lean-to's back wall, under its sloping roof.
    for (let x = -half - planks.wall / 2; x > far; x -= planks.wall) {
      const top = low + (wingDrop * (x - planks.wall / 2 - far)) / Math.max(wing, 1e-6);
      walls.push(slat([x, top / 2, back + 0.02], [planks.wall - planks.seam, top, 0.04]));
    }
    const along = Math.ceil(long / planks.wall);
    for (const [x, tall] of [
      [half - 0.02, height],
      [far + 0.02, low],
    ] as const) {
      for (let i = 0; i < along; i++) {
        const z = back + planks.wall * (i + 0.5);
        walls.push(slat([x, tall / 2, z], [0.04, tall, planks.wall - planks.seam]));
      }
    }
    this.group.add(instanced(walls, materials, colours.wall, colours.wallDark));
    const boards: THREE.Matrix4[] = [];
    const count = Math.ceil((width + wing) / planks.floor);
    for (let i = 0; i < count; i++) {
      const x = far + planks.floor * (i + 0.5);
      boards.push(slat([x, 0.015, middle], [planks.floor - planks.seam, 0.03, long]));
    }
    this.group.add(instanced(boards, materials, colours.floor, colours.floorDark));

    // Rafters: a tie beam across here and there with a rafter up each slope, a ridge beam, and a
    // plate along the top of each side wall.
    const r = stable.rafters.size;
    for (const z of stable.rafters.at) {
      parts.add(box(width, r, r, 0.03), colours.beam, [0, height - r / 2, z]);
      for (const side of [-1, 1]) {
        const [nx, ny] = [side * Math.sin(tilt), Math.cos(tilt)];
        parts.add(
          box(slope, r, r, 0.03),
          colours.beam,
          [(side * half) / 2 - (nx * r) / 2, height + rise / 2 - (ny * r) / 2, z],
          [0, 0, -side * tilt],
        );
      }
    }
    parts.add(box(r, r, long, 0.03), colours.beam, [0, height + rise - r * 0.9, middle]);
    for (const side of [-1, 1]) {
      parts.add(box(r, r, long, 0.03), colours.beam, [
        side * (half - r / 2),
        height - r / 2,
        middle,
      ]);
      // A post in each back corner.
      parts.add(box(0.2, height, 0.2, 0.05), colours.beam, [
        side * (half - 0.12),
        height / 2,
        back + 0.12,
      ]);
    }
    // The lean-to: a rafter down its roof at each tie beam, a plate along its outer wall, and a post
    // under the main roof's eave at each tie beam clear of the stalls and the camera (the room open
    // between them).
    if (wing > 0) {
      const lean = Math.atan2(wingDrop, wing);
      const stallFront = stable.stalls.z + stable.stalls.partition[0] / 2;
      for (const z of stable.rafters.at) {
        parts.add(
          box(Math.hypot(wing, wingDrop), r, r, 0.03),
          colours.beam,
          [far + wing / 2, low + wingDrop / 2 - r / 2, z],
          [0, 0, lean],
        );
        // (Not one near the camera: swiping along the row, it would sweep across the whole view.)
        const nearCamera = z > stable.camera.inside.eye[2] - 2.5;
        if (z > stallFront + 0.2 && !nearCamera) {
          parts.add(box(0.18, height, 0.18, 0.04), colours.beam, [-half, height / 2, z]);
        }
      }
      parts.add(box(r, r, long), colours.beam, [far + r / 2, low - r / 2, middle]);
      parts.add(box(0.2, low, 0.2, 0.05), colours.beam, [far + 0.12, low / 2, back + 0.12]);
    }

    // The hayloft: a ledge along the back over the stalls, its edge beam and a post under its
    // end, bales on it, and a ladder up beside its end, leaning on the back wall.
    const { loft } = stable;
    const loftWidth = loft.to + half;
    const loftX = (loft.to - half) / 2;
    const edge = back + loft.depth;
    parts.add(box(loftWidth, 0.1, loft.depth, 0.02), colours.floor, [
      loftX,
      loft.height,
      back + loft.depth / 2,
    ]);
    parts.add(box(loftWidth, 0.16, 0.12, 0.03), colours.beam, [loftX, loft.height - 0.05, edge]);
    parts.add(box(0.14, loft.height, 0.14, 0.03), colours.beam, [
      loft.to - 0.07,
      loft.height / 2,
      edge - 0.07,
    ]);
    const bale: readonly [number, number, number] = [0.72, 0.38, 0.46];
    for (const [x, stack] of loft.bales) {
      for (let k = 0; k < stack; k++) {
        const y = loft.height + 0.05 + bale[1] * (k + 0.5);
        haybale(parts, stable, bale, [x + k * 0.08, y, back + loft.depth * 0.48], k * 0.12);
      }
    }
    const { ladder } = loft;
    const climb = loft.height + 0.45;
    const lean = ladder.top - ladder.foot;
    const rail = Math.hypot(climb, lean);
    const leanAngle = Math.atan2(lean, climb);
    for (const side of [-1, 1]) {
      parts.add(
        box(0.07, rail, 0.07, 0.02),
        colours.stall,
        [ladder.x + (side * ladder.width) / 2, climb / 2, ladder.foot + lean / 2],
        [leanAngle, 0, 0],
      );
    }
    for (let i = 0; i < ladder.rungs; i++) {
      const t = (i + 0.6) / ladder.rungs;
      parts.add(box(ladder.width, 0.05, 0.05, 0.015), colours.stall, [
        ladder.x,
        climb * t,
        ladder.foot + lean * t,
      ]);
    }

    // The stalls, each its own group (shown as she has unicorns resting): the low partition on its
    // left (the first's on its right too), hay at the back, and its half door on its hinge.
    const { stalls } = stable;
    const [length, tall, partitionThick] = stalls.partition;
    for (let index = 0; index < stalls.most; index++) {
      const x = stallX(stalls, index);
      const stall = new Parts();
      const edges =
        index === 0 ? [x - stalls.apart / 2, x + stalls.apart / 2] : [x - stalls.apart / 2];
      for (const edge of edges) {
        stall.add(box(partitionThick, tall, length, 0.03), colours.stall, [
          edge,
          tall / 2,
          stalls.z,
        ]);
        // A rail along its top.
        stall.add(box(partitionThick * 1.6, 0.08, length + 0.06, 0.03), colours.beam, [
          edge,
          tall,
          stalls.z,
        ]);
      }
      const hay = new THREE.SphereGeometry(0.5, 12, 8);
      stall.add(hay, colours.hay, [x, 0.05, back + 0.45], [0, 0, 0], [1.05, 0.45, 0.7]);
      const group = new THREE.Group();
      for (const mesh of stall.merge(materials)) group.add(mesh);
      group.userData['stall'] = index;
      this.#stalls.push(group);
      this.group.add(group);
      const door = this.#stallDoor(stable, materials, index);
      this.#doors.push(door);
      group.add(door);
    }

    // A hay bale framing a front corner of the view.
    const corner = stable.bale;
    haybale(
      parts,
      stable,
      corner.size,
      [corner.at[0], corner.size[1] / 2, corner.at[1]],
      corner.yaw,
    );

    // The lantern, hanging from a tie beam on a chain: a dark cap and base round its glow.
    const lantern = stable.lantern;
    const [lx, ly, lz] = lantern.at;
    const size = lantern.size;
    const chain = height - r - (ly + size * 0.75);
    parts.add(box(0.025, chain, 0.025, 0.01), colours.seam, [lx, ly + size * 0.75 + chain / 2, lz]);
    parts.add(box(size * 1.2, size * 0.25, size * 1.2, 0.03), colours.seam, [
      lx,
      ly + size * 0.62,
      lz,
    ]);
    parts.add(box(size * 1.1, size * 0.2, size * 1.1, 0.03), colours.seam, [
      lx,
      ly - size * 0.6,
      lz,
    ]);
    const glow = new THREE.MeshBasicMaterial({
      color: materials.colour(colours.lantern),
      fog: false,
    });
    const flame = new THREE.Mesh(new THREE.BoxGeometry(size * 0.8, size, size * 0.8), glow);
    flame.position.set(lx, ly, lz);
    this.group.add(flame);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softDot(),
        color: materials.colour(colours.lantern),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        fog: false,
      }),
    );
    halo.position.set(lx, ly, lz);
    halo.scale.setScalar(lantern.halo);
    this.group.add(halo);

    // The horseshoe vent high in the back gable, with the daylight in it, and its beam.
    const { vent } = stable;
    horseshoe(parts, vent, { band: colours.vent, nails: colours.nails, hole: null }, [
      0,
      vent.y,
      back + 0.05,
    ]);
    const daylight = materials.colour(colours.daylight);
    const hole = new THREE.Mesh(
      new THREE.ShapeGeometry(horseshoeShapes(vent).hole, 12),
      new THREE.MeshBasicMaterial({ color: daylight, fog: false }),
    );
    hole.position.set(0, vent.y, back + 0.045);
    this.group.add(hole);
    this.group.add(lightBeam(stable, daylight, back + 0.06));

    // Straw scattered over the floor: the same scatter every time.
    const rng = new Rng(stable.straw.seed);
    const { straw } = stable;
    const strands: THREE.Matrix4[] = [];
    for (let i = 0; i < straw.count; i++) {
      const x = rng.range(straw.from[0], straw.to[0]);
      const z = rng.range(straw.from[1], straw.to[1]);
      const length = straw.length * rng.range(0.6, 1.3);
      strands.push(slat([x, 0.04, z], [length, 0.012, 0.035], rng.range(0, Math.PI)));
    }
    this.group.add(instanced(strands, materials, colours.hay, colours.hayDark));

    for (const mesh of parts.merge(materials)) this.group.add(mesh);
    this.#mirror = new Mirror(stable.mirror, materials, this.group, stable.at);
    this.glass = this.#mirror.glass;
    this.group.position.set(...stable.at);
  }

  /**
   * A stall's half door, hinged on its left post (the group turns there), with the round plate on
   * its front showing the portrait of the unicorn resting there (drawn into `plateTarget`).
   */
  #stallDoor(stable: Stable, materials: Materials, index: number): THREE.Group {
    const { stalls } = stable;
    const { door, plate } = stalls;
    const thick = stalls.partition[2];
    const width = stalls.apart - thick;
    const front = stalls.z + stalls.partition[0] / 2;
    const parts = new Parts();
    const bottom = 0.06;
    const tall = door.height - bottom;
    // Upright boards, a rail across the top and bottom, and a brace corner to corner.
    parts.add(box(width - 0.04, tall, door.thick, 0.02), door.board, [
      width / 2,
      bottom + tall / 2,
      0,
    ]);
    for (const y of [bottom + 0.05, door.height - 0.05]) {
      parts.add(box(width, 0.1, door.thick * 1.6, 0.02), door.colour, [width / 2, y, 0]);
    }
    const brace = Math.hypot(width - 0.12, tall - 0.2);
    parts.add(
      box(brace, 0.08, door.thick * 1.4, 0.02),
      door.colour,
      [width / 2, bottom + tall / 2, 0],
      [0, 0, Math.atan2(tall - 0.2, width - 0.12)],
    );
    // The plate's wooden rim, standing proud of the door.
    const rim = new THREE.CylinderGeometry(
      plate.radius + plate.rim,
      plate.radius + plate.rim,
      0.04,
      28,
    );
    parts.add(rim, plate.rimColour, [width / 2, plate.y, door.thick], [Math.PI / 2, 0, 0]);
    const group = new THREE.Group();
    for (const mesh of parts.merge(materials)) group.add(mesh);
    // The portrait itself, drawn into a little picture of its own (see `plateTarget`).
    const target = new THREE.WebGLRenderTarget(plate.px, plate.px);
    this.#plates.push(target);
    const picture = new THREE.Mesh(
      new THREE.CircleGeometry(plate.radius, 28),
      new THREE.MeshBasicMaterial({ map: target.texture }),
    );
    picture.position.set(width / 2, plate.y, door.thick + 0.021);
    group.add(picture);
    group.position.set(stallX(stalls, index) - stalls.apart / 2 + thick / 2, 0, front);
    group.userData['stall'] = index;
    return group;
  }

  /** Shows the first `count` stalls (the rest wait for more unicorns). */
  showStalls(count: number): void {
    for (const [index, stall] of this.#stalls.entries()) stall.visible = index < count;
  }

  /** Swings a stall's door: 0 shut, 1 open all the way (out toward the camera). */
  openDoor(index: number, open: number): void {
    const door = this.#doors[index];
    if (door) door.rotation.y = -this.#stable.stalls.door.openRad * open;
  }

  /** The picture a stall's plate shows (draw the portrait of the unicorn resting there into it). */
  plateTarget(index: number): THREE.WebGLRenderTarget | undefined {
    return this.#plates[index];
  }

  /** Clears a stall's plate to `colour` (nobody resting there). */
  blankPlate(renderer: THREE.WebGLRenderer, index: number, colour: number): void {
    const target = this.#plates[index];
    if (!target) return;
    const before = renderer.getRenderTarget();
    const was = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(target);
    renderer.setClearColor(colour, 1);
    renderer.clear();
    renderer.setRenderTarget(before);
    renderer.setClearColor(was, alpha);
  }

  /** The stalls, for a tap (each with its index as `userData.stall`, its door and plate in it). */
  get stalls(): readonly THREE.Object3D[] {
    return this.#stalls;
  }

  /** A point in the room's own frame, in the world. */
  point(x: number, y: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
    const [ax, ay, az] = this.#stable.at;
    return target.set(ax + x, ay + y, az + z);
  }

  /** A place in the room (its spot: x, z in the room's frame), as the ranch's ground takes one. */
  ground(at: readonly [number, number]): [number, number] {
    const [ax, , az] = this.#stable.at;
    return [ax + at[0], az + at[1]];
  }

  /** How high the room's floor is in the world. */
  get floor(): number {
    return this.#stable.at[1];
  }

  /** Draws the unicorn on this 3D layer into the mirror's picture (see `Mirror.reflect`). */
  reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, layer: number): void {
    this.#mirror.reflect(renderer, scene, layer);
  }
}

/** A hay bale: a soft block of hay with two darker bands of twine round it, turned `yaw`. */
function haybale(
  parts: Parts,
  stable: Stable,
  size: readonly [number, number, number],
  at: readonly [number, number, number],
  yaw: number,
): void {
  const [w, h, d] = size;
  const turn = [0, yaw, 0] as const;
  parts.add(box(w, h, d, 0.06), stable.colours.hay, at, turn);
  for (const side of [-1, 1]) {
    const offset = side * w * 0.25;
    parts.add(
      box(0.04, h + 0.02, d + 0.02, 0.01),
      stable.colours.hayDark,
      [at[0] + offset * Math.cos(yaw), at[1], at[2] - offset * Math.sin(yaw)],
      turn,
    );
  }
}

/**
 * The beam of daylight through the vent: a soft, widening shaft from the vent down to the floor
 * (light added on, bright at the vent and fading to nothing), and a faint pool where it lands.
 */
function lightBeam(stable: Stable, daylight: number, z: number): THREE.Group {
  const { vent, beam } = stable;
  const from = new THREE.Vector3(0, vent.y, z);
  const to = new THREE.Vector3(beam.to[0], 0.02, beam.to[1]);
  const length = from.distanceTo(to);
  const shaft = new THREE.CylinderGeometry(vent.width * 0.3, beam.spread / 2, length, 16, 8, true);
  const bright = new THREE.Color(daylight).multiplyScalar(beam.strength);
  const position = shaft.getAttribute('position');
  const colours = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    // Brightest just under the vent (clear at the vent itself, so its horseshoe shows), fading
    // to nothing at its foot.
    const t = position.getY(i) / length + 0.5;
    const glow = t * Math.min(1, (1 - t) * 2.5);
    colours.set([bright.r * glow, bright.g * glow, bright.b * glow], i * 3);
  }
  shaft.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const group = new THREE.Group();
  const shaftMesh = new THREE.Mesh(shaft, material);
  shaftMesh.position.copy(from).add(to).multiplyScalar(0.5);
  shaftMesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    from.clone().sub(to).normalize(),
  );
  group.add(shaftMesh);
  // The pool on the floor: bright in its middle, fading out to its rim.
  const pool = new THREE.CircleGeometry(beam.spread * 0.75, 20);
  const poolPosition = pool.getAttribute('position');
  const poolColours = new Float32Array(poolPosition.count * 3);
  const dim = bright.clone().multiplyScalar(0.5);
  poolColours.set([dim.r, dim.g, dim.b], 0);
  pool.setAttribute('color', new THREE.BufferAttribute(poolColours, 3));
  const poolMesh = new THREE.Mesh(pool, material);
  poolMesh.rotation.x = -Math.PI / 2;
  poolMesh.position.copy(to);
  group.add(poolMesh);
  return group;
}
