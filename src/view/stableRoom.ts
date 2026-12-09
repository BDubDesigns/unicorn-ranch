import * as THREE from 'three';
import { Rng } from '../core/rng';
import { stallPartitions, type GameData } from '../data';
import { box, horseshoe, horseshoeShapes } from './buildings';
import type { Materials } from './materials';
import { Parts } from './parts';

type Stable = GameData['stable'];

/**
 * Inside the stable, drawn: a barn room the camera stands inside (Brandon, Dec 9), so every way it
 * looks is barn. Warm vertical planks on the walls, boards underfoot with straw scattered on them,
 * rafters under a pitched roof, a hayloft along the back with bales and a ladder, a hanging
 * lantern, and the horseshoe vent high in the back with a soft beam of daylight through it. Two
 * stalls along the back wall with hay in them, and the big gold-framed mirror in the back
 * right-hand corner. It's built under the ranch (`stable.at`), where the ground hides it from
 * above: the beams, stalls and loft merged into one mesh per colour, and the planks, boards and
 * straw each one instanced mesh. The mirror's glass shows the unicorn at it: a small camera behind
 * the glass draws it into a picture, flipped as a reflection is, only while she's inside.
 */
export class StableRoom {
  readonly group = new THREE.Group();
  /** The mirror's glass (a tap on it goes up to the mirror). */
  readonly glass: THREE.Mesh;
  readonly #stable: Stable;
  readonly #target: THREE.WebGLRenderTarget;
  readonly #camera: THREE.PerspectiveCamera;
  readonly #glassColour: THREE.Color;
  readonly #was = new THREE.Color();
  /** Which way the mirror faces, into the room. */
  readonly #out = new THREE.Vector3();

