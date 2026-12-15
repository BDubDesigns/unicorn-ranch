import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../core/rng';
import type { GameData, Skyline } from '../data';
import type { Materials } from './materials';
import { Parts } from './parts';

/**
 * The skyline (data/skyline.ts): what's past the ranch's edges. Two things:
 *
 * The backdrop: the sky (pale at the horizon, deeper overhead), the hills and any peaks as one
 * mesh, and the clouds as one more (every puff an instance of one blob). It's a scene of its own,
 * drawn before the ranch and centred on the camera, so it's behind everything wherever the camera
 * is (the greenhouse too, far off the ranch's edge) and costs two draws. Nothing in it is lit or
 * fogged: its colours are the data's, painted on its corners.
 *
 * The treeline: clumps of the nature kit's trees on the ground round the ranch, in the ranch's own
 * scene (lit and fogged as its other trees are), merged by sector.
 */
export class SkylineView {
  /** The backdrop's own scene: drawn first, then the ranch over it. */
  readonly scene = new THREE.Scene();
  readonly #world = new THREE.Group();
  readonly #clouds = new THREE.Group();
  readonly #fit: number;
  readonly #driftRadS: number;
  readonly #eye = new THREE.Vector3();
  readonly #ray = new THREE.Vector3();
  /** How far off its nearest land is (m): its foot is the lowest thing in it that isn't mist. */
  readonly #nearest: number;

