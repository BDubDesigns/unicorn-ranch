import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../core/rng';
import type { GameData, Skyline } from '../data';
import type { Materials } from './materials';
import { Parts } from './parts';

/**
 * The skyline (data/skyline.ts): what's past the ranch's edges. Two things:
 *
 * The backdrop: the sky (pale at the horizon, deeper overhead) and the peaks as one mesh,
 * the clouds as another (every puff an instance of one blob) and the hills as a third. It's
 * centred on the camera, so it's behind everything wherever the camera is (the greenhouse too, far
 * off the ranch's edge), and drawn at the very back of the view after everything solid, nearest
 * layer first: the phone paints each bit of sky once, and only where nothing on the ranch covers it. Nothing in it is lit or fogged: its
 * colours are the data's, painted on its corners. Three draws (and one more while the rainbow's
 * out, see-through over the sky, before the clouds), and none while the camera looks down past it.
 *
 * The treeline: clumps of the nature kit's trees on the ground round the ranch, in the ranch's own
 * scene (lit and fogged as its other trees are), merged by sector.
 */
export class SkylineView {
  /** The backdrop, for the ranch's scene. */
  readonly group = new THREE.Group();
  readonly #clouds = new THREE.Group();
  readonly #fit: number;
  readonly #driftRadS: number;
  readonly #eye = new THREE.Vector3();
  /** Whether a test's taken the clouds' drift over (see `step`). */
  #stepped = false;

  /**
   * Test hook: the clouds drift on `seconds`, and from now on only when asked (so two frames a
   * known step apart can be compared, however slowly the machine draws). Never used in play.
   */
  step(seconds: number): void {
    this.#stepped = true;
    this.#clouds.rotation.y += this.#driftRadS * seconds;
  }
  readonly #ray = new THREE.Vector3();
  readonly #right = new THREE.Vector3();
  /** How far the ground runs before the fog has hidden it (m): past there the backdrop shows. */
  readonly #reach: number;
  readonly #rainbow: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly #greys: { sky: Gloom; clouds: Gloom; land: Gloom };
  readonly #gloomShares: { sky: number; clouds: number; land: number };

  /**
   * How grey the rain's made it (0 clear, 1 a shower's grey): the sky, the clouds and the hills
   * each ease their share of the way to their rainy colours (`weather.look.gloom`).
   */
  set gloom(amount: number) {
    const share = Math.min(1, Math.max(0, amount));
    this.#greys.sky.share.value = share * this.#gloomShares.sky;
    this.#greys.clouds.share.value = share * this.#gloomShares.clouds;
    this.#greys.land.share.value = share * this.#gloomShares.land;
  }

  /** How much of the rainbow shows (0 none: not drawn at all; 1 all). Any value: it can fade. */
  set rainbow(show: number) {
    const shown = Math.min(1, Math.max(0, show));
    this.#rainbow.material.uniforms['show'] = { value: shown };
    this.#rainbow.visible = shown > 0;
  }

