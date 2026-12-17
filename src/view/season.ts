import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Rng } from '../core/rng';
import type { Decor, Ranch, Season, Seasons } from '../data';
import { FairyLights, stringBulbs, type Bulb } from './fairyLights';
import type { Materials } from './materials';
import { Parts } from './parts';

type Spot = 'stable' | 'house' | 'school' | 'greenhouse';
type Piece<K extends Decor['kind']> = Extract<Decor, { kind: K }>;

/** A building's frame: its middle on the ground (x, z) and its turn about y. */
type Frame = { at: readonly [number, number]; yaw: number };

/** A point in a building's own frame as a point in the world. */
function toWorld(frame: Frame, p: readonly [number, number, number]): [number, number, number] {
  const [cos, sin] = [Math.cos(frame.yaw), Math.sin(frame.yaw)];
  return [frame.at[0] + p[0] * cos + p[2] * sin, p[1], frame.at[1] - p[0] * sin + p[2] * cos];
}

/** How far a building's front wall is out from its middle (m), and its trim's thickness. */
const trimOut = 0.08;

/** The tree: a trunk, tiers of cones, baubles over them and a star on top; and where its lights hang. */
function tree(piece: Piece<'tree'>, bulbs: Bulb[]): Parts {
  const parts = new Parts();
  const [x, z] = piece.at;
  const { colours: c, trunk, height, radius, tiers } = piece;
  parts.add(
    new THREE.CylinderGeometry(trunk.radius * 0.8, trunk.radius, trunk.height * 1.4, 8),
    c.trunk,
    [0, trunk.height * 0.7, 0],
  );
  // The tiers, each a cone, the lowest widest; their slope runs on from one to the next, so the
  // fir's outline is one straight cone with its edge cut into steps.
  const bottom = trunk.height * 0.55;
  const top = height - piece.star * 0.5;
  const step = (top - bottom) / (1 + (tiers - 1) * 0.55);
  const tall = step;
  const cones = Array.from({ length: tiers }, (_, i) => {
    const base = bottom + i * step * 0.55;
    const r = radius * (1 - (i * step * 0.55) / (top - bottom));
    return { base, r, tall };
  });
  cones.forEach(({ base, r, tall: h }, i) => {
    parts.add(new THREE.ConeGeometry(r, h, 16, 1), i % 2 === 0 ? c.leaf : c.leafLight, [
      0,
      base + h / 2,
      0,
    ]);
  });
  // The baubles: on the cones' skin, round and about, the lowest tiers (the widest) with most.
  const rng = new Rng(piece.baubles.seed);
  const reach = cones.reduce((sum, cone) => sum + cone.r, 0);
  for (let i = 0; i < piece.baubles.count; i++) {
    let pick = rng.next() * reach;
    const cone = cones.find((k) => (pick -= k.r) <= 0) ?? cones[0];
    if (!cone) break;
    const along = rng.range(0.18, 0.7);
    const angle = rng.next() * Math.PI * 2;
    const out = cone.r * (1 - along) + piece.baubles.size * 0.4;
    const colour = piece.baubles.colours[i % piece.baubles.colours.length] ?? c.star;
    parts.add(new THREE.SphereGeometry(piece.baubles.size, 8, 5), colour, [
      Math.cos(angle) * out,
      cone.base + along * cone.tall,
      Math.sin(angle) * out,
    ]);
  }
  // The star on top, facing the front.
  const outer = piece.star;
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : outer * 0.45;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  const depth = outer * 0.35;
  const shape = new THREE.ExtrudeGeometry(star, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.3,
    bevelSize: depth * 0.3,
    bevelSegments: 1,
  });
  shape.translate(0, 0, -depth / 2);
  parts.add(shape, c.star, [0, top + outer * 0.55, 0]);
  // Its lights run in a spiral from the lowest tier up to under the star, a little off the skin.
  const { lights } = piece;
  for (let i = 0; i < lights.bulbs; i++) {
    const t = lights.bulbs === 1 ? 0 : i / (lights.bulbs - 1);
    const y = bottom + 0.1 + t * (top - bottom - 0.3);
    const r = Math.max(0.05, radius * (1 - (y - bottom) / (top - bottom))) + lights.out;
    const a = t * lights.turns * Math.PI * 2;
    bulbs.push({
      at: [x + Math.cos(a) * r, y, z + Math.sin(a) * r],
      colour: '',
      tree: true,
    });
  }
  return parts.place([x, z], 0);
}

