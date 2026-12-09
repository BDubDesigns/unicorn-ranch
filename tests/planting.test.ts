import { describe, expect, it } from 'vitest';
import {
  barePlot,
  cover,
  coveredShare,
  dig,
  dugShare,
  grow,
  growth,
  sow,
  thirsty,
  water,
  type Plot,
  type PlantingRules,
} from '../src/core/farm';
import { growPlot, plotThirsty, seedPlots, treeStage } from '../src/core/orchard';
import { fromSave, toSave } from '../src/core/save';
import { digMove, digStart } from '../src/core/shake';
import {
  atPlot,
  coverPlot,
  digPlot,
  giveSeed,
  jobDone,
  leave,
  newGame,
  pickApple,
  plotStand,
  plotWelcomes,
  sendToPlot,
  sowSeed,
  step,
  waterTree,
  type GameState,
} from '../src/core/state';
import { obstacles, pushOut } from '../src/core/walk';
import { loadGameData } from '../src/data';

const data = loadGameData();
const rules: PlantingRules = data.planting;
const { digs, covers, growS } = rules;

/** Every step a plot can be at, from bare to grown. */
function everyStep(): Plot[] {
  const steps: Plot[] = [barePlot];
  let plot: Plot = barePlot;
  for (let i = 0; i < digs; i++) steps.push((plot = dig(plot, rules)));
  steps.push((plot = sow(plot, 'green')));
  for (let i = 0; i < covers; i++) steps.push((plot = cover(plot, rules)));
  steps.push((plot = water(plot, 1)));
  steps.push((plot = grow(plot, growS / 2, rules)));
  steps.push(grow(plot, growS, rules));
  return steps;
}

const order = ['bare', 'digging', 'dug', 'sown', 'planted', 'grown'];

describe('planting a seed (core/farm)', () => {
  it(`digs the hole in ${String(digs)} digs, deeper with each`, () => {
    let plot: Plot = barePlot;
    const deeper: number[] = [dugShare(plot, rules)];
    for (let i = 0; i < digs; i++) {
      plot = dig(plot, rules);
      deeper.push(dugShare(plot, rules));
    }
    expect(plot.stage).toBe('dug');
    expect(deeper[0]).toBe(0);
    expect(deeper.at(-1)).toBe(1);
    for (let i = 1; i < deeper.length; i++) {
      expect(deeper[i]).toBeGreaterThan(deeper[i - 1] ?? 0);
    }
  });

  it('takes a seed only into a dug hole, and covers it in a few strokes, then it is planted', () => {
    expect(sow(barePlot, 'green')).toBe(barePlot);
    let plot = sow({ stage: 'dug' }, 'green');
    expect(plot).toEqual({ stage: 'sown', seed: 'green', covered: 0 });
    for (let i = 0; i < covers - 1; i++) plot = cover(plot, rules);
    expect(plot.stage).toBe('sown');
    expect(coveredShare(plot, rules)).toBeCloseTo((covers - 1) / covers);
    plot = cover(plot, rules);
    expect(plot).toEqual({ stage: 'planted', seed: 'green', water: 0, grownS: 0 });
    expect(thirsty(plot)).toBe(true);
  });

  it('can never fail: every gesture at every step moves it forward or does nothing', () => {
    const gestures = [
      (p: Plot) => dig(p, rules),
      (p: Plot) => sow(p, 'golden'),
      (p: Plot) => cover(p, rules),
      (p: Plot) => water(p, 0.3),
      (p: Plot) => water(p, 1000),
      (p: Plot) => grow(p, 10, rules),
      (p: Plot) => grow(p, 1e9, rules),
    ];
    for (const plot of everyStep()) {
      for (const gesture of gestures) {
        const after = gesture(plot);
        // Never back to an earlier step, never a step that isn't in the list.
        expect(order.indexOf(after.stage)).toBeGreaterThanOrEqual(order.indexOf(plot.stage));
        // Watering never goes past full (no overwatering), and nothing goes below where it was.
        if (after.stage === 'planted') expect(after.water).toBeLessThanOrEqual(1);
        if (after.stage === 'planted' && plot.stage === 'planted') {
          expect(after.water).toBeGreaterThanOrEqual(plot.water);
          expect(after.grownS).toBeGreaterThanOrEqual(plot.grownS);
        }
        // A seed once in stays the seed it was.
        if ('seed' in plot) expect('seed' in after && after.seed).toBe(plot.seed);
      }
    }
  });

  it('does not grow till it is watered all the way, and never grows backward', () => {
    const planted: Plot = { stage: 'planted', seed: 'green', water: 0.5, grownS: 0 };
    expect(grow(planted, 100, rules)).toBe(planted);
    expect(growth(planted, rules)).toBeNull();
    expect(grow(water(planted, 0.5), -5, rules)).toEqual({ ...planted, water: 1 });
  });

  it('grows through a sprout, a sapling and a tree, in order, then is grown', () => {
    let plot: Plot = { stage: 'planted', seed: 'green', water: 1, grownS: 0 };
    const looks: string[] = [];
    for (let t = 0; t < growS; t += 1) {
      const look = growth(plot, rules)?.stage;
      if (look && looks.at(-1) !== look) looks.push(look);
      plot = grow(plot, 1, rules);
    }
    expect(looks).toEqual(['sprout', 'sapling', 'tree']);
    expect(plot).toEqual({ stage: 'grown', seed: 'green' });
  });

  it('says how far through each look it is', () => {
    const sapling = rules.stages[1]?.from ?? 0;
    const tree = rules.stages[2]?.from ?? 1;
    const plot: Plot = {
      stage: 'planted',
      seed: 'green',
      water: 1,
      grownS: growS * ((sapling + tree) / 2),
    };
    const look = growth(plot, rules);
    expect(look?.stage).toBe('sapling');
    expect(look?.through).toBeCloseTo(0.5);
  });
});

