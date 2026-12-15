import * as THREE from 'three';
import { crateColumn, crateRoom } from '../core/crates';
import type { GameData } from '../data';
import { crateParts, crateSpots } from './crates';
import type { Materials } from './materials';

/**
 * An apple on its way to her crates: which column and place it lands in, from where (the world's
 * frame), and how far through. Picked, it flies straight off; shaken loose (`knock`), it falls to
 * the grass first (`speed`, m/s down, onto `floor`), bounces (`bounces` left), then flies from
 * where it lies.
 */
interface Flying {
  mesh: THREE.Mesh;
  column: number;
  place: number;
  from: THREE.Vector3;
  t: number;
  knock: { floor: number; speed: number; bounces: number; landed: THREE.Vector3 | null } | null;
}

/**
 * Her apple crates out on the orchard's lawn (queue 47): a column for each colour of apple, each
 * showing how many of that colour she has now (each crate full before the next, the front one
 * first), so a treat she feeds a unicorn comes out of them. A picked apple flies over from its tree
 * into the next place in its colour's crates (out of the tree view's frame, toward them), its place
 * showing once it lands. In the world's frame.
 */
export class AppleCrates {
  readonly group = new THREE.Group();
  readonly #data: GameData;
  /** Each colour's apples in its crates, a place each, and where each place is. */
  readonly #apples: THREE.Mesh[][] = [];
  readonly #places: THREE.Vector3[][] = [];
  readonly #flying: Flying[] = [];
  readonly #geometry = new THREE.SphereGeometry(0.5, 14, 10);
  readonly #materials: THREE.Material[] = [];

  constructor(data: GameData, materials: Materials) {
    this.#data = data;
    const crates = data.ranch.appleCrates;
    for (const mesh of crateParts(crates, crates.colours.wood, crates.colours.dark).merge(
      materials,
    )) {
      this.group.add(mesh);
    }
    const size = data.scene.tree.apple * crates.item;
    for (const [column, kind] of crates.kinds.entries()) {
      const material = materials.get(data.apples[kind]?.colour ?? 'appleRed');
      this.#materials.push(material);
      const places = crateSpots(column, crates, size / 2);
      this.#places.push(places);
      this.#apples.push(
        places.map((at) => {
          const mesh = new THREE.Mesh(this.#geometry, material);
          mesh.scale.setScalar(size);
          mesh.position.copy(at);
          mesh.visible = false;
          this.group.add(mesh);
          return mesh;
        }),
      );
    }
  }

  /**
   * An apple of colour `apple` comes off a tree at `from` (the world's frame) and flies to place
   * `place` in its colour's crates (past the last, the last); shaken loose, it falls onto `floor`
   * (m up) first and bounces.
   */
  catch(apple: string, from: THREE.Vector3, place: number, floor: number | null): void {
    const column = crateColumn(apple, this.#data.ranch.appleCrates);
    const material = this.#materials[column];
    if (column < 0 || !material) return;
    const mesh = new THREE.Mesh(this.#geometry, material);
    mesh.scale.setScalar(this.#data.scene.tree.apple);
    mesh.position.copy(from);
    this.group.add(mesh);
    const room = crateRoom(this.#data.ranch.appleCrates);
    const { bounces } = this.#data.scene.tree.knock;
    this.#flying.push({
      mesh,
      column,
      place: Math.max(0, Math.min(place, room - 1)),
      from: from.clone(),
      t: 0,
      knock: floor === null ? null : { floor, speed: 0, bounces, landed: null },
    });
  }

  /** How many apples are on their way to the crates now (for the tests). */
  get flying(): number {
    return this.#flying.length;
  }

  /**
   * Shows what she has (`basket`: how many of each colour), each place filled once what's flying
   * to it lands, and moves what's flying on by `dtS`.
   */
  show(basket: Readonly<Record<string, number>>, dtS: number): void {
    this.#fly(dtS);
    const crates = this.#data.ranch.appleCrates;
    for (const [column, kind] of crates.kinds.entries()) {
      const have = basket[kind] ?? 0;
      const coming = new Set(this.#flying.filter((f) => f.column === column).map((f) => f.place));
      for (const [i, mesh] of (this.#apples[column] ?? []).entries()) {
        mesh.visible = i < have && !coming.has(i);
      }
    }
  }

  /**
   * Flying apples: shaken loose, a fall to the grass and a bounce or two first; then an arc over
   * to their place (up a share of the way, `fly.arc`), shrinking to a crate's apple, and a little
   * bounce as they land in it.
   */
  #fly(dtS: number): void {
    const { fly, knock, apple } = this.#data.scene.tree;
    const inCrate = apple * this.#data.ranch.appleCrates.item;
    for (let i = this.#flying.length - 1; i >= 0; i--) {
      const f = this.#flying[i];
      if (!f) continue;
      const d = f.knock;
      if (d && !d.landed) {
        const floor = d.floor + apple / 2;
        d.speed += knock.fall * dtS;
        f.mesh.position.y -= d.speed * dtS;
        if (f.mesh.position.y <= floor) {
          f.mesh.position.y = floor;
          if (d.bounces > 0) {
            d.bounces -= 1;
            d.speed = -d.speed * knock.bounce;
          } else d.landed = f.mesh.position.clone();
        }
        continue;
      }
      const from = d?.landed ?? f.from;
      const into = this.#places[f.column]?.[f.place] ?? from;
      f.t += dtS / fly.s;
      const t = Math.min(1, f.t);
      f.mesh.position.lerpVectors(from, into, t);
      f.mesh.position.y += Math.sin(t * Math.PI) * fly.arc * from.distanceTo(into);
      f.mesh.scale.setScalar(apple + (inCrate - apple) * t);
      if (t >= 1) {
        const bounce = Math.max(0, 1 - (f.t - 1) * 4 * fly.s);
        f.mesh.position.y = into.y + Math.abs(Math.sin((f.t - 1) * fly.s * 14)) * 0.08 * bounce;
        if (f.t >= 1 + 0.25 / fly.s) {
          f.mesh.removeFromParent();
          this.#flying.splice(i, 1);
        }
      }
    }
  }
}