  constructor(data: GameData, materials: Materials) {
    const stable = data.stable;
    this.#stable = stable;
    const [width, height, depth] = stable.size;
    const { colours } = stable;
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
    shell.add(box(width + thick * 2, height, thick, 0.02), colours.seam, [
      0,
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
    for (const side of [-1, 1]) {
      shell.add(box(thick, height, long, 0.02), colours.seam, [
        side * (half + thick / 2),
        height / 2,
        middle,
      ]);
      // A roof slab: its underside along the slope from the eave to the ridge, past both.
      const [nx, ny] = [side * Math.sin(tilt), Math.cos(tilt)];
      shell.add(
        box(slope + 0.4, thick, long + 0.3, 0.02),
        colours.seam,
        [(side * half) / 2 + (nx * thick) / 2, height + rise / 2 + (ny * thick) / 2, middle],
        [0, 0, -side * tilt],
      );
    }
    shell.add(box(width + 0.4, 0.1, long + 0.2, 0.02), colours.seam, [0, -0.05, middle]);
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
    const along = Math.ceil(long / planks.wall);
    for (const side of [-1, 1]) {
      for (let i = 0; i < along; i++) {
        const z = back + planks.wall * (i + 0.5);
        walls.push(
          slat([side * (half - 0.02), height / 2, z], [0.04, height, planks.wall - planks.seam]),
        );
      }
    }
    this.group.add(instanced(walls, materials, colours.wall, colours.wallDark));
    const boards: THREE.Matrix4[] = [];
    const count = Math.ceil(width / planks.floor);
    for (let i = 0; i < count; i++) {
      const x = -half + planks.floor * (i + 0.5);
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

    // The stalls: a low partition either side of each, along the back wall, with hay at the back.
    const [length, tall, partitionThick] = stable.stalls.partition;
    const xs = [...stable.stalls.at].sort((a, b) => a - b);
    for (const x of stallPartitions(stable.stalls)) {
      parts.add(box(partitionThick, tall, length, 0.03), colours.stall, [
        x,
        tall / 2,
        stable.stalls.z,
      ]);
      // A rail along its top.
      parts.add(box(partitionThick * 1.6, 0.08, length + 0.06, 0.03), colours.beam, [
        x,
        tall,
        stable.stalls.z,
      ]);
    }
    for (const x of xs) {
      const hay = new THREE.SphereGeometry(0.5, 12, 8);
      parts.add(hay, colours.hay, [x, 0.05, back + 0.45], [0, 0, 0], [1.2, 0.45, 0.7]);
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

    // The mirror's frame: a gold border round the glass, with an arch on top (a storybook mirror).
    const { mirror } = stable;
    const [mx, my, mz] = mirror.at;
    const [glassWidth, glassHeight] = mirror.size;
    const f = mirror.frame;
    // Which way it faces (into the room), and a step that way or back.
    const out = this.#out;
    out.set(Math.sin(mirror.yaw), 0, Math.cos(mirror.yaw));
    const step = (by: number, y = my): [number, number, number] => [
      mx + out.x * by,
      y,
      mz + out.z * by,
    ];
    const facing = [0, mirror.yaw, 0] as const;
    parts.add(
      box(glassWidth + 2 * f, glassHeight + 2 * f, 0.08, 0.03),
      mirror.frameColour,
      step(-0.04),
      facing,
    );
    // The arch: an arc from one top corner to the other, as flat as `arch` says.
    const span = (glassWidth + f) / 2;
    const archRadius = span / Math.sin(mirror.arch / 2);
    const arch = new THREE.TorusGeometry(archRadius, f / 2, 8, 24, mirror.arch);
    parts.add(
      arch,
      mirror.frameColour,
      step(-0.02, my + glassHeight / 2 + f / 2 - archRadius * Math.cos(mirror.arch / 2)),
      [0, mirror.yaw, Math.PI / 2 - mirror.arch / 2],
    );
    for (const mesh of parts.merge(materials)) this.group.add(mesh);

    // The glass, just in front of the frame, facing into the room.
    this.#target = new THREE.WebGLRenderTarget(
      mirror.px,
      Math.round(mirror.px * (glassHeight / glassWidth)),
    );
    const picture = this.#target.texture;
    // A reflection: left and right swapped.
    picture.repeat.x = -1;
    picture.offset.x = 1;
    this.glass = new THREE.Mesh(
      new THREE.PlaneGeometry(glassWidth, glassHeight),
      new THREE.MeshBasicMaterial({ map: picture, fog: false }),
    );
    this.glass.position.set(...step(0.01));
    this.glass.rotation.y = mirror.yaw;
    this.group.add(this.glass);
    this.#glassColour = new THREE.Color(materials.colour(mirror.glass));
    this.#camera = new THREE.PerspectiveCamera(mirror.fov, glassWidth / glassHeight, 0.05, 20);
    this.group.position.set(...stable.at);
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

  /**
   * Draws the unicorn on this 3D layer into the mirror's picture, from behind the glass looking
   * out into the room (the picture is flipped, as a reflection is).
   */
  reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, layer: number): void {
    const { at, depth } = this.#stable.mirror;
    const glass = this.point(at[0], at[1], at[2]);
    this.#camera.position.copy(glass).addScaledVector(this.#out, -depth);
    this.#camera.lookAt(glass.add(this.#out));
    this.#camera.layers.set(layer);
    renderer.getClearColor(this.#was);
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.#target);
    renderer.setClearColor(this.#glassColour);
    renderer.clear();
    renderer.render(scene, this.#camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(this.#was, alpha);
  }
}

/** Where one plank (or board, or strand of straw) goes: its middle, its size, turned about y. */
function slat(
  at: readonly [number, number, number],
  size: readonly [number, number, number],
  yaw = 0,
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
    new THREE.Vector3(...size),
  );
}

/**
 * Many plain boxes as one instanced mesh (one draw for them all) in `colour`, every other one in
 * `other` instead (a darker board, a darker strand), without the plush rim (seen edge on, it glows).
 */
function instanced(
  at: THREE.Matrix4[],
  materials: Materials,
  colour: string,
  other: string,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    materials.get(colour, { rim: false }),
    at.length,
  );
  const base = new THREE.Color(materials.colour(colour));
  const shade = new THREE.Color(materials.colour(other));
  // The other colour as a tint on this one (instance colours multiply the material's).
  const tint = new THREE.Color(shade.r / base.r, shade.g / base.g, shade.b / base.b);
  const plain = new THREE.Color(1, 1, 1);
  for (const [i, matrix] of at.entries()) {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, i % 2 === 1 ? tint : plain);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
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

/** A small soft round glow (white in the middle, fading to nothing), for the lantern's halo. */
function softDot(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