describe('digging swipes', () => {
  const rulesOf = data.planting.dig;
  it('counts a dig for each swipe down far enough, at any speed, and scrubbing up and down', () => {
    let swipe = digStart([0.5, 0.2], 0);
    let digsDone = 0;
    // Down, up, down, up, down: each down is a dig.
    const ys = [0.2, 0.35, 0.2, 0.35, 0.2, 0.35];
    for (const [i, y] of ys.entries()) {
      for (let k = 1; k <= 5; k++) {
        const from = ys[i - 1] ?? 0.2;
        const moved = digMove(swipe, [0.5, from + ((y - from) * k) / 5], i + k * 0.05, rulesOf);
        swipe = moved.dig;
        if (moved.good) digsDone += 1;
      }
    }
    expect(digsDone).toBe(3);
  });

  it('does not count a swipe up, or a wobble', () => {
    let swipe = digStart([0.5, 0.5], 0);
    let good = false;
    for (let k = 1; k <= 10; k++) {
      const moved = digMove(swipe, [0.5, 0.5 - k * 0.03], k * 0.03, rulesOf);
      swipe = moved.dig;
      good ||= moved.good;
      const wobble = digMove(swipe, [0.5, swipe.top + rulesOf.travel * 0.5], k * 0.03, rulesOf);
      good ||= wobble.good;
    }
    expect(good).toBe(false);
  });
});

/** In the orchard at the first seed plot, with a green seed. */
function atFirstPlot(): GameState {
  const s = giveSeed(newGame(data), 'green', data);
  const at = plotStand(0, data);
  if (!at) throw new Error('No first seed plot');
  return atPlot({ ...s, hero: { ...s.hero, at } }, 0);
}

/** Planted in the first seed plot, start to finish, by her gestures. */
function planted(): GameState {
  let s = atFirstPlot();
  for (let i = 0; i < digs; i++) s = digPlot(s, data);
  s = sowSeed(s, 'green');
  for (let i = 0; i < covers; i++) s = coverPlot(s, data);
  return s;
}

