import type { GameData } from '../data';
import { grow, thirsty, water, type Plot } from './farm';
import type { Point } from './walk';

/** The apple tree's state: how watered its roots are, how long it's grown, the apples on it. */
export interface TreeState {
  /** How watered its roots are (0 to 1): watered all the way, it grows. */
  water: number;
  /** How long (s of play) it's grown since it was watered. */
  grownS: number;
  /** Ripe apples on it, to pick. */
  apples: number;
  /** How many times it's ripened: each harvest is numbered, and grows its apples in new places. */
  harvests: number;
}

/**
 * What the tree looks like now: ripe (apples to pick), growing (how far, 0 to 1), or bare. A ripe
 * or growing tree says which `harvest` is on it (the one that ripened, or the one to come), which
 * seeds where its apples hang.
 */
export type TreeStage =
  | { kind: 'ripe'; apples: number; harvest: number }
  | { kind: 'growing'; share: number; harvest: number }
  | { kind: 'bare' };

export function treeStage(tree: TreeState, data: GameData): TreeStage {
  if (tree.apples > 0) return { kind: 'ripe', apples: tree.apples, harvest: tree.harvests };
  if (tree.water < 1) return { kind: 'bare' };
  const share = Math.min(1, tree.grownS / data.orchard.growS);
  return { kind: 'growing', share, harvest: tree.harvests + 1 };
}

/** Whether it needs watering: picked bare, and not watered all the way yet. */
export function treeThirsty(tree: TreeState): boolean {
  return tree.apples === 0 && tree.water < 1;
}

/**
 * Whether any of the orchard's trees needs water: at its tap, her job's done (the ✓ pulses) once
 * none does.
 */
export function needsWater(trees: readonly TreeState[]): boolean {
  return trees.some(treeThirsty);
}

/** Whether water landing here lands on the tree's roots (the soil round its foot). */
export function onRoots(p: Point, data: GameData): boolean {
  const { at, roots } = data.ranch.spots.tree;
  return Math.hypot(p[0] - at[0], p[1] - at[1]) <= roots;
}

/** A moment of the tree's life: watered all the way, it grows, and ripens into a harvest. */
export function growTree(tree: TreeState, dt: number, data: GameData): TreeState {
  if (tree.apples > 0 || tree.water < 1) return tree;
  const grownS = tree.grownS + dt;
  if (grownS < data.orchard.growS) return { ...tree, grownS };
  return { water: 0, grownS: 0, apples: data.orchard.harvest, harvests: tree.harvests + 1 };
}

/**
 * One of the orchard's bare plots, waiting for a seed from the sticker book: a plot on its way
 * (see core/farm: dug, sown, planted and growing), or a grown tree, its apples of its seed's colour
 * growing and ripening as the red tree's do.
 */
export type PlotState = Plot | { stage: 'tree'; seed: string; tree: TreeState };

/** The middles of the orchard's plots that wait for seeds (all but the red tree's), in order. */
export function seedPlots(data: GameData): Point[] {
  const [tx, tz] = data.ranch.spots.tree.at;
  return data.ranch.plots.at.filter(([x, z]) => Math.hypot(x - tx, z - tz) >= 1e-6);
}

/** A fresh tree, just grown from a seed: watered, its first harvest about to grow. */
const sapling: TreeState = { water: 1, grownS: 0, apples: 0, harvests: 0 };

/**
 * A moment of play for a plot: planted and watered, it grows (see core/farm), and once it's grown
 * it's a tree, its first harvest growing straight away (it was watered when it was planted); a
 * tree grows as the red one does.
 */
export function growPlot(plot: PlotState, dtS: number, data: GameData): PlotState {
  if (plot.stage === 'tree') {
    const tree = growTree(plot.tree, dtS, data);
    return tree === plot.tree ? plot : { ...plot, tree };
  }
  const grown = grow(plot, dtS, data.planting);
  return grown.stage === 'grown' ? { stage: 'tree', seed: grown.seed, tree: sapling } : grown;
}

/** Whether a plot needs watering: planted and not watered yet, or a tree picked bare. */
export function plotThirsty(plot: PlotState): boolean {
  return plot.stage === 'tree' ? treeThirsty(plot.tree) : thirsty(plot);
}

/** Whether water landing here lands on a plot's soil (within `planting.roots` of its middle). */
export function onPlot(p: Point, index: number, data: GameData): boolean {
  const at = seedPlots(data)[index];
  return at !== undefined && Math.hypot(p[0] - at[0], p[1] - at[1]) <= data.planting.roots;
}

/** Water on a plot's soil for `seconds`, the valve `open` this far: a seed's soil, or a tree's. */
export function waterPlot(
  plot: PlotState,
  seconds: number,
  open: number,
  data: GameData,
): PlotState {
  if (!plotThirsty(plot)) return plot;
  if (plot.stage !== 'tree') return water(plot, data.planting.fillPerS * open * seconds);
  const tree = plot.tree;
  return {
    ...plot,
    tree: { ...tree, water: Math.min(1, tree.water + data.orchard.fillPerS * open * seconds) },
  };
}
