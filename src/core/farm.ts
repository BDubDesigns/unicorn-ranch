/**
 * Planting a seed and growing it, forgiving all the way (Brandon, Dec 9: "nothing can go wrong: no
 * depth to hit, no overwatering, every step just finishes"). A plot goes bare → dug → sown →
 * planted → grown, one simple gesture per step: a few digs, a seed dropped in, a few strokes to
 * cover it, then water. Planted and watered, it grows for `growS` of play through its looks (a
 * sprout, a sapling, a tree...) and is grown.
 *
 * Self-contained, with no game imports: the rules a game passes in are its numbers, so this can move
 * into qc-kit for any QC Failed game that farms (as Empty Your Warchest's farming will). Every step
 * only ever moves a plot forward: a gesture in the wrong step is ignored, never a mistake, and
 * nothing undoes a step.
 */

/** A game's planting numbers. */
export interface PlantingRules {
  /** Digs (strokes of the shovel) that dig the hole. */
  digs: number;
  /** Strokes that push the soil back over the seed. */
  covers: number;
  /** Seconds of play from watered to grown. */
  growS: number;
  /**
   * Its looks as it grows, each from this share of `growS` on (the first from 0), in order: e.g.
   * sprout, sapling, tree.
   */
  stages: readonly { name: string; from: number }[];
}

/**
 * A plot, step by step: bare; being dug (`dug` digs so far); dug (a hole, waiting for a seed);
 * sown (`seed` in the hole, `covered` strokes of soil pushed back so far); planted (covered, its
 * soil `water` watered, from 0 to 1, and grown `grownS` of play since it was watered all the way);
 * grown.
 */
export type Plot =
  | { stage: 'bare' }
  | { stage: 'digging'; dug: number }
  | { stage: 'dug' }
  | { stage: 'sown'; seed: string; covered: number }
  | { stage: 'planted'; seed: string; water: number; grownS: number }
  | { stage: 'grown'; seed: string };

export const barePlot: Plot = { stage: 'bare' };

/** One dig: a bare plot starts its hole, and after `digs` of them it's dug. */
export function dig(plot: Plot, rules: PlantingRules): Plot {
  if (plot.stage !== 'bare' && plot.stage !== 'digging') return plot;
  const dug = (plot.stage === 'digging' ? plot.dug : 0) + 1;
  return dug >= rules.digs ? { stage: 'dug' } : { stage: 'digging', dug };
}

/** How much of the hole is dug (0 to 1): what the hole looks like. */
export function dugShare(plot: Plot, rules: PlantingRules): number {
  switch (plot.stage) {
    case 'bare':
      return 0;
    case 'digging':
      return Math.min(1, plot.dug / rules.digs);
    case 'dug':
      return 1;
    case 'sown':
      return 1 - coveredShare(plot, rules);
    default:
      return 0;
  }
}

/** A seed dropped in: a dug hole takes it. */
export function sow(plot: Plot, seed: string): Plot {
  return plot.stage === 'dug' ? { stage: 'sown', seed, covered: 0 } : plot;
}

/** One stroke of soil pushed back over the seed; after `covers` of them it's planted. */
export function cover(plot: Plot, rules: PlantingRules): Plot {
  if (plot.stage !== 'sown') return plot;
  const covered = plot.covered + 1;
  if (covered < rules.covers) return { ...plot, covered };
  return { stage: 'planted', seed: plot.seed, water: 0, grownS: 0 };
}

/** How much of the seed is covered (0 to 1). */
export function coveredShare(plot: Plot, rules: PlantingRules): number {
  if (plot.stage === 'sown') return Math.min(1, plot.covered / rules.covers);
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
