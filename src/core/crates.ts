import type { GameData } from '../data';
import type { Point } from './walk';

/**
 * Her crates (queue 47): a row of wooden crates for what she's picked, at the foot of each apple
 * tree (its colour's apples) and in the greenhouse (her carrots and strawberries). They show what
 * she has now, filling one after another (each full before the next), so a treat she feeds a
 * unicorn comes out of them. They're solid, so they stand clear of every way she walks.
 */
export type Crates = GameData['greenhouse']['crates'];

/** How many one crate holds. */
export function crateHolds(crates: Crates): number {
  return crates.cols * crates.rows;
}

/** How many the whole row shows at most (past that, it stays full). */
export function crateRoom(crates: Crates): number {
  return crates.count * crateHolds(crates);
}

/**
 * How many show in each crate, with `have` to show: each full before the next, the rest empty;
 * more than they hold, all full.
 */
export function crateFill(have: number, crates: Crates): number[] {
  const holds = crateHolds(crates);
  let left = Math.max(0, Math.min(Math.floor(have), crateRoom(crates)));
  return Array.from({ length: crates.count }, () => {
    const here = Math.min(holds, left);
    left -= here;
    return here;
  });
}

/**
 * What's in each place in the crates, in order (the first crate's places, then the next's), with
 * these to show: each kind in turn, in the order `kinds` names them (the greenhouse's crops, carrots
 * first), as many as she has, as many as there's room for.
 */
export function crateSlots(
  have: Readonly<Record<string, number>>,
  kinds: readonly string[],
  crates: Crates,
): string[] {
  const room = crateRoom(crates);
  const slots: string[] = [];
  for (const kind of kinds) {
    for (let i = 0; i < (have[kind] ?? 0) && slots.length < room; i++) slots.push(kind);
  }
  return slots;
}

/** A point in the row's owner's frame (a tree's, or the greenhouse's), from the row's own. */
function fromRow(crates: Crates, along: number, across: number): Point {
  const c = Math.cos(crates.yaw);
  const s = Math.sin(crates.yaw);
  return [crates.at[0] + along * c + across * s, crates.at[1] - along * s + across * c];
}

/** Where crate `index`'s middle is along the row (m, from the row's middle). */
export function crateAlong(index: number, crates: Crates): number {
  const pitch = crates.size[0] + crates.gap;
  return (index - (crates.count - 1) / 2) * pitch;
}

/**
 * Where place `index` is in the crates (in order: the first crate's, then the next's), in the
 * row's owner's frame: a crate's places in `rows` rows of `cols` across it, evenly spaced.
 */
export function crateSlot(index: number, crates: Crates): Point {
  const holds = crateHolds(crates);
  const room = crateRoom(crates);
  const i = Math.max(0, Math.min(index, room - 1));
  const crate = Math.floor(i / holds);
  const place = i % holds;
  const col = place % crates.cols;
  const row = Math.floor(place / crates.cols);
  const [along, , across] = crates.size;
  const x = crateAlong(crate, crates) + ((col + 0.5) / crates.cols - 0.5) * along;
  const z = ((row + 0.5) / crates.rows - 0.5) * across;
  return fromRow(crates, x, z);
}

/**
 * The row's footprint in the world, for walking round it, with its owner standing at `at`, turned
 * `yaw`: its middle, its turn, and half its length and depth.
 */
export function cratesFootprint(
  crates: Crates,
  owner: { at: Point; yaw: number },
): { at: Point; yaw: number; half: [number, number] } {
  const [x, z] = crates.at;
  const c = Math.cos(owner.yaw);
  const s = Math.sin(owner.yaw);
  const at: Point = [owner.at[0] + x * c + z * s, owner.at[1] - x * s + z * c];
  const length = crates.count * crates.size[0] + (crates.count - 1) * crates.gap;
  return { at, yaw: owner.yaw + crates.yaw, half: [length / 2, crates.size[2] / 2] };
}