  constructor(data: GameData, materials: Materials, version: string) {
    const { skyline } = data;
    const extra = skyline.versions[version] ?? skyline.versions[skyline.version];
    const peaks = extra?.peaks ?? [];
    const horizon = linear(materials.colour(skyline.sky.horizon));
    const high = linear(materials.colour(skyline.sky.high));
    // The sky's dome is past everything else in it.
    const farthest = Math.max(
      skyline.clouds.distance[1] + skyline.clouds.size[1],
      ...skyline.hills.map((hill) => hill.distance),
      ...peaks.map((peak) => peak.distance),
      extra?.rainbow?.distance ?? 0,
    );
    const dome = farthest * 1.25;
    this.#fit = skyline.fit / dome;
    this.#driftRadS = THREE.MathUtils.degToRad(skyline.clouds.driftDegS);
    this.#nearest = Math.min(dome, ...skyline.hills.map((hill) => hill.distance));

    const pieces = [
      skyDome(dome, skyline.sky, horizon, high),
      ...(extra?.rainbow ? [rainbowArc(extra.rainbow, skyline.sky, horizon, high, materials)] : []),
      ...peaks.map((peak) => peakShape(peak, horizon, materials)),
      ...skyline.hills.map((hill) => hillRing(hill, horizon, materials)),
    ];
    const land = new THREE.Mesh(mergeGeometries(pieces), painted());
    for (const piece of pieces) piece.dispose();
    land.frustumCulled = false;
    this.#clouds.add(cloudPuffs(skyline.clouds, materials));
    this.#world.add(land, this.#clouds);
    this.#world.scale.setScalar(this.#fit);
    this.scene.add(this.#world);
  }

  /**
   * Moves the clouds on by `dtS` (the frame's clamped step) and centres the backdrop on `camera`.
   * Whether any of it shows: a camera looking down at the ranch (her usual one, the map's) sees
   * only ground and mist, which the fog's colour behind the ranch already is, so the phone needn't
   * draw the backdrop at all.
   */
  update(camera: THREE.Camera, dtS: number): boolean {
    this.#clouds.rotation.y += this.#driftRadS * dtS;
    // As if it were all really that far off: it keeps the camera's place across the ground, and
    // its height shrinks as the rest does, so from higher up the hills sit a little lower.
    camera.updateMatrixWorld();
    camera.getWorldPosition(this.#eye);
    this.#world.position.set(this.#eye.x, this.#eye.y * (1 - this.#fit), this.#eye.z);
    // The highest the view looks (along its top edge), against the nearest hill's foot.
    let highest = -1;
    for (const x of [-1, 0, 1]) {
      this.#ray.set(x, 1, 0.5).unproject(camera).sub(this.#eye).normalize();
      highest = Math.max(highest, this.#ray.y);
    }
    const foot = -Math.atan2(Math.max(0, this.#eye.y), this.#nearest);
    return Math.asin(highest) > foot - seenMarginRad;
  }
}

/** The backdrop's drawn from a little before its lowest land comes into view (1°). */
const seenMarginRad = THREE.MathUtils.degToRad(1);

type Rgb = readonly [number, number, number];

/** A palette colour (sRGB) as the numbers a mesh's corners take. */
function linear(hex: number): Rgb {
  const colour = new THREE.Color(hex);
  return [colour.r, colour.g, colour.b];
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** The backdrop's material: its corners' colours as they are (no light, no fog). */
function painted(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
}

/** A mesh from rows of corners (each row the same length), with a colour at each. */
function grid(rows: { at: THREE.Vector3; colour: Rgb }[][], wrap: boolean): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const corner = ({ at, colour }: { at: THREE.Vector3; colour: Rgb }): void => {
    positions.push(at.x, at.y, at.z);
    colours.push(...colour);
  };
  for (let r = 0; r + 1 < rows.length; r++) {
    const low = rows[r] ?? [];
    const high = rows[r + 1] ?? [];
    const count = wrap ? low.length : low.length - 1;
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % low.length;
      const [a, b, c, d] = [low[i], low[j], high[i], high[j]];
      if (!a || !b || !c || !d) continue;
      for (const each of [a, b, c, b, d, c]) corner(each);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geometry;
}

/** A point `distance` m off at `bearing` (radians round from north, −z, toward east) and `y` up. */
const out = (bearing: number, distance: number, y: number): THREE.Vector3 =>
  new THREE.Vector3(Math.sin(bearing) * distance, y, -Math.cos(bearing) * distance);

/** The sky's colour `deg` above the horizon: the horizon's, fading to `high` by `topDeg`. */
function skyAt(deg: number, sky: Skyline['sky'], horizon: Rgb, high: Rgb): Rgb {
  return mix(horizon, high, Math.min(1, Math.max(0, deg) / sky.topDeg) ** sky.curve);
}

/** The sky: a ball round everything, the horizon's colour below it and fading to `high` above. */
function skyDome(
  radius: number,
  sky: Skyline['sky'],
  horizon: Rgb,
  high: Rgb,
): THREE.BufferGeometry {
  const around = 24;
  // More rows low down, where the fade is.
  const lifts = [-90, -20, 0, 4, 9, 15, 22, 30, 40, 52, 66, 90];
  const rows = lifts.map((deg) => {
    const lift = THREE.MathUtils.degToRad(deg);
    const colour = skyAt(deg, sky, horizon, high);
    return Array.from({ length: around }, (_, i) => ({
      at: out((i / around) * Math.PI * 2, Math.cos(lift) * radius, Math.sin(lift) * radius),
      colour,
    }));
  });
  return grid(rows, true);
}

/**
 * A faint rainbow standing on the horizon: half a ring of flat bands, each painted its colour
 * mixed into the sky's behind it there (as if see-through: nothing but sky is ever behind it),
 * fainter toward its feet, where the mist is.
 */
function rainbowArc(
  rainbow: NonNullable<Skyline['versions'][string]['rainbow']>,
  sky: Skyline['sky'],
  horizon: Rgb,
  high: Rgb,
  materials: Materials,
): THREE.BufferGeometry {
  const bearing = THREE.MathUtils.degToRad(rainbow.bearingDeg);
  const middle = out(bearing, rainbow.distance, 0);
  const across = new THREE.Vector3(Math.cos(bearing), 0, Math.sin(bearing));
  const steps = 40;
  const band = rainbow.width / rainbow.colours.length;
  const pieces = rainbow.colours.map((key, index) => {
    const own = linear(materials.colour(key));
    const rows = [rainbow.radius - band * index, rainbow.radius - band * (index + 1)].map((r) =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const turn = (i / steps) * Math.PI;
        const at = middle
          .clone()
          .addScaledVector(across, Math.cos(turn) * r)
          .setY(Math.sin(turn) * r);
        const deg = THREE.MathUtils.radToDeg(Math.atan2(at.y, Math.hypot(at.x, at.z)));
        const strength = rainbow.strength * Math.min(1, 0.25 + Math.sin(turn) * 1.5);
        return { at, colour: mix(skyAt(deg, sky, horizon, high), own, strength) };
      }),
    );
    return grid(rows, false);
  });
  const merged = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return merged;
}

/**
 * A ring of rolling hills: its crest wanders between its two heights over a few long rolls and
 * some shorter ones (whole numbers of each, so the ring joins up), the horizon's colour at its
 * foot (a thin line of mist) and its own (hazed toward the horizon's) above.
 */
function hillRing(
  hill: Skyline['hills'][number],
  horizon: Rgb,
  materials: Materials,
): THREE.BufferGeometry {
  const rng = new Rng(`skyline-hill-${hill.seed}`);
  const rolls = [1, 2, 3].map((n) => ({
    turns: hill.waves * n + (n - 1),
    phase: rng.range(0, Math.PI * 2),
    size: 1 / n,
  }));
  const most = rolls.reduce((sum, roll) => sum + roll.size, 0);
  const own = mix(linear(materials.colour(hill.colour)), horizon, hill.haze);
  const around = 96;
  const shares = [0, 0.2, 1];
  const tints = [horizon, mix(horizon, own, 0.85), own];
  const rows = shares.map((share, r) =>
    Array.from({ length: around }, (_, i) => {
      const bearing = (i / around) * Math.PI * 2;
      const roll = rolls.reduce((sum, { turns, phase, size }) => {
        return sum + Math.sin(bearing * turns + phase) * size;
      }, 0);
      const crest = hill.height[0] + (hill.height[1] - hill.height[0]) * (roll / most / 2 + 0.5);
      return { at: out(bearing, hill.distance, crest * share), colour: tints[r] ?? own };
    }),
  );
  return grid(rows, true);
}

/**
 * A big rounded peak: a soft hump (a cosine's, a little pointed) across its width, the horizon's
 * colour at its foot, its own above, and snow over its top down to a scalloped line.
 */
function peakShape(
  peak: Skyline['versions'][string]['peaks'][number],
  horizon: Rgb,
  materials: Materials,
): THREE.BufferGeometry {
  const own = mix(linear(materials.colour(peak.colour)), horizon, peak.haze);
  const snow = mix(linear(materials.colour(peak.snow)), horizon, peak.haze * 0.4);
  const across = 72;
  const snowScallops = 6;
  const middle = THREE.MathUtils.degToRad(peak.bearingDeg);
  const half = THREE.MathUtils.degToRad(peak.widthDeg) / 2;
  const column = (i: number): { bearing: number; top: number; snowline: number } => {
    const t = (i / across) * 2 - 1;
    const hump = (Math.cos(t * Math.PI) / 2 + 0.5) ** 0.8;
    // The snow's edge hangs in a few soft scallops.
    const scallop = Math.abs(Math.sin((i / across) * Math.PI * snowScallops)) * 0.3 + 0.7;
    return {
      bearing: middle + t * half,
      top: peak.height * hump,
      snowline: peak.height * (1 - peak.snowShare * scallop),
    };
  };
  const columns = Array.from({ length: across + 1 }, (_, i) => column(i));
  // Rows up each column: its foot, a third up, the snow line twice (rock below it, snow above:
  // a crisp edge), and its top.
  const rows = [0, 1, 2, 3, 4].map((r) =>
    columns.map(({ bearing, top, snowline }) => {
      const line = Math.min(top, snowline);
      const y = r === 0 ? 0 : r === 1 ? Math.min(top, peak.height * 0.3) : r === 4 ? top : line;
      const colour = r === 0 ? horizon : r < 3 ? (r === 1 ? mix(horizon, own, 0.85) : own) : snow;
      return { at: out(bearing, peak.distance, y), colour };
    }),
  );
  return grid(rows, false);
}

/**
 * The clouds, every puff of every cloud an instance of one squashed blob (white on top, `under`
 * beneath): each cloud a row of puffs along a flat bottom, the biggest in the middle.
 */
function cloudPuffs(clouds: Skyline['clouds'], materials: Materials): THREE.InstancedMesh {
  // A chunky ball: 80 triangles a puff.
  const blob = new THREE.IcosahedronGeometry(1, 1);
  blob.deleteAttribute('normal');
  blob.deleteAttribute('uv');
  const top = linear(materials.colour(clouds.colours.top));
  const under = linear(materials.colour(clouds.colours.under));
  const position = blob.getAttribute('position');
  const colours: number[] = [];
  for (let i = 0; i < position.count; i++) {
    // From its bottom up to `underShare` of its height, the underside's colour fading to white.
    const up = (position.getY(i) + 1) / 2;
    colours.push(...mix(under, top, Math.min(1, up / Math.max(0.01, clouds.underShare))));
  }
  blob.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));

  const rng = new Rng(`skyline-${clouds.seed}`);
  const matrices: THREE.Matrix4[] = [];
  const turn = new THREE.Quaternion();
  for (let c = 0; c < clouds.count; c++) {
    // Spread evenly round, each nudged within its share, so none bunch up or leave a bare sky.
    const bearing = ((c + rng.range(0.15, 0.85)) / clouds.count) * Math.PI * 2;
    const distance = rng.range(...clouds.distance);
    const height = rng.range(...clouds.height);
    const length = rng.range(...clouds.size);
    const puffs = rng.int(...clouds.puffs);
    turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -bearing);
    const along = new THREE.Vector3(Math.cos(bearing), 0, Math.sin(bearing));
    for (let p = 0; p < puffs; p++) {
      // Along the row, biggest in the middle, each a little different.
      const t = puffs === 1 ? 0 : (p / (puffs - 1)) * 2 - 1;
      const radius = (length / puffs) * (1.15 - 0.45 * t * t) * rng.range(0.85, 1.15);
      const tall = radius * clouds.squash;
      const at = out(
        bearing,
        distance + rng.range(-0.1, 0.1) * length,
        height + tall,
      ).addScaledVector(along, (t * length) / 2.6);
      matrices.push(
        new THREE.Matrix4().compose(at, turn, new THREE.Vector3(radius, tall, radius * 0.8)),
      );
    }
  }
  const mesh = new THREE.InstancedMesh(blob, painted(), matrices.length);
  for (const [index, matrix] of matrices.entries()) mesh.setMatrixAt(index, matrix);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * The treeline: clumps of the nature kit's trees on an oval round the ranch (from its seed),
 * merged by sector (one mesh per colour each), so the phone skips the sectors off screen.
 */
export function treeline(
  skyline: Skyline,
  models: Map<string, Parts>,
  materials: Materials,
): THREE.Group {
  const { seed, at, radii, clumps, trees, spread, scale, sectors, clear } = skyline.treeline;
  const rng = new Rng(`skyline-${seed}`);
  const bySector = Array.from({ length: sectors }, () => new Parts());
  for (let c = 0; c < clumps; c++) {
    const angle = ((c + rng.range(0.1, 0.9)) / clumps) * Math.PI * 2;
    const middle: [number, number] = [
      at[0] + Math.cos(angle) * radii[0],
      at[1] + Math.sin(angle) * radii[1],
    ];
    const count = rng.int(...trees);
    for (let t = 0; t < count; t++) {
      // Every draw is made whether or not the tree stands, so clearing a spot moves no other tree.
      const name = rng.pick(skyline.treeline.models);
      const turn = rng.range(0, Math.PI * 2);
      const reach = Math.sqrt(rng.next()) * spread;
      const yaw = rng.range(0, Math.PI * 2);
      const size = rng.range(...scale);
      const x = middle[0] + Math.cos(turn) * reach;
      const z = middle[1] + Math.sin(turn) * reach;
      if (clear.some((spot) => Math.hypot(x - spot.at[0], z - spot.at[1]) < spot.radius)) continue;
      const model = models.get(name);
      if (!model) throw new Error(`No nature model ${name}`);
      const tree = new Parts();
      for (const { geometry, colour } of model.list) {
        tree.add(geometry.clone(), colour, [0, 0, 0], [0, 0, 0], [size, size, size]);
      }
      const sector = Math.floor((angle / (Math.PI * 2)) * sectors) % sectors;
      bySector[sector]?.take(tree.place([x, z], yaw));
    }
  }
  const group = new THREE.Group();
  for (const parts of bySector) {
    if (parts.list.length === 0) continue;
    for (const mesh of parts.merge(materials)) {
      mesh.raycast = () => undefined;
      group.add(mesh);
    }
  }
  return group;
}
