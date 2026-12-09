import type { GameData, Prize } from '../data';
import { Rng } from './rng';

/**
 * The sticker book (queue item 9): the rules only, no drawing. Gold stars are never spent: each
 * becomes a sticker. She picks 1 of 3 at random from the pool, minus any already in the row she's
 * filling (they repeat on later rows), and drags it anywhere in that row, where it stays. A row
 * holds `stickers.perRow`; each full row gives the next prize on the list (a seed for her to plant,
 * or a hair style or shirt she's unlocked), once, the moment its last sticker sticks.
 */

/**
 * A sticker in her book: which (an id in the pool), where in its row (shares of the room it has
 * there, 0 to 1 across and down, so it lands in the same place on any screen) and its tilt (deg).
 * The row is from its place in the list: `perRow` to a row, oldest first.
 */
export interface Placed {
  sticker: string;
  at: [number, number];
  tilt: number;
}

/**
 * What she's unlocked to wear (names in the wardrobe): her first hair and shirt, and those rows
 * have given her. Wearing them is Lara's house's mirror (queue item 21).
 */
export interface Closet {
  hair: string[];
  shirts: string[];
}

/**
 * The book open (in the schoolhouse): the stickers offered to pick from (none when she has no star
 * to place: she's looking), the one she's taken (or null), and the prize of a row she's just
 * filled, its box open (or null). Never saved: a game opens with the book shut.
 */
export interface Book {
  offer: string[];
  chosen: string | null;
  prize: Prize | null;
}

/** Her first closet: what she starts in. */
export function newCloset(data: GameData): Closet {
  return { hair: [data.hero.hair], shirts: [data.hero.shirt] };
}

/** How many stars she has that aren't stickers yet. */
export function toPlace(stars: number, placed: readonly Placed[]): number {
  return Math.max(0, stars - placed.length);
}

/** Which row the next sticker goes in (from 0): the first that isn't full. */
export function rowNow(placed: readonly Placed[], data: GameData): number {
  return Math.floor(placed.length / data.stickers.perRow);
}

/** The stickers in the row she's filling. */
export function inRowNow(placed: readonly Placed[], data: GameData): Placed[] {
  return placed.slice(rowNow(placed, data) * data.stickers.perRow);
}

/**
 * The book's rows so far, oldest first: every full one and the one she's filling (empty if she's
 * not started it), so the book always has a row to put the next in.
 */
export function rowsOf(placed: readonly Placed[], data: GameData): Placed[][] {
  const { perRow } = data.stickers;
  const rows: Placed[][] = [];
  for (let start = 0; start <= placed.length; start += perRow) {
    rows.push(placed.slice(start, start + perRow));
  }
  return rows;
}

/**
 * The stickers to pick from: `stickers.choices` different ones at random from the pool, none
 * already in the row she's filling (fewer only if the pool's too small, which the data's checks
 * rule out). In the pool's order, so the same three always line up the same.
 */
export function offerFor(placed: readonly Placed[], rng: Rng, data: GameData): string[] {
  const { pool, choices } = data.stickers;
  const inRow = new Set(inRowNow(placed, data).map((p) => p.sticker));
  const free = pool.map((s) => s.id).filter((id) => !inRow.has(id));
  const picked = new Set<string>();
  while (picked.size < choices && picked.size < free.length) {
    const left = free.filter((id) => !picked.has(id));
    picked.add(rng.pick(left));
  }
  return free.filter((id) => picked.has(id));
}

/** The prize for filling a row (from 0), or null once the list's run out. */
export function prizeFor(row: number, data: GameData): Prize | null {
  return data.stickers.prizes[row] ?? null;
}

/**
 * A sticker stuck in the row she's filling, `at` where she let go (shares of the row's room,
 * kept inside it), at a slight random tilt. If it fills the row, that row's prize (null if none),
 * given this once: no other sticker fills that row.
 */
export function stick(
  placed: readonly Placed[],
  sticker: string,
  at: [number, number],
  rng: Rng,
  data: GameData,
): { placed: Placed[]; prize: Prize | null } {
  const { perRow, look } = data.stickers;
  const clamp = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.5);
  const tilt = rng.range(-look.tiltDeg, look.tiltDeg);
  const row = rowNow(placed, data);
  const next = [...placed, { sticker, at: [clamp(at[0]), clamp(at[1])] as [number, number], tilt }];
  const full = next.length % perRow === 0;
  return { placed: next, prize: full ? prizeFor(row, data) : null };
}

/** Her seeds and closet with a prize given: a seed to plant, or a hair style or shirt unlocked. */
export function award(
  seeds: Record<string, number>,
  closet: Closet,
  prize: Prize | null,
): { seeds: Record<string, number>; closet: Closet } {
  if (!prize) return { seeds, closet };
  if (prize.kind === 'seed') {
    return { seeds: { ...seeds, [prize.apple]: (seeds[prize.apple] ?? 0) + 1 }, closet };
  }
  const add = (list: string[], item: string): string[] =>
    list.includes(item) ? list : [...list, item];
  if (prize.kind === 'hair')
    return { seeds, closet: { ...closet, hair: add(closet.hair, prize.hair) } };
  return { seeds, closet: { ...closet, shirts: add(closet.shirts, prize.shirt) } };
}

/**
 * Whether a book's stickers fit the data: each in the pool, and none twice in one row. Null if so,
 * else why not.
 */
export function bookProblem(placed: readonly Placed[], data: GameData): string | null {
  const ids = new Set(data.stickers.pool.map((s) => s.id));
  for (const [index, row] of rowsOf(placed, data).entries()) {
    const seen = new Set<string>();
    for (const p of row) {
      if (!ids.has(p.sticker)) return `no sticker ${p.sticker}`;
      if (seen.has(p.sticker)) return `${p.sticker} twice in row ${String(index)}`;
      seen.add(p.sticker);
    }
  }
  return null;
}
