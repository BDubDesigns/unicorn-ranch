import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { Ranch, Scene } from '../data';

type Canopy = Ranch['spots']['tree']['canopy'];

/**
 * The apple tree's leafy crown, as the round puffs it's made of: a big middle puff and a ring of
 * smaller ones round it, taking turns up and down (all as the data lays it out). In the tree's
 * frame (y up, z out its front). One shape for drawing it (see appleTree) and for hanging its
 * apples on it.
 */
export function canopyPuffs(canopy: Canopy): THREE.Sphere[] {
  const { radius: r, middle, ring } = canopy;
  const puffs = [new THREE.Sphere(new THREE.Vector3(0, canopy.at, 0), r * middle)];
  for (let i = 0; i < ring.count; i++) {
    const angle = (i / ring.count) * Math.PI * 2;
    const up = ring.up[i % ring.up.length] ?? 0;
    const centre = new THREE.Vector3(
      Math.cos(angle) * r * ring.out,
      canopy.at + up * r,
      Math.sin(angle) * r * ring.out,
    );
    puffs.push(new THREE.Sphere(centre, r * ring.size));
  }
  return puffs;
}

/** Where an apple hangs: the point on the leaves it's on, and the way out of them there. */
export interface AppleSpot {
  surface: THREE.Vector3;
  normal: THREE.Vector3;
}

/** Where an apple `size` m across, `sink` of its radius in the leaves, has its middle. */
export function appleMiddle(
  spot: AppleSpot,
  size: number,
  sink: number,
  target: THREE.Vector3,
): THREE.Vector3 {
  return target
    .copy(spot.normal)
    .multiplyScalar((size / 2) * (1 - sink))
    .add(spot.surface);
}

/**
 * Where `count` apples hang on the front of the canopy for harvest number `harvest`: random (the
 * same every time for a harvest) and spread out. Each has its own strip of the front, left to
 * right, and is the farthest from the apples before it of `grow.tries` random directions from the
 * canopy's middle in its strip, a little up or down (more tries if none is `grow.apart` from
 * them). It hangs where that direction first meets the leaves coming in from outside (the
 * outermost puff there), but not in a dip between two puffs.
 */
export function appleSpots(
  canopy: Canopy,
  count: number,
  harvest: number,
  tree: Scene['tree'],
): AppleSpot[] {
  const { grow, apple } = tree;
  const rng = new Rng(`apples ${String(harvest)}`);
  const puffs = canopyPuffs(canopy);
  const middle = new THREE.Vector3(0, canopy.at, 0);
  const spots: AppleSpot[] = [];
  const centres: THREE.Vector3[] = [];
  // Each apple in its own strip of the front, left to right, so they spread across it.
  const strip = (2 * grow.across) / count;
  for (let i = 0; i < count; i++) {
    let best: { spot: AppleSpot; centre: THREE.Vector3; gap: number } | null = null;
    // The best of `tries`, or of a few more if none of those is `apart` from the rest.
    for (let t = 0; t < grow.tries * 10; t++) {
      if (t >= grow.tries && best && best.gap >= grow.apart) break;
      const across = -grow.across + strip * (i + rng.next());
      const up = rng.range(grow.up[0], grow.up[1]);
      const out = new THREE.Vector3(
        Math.sin(across) * Math.cos(up),
        Math.sin(up),
        Math.cos(across) * Math.cos(up),
      );
      const spot = onLeaves(middle, out, puffs, canopy.radius * 4);
      if (!spot) continue;
      const centre = appleMiddle(spot, apple, grow.sink, new THREE.Vector3());
      // Not in a dip between two puffs, where the next one would swallow more of it.
      const clear = Math.min(...puffs.map((p) => p.distanceToPoint(centre)));
      if (clear < (apple / 2) * (1 - grow.sink) - 1e-6) continue;
      const gap = Math.min(Infinity, ...centres.map((c) => c.distanceTo(centre)));
      if (!best || gap > best.gap) best = { spot, centre, gap };
    }
    if (!best) continue;
    spots.push(best.spot);
    centres.push(best.centre);
  }
  return spots;
}

/**
 * Where a ray from far out along `out` (from `middle`), coming back in toward it, first meets one
 * of the puffs, and that puff's way out there.
 */
function onLeaves(
  middle: THREE.Vector3,
  out: THREE.Vector3,
  puffs: readonly THREE.Sphere[],
  far: number,
): AppleSpot | null {
  const ray = new THREE.Ray(out.clone().multiplyScalar(far).add(middle), out.clone().negate());
  const hit = new THREE.Vector3();
  let nearest: AppleSpot | null = null;
  let nearestD = Infinity;
  for (const puff of puffs) {
    if (!ray.intersectSphere(puff, hit)) continue;
    const d = hit.distanceTo(ray.origin);
    if (d >= nearestD) continue;
    nearestD = d;
    nearest = { surface: hit.clone(), normal: hit.clone().sub(puff.center).normalize() };
  }
  return nearest;
}