  constructor(data: GameData, materials: Materials) {
    const { skyline } = data;
    const { peaks } = skyline;
    const horizon = rgb(materials.colour(skyline.sky.horizon));
    const high = rgb(materials.colour(skyline.sky.high));
    // What the far grass fades into (the fog's colour): the hills stand in it, with no paler
    // stripe between them and the grass.
    const haze = rgb(materials.colour(data.scene.fog.colour));
    // The sky's dome is past everything else in it.
    const farthest = Math.max(
      skyline.clouds.distance[1] + skyline.clouds.size[1],
      ...skyline.hills.map((hill) => hill.distance),
      ...peaks.map((peak) => peak.distance),
      skyline.rainbow.distance,
    );
    const dome = farthest * 1.25;
    this.#fit = skyline.fit / dome;
    this.#driftRadS = THREE.MathUtils.degToRad(skyline.clouds.driftDegS);
    this.#reach = data.scene.fog.far;

    // Each layer sits a step nearer than the one behind it, all of them at the very back of the
    // view, and the nearest is drawn first: the phone paints every bit of sky once, with whatever's
    // in front there, and never what's hidden behind it.
    // In the rain each eases toward its rainy colour (see `gloom`).
    const { look } = data.weather;
    const greyOf = (key: string): Gloom => ({
      colour: new THREE.Vector3(...rgb(materials.colour(key))),
      share: { value: 0 },
    });
    this.#greys = { sky: greyOf(look.sky), clouds: greyOf(look.cloud), land: greyOf(look.haze) };
    this.#gloomShares = look.gloom;
    const merged = (pieces: THREE.BufferGeometry[], order: number, grey: Gloom): THREE.Mesh => {
      const mesh = new THREE.Mesh(mergeGeometries(pieces), painted(grey));
      for (const piece of pieces) piece.dispose();
      return behind(mesh, order);
    };
    const nearFirst = [...skyline.hills].sort((a, b) => a.distance - b.distance);
    const hills = nearFirst.map((hill, index) =>
      layer(
        hillRing(hill, horizon, index === 0 ? haze : null, materials),
        4 + nearFirst.length - index,
      ),
    );
    if (hills.length > 0) this.group.add(merged(hills, 0, this.#greys.land));
    // The clouds are painted after the rest (and after the rainbow, which they drift across),
    // before anything else see-through.
    const puffs = cloudPuffs(skyline.clouds, materials, this.#greys.clouds);
    puffs.renderOrder = -backdropOrder + 1;
    puffs.raycast = () => undefined;
    this.#clouds.add(puffs);
    const sky = merged(
      [
        ...peaks.map((peak) => layer(peakShape(peak, horizon, materials), 3)),
        layer(skyDome(dome, skyline.sky, horizon, high, haze), 1),
      ],
      1,
      this.#greys.sky,
    );
    this.group.add(this.#clouds, sky);
    // The rainbow, see-through over the sky and the peaks: drawn after them (and before anything
    // else see-through, like the greenhouse's glass), behind the clouds and the hills.
    this.#rainbow = new THREE.Mesh(layer(rainbowArc(skyline.rainbow, materials), 2), faint());
    this.#rainbow.frustumCulled = false;
    this.#rainbow.renderOrder = -backdropOrder;
    this.#rainbow.raycast = () => undefined;
    this.group.add(this.#rainbow);
    this.rainbow = skyline.rainbow.show;
    this.group.scale.setScalar(this.#fit);
  }

  /**
   * Moves the clouds on by `dtS` (the frame's clamped step) and centres the backdrop on `camera`,
   * tipped `tiltRad` down toward it (the greenhouse's camera looks down too steeply to see the
   * sky, so there the sky's tipped down into its panes). It's hidden while none of it would show:
   * `show` false (indoors), or the whole view on the ground this side of the fog (her usual camera,
   * the map's), where the phone needn't draw it at all.
   */
  update(camera: THREE.Camera, dtS: number, show: boolean, tiltRad = 0): void {
    if (!this.#stepped) this.#clouds.rotation.y += this.#driftRadS * dtS;
    this.group.visible = show;
    if (!show) return;
    // As if it were all really that far off: it keeps the camera's place across the ground, and
    // its height shrinks as the rest does, so from higher up the hills sit a little lower.
    camera.updateMatrixWorld();
    camera.getWorldPosition(this.#eye);
    this.group.position.set(this.#eye.x, this.#eye.y * (1 - this.#fit), this.#eye.z);
    this.#right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
    this.group.quaternion.setFromAxisAngle(this.#right, -tiltRad);
    if (tiltRad !== 0) return;
    // The highest the view looks (along its top edge): below where the fog has hidden the ground,
    // it's all ground.
    let highest = -1;
    for (const x of [-1, 0, 1]) {
      this.#ray.set(x, 1, 0.5).unproject(camera).sub(this.#eye).normalize();
      highest = Math.max(highest, this.#ray.y);
    }
    const ground = -Math.atan2(Math.max(0, this.#eye.y), this.#reach);
    this.group.visible = Math.asin(highest) > ground - seenMarginRad;
  }
}

/** The backdrop's drawn from a little before the ground's far haze comes into view (1°). */
const seenMarginRad = THREE.MathUtils.degToRad(1);

/**
 * A mesh of the backdrop: drawn after everything solid on the ranch (and before anything
 * see-through, which is drawn over it), `order` among the backdrop's own.
 */
function behind<T extends THREE.Mesh>(mesh: T, order: number): T {
  mesh.frustumCulled = false;
  mesh.renderOrder = backdropOrder + order;
  mesh.raycast = () => undefined;
  return mesh;
}

/** After every solid thing on the ranch (their order is 0, or a small number). */
const backdropOrder = 1000;

type Rgb = readonly [number, number, number];

/**
 * A palette colour as the numbers a mesh's corners take: as it's written (sRGB), since the
 * backdrop's material puts them on the screen as they are.
 */
function rgb(hex: number): Rgb {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/**
 * The backdrop's material: its corners' colours as they are, and nothing else (no light, no fog, no
 * colour maths per pixel: on a phone with no fast graphics the sky's pixels were what the backdrop
 * cost: even the rain's grey is mixed in at its corners). Drawn at the very back of the view whatever its distance (never in front of anything on
 * the ranch, never past the far plane), each layer `backStep` of the depth nearer than the one
 * behind it (its `back`: see `layer`), so a bit of sky is painted only once, by what's in front.
 *
 * Everything in a layer has the same depth, so nothing in one may overlap anything else in it:
 * which of two won a pixel would come down to rounding, and change from frame to frame (the clouds
 * did: Brandon's phone video, Dec 15, lighter and darker patches flickering inside each one). The
 * hills, the peaks and the sky are single sheets that never overlap themselves. The clouds'
 * `puffs` do overlap, so they're painted another way: their fronts only, never marking the depth,
 * in the order they're given (farthest first: see `cloudPuffs`), each simply over the last, after
 * everything else solid in the backdrop.
 */
function painted(grey: Gloom, puffs = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { grey: { value: grey.colour }, gloom: grey.share },
    vertexShader: `
      attribute vec3 tint;
      attribute float back;
      uniform vec3 grey;
      uniform float gloom;
      varying vec3 vTint;
      void main() {
        vTint = mix(tint, grey, gloom);
        vec4 at = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * at;
        gl_Position.z = gl_Position.w * (1.0 - back * ${String(backStep * 2)});
      }`,
    fragmentShader: `
      varying vec3 vTint;
      void main() {
        gl_FragColor = vec4(vTint, 1.0);
      }`,
    side: puffs ? THREE.FrontSide : THREE.DoubleSide,
    depthFunc: THREE.LessDepth,
    depthWrite: !puffs,
    // (Drawn with the see-through things, which come after every solid one, but not blended.)
    transparent: puffs,
    blending: puffs ? THREE.NoBlending : THREE.NormalBlending,
    fog: false,
  });
}

/**
 * How a layer of the backdrop greys in the rain: the colour it eases toward (as its corners'
 * colours are: sRGB), and how far there it is now (0 its own colours, set each frame).
 */
interface Gloom {
  colour: THREE.Vector3;
  share: { value: number };
}

/**
 * The rainbow's material: as `painted`, but see-through (each corner `solid` of the way to its
 * colour, times `show`: how much of the rainbow's out), behind the backdrop's nearer layers and
 * hiding nothing itself.
 */
function faint(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { show: { value: 0 } },
    vertexShader: `
      attribute vec3 tint;
      attribute float back;
      attribute float solid;
      uniform float show;
      varying vec4 vTint;
      void main() {
        vTint = vec4(tint, solid * show);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w * (1.0 - back * ${String(backStep * 2)});
      }`,
    fragmentShader: `
      varying vec4 vTint;
      void main() {
        gl_FragColor = vTint;
      }`,
    side: THREE.DoubleSide,
    depthFunc: THREE.LessDepth,
    depthWrite: false,
    transparent: true,
    fog: false,
  });
}

/**
 * A step of the depth between the backdrop's layers: more than the coarsest depth a phone keeps
 * (16 bits: 0.000015), and few enough of them that the nearest layer is still behind everything
 * the camera can see (8 steps: as deep as something 250 m off, past its far plane).
 */
const backStep = 0.00005;

/** Marks a shape as the backdrop's layer `back` steps from the very back (1: the sky itself). */
function layer(geometry: THREE.BufferGeometry, back: number): THREE.BufferGeometry {
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute(
    'back',
    new THREE.Float32BufferAttribute(new Float32Array(count).fill(back), 1),
  );
  return geometry;
}

/**
 * A mesh from rows of corners (each row the same length), with a colour at each: every corner
 * once, shared by the triangles round it (less for the phone to work out than a corner apiece).
 */
function grid(rows: { at: THREE.Vector3; colour: Rgb }[][], wrap: boolean): THREE.BufferGeometry {
  const across = rows[0]?.length ?? 0;
  const positions: number[] = [];
  const colours: number[] = [];
  for (const row of rows) {
    for (const { at, colour } of row) {
      positions.push(at.x, at.y, at.z);
      colours.push(...colour);
    }
  }
  const index: number[] = [];
  for (let r = 0; r + 1 < rows.length; r++) {
    for (let i = 0; i < (wrap ? across : across - 1); i++) {
      const j = (i + 1) % across;
      const [a, b, c, d] = [
        r * across + i,
        r * across + j,
        (r + 1) * across + i,
        (r + 1) * across + j,
      ];
      index.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setIndex(index);
  return geometry;
}

/** A point `distance` m off at `bearing` (radians round from north, −z, toward east) and `y` up. */
const out = (bearing: number, distance: number, y: number): THREE.Vector3 =>
  new THREE.Vector3(Math.sin(bearing) * distance, y, -Math.cos(bearing) * distance);

/** The sky's colour `deg` above the horizon: the horizon's, fading to `high` by `topDeg`. */
function skyAt(deg: number, sky: Skyline['sky'], horizon: Rgb, high: Rgb): Rgb {
  return mix(horizon, high, Math.min(1, Math.max(0, deg) / sky.topDeg) ** sky.curve);
}

/**
 * The sky: a ball round everything, the horizon's colour fading to `high` above it, and the far
 * ground's `haze` below.
 */
function skyDome(
  radius: number,
  sky: Skyline['sky'],
  horizon: Rgb,
  high: Rgb,
  haze: Rgb,
): THREE.BufferGeometry {
  const around = 24;
  // More rows low down, where the fade is. Below the horizon it's the far ground's haze.
  const lifts = [-90, -20, -0.5, 0, 4, 9, 15, 22, 30, 40, 52, 66, 90];
  const rows = lifts.map((deg) => {
    const lift = THREE.MathUtils.degToRad(deg);
    const colour = deg < 0 ? haze : skyAt(deg, sky, horizon, high);
    return Array.from({ length: around }, (_, i) => ({
      at: out((i / around) * Math.PI * 2, Math.cos(lift) * radius, Math.sin(lift) * radius),
      colour,
    }));
  });
  return grid(rows, true);
}

/**
 * The rainbow, standing on the horizon: half a ring of flat bands, each its colour, `strength`
 * solid at the arc's top and fainter toward its feet, where the mist is (how solid is painted on
 * its corners, for `faint` to draw it see-through).
 */
function rainbowArc(rainbow: Skyline['rainbow'], materials: Materials): THREE.BufferGeometry {
  const bearing = THREE.MathUtils.degToRad(rainbow.bearingDeg);
  const middle = out(bearing, rainbow.distance, 0);
  const across = new THREE.Vector3(Math.cos(bearing), 0, Math.sin(bearing));
  const steps = 40;
  const band = rainbow.width / rainbow.colours.length;
  const pieces = rainbow.colours.map((key, index) => {
    const colour = rgb(materials.colour(key));
    const solid: number[] = [];
    const rows = [rainbow.radius - band * index, rainbow.radius - band * (index + 1)].map((r) =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const turn = (i / steps) * Math.PI;
        solid.push(rainbow.strength * Math.min(1, 0.25 + Math.sin(turn) * 1.5));
        const at = middle
          .clone()
          .addScaledVector(across, Math.cos(turn) * r)
          .setY(Math.sin(turn) * r);
        return { at, colour };
      }),
    );
    const piece = grid(rows, false);
    piece.setAttribute('solid', new THREE.Float32BufferAttribute(solid, 1));
    return piece;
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
  haze: Rgb | null,
  materials: Materials,
): THREE.BufferGeometry {
  const rng = new Rng(`skyline-hill-${hill.seed}`);
  const rolls = [1, 2, 3].map((n) => ({
    turns: hill.waves * n + (n - 1),
    phase: rng.range(0, Math.PI * 2),
    size: 1 / n,
  }));
  const most = rolls.reduce((sum, roll) => sum + roll.size, 0);
  const own = mix(rgb(materials.colour(hill.colour)), horizon, hill.haze);
  const around = 96;
  // The nearest ring stands in the far grass's haze (its foot that colour, and on down below the
  // horizon, as from a high camera the grass's end is); a farther one's foot is a little misty.
  const shares = haze ? [-1, 0, 0.35, 1] : [0, 0.35, 1];
  const foot = mix(own, horizon, 0.25);
  const tints = haze ? [haze, haze, mix(haze, own, 0.8), own] : [foot, mix(foot, own, 0.7), own];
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
  peak: Skyline['peaks'][number],
  horizon: Rgb,
  materials: Materials,
): THREE.BufferGeometry {
  const own = mix(rgb(materials.colour(peak.colour)), horizon, peak.haze);
  const snow = mix(rgb(materials.colour(peak.snow)), horizon, peak.haze * 0.4);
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
function cloudPuffs(
  clouds: Skyline['clouds'],
  materials: Materials,
  grey: Gloom,
): THREE.InstancedMesh {
  // A chunky ball: 80 triangles a puff, on 42 shared corners.
  const faceted = new THREE.IcosahedronGeometry(1, 1);
  faceted.deleteAttribute('normal');
  faceted.deleteAttribute('uv');
  const blob = mergeVertices(faceted);
  faceted.dispose();
  const top = rgb(materials.colour(clouds.colours.top));
  const under = rgb(materials.colour(clouds.colours.under));
  const position = blob.getAttribute('position');
  const colours: number[] = [];
  for (let i = 0; i < position.count; i++) {
    // From its bottom up to `underShare` of its height, the underside's colour fading to white.
    const up = (position.getY(i) + 1) / 2;
    colours.push(...mix(under, top, Math.min(1, up / Math.max(0.01, clouds.underShare))));
  }
  blob.setAttribute('tint', new THREE.Float32BufferAttribute(colours, 3));

  const rng = new Rng(`skyline-${clouds.seed}`);
  const puffsOut: { matrix: THREE.Matrix4; distance: number }[] = [];
  const turn = new THREE.Quaternion();
  for (let c = 0; c < clouds.count; c++) {
    // Spread evenly round, each nudged within its share, so none bunch up or leave a bare sky.
    const bearing = ((c + rng.range(0.15, 0.85)) / clouds.count) * Math.PI * 2;
    const distance = rng.range(...clouds.distance);
    // Every other one in the lower half of the sky's band, the rest in the upper.
    const [lowDeg, highDeg] = clouds.liftDeg;
    const midDeg = (lowDeg + highDeg) / 2;
    const liftDeg = c % 2 === 0 ? rng.range(lowDeg, midDeg) : rng.range(midDeg, highDeg);
    const height = distance * Math.tan(THREE.MathUtils.degToRad(liftDeg));
    const length = rng.range(...clouds.size);
    const puffs = rng.int(...clouds.puffs);
    turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -bearing);
    const along = new THREE.Vector3(Math.cos(bearing), 0, Math.sin(bearing));
    for (let p = 0; p < puffs; p++) {
      // Along the row, biggest in the middle, each a little different.
      const t = puffs === 1 ? 0 : (p / (puffs - 1)) * 2 - 1;
      const radius = (length / puffs) * (1.15 - 0.45 * t * t) * rng.range(0.85, 1.15);
      const tall = radius * clouds.squash;
      const off = distance + rng.range(-0.1, 0.1) * length;
      const at = out(bearing, off, height + tall).addScaledVector(along, (t * length) / 2.6);
      puffsOut.push({
        matrix: new THREE.Matrix4().compose(
          at,
          turn,
          new THREE.Vector3(radius, tall, radius * 0.8),
        ),
        distance: off,
      });
    }
  }
  // Painted in this order, each over the last (see `painted`): the farthest first, so a nearer
  // puff is always in front of a farther one, the same every frame.
  puffsOut.sort((a, b) => b.distance - a.distance);
  const mesh = new THREE.InstancedMesh(layer(blob, 4), painted(grey, true), puffsOut.length);
  for (const [index, { matrix }] of puffsOut.entries()) mesh.setMatrixAt(index, matrix);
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
