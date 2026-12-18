import type { GameData, Prize } from '../data';
import { Rng } from './rng';

/**
 * The sticker book (queue item 9): the rules only, no drawing. Gold stars are never spent: each
 * becomes a sticker. She picks 1 of 3 at random from the pool, minus any already in the row she's
 * filling (they repeat on later rows), and drags it anywhere in that row, where it stays. While
 * that row's still filling she can pick any sticker in it up again and put it somewhere else in
 * the row (Brandon, Dec 9: "if she doesn't like where it lands"); a full row stays as it is. A row
 * holds `stickers.perRow`; each full row gives the next prize on the list (a seed for her to plant,
 * or a hair style or shirt she's unlocked), once, the moment its last sticker sticks; past the end
 * of the list each gives a random everyday hair style, shirt or umbrella she hasn't got
 * (`prizePool`), and with none left rows still fill, with no prize.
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
  /** The umbrella designs she can open when it rains (ids: the umbrella feature draws them). */
  umbrellas: string[];
}

/**
 * The book open (in the schoolhouse): the stickers offered to pick from (none when she has no star
 * to place: she's looking), the one she's taken (or null), the one in her row she's picked up
 * again to move (its index in the book, or null), and the prize of a row she's just filled, its
 * box come (or null), and when (s of play) she pulled its ribbon loose, or null while it's still
 * tied (queue 42). Never saved: a game opens with the book shut.
 */
export interface Book {
  offer: string[];
  chosen: string | null;
  moving: number | null;
  prize: Prize | null;
  untiedS: number | null;
  /**
   * A present from the calendar on the ranch (core/gifts.ts), not a row's prize in class: only its
   * box shows (`prize` is its first item, the one Dad names), and when it's taken the next box
   * comes, or the book shuts. Null for a row's prize.
   */
  gift: OpenGift | null;
}

/**
 * One thing in a holiday's box: a shirt or an umbrella. A new kind goes here, with a picture for it
 * in the sticker book's `#itemPicture` (the compiler points there), its prize in `core/gifts.ts`'s
 * `prizeOf`, and a place in `core/holidays.ts`'s `openedOn`.
 */
export type GiftItem = { kind: 'shirt'; shirt: string } | { kind: 'umbrella'; umbrella: string };

/** A holiday's present, waiting to be unboxed: the holiday (its mark is on the bow) and what's in it. */
export interface Gift {
  holiday: string;
  items: GiftItem[];
}

/** A holiday's box that's up: and whether Dad says his line over its first item (once overall). */
export interface OpenGift extends Gift {
  say: boolean;
}

/** Her first closet: what she starts in. */
export function newCloset(data: GameData): Closet {
  const { starters } = data.wardrobe;
  return {
    hair: [...starters.hair],
    shirts: [...starters.shirts],
    umbrellas: [...starters.umbrellas],
  };
}

/**
 * A saved closet with any starter it lacks put in (after what she has, in the starters' order): a
 * game begun before a starter was added has it too.
 */
