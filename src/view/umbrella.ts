import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { UmbrellaPlace } from '../core/umbrella';
import type { UmbrellaData, UmbrellaLook } from '../data';
import { subdivided } from './hero';
import type { Materials } from './materials';
import { Parts, type Part } from './parts';
import { umbrellaMark } from './umbrellaMarks';

/** Dots and marks sit this far (m) proud of the canopy's cloth, a mark's accent a little more. */
const proud = { mark: 0.005, accent: 0.009 };

/**
 * Where a point of the canopy is: it's a cap of a sphere, `turn` radians round its axis from
 * straight ahead (+z) and `down` the way from its apex to its rim (0 to 1), its ribs' rim lifted
 * between them by the scallops (`across`: 0 at one rib, 1 at the next).
 */
class Canopy {
  readonly #data: UmbrellaData['shape'];
  readonly #sphere: number;
  readonly #arc: number;
  readonly #apexY: number;

  constructor(data: UmbrellaData['shape']) {
    this.#data = data;
    const { radius, rise, shaft } = data;
    this.#sphere = (radius * radius + rise * rise) / (2 * rise);
    this.#arc = Math.atan2(radius, this.#sphere - rise);
    this.#apexY = shaft;
  }

  /** How long the cloth is from its apex to its rim (m). */
  get slope(): number {
    return this.#sphere * this.#arc;
  }

  /** The surface at (`turn`, `down`), written into `out`, and its outward normal into `normal`. */
  at(turn: number, down: number, across: number, out: THREE.Vector3, normal?: THREE.Vector3): void {
    const { scallop, radius } = this.#data;
    const phi = down * this.#arc;
    const lift = scallop * radius * Math.sin(Math.PI * across) * down ** 4;
    const r = this.#sphere * Math.sin(phi) - lift;
    const y = this.#apexY - this.#sphere * (1 - Math.cos(phi)) + lift * 0.6;
    out.set(r * Math.sin(turn), y, r * Math.cos(turn));
    normal?.set(Math.sin(phi) * Math.sin(turn), Math.cos(phi), Math.sin(phi) * Math.cos(turn));
  }

  /** How far (m) from its axis the cloth is at `down`. */
  reach(down: number): number {
    return this.#sphere * Math.sin(down * this.#arc);
  }
}

/**
 * A strip of cloth: every panel's wedge from `from` to `to` down the canopy (0 apex, 1 rim), all as
 * one geometry with smooth normals within a panel (the ribs between panels crease, as an umbrella's
 * do). `which` picks the panels to draw.
 */
function cloth(
  canopy: Canopy,
  shape: UmbrellaData['shape'],
  panels: number,
  which: (panel: number) => boolean,
  from: number,
  to: number,
): THREE.BufferGeometry {
  const { rings, across } = shape;
  const rows = Math.max(1, Math.round(rings * (to - from)));
  const positions: number[] = [];
  const indices: number[] = [];
  const point = new THREE.Vector3();
  let base = 0;
  for (let panel = 0; panel < panels; panel++) {
    if (!which(panel)) continue;
    for (let row = 0; row <= rows; row++) {
      const down = from + ((to - from) * row) / rows;
      for (let col = 0; col <= across; col++) {
        const v = col / across;
        canopy.at(((panel + v) / panels) * Math.PI * 2, down, v, point);
        positions.push(point.x, point.y, point.z);
      }
    }
    const stride = across + 1;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < across; col++) {
        const a = base + row * stride + col;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        // Wound so the outside faces out.
        indices.push(a, c, b, b, c, d);
      }
    }
    base += (rows + 1) * stride;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  // (Each panel's own vertices, so the normals smooth along it and crease at the ribs.)
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A flat shape (a dot, a mark: facing +z, centred on the origin, up toward the canopy's apex) laid
 * on the cloth at (`turn`, `down`): cut into small triangles so it bends round the dome, each point
 * set just `lift` proud of it.
 */
function laidOn(
  canopy: Canopy,
  flat: THREE.BufferGeometry,
  turn: number,
  down: number,
  lift: number,
): THREE.BufferGeometry {
  const geometry = subdivided(flat.index ? flat.toNonIndexed() : flat, 2);
  flat.dispose();
  const position = geometry.getAttribute('position');
  const reach = Math.max(canopy.reach(down), 1e-3);
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    canopy.at(
      turn + x / reach,
      THREE.MathUtils.clamp(down - y / canopy.slope, 0, 1),
      0.5,
      point,
      normal,
    );
    point.addScaledVector(normal, lift);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  geometry.computeVertexNormals();
  return geometry;
}

/** A flat polygon (points x, y) as a shape's triangles. */
function flatShape(rings: readonly (readonly [number, number][])[]): THREE.BufferGeometry[] {
  return rings.map(
    (ring) =>
      new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y)))),
  );
}

