import {
  coveredShare as heapsCovered,
  digMore,
  fullHeaps,
  isCovered,
  push,
  type CoverRules,
  type DigRules,
  type PlotPoint,
} from './hole';

/**
 * Planting a seed and growing it, forgiving all the way (Brandon, Dec 9: "nothing can go wrong: no
 * depth to hit, no overwatering, every step just finishes"). A plot goes bare → dug → sown →
 * planted → grown, one simple gesture per step: the shovel dragged down through the soil digs the
 * hole (see core/hole), a seed is dropped in, her hand pushes the dug dirt round the rim back in,
 * then it's watered. Planted and watered, it grows for `growS` of play through its looks (a
 * sprout, a sapling, a tree...) and is grown.
 *
 * Self-contained, with no game imports: the rules a game passes in are its numbers, so this can move
 * into qc-kit for any QC Failed game that farms (as Empty Your Warchest's farming will). Every step
 * only ever moves a plot forward: a gesture in the wrong step is ignored, never a mistake, and
 * nothing undoes a step.
 */

/** A game's planting numbers. */
export interface PlantingRules {
  /** Digging the hole (see core/hole). */
  dig: DigRules;
  /** Pushing the dug dirt back over the seed (see core/hole). */
  cover: CoverRules;
  /** Seconds of play from watered to grown. */
  growS: number;
  /**
   * Its looks as it grows, each from this share of `growS` on (the first from 0), in order: e.g.
   * sprout, sapling, tree.
   */
  stages: readonly { name: string; from: number }[];
}

/**
 * A plot, step by step: bare; being dug (`dug` of the hole so far, 0 to 1); dug (a hole, waiting
 * for a seed, its dirt heaped round the rim); sown (`seed` in the hole, `heaps` of the dug dirt
 * still round the rim, as core/hole's); planted (covered, its soil `water` watered, from 0 to 1, and
 * grown `grownS` of play since it was watered all the way); grown.
 */
export type Plot =
  | { stage: 'bare' }
  | { stage: 'digging'; dug: number }
  | { stage: 'dug' }
  | { stage: 'sown'; seed: string; heaps: readonly number[] }
  | { stage: 'planted'; seed: string; water: number; grownS: number }
  | { stage: 'grown'; seed: string };

export const barePlot: Plot = { stage: 'bare' };

/**
 * The shovel's blade moved from `from` to `to` (see core/hole's points): a bare plot starts its
 * hole, and once it's dug all the way it's dug.
 */
export function dig(plot: Plot, from: PlotPoint, to: PlotPoint, rules: PlantingRules): Plot {
  if (plot.stage !== 'bare' && plot.stage !== 'digging') return plot;
  const before = plot.stage === 'digging' ? plot.dug : 0;
  const dug = digMore(before, from, to, rules.dig);
  if (dug >= 1 - 1e-9) return { stage: 'dug' };
  return dug > before ? { stage: 'digging', dug } : plot;
}

/**
 * How big the hole is (0 to 1): how far it's dug, and then how open it is as the dirt goes back
 * in. Its dirt round the rim is as big as the hole was dug.
 */
export function dugShare(plot: Plot, rules: PlantingRules): number {
  switch (plot.stage) {
    case 'bare':
      return 0;
    case 'digging':
      return Math.min(1, plot.dug);
    case 'dug':
      return 1;
    case 'sown':
      return 1 - coveredShare(plot, rules);
    default:
      return 0;
  }
}

/** A seed dropped in: a dug hole takes it, its dirt in full heaps round the rim. */
export function sow(plot: Plot, seed: string, rules: PlantingRules): Plot {
  return plot.stage === 'dug' ? { stage: 'sown', seed, heaps: fullHeaps(rules.cover) } : plot;
}

/**
 * Her hand moved from `from` to `to` over a sown plot: any of it inward pushes dirt back in (see
 * core/hole), and once enough's in it's planted.
 */
export function cover(plot: Plot, from: PlotPoint, to: PlotPoint, rules: PlantingRules): Plot {
  if (plot.stage !== 'sown') return plot;
  const pushed = push(plot.heaps, from, to, rules.cover);
  if (isCovered(pushed.heaps, rules.cover)) {
    return { stage: 'planted', seed: plot.seed, water: 0, grownS: 0 };
  }
  return pushed.moved > 0 ? { ...plot, heaps: pushed.heaps } : plot;
}

/** How much of the seed is covered (0 to 1). */
export function coveredShare(plot: Plot, rules: PlantingRules): number {
  if (plot.stage === 'sown') return heapsCovered(plot.heaps, rules.cover);
  return plot.stage === 'planted' || plot.stage === 'grown' ? 1 : 0;
}

/** Whether it's planted and its soil isn't watered all the way yet. */
export function thirsty(plot: Plot): boolean {
  return plot.stage === 'planted' && plot.water < 1;
}

/** Water on its soil: `amount` more (it fills to 1 and stops; there's no such thing as too much). */
export function water(plot: Plot, amount: number): Plot {
  if (!thirsty(plot) || plot.stage !== 'planted') return plot;
  return { ...plot, water: Math.min(1, plot.water + Math.max(0, amount)) };
}

/** A moment of play: planted and watered, it grows; after `growS` of it, it's grown. */
export function grow(plot: Plot, dtS: number, rules: PlantingRules): Plot {
  if (plot.stage !== 'planted' || plot.water < 1) return plot;
  const grownS = plot.grownS + Math.max(0, dtS);
  return grownS >= rules.growS ? { stage: 'grown', seed: plot.seed } : { ...plot, grownS };
}

/**
 * How it looks as it grows: which of the rules' stages (its name), and how far through that stage
 * (0 to 1), and through growing as a whole. Null till it's watered and growing.
 */
export function growth(
  plot: Plot,
  rules: PlantingRules,
): { stage: string; through: number; share: number } | null {
  if (plot.stage !== 'planted' || plot.water < 1) return null;
  const share = Math.min(1, plot.grownS / rules.growS);
  const { stages } = rules;
  let index = 0;
  for (const [i, s] of stages.entries()) if (share >= s.from) index = i;
  const from = stages[index]?.from ?? 0;
  const to = stages[index + 1]?.from ?? 1;
  const through = to > from ? Math.min(1, (share - from) / (to - from)) : 1;
  return { stage: stages[index]?.name ?? '', through, share };
}
