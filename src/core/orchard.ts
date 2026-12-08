import type { GameData } from '../data';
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