/** A heap of wrapped boxes: each rounded, a ribbon round it both ways, and a bow on top. */
function presents(piece: Piece<'presents'>): Parts {
  const parts = new Parts();
  const { ribbon } = piece;
  for (const box of piece.boxes) {
    const [w, h, d] = box.size;
    const one = new Parts();
    one.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.2), box.colour, [0, h / 2, 0]);
    // The ribbon: a band across the top and down the sides each way, a hair proud of the box.
    one.add(new RoundedBoxGeometry(w + 0.012, h + 0.012, ribbon, 1, ribbon * 0.3), box.ribbon, [
      0,
      h / 2,
      0,
    ]);
    one.add(new RoundedBoxGeometry(ribbon, h + 0.012, d + 0.012, 1, ribbon * 0.3), box.ribbon, [
      0,
      h / 2,
      0,
    ]);
    // The bow: two loops and a knot.
    const loop = Math.min(w, d) * 0.2;
    for (const side of [-1, 1]) {
      one.add(
        new THREE.SphereGeometry(loop, 8, 5),
        box.ribbon,
        [side * loop * 0.8, h + loop * 0.45, 0],
        [0, 0, 0],
        [1, 0.7, 0.7],
      );
    }
    one.add(new THREE.SphereGeometry(loop * 0.45, 6, 4), box.ribbon, [0, h + loop * 0.4, 0]);
    one.place([piece.at[0] + box.at[0], piece.at[1] + box.at[1]], box.yaw);
    parts.take(one);
  }
  return parts;
}

/** A wreath on a building's front: a ring of leaves with berries and a bow at the bottom. */
function wreath(piece: Piece<'wreath'>, front: number): Parts {
  const parts = new Parts();
  const { radius: r, thickness: t, colours: c } = piece;
  const z = front + trimOut + t;
  const [x, y] = piece.at;
  parts.add(new THREE.TorusGeometry(r, t, 6, 18), c.wreath, [x, y, z]);
  // Berries dotted round it.
  for (let i = 0; i < 7; i++) {
    const a = 0.4 + (i * Math.PI * 2) / 7;
    parts.add(new THREE.SphereGeometry(t * 0.55, 6, 4), c.berries, [
      x + Math.cos(a) * r,
      y + Math.sin(a) * r,
      z + t * 0.7,
    ]);
  }
  // The bow, low down on its front: two loops, a knot and two tails.
  const bow = r * 0.42;
  const low = y - r * 0.92;
  for (const side of [-1, 1]) {
    parts.add(
      new THREE.SphereGeometry(bow, 8, 5),
      c.bow,
      [x + side * bow * 0.95, low, z + t * 0.9],
      [0, 0, side * 0.5],
      [1.1, 0.7, 0.6],
    );
    parts.add(
      new THREE.BoxGeometry(bow * 0.4, bow * 1.5, t * 0.4),
      c.bow,
      [x + side * bow * 0.5, low - bow * 0.8, z + t * 0.7],
      [0, 0, side * 0.25],
    );
  }
  parts.add(new THREE.SphereGeometry(bow * 0.5, 6, 4), c.bow, [x, low, z + t]);
  return parts;
}