/**
 * Every part as one mesh: each part's colour goes into its vertices, so the whole pile is one draw
 * in one shared material (`vertexColors`), however many colours it has.
 */
function oneMesh(
  parts: readonly Part[],
  materials: Materials,
  material: THREE.Material,
): THREE.Mesh {
  const colour = new THREE.Color();
  const geometries = parts.map(({ geometry, colour: key }) => {
    colour.setHex(materials.colour(key));
    const count = geometry.getAttribute('position').count;
    const colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colour.toArray(colours, i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return geometry;
  });
  const merged = mergeGeometries(geometries);
  for (const geometry of geometries) geometry.dispose();
  return new THREE.Mesh(merged, material);
}

/**
 * One umbrella design, built (`look`, with the umbrella's `shape`): the canopy (its panels, trim,
 * dots and marks), and its stick with the hook and the tip, as two meshes, each every colour in its
 * vertices on `material` (the whole umbrella is two draws). The grip is
 * the origin and the shaft up +y, so the canopy can be squeezed to a furl about the shaft.
 */
export function buildUmbrella(
  look: UmbrellaLook,
  shape: UmbrellaData['shape'],
  materials: Materials,
  material: THREE.Material,
): { canopy: THREE.Group; stick: THREE.Group } {
  const canopy = new Canopy(shape);
  const cloth0 = new Parts();
  const trimFrom = 1 - shape.trim;
  for (let c = 0; c < look.colours.length; c++) {
    const colour = look.colours[c] ?? look.trim;
    // Every panel that takes this colour: the colours go round in turn.
    cloth0.add(
      cloth(canopy, shape, look.panels, (p) => p % look.colours.length === c, 0, trimFrom),
      colour,
    );
  }
  cloth0.add(
    cloth(canopy, shape, look.panels, () => true, trimFrom, 1),
    look.trim,
  );
  const half = Math.PI / look.panels;
  const centre = (panel: number): number => (panel / look.panels) * Math.PI * 2 + half;
  const size = shape.radius;
  if (look.dots) {
    const { colour, rings, size: dotSize, stagger } = look.dots;
    for (const [ring, down] of rings.entries()) {
      for (let panel = 0; panel < look.panels; panel++) {
        const turn = centre(panel) + (stagger && ring % 2 === 1 ? half : 0);
        const dot = new THREE.CircleGeometry(dotSize * size * 2, 12);
        cloth0.add(laidOn(canopy, dot, turn, down, proud.mark), colour);
      }
    }
  }
  if (look.mark) {
    const { shape: kind, colour, accent, size: share, at } = look.mark;
    const drawn = umbrellaMark(kind, share * size * 2);
    for (let panel = 0; panel < look.panels; panel++) {
      for (const flat of flatShape(drawn.base)) {
        cloth0.add(laidOn(canopy, flat, centre(panel), at, proud.mark), colour);
      }
      for (const flat of flatShape(drawn.accent)) {
        cloth0.add(laidOn(canopy, flat, centre(panel), at, proud.accent), accent ?? look.trim);
      }
    }
  }
  const top = new THREE.Group();
  top.add(oneMesh(cloth0.list, materials, material));

  // The stick, up through the canopy to the tip, with the J of its hook at the grip.
  const stick = new Parts();
  const { hook } = shape;
  stick.add(new THREE.CylinderGeometry(shape.stick, shape.stick, shape.shaft, 8), look.handle, [
    0,
    shape.shaft / 2,
    0,
  ]);
  stick.add(
    new THREE.TorusGeometry(hook.radius, hook.thickness, 6, 12, Math.PI),
    look.handle,
    [hook.radius, 0, 0],
    [0, 0, Math.PI],
  );
  stick.add(new THREE.SphereGeometry(shape.tip, 10, 8), look.tip, [
    0,
    shape.shaft + shape.tip * 0.5,
    0,
  ]);
  const handle = new THREE.Group();
  handle.add(oneMesh(stick.list, materials, material));
  return { canopy: top, stick: handle };
}

const restingPlace: UmbrellaPlace = { turn: 1, lean: 0 };

/**
 * Her umbrella as the doll holds it: the chosen design's canopy and stick built when it's first
 * needed (and again if she changes it), the canopy squeezed to a furl while it's shut and sprung
 * open as it opens (`frame`, from core/umbrella.ts), the whole set in her hand as it comes up. No
 * allocation after the build: each frame only sets a few numbers.
 */
export class UmbrellaView {
  /** In the doll's body frame: the grip at its origin, so set its place each frame. */
  readonly root = new THREE.Group();
  /** The stick and canopy, turned about the stick (the one place the whole design spins). */
  readonly #spin = new THREE.Group();
  readonly #data: UmbrellaData;
  readonly #looks: Record<string, UmbrellaLook>;
  readonly #materials: Materials;
  readonly #side: 1 | -1;
  /** One material for every part of every design: white, tinted by each vertex's colour. */
  readonly #cloth: THREE.Material;
  #design = '';
  #canopy: THREE.Group | null = null;
  #stick: THREE.Group | null = null;

  constructor(data: UmbrellaData, looks: Record<string, UmbrellaLook>, materials: Materials) {
    this.#data = data;
    this.#looks = looks;
    this.#materials = materials;
    this.#side = data.hold.at[0] < 0 ? -1 : 1;
    const cloth = materials.plain('snow');
    cloth.vertexColors = true;
    this.#cloth = cloth;
    this.root.add(this.#spin);
    this.root.visible = false;
  }

  /** The design it's drawn as now ('' before it's first shown). */
  get design(): string {
    return this.#design;
  }

  /** Builds `design` in its place (what was there is thrown away; the materials are shared). */
  #build(design: string): void {
    const look = this.#looks[design];
    if (!look) throw new Error(`No umbrella design ${design}`);
    for (const group of [this.#canopy, this.#stick]) {
      if (!group) continue;
      this.#spin.remove(group);
      group.traverse((node) => {
        if (node instanceof THREE.Mesh) (node.geometry as THREE.BufferGeometry).dispose();
      });
    }
    const { canopy, stick } = buildUmbrella(look, this.#data.shape, this.#materials, this.#cloth);
    this.#canopy = canopy;
    this.#stick = stick;
    this.#spin.add(stick, canopy);
    this.#design = design;
  }

  /**
   * Draws it as `frame` says (`arm` 0 to 1: how far it's been brought up from her side, `canopy`: how
   * far it's open, a little over 1 as it springs, `scale`: it appears as she takes hold), or hides it.
   * `place`: how far round it's turned about its stick (`turn`, a whole turn at 1, when it looks as
   * it did at 0: its pattern shows all round as she picks it) and how far it's tilted further in
   * over her head for her mirror (`lean`).
   */
  show(
    design: string,
    frame: { arm: number; canopy: number; scale: number } | null,
    place: UmbrellaPlace = restingPlace,
  ): void {
    if (frame === null || frame.scale <= 0) {
      this.root.visible = false;
      return;
    }
    if (design !== this.#design) this.#build(design);
    this.root.visible = true;
    const { hold, open } = this.#data;
    const { arm, canopy, scale } = frame;
    const lerp = THREE.MathUtils.lerp;
    this.root.position.set(
      lerp(hold.from[0], hold.at[0], arm),
      lerp(hold.from[1], hold.at[1], arm),
      lerp(hold.from[2], hold.at[2], arm),
    );
    const rad = THREE.MathUtils.degToRad;
    this.root.rotation.set(
      lerp(rad(hold.pitchedDeg), -rad(hold.leanDeg), arm),
      0,
      this.#side * rad(lerp(hold.tiltDeg, hold.mirrorTiltDeg, place.lean)) * arm,
    );
    this.root.scale.setScalar(scale);
    this.#spin.rotation.y = Math.PI * 2 * place.turn;
    // The canopy squeezed to a furl about the stick, a little taller while it's shut.
    const wide = lerp(open.furl, 1, canopy);
    this.#canopy?.scale.set(wide, lerp(1.06, 1, Math.min(1, canopy)), wide);
  }
}
