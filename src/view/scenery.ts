import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ranch } from '../data';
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

/** Stepping stones from the yard to each spot: flat round discs along each route. */
export function paths(ranch: Ranch): Parts {
  const { routes, radius, gap, colour } = ranch.paths;
  const parts = new Parts();
  for (const { from, to } of routes) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.floor(length / gap));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      // Every other stone a little smaller and nudged aside, so the path doesn't look ruled.
      const size = radius * (i % 2 === 0 ? 1 : 0.85);
      const nudge = (i % 2 === 0 ? 1 : -1) * radius * 0.25;
      const x = from[0] + (to[0] - from[0]) * t + nudge;
      const z = from[1] + (to[1] - from[1]) * t;
      parts.add(new THREE.CylinderGeometry(size, size, 0.04, 16), colour, [x, 0.02, z]);
    }
  }
  return parts;
}