/** A snowman of three balls, facing +z: a scarf, a carrot nose, coal eyes and buttons, stick arms. */
function snowman(piece: Piece<'snowman'>): Parts {
  const parts = new Parts();
  const { height: h, colours: c } = piece;
  const radii = [0.21 * h, 0.155 * h, 0.115 * h] as const;
  const [low, mid, head] = radii;
  const middleY = low * 1.85;
  const headY = middleY + mid * 0.8 + head * 0.7;
  parts.add(new THREE.SphereGeometry(low, 16, 10), c.snow, [0, low, 0]);
  parts.add(new THREE.SphereGeometry(mid, 14, 9), c.snow, [0, middleY, 0]);
  parts.add(new THREE.SphereGeometry(head, 14, 9), c.snow, [0, headY, 0]);
  // The face.
  for (const side of [-1, 1]) {
    parts.add(new THREE.SphereGeometry(head * 0.12, 6, 4), c.coal, [
      side * head * 0.38,
      headY + head * 0.2,
      head * 0.9,
    ]);
    parts.add(
      new THREE.CylinderGeometry(0.01 * h, 0.01 * h, 0.01 * h, 6),
      c.coal,
      [side * head * 0.5, headY - head * 0.38, head * 0.82],
      [Math.PI / 2 - 0.4, 0, side * 0.5],
    );
  }
  parts.add(
    new THREE.ConeGeometry(head * 0.17, head * 0.9, 8),
    c.nose,
    [0, headY - head * 0.02, head * 1.4],
    [Math.PI / 2, 0, 0],
  );
  // Buttons down the middle ball.
  for (let i = 0; i < 3; i++) {
    parts.add(new THREE.SphereGeometry(mid * 0.1, 6, 4), c.coal, [
      0,
      middleY + mid * (0.38 - i * 0.38),
      mid * 0.93,
    ]);
  }
  // The scarf at the neck, one end hanging down the front.
  const neck = headY - head * 0.85;
  parts.add(
    new THREE.TorusGeometry(head * 0.85, head * 0.2, 6, 16),
    c.scarf,
    [0, neck, 0],
    [Math.PI / 2, 0, 0],
  );
  parts.add(
    new THREE.BoxGeometry(head * 0.34, mid * 0.9, head * 0.16),
    c.scarf,
    [head * 0.4, neck - mid * 0.4, head * 0.75],
    [0.1, 0, 0.15],
  );
  // The arms: sticks angled out and up from the middle ball.
  for (const side of [-1, 1]) {
    parts.add(
      new THREE.CylinderGeometry(0.012 * h, 0.016 * h, mid * 2.1, 6),
      c.arms,
      [side * (mid + mid * 0.7), middleY + mid * 0.3, 0],
      [0, 0, side * -1.0],
    );
  }
  return parts.place(piece.at, piece.yaw);
}

/**
 * Snow on a pitched roof: a slab on each slope (data `roofSnow`), rounded, laid on the roof's own line
 * and covering the top of it, so the colour at the eave shows. Built for a ridge running front to
 * back (x across the slopes, z along them) in the building's frame; one running across is that turned
 * a quarter.
 */
function roofSnow(piece: Piece<'roofSnow'>, frame: Frame): Parts {
  const parts = new Parts();
  const run = piece.across;
  const fall = piece.apexY - piece.eaveY;
  const length = Math.hypot(run, fall);
  for (const side of [-1, 1]) {
    // Down the slope (unit), and out of it, up and away (unit).
    const down: [number, number] = [(side * run) / length, -fall / length];
    const out: [number, number] = [(side * fall) / length, run / length];
    const slab = piece.cover * length;
    const middle = slab / 2;
    const raise = piece.lift + piece.thick / 2;
    parts.add(
      new RoundedBoxGeometry(slab, piece.thick, piece.along, 1, piece.thick * 0.45),
      piece.colour,
      [down[0] * middle + out[0] * raise, piece.apexY + down[1] * middle + out[1] * raise, 0],
      [0, 0, Math.atan2(down[1], down[0])],
    );
  }
  if (piece.ridge === 'width') parts.place([0, 0], Math.PI / 2);
  return parts.place(frame.at, frame.yaw);
}

/**
 * A patch of snow on the grass: a low mound of three overlapping lumps (flattened balls, half sunk),
 * so its edge wanders and the light shades it as snow, not a flat white disc.
 */
function drift(piece: Piece<'drift'>, lift: number): Parts {
  const parts = new Parts();
  const [rx, rz] = piece.radius;
  // Each lump: where (a share of the radii across and along), and how big (a share of them).
  const lumps = [
    [0, 0, 0.78],
    [-0.5, 0.12, 0.55],
    [0.5, -0.1, 0.6],
  ] as const;
  for (const [x, z, size] of lumps) {
    parts.add(
      new THREE.SphereGeometry(1, 12, 5),
      piece.colour,
      [x * rx, lift * 0.3, z * rz],
      [0, 0, 0],
      [rx * size, 0.07 + lift, rz * size],
    );
  }
  return parts.place(piece.at, piece.yaw);
}

