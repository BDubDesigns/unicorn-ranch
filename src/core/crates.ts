import type { GameData } from '../data';
import type { Point } from './walk';

/**
 * Her crates (queue 47): wooden crates for what she's picked, a column of them for each kind she
 * keeps (`kinds`), the columns side by side. Out on the orchard's lawn, one for each colour of
 * apple; in the greenhouse, one for each crop. Each kind has crates of its own, so picking one
 * never moves another (Brandon's Dec 14 playtest: "it moves the other ones around depending what
 * you pick"). A column shows what she has of its kind now, filling one crate after another (each
 * full before the next, the front one first), so a treat she feeds a unicorn comes out of them.
 * They're solid, so they stand clear of every way she walks.
 */
export type Crates = GameData['greenhouse']['crates'];

/** How many one crate holds. */
export function crateHolds(crates: Crates): number {
  return crates.cols * crates.rows;
}

/** How many one kind's column shows at most (past that, it stays full). */
export function crateRoom(crates: Crates): number {
  return crates.count * crateHolds(crates);
}

/**
 * How many show in each of one kind's crates (front first), with `have` of it to show: each full
 * before the next, the rest empty; more than they hold, all full.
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

/** Which column a kind has (its place in `kinds`), or -1 if it has none. */
export function crateColumn(kind: string, crates: Crates): number {
  return crates.kinds.indexOf(kind);
}

/** A point in the group's owner's frame (the world's, or the greenhouse's), from the group's own. */
function fromGroup(crates: Crates, x: number, z: number): Point {
  const c = Math.cos(crates.yaw);
  const s = Math.sin(crates.yaw);
  return [crates.at[0] + x * c + z * s, crates.at[1] - x * s + z * c];
}

/** How many columns the group has: one for each kind, and one for its stack of spares, if any. */
function columns(crates: Crates): number {
  return crates.kinds.length + (crates.stack > 0 ? 1 : 0);
}

/** The column of spare crates (stacked up, empty), if the group has one: it's the last. */
export function stackColumn(crates: Crates): number | null {
  return crates.stack > 0 ? crates.kinds.length : null;
}

/**
 * The middle of crate `index` (0 the front one) in column `column`, in the group's own frame (x
 * across, the first column on the left; z toward the front).
 */
export function crateMiddle(column: number, index: number, crates: Crates): Point {
  const [width, , depth] = crates.size;
  const x = (column - (columns(crates) - 1) / 2) * (width + crates.apart);
  const z = ((crates.count - 1) / 2 - index) * (depth + crates.gap);
  return [x, z];
}

/**
 * Where place `index` of a kind's column is (in order: the front crate's places, then the next's),
 * in the group's owner's frame: a crate's places in `rows` rows of `cols` across it, evenly spaced.
 */
export function crateSlot(column: number, index: number, crates: Crates): Point {
  const holds = crateHolds(crates);
  const i = Math.max(0, Math.min(index, crateRoom(crates) - 1));
  const [mx, mz] = crateMiddle(column, Math.floor(i / holds), crates);
  const place = i % holds;
  const col = place % crates.cols;
  const row = Math.floor(place / crates.cols);
  const [width, , depth] = crates.size;
  const x = mx + ((col + 0.5) / crates.cols - 0.5) * width;
  const z = mz + ((row + 0.5) / crates.rows - 0.5) * depth;
  return fromGroup(crates, x, z);
}

/** The whole group's width and depth (m): its columns side by side, each its crates deep. */
export function cratesSize(crates: Crates): [number, number] {
  const [width, , depth] = crates.size;
  const count = columns(crates);
  return [
    count * width + (count - 1) * crates.apart,
    crates.count * depth + (crates.count - 1) * crates.gap,
  ];
}

/**
 * The group's footprint, for walking round it, with its owner standing at `at`, turned `yaw` (the
 * world's: at the origin, unturned): its middle, its turn, and half its width and depth.
 */
export function cratesFootprint(
  crates: Crates,
  owner: { at: Point; yaw: number } = { at: [0, 0], yaw: 0 },
): { at: Point; yaw: number; half: [number, number] } {
  const [x, z] = crates.at;
  const c = Math.cos(owner.yaw);
  const s = Math.sin(owner.yaw);
  const at: Point = [owner.at[0] + x * c + z * s, owner.at[1] - x * s + z * c];
  const [width, depth] = cratesSize(crates);
  return { at, yaw: owner.yaw + crates.yaw, half: [width / 2, depth / 2] };
}