export function withStarters(closet: Closet, data: GameData): Closet {
  const { starters } = data.wardrobe;
  return {
    hair: [...closet.hair, ...starters.hair.filter((h) => !closet.hair.includes(h))],
    shirts: [...closet.shirts, ...starters.shirts.filter((s) => !closet.shirts.includes(s))],
    umbrellas: [
      ...closet.umbrellas,
      ...starters.umbrellas.filter((u) => !closet.umbrellas.includes(u)),
    ],
  };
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

/** What a prize is, by its own name: 'green', 'carrot', 'loose', 'sunny'… */
export function prizeName(prize: Prize): string {
  switch (prize.kind) {
    case 'seed':
      return prize.apple;
    case 'crop':
      return prize.crop;
    case 'hair':
      return prize.hair;
    case 'shirt':
      return prize.shirt;
    case 'umbrella':
      return prize.umbrella;
  }
}

/** A prize as 'kind:name' ('seed:green', 'crop:carrot', 'hair:loose'): what its line names. */
export function prizeKey(prize: Prize): string {
  return `${prize.kind}:${prizeName(prize)}`;
}

/**
 * The clothes a random row (one past the fixed list) can give her, in the wardrobe's order: of the
 * kinds `stickers.prizesAfter` lists, every everyday one (a hair style, or a shirt or umbrella in
 * the first set: the holidays' drawers are the rest) that's none of: a starter, a holiday's
 * present, a fixed prize (given by a row above, `stickers.prizes`), or already in her closet. So a
 * design added to wardrobe.ts or umbrellas.ts joins the pool with nothing else to change; one she
 * has won leaves it. Empty when she's got them all.
 */
export function prizePool(closet: Closet, data: GameData): Prize[] {
  const { wardrobe, holidays, stickers } = data;
  const fixed = new Set(stickers.prizes.map(prizeKey));
  const given = (kind: 'shirts' | 'umbrellas'): Set<string> =>
    new Set(holidays.flatMap((h) => h[kind]));
  const everyday = (kind: 'shirts' | 'umbrellas'): string | undefined => wardrobe.sets[kind][0]?.id;
  const pool: Prize[] = [];
  for (const kind of stickers.prizesAfter.random) {
    if (kind === 'hair') {
      for (const hair of Object.keys(wardrobe.hair)) {
        const free =
          !wardrobe.starters.hair.includes(hair) &&
          !closet.hair.includes(hair) &&
          !fixed.has(`hair:${hair}`);
        if (free) pool.push({ kind, hair });
      }
    } else if (kind === 'shirt') {
      const holiday = given('shirts');
      for (const [shirt, look] of Object.entries(wardrobe.shirts)) {
        const free =
          look.set === everyday('shirts') &&
          !wardrobe.starters.shirts.includes(shirt) &&
          !closet.shirts.includes(shirt) &&
          !holiday.has(shirt) &&
          !fixed.has(`shirt:${shirt}`);
        if (free) pool.push({ kind, shirt });
      }
    } else {
      const holiday = given('umbrellas');
      for (const [umbrella, look] of Object.entries(wardrobe.umbrellas)) {
        const free =
          look.set === everyday('umbrellas') &&
          !wardrobe.starters.umbrellas.includes(umbrella) &&
          !closet.umbrellas.includes(umbrella) &&
          !holiday.has(umbrella) &&
          !fixed.has(`umbrella:${umbrella}`);
        if (free) pool.push({ kind, umbrella });
      }
    }
  }
  return pool;
}

/**
 * The prize for filling a row (from 0): the next on the list, then (`stickers.prizesAfter`) a
 * random one from `prizePool` for her closet, or null once she has them all. The random pick is
 * seeded by the game's seed and the row, nothing else, so a replay gives the same prize (and its
 * place in the pool shifts only as her closet does).
 */
export function prizeFor(row: number, closet: Closet, data: GameData): Prize | null {
  const fixed = data.stickers.prizes[row];
  if (fixed) return fixed;
  const pool = prizePool(closet, data);
  if (pool.length === 0) return null;
  return new Rng(`${data.walk.seed}:sticker-prize:${String(row)}`).pick(pool);
}

/** A sticker pressed down `at` where she let go (kept inside the row's room), at a random tilt. */
function pressed(sticker: string, at: [number, number], rng: Rng, data: GameData): Placed {
  const { tiltDeg } = data.stickers.look;
  const clamp = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.5);
  const tilt = rng.range(-tiltDeg, tiltDeg);
  return { sticker, at: [clamp(at[0]), clamp(at[1])], tilt };
}

/**
 * A sticker stuck in the row she's filling, `at` where she let go (shares of the row's room,
 * kept inside it), at a slight random tilt. If it fills the row, that row's prize (null if none),
 * given this once: no other sticker fills that row. A row past the list's end draws its prize
 * from what's not yet in her `closet`.
 */
export function stick(
  placed: readonly Placed[],
  closet: Closet,
  sticker: string,
  at: [number, number],
  rng: Rng,
  data: GameData,
): { placed: Placed[]; prize: Prize | null } {
  const row = rowNow(placed, data);
  const next = [...placed, pressed(sticker, at, rng, data)];
  const full = next.length % data.stickers.perRow === 0;
  return { placed: next, prize: full ? prizeFor(row, closet, data) : null };
}

/**
 * Whether the sticker at `index` in the book can be picked up again: it's in the row she's still
 * filling (a full row, its prize given, stays as it is).
 */
export function movable(placed: readonly Placed[], index: number, data: GameData): boolean {
  const first = rowNow(placed, data) * data.stickers.perRow;
  return Number.isInteger(index) && index >= first && index < placed.length;
}

/**
 * A sticker in the row she's filling picked up and pressed down again `at` where she let go,
 * at a new slight random tilt. The same stickers, in the same order: no row fills or empties, so
 * no prize is given or taken. One she can't move (see `movable`) stays where it is.
 */
export function moveSticker(
  placed: readonly Placed[],
  index: number,
  at: [number, number],
  rng: Rng,
  data: GameData,
): Placed[] {
  const was = placed[index];
  if (!was || !movable(placed, index, data)) return [...placed];
  return placed.map((p, i) => (i === index ? pressed(was.sticker, at, rng, data) : p));
}

/**
 * Her closet with a prize given: a hair style or shirt unlocked (once: never twice in it). A seed
 * prize isn't for the closet: it goes in her seeds to plant, by planting's rule (`giveSeed`), and
 * a crop's seeds on the greenhouse's bench (`giveCropSeeds`).
 */
export function award(closet: Closet, prize: Prize | null): Closet {
  if (!prize || prize.kind === 'seed' || prize.kind === 'crop') return closet;
  const add = (list: string[], item: string): string[] =>
    list.includes(item) ? list : [...list, item];
  if (prize.kind === 'hair') return { ...closet, hair: add(closet.hair, prize.hair) };
  if (prize.kind === 'umbrella') {
    return { ...closet, umbrellas: add(closet.umbrellas, prize.umbrella) };
  }
  return { ...closet, shirts: add(closet.shirts, prize.shirt) };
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