/**
 * A season's decor (data/seasons.ts): everything the ranch is dressed with, built once when the
 * season starts, merged to one mesh per colour (a handful of draws in all), and every fairy light in
 * one more draw (view/fairyLights.ts). It never moves but for the lights' twinkle, so it costs the
 * phone nothing per frame; a tap goes through it to what's behind. The snow's apart (view/snow.ts).
 */
export class SeasonView {
  readonly group = new THREE.Group();
  readonly #lights: FairyLights;
  /**
   * What a tap on the tree lands on: an invisible cone, the tree grown by `tree.tapPad` (a finger's
   * margin), or null with no tree. It draws nothing (its material is hidden), only the ray sees it.
   */
  readonly hit: THREE.Mesh | null = null;
  /** How many fairy lights hang (for the test hook and the budget check). */
  readonly bulbs: number;

  constructor(season: Season, look: Seasons['look'], ranch: Ranch, materials: Materials) {
    const solid = new Parts();
    const flat = new Parts();
    const roofs = new Parts();
    const bulbs: Bulb[] = [];
    const frames = ranch.spots;
    const front = (spot: Spot): number => frames[spot].size[2] / 2;
    for (const piece of season.decor) {
      switch (piece.kind) {
        case 'tree':
          solid.take(tree(piece, bulbs));
          break;
        case 'presents':
          solid.take(presents(piece));
          break;
        case 'wreath': {
          const frame = frames[piece.spot];
          solid.take(wreath(piece, front(piece.spot)).place(frame.at, frame.yaw));
          break;
        }
        case 'snowman':
          solid.take(snowman(piece));
          break;
        case 'drift':
          flat.take(drift(piece, look.driftLift));
          break;
        case 'roofSnow':
          roofs.take(roofSnow(piece, frames[piece.spot]));
          break;
        case 'lights': {
          const frame: Frame = piece.spot ? frames[piece.spot] : { at: [0, 0], yaw: 0 };
          const path = piece.path.map((p) => toWorld(frame, p));
          for (const at of stringBulbs(path, piece.bulbM, piece.scallopM, piece.sag)) {
            bulbs.push({ at, colour: '' });
          }
          break;
        }
      }
    }
    // The bulbs' colours go round every string in order (the tree's spiral too).
    const colours = look.lights.colours;
    bulbs.forEach((bulb, i) => {
      bulb.colour = colours[i % colours.length] ?? 'bulbGold';
    });
    for (const mesh of solid.merge(materials)) this.#add(mesh);
    for (const mesh of roofs.merge(materials)) this.#add(mesh);
    for (const mesh of flat.merge(materials, { rim: false })) this.#add(mesh);
    this.bulbs = bulbs.length;
    this.#lights = new FairyLights(bulbs, look.lights, look.tree, materials);
    this.group.add(this.#lights.mesh);
    const planted = season.decor.find((piece) => piece.kind === 'tree');
    if (planted) {
      const pad = look.tree.tapPad;
      const height = planted.height + pad;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(planted.radius + pad, height, 12, 1, true),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      cone.position.set(planted.at[0], height / 2, planted.at[1]);
      cone.userData['decor'] = 'tree';
      this.hit = cone;
      this.group.add(cone);
    }
  }

  #add(mesh: THREE.Mesh): void {
    mesh.raycast = () => undefined;
    this.group.add(mesh);
  }

  /** How many draws the decor costs (every mesh, the lights' one included; the tap target's none). */
  get draws(): number {
    return this.group.children.length - (this.hit ? 1 : 0);
  }

  /** Whether the tree's lights are on (a tap on the tree switches them). */
  get treeLights(): boolean {
    return this.#lights.treeOn;
  }

  set treeLights(on: boolean) {
    this.#lights.setTree(on);
  }

  /** The lights' twinkle: `timeS` s into the game; `dtS` on from the last frame (the switch's fade). */
  update(timeS: number, dtS: number): void {
    this.#lights.update(timeS, dtS);
  }
}
