import type { GameData, PlaceId } from '../data';
import { dugShare } from './farm';
import { cropThirsty, hasCropSeeds, isInGreenhouse, isReady } from './greenhouse';
import { isHome } from './home';
import { plotThirsty, treeThirsty } from './orchard';
import { crossing, hasSeed, type GameState } from './state';
import { areaAt } from './walk';

/**
 * The places' first-time guides (queue 40; Brandon, Dec 13: places teach themselves the first time
 * she walks in). The same pattern as the needs' (core/guides.ts runs them): each starts the first
 * time she's there (or its first comes up), once no other lesson's playing; its thing glows, Dad
 * says one short line for each part as she gets to it, nudges if she waits, and praises her once
 * it's done. Here, for each place: when it starts, whether she's still there (gone part way, it's
 * dropped, to start again next time, where she'd got to), and her part now, worked out afresh from
 * the game each frame (so it picks up where she is, whichever way she got there).
 *
 * - orchard: her first walk in. "tree" (the tree glows), at it "apples" (they swell); done once one
 *   lands in her basket.
 * - treeWater: her tree's first thirst (picked bare). "tap" (the tap glows), at it "hose" (the roots
 *   glow); done once it's watered.
 * - plant: her first seed, in the orchard. "plot" (a bare plot glows), at it "dig" (the shovel),
 *   "seed" (her seed in the tray), "cover", then "water" (the tap; the plot as she waters it); done
 *   once it's watered.
 * - greenhouse: her first time inside with seeds to plant (won in the sticker book: queue 41).
 *   "seeds" (the seed basket), then "can"; done once it's watered.
 * - carrot: her first ready carrot, inside. "pull"; done once one's in her basket.
 * - strawberry: her first ripe strawberries, inside (their jar glows). "berry"; done once one's in
 *   her basket.
 * - house: her first time inside. "mirror", at it "wear" (her choices); tried one on, "tried" (no
 *   line: she plays); back from the mirror, done (the praise names the door, which glows).
 * - book: her first time in the sticker book with one to pick. "pick", then "stick"; done once it's
 *   on the page.
 * - prize: her first full row's prize (queue 42). "ribbon" (its box's ribbon tail: pull it);
 *   untied, "take" (no line: Dad names the prize, then its ✓ glows); done once she has.
 */
export type PlacePart =
  | 'tree'
  | 'apples'
  | 'tap'
  | 'hose'
  | 'plot'
  | 'dig'
  | 'seed'
  | 'cover'
  | 'water'
  | 'seeds'
  | 'can'
  | 'pull'
  | 'berry'
  | 'mirror'
  | 'wear'
  | 'tried'
  | 'pick'
  | 'stick'
  | 'ribbon'
  | 'take';

/**
 * The parts of each place's guide she can be waited on in (`placeNow`'s `waiting`), each with a
 * nudge (tested): Dad never goes quiet while she's stuck on one. The rest she's busy in, or they
 * pass by themselves.
 */
export const placeWaits: Readonly<Record<PlaceId, readonly PlacePart[]>> = {
  orchard: ['tree', 'apples'],
  treeWater: ['tap'],
  plant: ['dig'],
  greenhouse: ['seeds', 'can'],
  carrot: [],
  strawberry: ['berry'],
  house: ['mirror'],
  book: ['pick', 'stick'],
  prize: ['ribbon'],
};

/** Where a place guide began (what "done" is measured from). */
export interface PlaceFrom {
  /** A count as it started: apples or carrots in her basket, crops in the beds, stickers placed. */
  from: number;
  /** The seed plot it's about (planting), or null. */
  plot: number | null;
  /** What she had on as it started (the house: "hair/shirt"). */
  outfit: string;
}

/** A place guide's part now: which, whether she's waiting (for a nudge), and whether it's done. */
export interface PlaceNow {
  part: PlacePart;
  waiting: boolean;
  done: boolean;
  /** How far along the part's doing is (digging: the hole), to tell her waiting from working. */
  progress: number;
}

/** What she has on, as one string. */
function outfitOf(state: GameState): string {
  return `${state.hero.hair}/${state.hero.shirt}`;
}

/** The crop a crop's first-ready guide is about (a carrot, a strawberry). */
function cropOf(id: 'carrot' | 'strawberry', data: GameData): string {
  return data.guides.places[id].crop;
}

/** Whether one of this crop is ready in the beds. */
function readyIn(state: GameState, crop: string, data: GameData): boolean {
  return state.beds.flat().some((c) => c !== null && c.crop === crop && isReady(c, data));
}

/** How many crops are in the beds. */
function planted(state: GameState): number {
  return state.beds.flat().filter((crop) => crop !== null).length;
}

/** Whether she's in the orchard, arrived (not on the lane). */
function inOrchard(state: GameState, data: GameData): boolean {
  return areaAt(state.hero.at, data) === 'orchard' && !crossing(state);
}

/** A plot that's bare or on its way to planted (the plant guide's), or -1. */
function openPlot(state: GameState): number {
  return state.plots.findIndex((p) => ['bare', 'digging', 'dug', 'sown'].includes(p.stage));
}

