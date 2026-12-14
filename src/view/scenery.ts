import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ranch } from '../data';
import type { Materials } from './materials';
import { Parts, plain } from './parts';

/**
 * Told how far a model's download has got: its path in public/, bytes so far, and its size (0 if
 * the download doesn't say). For the title's loading bar (queue 30).
 */
export type OnBytes = (path: string, loaded: number, total: number) => void;

/** A loader's progress, told as bytes of `path`. */
export function bytesOf(path: string, onBytes: OnBytes | undefined) {
  return onBytes
    ? (event: ProgressEvent): void => {
        onBytes(path, event.loaded, event.lengthComputable ? event.total : 0);
      }
    : undefined;
}

/** One model from the nature kit: its pieces, each with the palette colour its material takes. */
type Model = Parts;

/**
 * Loads the nature kit's models (Kenney's, CC0: flat colours, no textures). Each piece takes its
 * palette colour from its material's name, and its facets are smoothed into one soft surface where
 * they meet at less than the crease angle, so trees and bushes read as plush, not low-poly.
 */
export async function loadNature(
  nature: Ranch['nature'],
  onBytes?: OnBytes,
): Promise<Map<string, Model>> {
  const loader = new GLTFLoader();
  const models = await Promise.all(
    nature.models.map(async (name) => {
      const path = `${nature.folder}/${name}.glb`;
      const gltf = await loader.loadAsync(
        `${import.meta.env.BASE_URL}${path}`,
        bytesOf(path, onBytes),
      );
      const model = new Parts();
      gltf.scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const mesh = object as THREE.Mesh;
        const material = mesh.material as THREE.Material;
        const colour = nature.materials[material.name];
        if (!colour) throw new Error(`No palette colour for ${name}'s material ${material.name}`);
        // The geometry as modelled (the kit's nodes only sink it into its own ground tiles).
        const soft = toCreasedNormals(plain(mesh.geometry.clone()), nature.crease);
        model.list.push({ geometry: soft, colour });
      });
      return [name, model] as const;
    }),
  );
  return new Map(models);
}

/** A copy of a model's pieces, scaled, turned and set down. */
function copy(model: Model, at: readonly [number, number], yaw: number, scale: number): Parts {
  const parts = new Parts();
  for (const { geometry, colour } of model.list) {
    parts.add(geometry.clone(), colour, [0, 0, 0], [0, 0, 0], [scale, scale, scale]);
  }
  return parts.place(at, yaw);
}

/** Models from the nature kit, each set down where the data says. */
function setDown(items: Ranch['scenery'], models: Map<string, Model>): Parts {
  const parts = new Parts();
  for (const item of items) {
    const model = models.get(item.model);
    if (!model) throw new Error(`No nature model ${item.model}`);
    parts.take(copy(model, item.at, item.yaw, item.scale));
  }
  return parts;
}

/** Every tree, bush, flower and stone in the layout. */
export function scenery(ranch: Ranch, models: Map<string, Model>): Parts {
  return setDown(ranch.scenery, models);
}

/** The grove at the ranch's right edge, the way to the orchard: its clump of trees. */
export function grove(spot: Ranch['spots']['grove'], models: Map<string, Model>): Parts {
  return setDown(spot.trees, models);
}

/**
 * A fence builder: straight runs of the kit's fence `model` at `scale`, each stretched a little so
 * a run is a whole number of sections. Runs go from one point on the ground to another.
 */
export function fenceRuns(
  name: string,
  scale: number,
  models: Map<string, Model>,
): { parts: Parts; run: (a: readonly [number, number], b: readonly [number, number]) => void } {
  const model = models.get(name);
  if (!model) throw new Error(`No nature model ${name}`);
  // The kit's section runs along x at the back edge of its tile: centre it on the origin.
  const bounds = new THREE.Box3();
  for (const { geometry } of model.list) {
    geometry.computeBoundingBox();
    if (geometry.boundingBox) bounds.union(geometry.boundingBox);
  }
  const middle = bounds.getCenter(new THREE.Vector3());
  const unit = (bounds.max.x - bounds.min.x) * scale;
  const parts = new Parts();
  const run = (a: readonly [number, number], b: readonly [number, number]): void => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    const count = Math.max(1, Math.round(length / unit));
    const stretch = length / count / unit;
    const yaw = -Math.atan2(dz, dx);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const section = new Parts();
      for (const { geometry, colour } of model.list) {
        const piece = geometry.clone().translate(-middle.x, 0, -middle.z);
        section.add(piece, colour, [0, 0, 0], [0, 0, 0], [scale * stretch, scale, scale]);
      }
      section.place([a[0] + dx * t, a[1] + dz * t], yaw);
      parts.take(section);
    }
  };
  return { parts, run };
}

/**
 * The field's fence: one long straight run of the kit's fence along its yard side, its whole width,
 * no gate. Merged with the rest of the field's spot (one mesh per colour), so however many sections
 * it has it's a couple of draws.
 */
export function fence(field: Ranch['spots']['field'], models: Map<string, Model>): Parts {
  const { parts, run } = fenceRuns(field.fence.model, field.fence.scale, models);
  const [width, depth] = field.size;
  const at = (px: number, pz: number): [number, number] => [field.at[0] + px, field.at[1] + pz];
  run(at(-width / 2, -depth / 2), at(width / 2, -depth / 2));
  return parts;
}

/**
 * The low fence round the orchard (its middle `at`): a ring of short straight runs, one section
 * each, with a gap facing where the lane comes in.
 */
