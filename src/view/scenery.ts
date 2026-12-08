import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ranch } from '../data';
import type { Materials } from './materials';
import { Parts, plain } from './parts';

/** One model from the nature kit: its pieces, each with the palette colour its material takes. */
type Model = Parts;

/**
 * Loads the nature kit's models (Kenney's, CC0: flat colours, no textures). Each piece takes its
 * palette colour from its material's name, and its facets are smoothed into one soft surface where
 * they meet at less than the crease angle, so trees and bushes read as plush, not low-poly.
 */
export async function loadNature(nature: Ranch['nature']): Promise<Map<string, Model>> {
  const loader = new GLTFLoader();
  const models = await Promise.all(
    nature.models.map(async (name) => {
      const gltf = await loader.loadAsync(
        `${import.meta.env.BASE_URL}${nature.folder}/${name}.glb`,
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
 * The field's fence: sections of the kit's fence round a rectangle, each stretched a little so a
 * side is a whole number of them, with a gap for a gate in the back side, facing the yard.
 */
export function fence(field: Ranch['spots']['field'], models: Map<string, Model>): Parts {
  const model = models.get(field.fence.model);
  if (!model) throw new Error(`No nature model ${field.fence.model}`);
  // The kit's section runs along x at the back edge of its tile: centre it on the origin.
  const bounds = new THREE.Box3();
  for (const { geometry } of model.list) {
    geometry.computeBoundingBox();
    if (geometry.boundingBox) bounds.union(geometry.boundingBox);
  }
  const middle = bounds.getCenter(new THREE.Vector3());
  const unit = (bounds.max.x - bounds.min.x) * field.fence.scale;
  const parts = new Parts();

  /** A straight run of fence from a to b (x, z, relative to the field's middle). */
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
        const s = field.fence.scale;
        section.add(piece, colour, [0, 0, 0], [0, 0, 0], [s * stretch, s, s]);
      }
      section.place([field.at[0] + a[0] + dx * t, field.at[1] + a[1] + dz * t], yaw);
      parts.take(section);
    }
  };
  const [width, depth] = field.size;
  const x = width / 2;
  const z = depth / 2;
  const gap = field.gate / 2;
  run([-x, -z], [-gap, -z]);
  run([gap, -z], [x, -z]);
  run([x, -z], [x, z]);
  run([x, z], [-x, z]);
  run([-x, z], [-x, -z]);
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
 * across every stone (its tile is laid in world metres, so no two stones look stamped).
 */
export function pathStones(ranch: Ranch, materials: Materials): THREE.Mesh {
  const { routes, radius, gap, colour, look } = ranch.paths;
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