/** Whether a place's guide starts now (it isn't taught, and nothing else is playing). */
export function placeStarts(state: GameState, id: PlaceId, data: GameData): boolean {
  switch (id) {
    case 'orchard':
      return inOrchard(state, data) && state.tree.apples > 0;
    case 'treeWater':
      return inOrchard(state, data) && treeThirsty(state.tree);
    case 'plant':
      return inOrchard(state, data) && hasSeed(state) && openPlot(state) >= 0;
    case 'greenhouse':
      return isInGreenhouse(state) && hasCropSeeds(state);
    case 'carrot':
    case 'strawberry':
      return isInGreenhouse(state) && readyIn(state, cropOf(id, data), data);
    case 'house':
      return isHome(state) && state.home?.photo === null;
    case 'book': {
      const book = state.book;
      return book !== null && book.offer.length > 0 && book.chosen === null && !book.prize;
    }
    case 'prize':
      return state.book?.prize != null;
  }
}

/** Where a place's guide begins. */
export function placeFrom(state: GameState, id: PlaceId, data: GameData): PlaceFrom {
  const outfit = outfitOf(state);
  switch (id) {
    case 'orchard':
      return { from: state.basket[data.ranch.spots.tree.apple] ?? 0, plot: null, outfit };
    case 'plant':
      return { from: 0, plot: state.planting ? state.plot : openPlot(state), outfit };
    case 'greenhouse':
      return { from: planted(state), plot: null, outfit };
    case 'carrot':
    case 'strawberry':
      return { from: state.basket[cropOf(id, data)] ?? 0, plot: null, outfit };
    case 'book':
      return { from: state.stickers.length, plot: null, outfit };
    default:
      return { from: 0, plot: null, outfit };
  }
}

/** Whether she's still where a place's guide is (gone part way: it's dropped till next time). */
export function placeStays(state: GameState, id: PlaceId, data: GameData): boolean {
  switch (id) {
    case 'orchard':
    case 'treeWater':
    case 'plant':
      return areaAt(state.hero.at, data) === 'orchard';
    case 'greenhouse':
    case 'carrot':
    case 'strawberry':
      return state.greenhouse !== null && state.greenhouse.way !== 'out';
    case 'house':
      return state.home !== null && state.home.way !== 'out';
    case 'book':
    case 'prize':
      return state.book !== null;
  }
}

/**
 * Her part of a place's guide now (`at`: where it began; `s`: how long it's been on; `progress`:
 * the part's progress last frame).
 */
export function placeNow(
  state: GameState,
  id: PlaceId,
  at: PlaceFrom,
  progress: number,
  data: GameData,
): PlaceNow {
  const part = (p: PlacePart, waiting: boolean, done = false, now = 0): PlaceNow => ({
    part: p,
    waiting,
    done,
    progress: now,
  });
  switch (id) {
    case 'orchard': {
      const apples = state.basket[data.ranch.spots.tree.apple] ?? 0;
      if (apples > at.from) return part('apples', false, true);
      if (state.picking) return part('apples', true);
      return part('tree', state.hero.goal?.spot !== 'tree');
    }
    case 'treeWater': {
      if (!treeThirsty(state.tree)) return part('hose', false, true);
      if (state.hosing) return part('hose', false);
      return part('tap', state.hero.goal?.spot !== 'tap');
    }
    case 'plant': {
      const index = at.plot ?? -1;
      const plot = state.plots[index];
      if (!plot || plot.stage === 'tree' || plot.stage === 'grown')
        return part('water', false, true);
      if (plot.stage === 'planted') {
        return plotThirsty(plot) ? part('water', false) : part('water', false, true);
      }
      const there = state.planting && state.plot === index;
      if (!there) return part('plot', false);
      if (plot.stage === 'bare' || plot.stage === 'digging') {
        const dug = dugShare(plot, data.planting);
        return part('dig', !(dug > progress), false, dug);
      }
      return part(plot.stage === 'dug' ? 'seed' : 'cover', false);
    }
    case 'greenhouse': {
      if (state.beds.flat().some((crop) => crop !== null && cropThirsty(crop, data))) {
        return part('can', true);
      }
      const empty = data.greenhouse.beds.some(
        (bed, b) =>
          hasCropSeeds(state, bed.crop) && (state.beds[b] ?? []).some((crop) => crop === null),
      );
      if (planted(state) > at.from || !empty) return part('can', false, true);
      return part('seeds', true);
    }
    case 'carrot':
      return part('pull', false, (state.basket[cropOf(id, data)] ?? 0) > at.from);
    case 'strawberry':
      return part('berry', true, (state.basket[cropOf(id, data)] ?? 0) > at.from);
    case 'house': {
      const tried = progress > 0 || outfitOf(state) !== at.outfit;
      const mirror = state.home?.mirror === true;
      if (tried) return part('tried', false, !mirror, 1);
      return mirror ? part('wear', false) : part('mirror', true);
    }
    case 'book': {
      if (state.stickers.length > at.from) return part('stick', false, true);
      return part(state.book?.chosen ? 'stick' : 'pick', true);
    }
    case 'prize': {
      const book = state.book;
      if (!book?.prize) return part('take', false, true);
      return book.untiedS === null ? part('ribbon', true) : part('take', false);
    }
  }
}

/** The seed plot a planting guide is about: the one she's at, if she's gone to another. */
export function placePlot(state: GameState, at: PlaceFrom): PlaceFrom {
  if (!state.planting || state.plot === null || state.plot === at.plot) return at;
  const plot = state.plots[state.plot];
  return plot && plot.stage !== 'tree' && plot.stage !== 'grown' ? { ...at, plot: state.plot } : at;
}