export function orchardFence(
  ranch: Ranch,
  at: readonly [number, number],
  models: Map<string, Model>,
): Parts {
  const { model, scale, radius, gap, toward } = ranch.orchardFence;
  const { parts, run } = fenceRuns(model, scale, models);
  const sections = models.get(model);
  const bounds = new THREE.Box3();
  for (const { geometry } of sections?.list ?? []) {
    geometry.computeBoundingBox();
    if (geometry.boundingBox) bounds.union(geometry.boundingBox);
  }
  const unit = Math.max(0.1, (bounds.max.x - bounds.min.x) * scale);
  const count = Math.max(6, Math.round((Math.PI * 2 * radius) / unit));
  const open = Math.atan2(toward[1] - at[1], toward[0] - at[0]);
  const point = (angle: number): [number, number] => [
    at[0] + Math.cos(angle) * radius,
    at[1] + Math.sin(angle) * radius,
  ];
  for (let i = 0; i < count; i++) {
    const from = open + ((i + 0.5) / count) * Math.PI * 2;
    const to = open + ((i + 1.5) / count) * Math.PI * 2;
    // Leave the gap: runs whose ends come within half of it of the opening.
    const a = point(from);
    const b = point(to);
    const o = point(open);
    const near = Math.min(
      Math.hypot(a[0] - o[0], a[1] - o[1]),
      Math.hypot(b[0] - o[0], b[1] - o[1]),
    );
    if (near < gap / 2) continue;
    run(a, b);
  }
  return parts;
}

/** A fixed, even spread of numbers in [0, 1) from an index (looks only, so not the seeded RNG). */
function scatter(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Stepping stones from the yard to each spot, as one mesh: each stone a low disc with a wandering
 * outline and a bevel, a shade lighter or darker than the next, under a soft speckle that runs on
 * across every stone (its tile is laid in metres, so no two stones look stamped).
 */
export function pathStones(ranch: Ranch, materials: Materials): THREE.Mesh {
  return steppingStones(ranch.paths.routes, ranch.paths, materials);
}

/**
 * The ranch path's stepping stones (their size, gap, colour and look: `paths`) along other
 * `routes` (from, to: x, z, in whatever frame the mesh goes in), as one mesh: the greenhouse's floor.
 */
export function steppingStones(
  routes: readonly { from: readonly [number, number]; to: readonly [number, number] }[],
  paths: Ranch['paths'],
  materials: Materials,
): THREE.Mesh {
  const { radius, gap, colour, look } = paths;
  const stones: THREE.BufferGeometry[] = [];
  let n = 0;
  for (const { from, to } of routes) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.floor(length / gap));
    for (let i = 0; i <= count; i++, n++) {
      const t = i / count;
      // Every other stone a little smaller and nudged aside, so the path doesn't look ruled.
      const size = radius * (i % 2 === 0 ? 1 : 0.85);
      const nudge = (i % 2 === 0 ? 1 : -1) * radius * 0.25;
      const x = from[0] + (to[0] - from[0]) * t + nudge;
      const z = from[1] + (to[1] - from[1]) * t;
      stones.push(stone(n, size, x, z, look));
    }
  }
  const merged = mergeGeometries(stones);
  for (const geometry of stones) geometry.dispose();
  const material = materials.custom(materials.colour(colour), () => undefined);
  if (material instanceof THREE.MeshToonMaterial) {
    material.vertexColors = true;
    material.map = speckle(look.speckle, materials.colour(look.speckle.colour));
  }
  return new THREE.Mesh(merged, material);
}

/** One stone, set down at (x, z): its outline wanders, its top is bevelled, its shade its own. */
function stone(
  n: number,
  size: number,
  x: number,
  z: number,
  look: Ranch['paths']['look'],
): THREE.BufferGeometry {
  const height = 0.04;
  const geometry = new THREE.CylinderGeometry(size * look.bevel, size, height, 18);
  const position = geometry.attributes['position'];
  if (!position) return geometry;
  const phase = scatter(n) * Math.PI * 2;
  const lumpy = 2 + Math.floor(scatter(n + 0.5) * 3);
  const shade = 1 + look.shade * (scatter(n + 0.25) * 2 - 1);
  const colours: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const px = position.getX(i);
    const pz = position.getZ(i);
    const angle = Math.atan2(pz, px);
    const out = 1 + look.lumps * Math.sin(angle * lumpy + phase);
    const wx = px * out + x;
    const wz = pz * out + z;
    position.setXYZ(i, wx, position.getY(i) + height / 2, wz);
    colours.push(shade, shade, shade);
    uvs.push(wx / look.speckle.metres, wz / look.speckle.metres);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** The speckle tile: white, with soft dots a little darker or lighter, repeating seamlessly. */
function speckle(
  { px, dots, strength, size }: Ranch['paths']['look']['speckle'],
  fleck: number,
): THREE.Texture {
  const [fr, fg, fb] = [(fleck >> 16) & 255, (fleck >> 8) & 255, fleck & 255];
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, px, px);
    for (let i = 0; i < dots; i++) {
      const cx = scatter(i * 3 + 1) * px;
      const cy = scatter(i * 3 + 2) * px;
      const r = 0.5 + scatter(i * 3 + 3) * px * size;
      const dark = scatter(i + 0.75) < 0.7;
      const alpha = strength * (0.4 + scatter(i + 0.33) * 0.6);
      context.fillStyle = dark
        ? `rgba(${String(fr)},${String(fg)},${String(fb)},${String(alpha)})`
        : `rgba(255,255,255,${String(alpha)})`;
      // Drawn at each wrap so dots on the tile's edge carry over and it repeats without seams.
      for (const ox of [-px, 0, px])
        for (const oy of [-px, 0, px]) {
          context.beginPath();
          context.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
          context.fill();
        }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