describe('planting in the orchard', () => {
  it('has a bare plot for each seed, out of everything’s way, with room to stand', () => {
    expect(seedPlots(data)).toHaveLength(data.ranch.plots.at.length - 1);
    expect(newGame(data).plots.every((plot) => plot.stage === 'bare')).toBe(true);
    for (const index of seedPlots(data).keys()) {
      const at = plotStand(index, data);
      if (!at) throw new Error('No stand point');
      for (const o of obstacles(data)) expect(pushOut(o, at, data.walk.hero.radius)).toBeNull();
    }
  });

  it('gives one seed of each colour, and none of one she has planted', () => {
    let s = giveSeed(newGame(data), 'green', data);
    expect(s.seeds).toEqual({ green: 1 });
    expect(giveSeed(s, 'green', data)).toBe(s);
    expect(giveSeed(s, 'red', data)).toBe(s);
    expect(giveSeed(s, 'purple', data)).toBe(s);
    s = planted();
    expect(s.seeds['green']).toBe(0);
    expect(giveSeed(s, 'green', data)).toBe(s);
    expect(giveSeed(s, 'golden', data).seeds['golden']).toBe(1);
  });

  it('only welcomes her to a bare plot while she has a seed', () => {
    const s = newGame(data);
    expect(plotWelcomes(s, 0)).toBe(false);
    expect(sendToPlot(s, 0, data)).toBe(s);
    const seeded = giveSeed(s, 'green', data);
    expect(plotWelcomes(seeded, 0)).toBe(true);
    expect(sendToPlot(seeded, 0, data).hero.goal?.plot).toBe(0);
  });

  it('walks her to the plot she taps, into the planting view', () => {
    const s = giveSeed(newGame(data), 'green', data);
    let walking = sendToPlot(s, 0, data);
    for (let t = 0; t < 60 && !walking.planting; t += 1 / 30) walking = step(walking, 1 / 30, data);
    expect(walking.planting).toBe(true);
    expect(walking.plot).toBe(0);
  });

  it('plants by her gestures: dig, seed, cover; then ✓ pulses (time to water it)', () => {
    let s = atFirstPlot();
    expect(s.planting).toBe(true);
    expect(jobDone(s)).toBe(false);
    // A seed can't go in before the hole's dug.
    expect(sowSeed(s, 'green')).toBe(s);
    for (let i = 0; i < digs; i++) s = digPlot(s, data);
    expect(s.plots[0]?.stage).toBe('dug');
    // Only a seed she has.
    expect(sowSeed(s, 'golden')).toBe(s);
    s = sowSeed(s, 'green');
    expect(s.plots[0]?.stage).toBe('sown');
    expect(s.seeds['green']).toBe(0);
    for (let i = 0; i < covers; i++) s = coverPlot(s, data);
    expect(s.plots[0]?.stage).toBe('planted');
    expect(jobDone(s)).toBe(true);
    // Leaving keeps how far she got.
    expect(leave(s, data).plots[0]?.stage).toBe('planted');
  });

  it('keeps a half-dug plot as it was when she leaves and comes back', () => {
    let s = digPlot(atFirstPlot(), data);
    s = leave(s, data);
    expect(s.planting).toBe(false);
    expect(s.plots[0]).toEqual({ stage: 'digging', dug: 1 });
    s = atPlot(s, 0);
    expect(s.planting).toBe(true);
    expect(digPlot(s, data).plots[0]).toEqual({ stage: 'digging', dug: 2 });
  });

  it('is thirsty once planted: at the tap ✓ waits for it, and the hose on its soil waters it', () => {
    const s = leave(planted(), data);
    expect(plotThirsty(s.plots[0] ?? barePlot)).toBe(true);
    const at = seedPlots(data)[0];
    if (!at) throw new Error('No first seed plot');
    let hosing: GameState = { ...s, hosing: true, valve: 1 };
    expect(jobDone(hosing)).toBe(false);
    // Water on the grass beside it does nothing.
    const off = waterTree(hosing, [at[0] + 1.2, at[1]], 10, data);
    expect(off.plots[0]).toEqual(hosing.plots[0]);
    for (let t = 0; t < 10 && !jobDone(hosing); t += 0.1) {
      hosing = waterTree(hosing, at, 0.1, data);
    }
    expect(jobDone(hosing)).toBe(true);
    const plot = hosing.plots[0];
    expect(plot?.stage === 'planted' && plot.water).toBe(1);
  });

  it('grows only while she plays (not paused), into a tree, then green apples she picks', () => {
    let s = leave(planted(), data);
    s = {
      ...s,
      plots: s.plots.map((p, i) => (i === 0 && p.stage === 'planted' ? { ...p, water: 1 } : p)),
    };
    const paused = { ...s, paused: true };
    expect(step(paused, 1, data)).toBe(paused);
    let plot = s.plots[0] ?? barePlot;
    for (let t = 0; t < growS + data.orchard.growS + 1; t += 1) plot = growPlot(plot, 1, data);
    expect(plot.stage).toBe('tree');
    if (plot.stage !== 'tree') return;
    expect(treeStage(plot.tree, data)).toEqual({
      kind: 'ripe',
      apples: data.orchard.harvest,
      harvest: 1,
    });
    let picking: GameState = { ...s, plots: [plot, ...s.plots.slice(1)] };
    picking = atPlot(picking, 0);
    expect(picking.picking).toBe(true);
    expect(jobDone(picking)).toBe(false);
    for (let i = 0; i < data.orchard.harvest; i++) picking = pickApple(picking, data);
    expect(picking.basket).toEqual({ green: data.orchard.harvest });
    expect(picking.tree).toEqual(s.tree);
    expect(jobDone(picking)).toBe(true);
    // Picked bare, it needs water again, as the red tree does.
    expect(plotThirsty(picking.plots[0] ?? barePlot)).toBe(true);
  });

  it('saves the plots and seeds, and loads them as they were', () => {
    const s = leave(digPlot(atFirstPlot(), data), data);
    const loaded = fromSave(toSave(s), data);
    expect('state' in loaded && loaded.state.plots).toEqual(s.plots);
    expect('state' in loaded && loaded.state.seeds).toEqual(s.seeds);
  });

  it('throws away a save with a seed or plot that is not in the data', () => {
    const s = leave(digPlot(atFirstPlot(), data), data);
    const saved = JSON.parse(toSave(s)) as { state: Record<string, unknown> };
    const bad = (state: Record<string, unknown>): string =>
      JSON.stringify({ ...saved, state: { ...saved.state, ...state } });
    expect('problem' in fromSave(bad({ seeds: { purple: 1 } }), data)).toBe(true);
    expect('problem' in fromSave(bad({ plots: [barePlot] }), data)).toBe(true);
    expect(
      'problem' in
        fromSave(bad({ plots: [{ stage: 'sown', seed: 'purple', covered: 0 }, barePlot] }), data),
    ).toBe(true);
  });
});
