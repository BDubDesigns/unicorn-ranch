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
import { fullHeaps, heapAngle, type PlotPoint } from '@qcfailed/kit/dig';
import { fromSave, toSave } from '../src/core/save';
import {
  atPlot,
  closeBook,
  holdShovel,
  coverPlot,
  digPlot,
  giveSeed,
  jobDone,
  leave,
  newGame,
  pickApple,
  plotStand,
  placeSticker,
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
const { growS } = rules;

/** A finger's moves (2 cm each) from `from` to `to`, on the plot (m from its middle). */
function moves(from: PlotPoint, to: PlotPoint): [PlotPoint, PlotPoint][] {
  const steps = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z) / 0.02));
  const at = (i: number): PlotPoint => ({
    x: from.x + ((to.x - from.x) * i) / steps,
    z: from.z + ((to.z - from.z) * i) / steps,
  });
  return Array.from({ length: steps }, (_, i) => [at(i), at(i + 1)]);
}

/** A stroke down the screen (toward her) through the hole, 40 cm long. */
const down = moves({ x: 0, z: -0.2 }, { x: 0, z: 0.2 });

/** A stroke in from heap `k` round the rim to the hole's middle. */
function inFrom(k: number): [PlotPoint, PlotPoint][] {
  const angle = heapAngle(k, rules.cover.sectors);
  const r = rules.cover.reach - 0.05;
  return moves({ x: Math.cos(angle) * r, z: Math.sin(angle) * r }, { x: 0, z: 0 });
}

/** Strokes in from round the rim, opposite sides first: as many as it takes. */
const round = [0, 4, 2, 6, 1, 5, 3, 7].flatMap(inFrom);

/** A plot dug by strokes down till it's dug (one stroke at a time; each step of each, `then`). */
function digDown(plot: Plot, then: (p: Plot) => void = () => undefined): Plot {
  let p = plot;
  for (let n = 0; n < 20 && p.stage !== 'dug'; n++) {
    for (const [from, to] of down) {
      p = dig(p, from, to, rules);
      then(p);
    }
  }
  return p;
}

/** A sown plot covered by strokes in from round the rim. */
function coverIn(plot: Plot, then: (p: Plot) => void = () => undefined): Plot {
  let p = plot;
  for (const [from, to] of round) {
    p = cover(p, from, to, rules);
    then(p);
  }
  return p;
}

/** Every step a plot can be at, from bare to grown. */
function everyStep(): Plot[] {
  const steps: Plot[] = [barePlot];
  let plot: Plot = digDown(barePlot, (p) => steps.push(p));
  steps.push((plot = sow(plot, 'green', rules)));
  plot = coverIn(plot, (p) => steps.push(p));
  steps.push((plot = water(plot, 1)));
  steps.push((plot = grow(plot, growS / 2, rules)));
  steps.push(grow(plot, growS, rules));
  return steps;
}

const order = ['bare', 'digging', 'dug', 'sown', 'planted', 'grown'];

describe('planting a seed (core/farm)', () => {
  it('digs the hole a little at a time as the shovel goes down the screen: a few strokes', () => {
    let plot: Plot = barePlot;
    const deeper: number[] = [dugShare(plot, rules)];
    let strokes = 0;
    while (plot.stage !== 'dug' && strokes < 20) {
      for (const [from, to] of down) {
        plot = dig(plot, from, to, rules);
        deeper.push(dugShare(plot, rules));
      }
      strokes++;
    }
    expect(plot.stage).toBe('dug');
    // Smooth (no step digs more than a few percent), and a few strokes for a small hand.
    expect(deeper[0]).toBe(0);
    expect(deeper.at(-1)).toBe(1);
    for (let i = 1; i < deeper.length; i++) {
      expect(deeper[i]).toBeGreaterThanOrEqual(deeper[i - 1] ?? 0);
      expect((deeper[i] ?? 0) - (deeper[i - 1] ?? 0)).toBeLessThan(0.05);
    }
    expect(strokes).toBeGreaterThanOrEqual(3);
    expect(strokes).toBeLessThanOrEqual(6);
    // Up the screen digs nothing.
    const up = moves({ x: 0, z: 0.2 }, { x: 0, z: -0.2 });
    expect(up.reduce<Plot>((p, [from, to]) => dig(p, from, to, rules), barePlot)).toBe(barePlot);
  });

  it('takes a seed only into a dug hole, its dirt in heaps round the rim, pushed in by hand', () => {
    expect(sow(barePlot, 'green', rules)).toBe(barePlot);
    let plot = sow({ stage: 'dug' }, 'green', rules);
    expect(plot).toEqual({ stage: 'sown', seed: 'green', heaps: fullHeaps(rules.cover) });
    // One stroke in from one side: part covered, that side's heap the most pushed in.
    for (const [from, to] of inFrom(2)) plot = cover(plot, from, to, rules);
    expect(plot.stage).toBe('sown');
    if (plot.stage !== 'sown') return;
    expect(coveredShare(plot, rules)).toBeGreaterThan(0.1);
    expect(coveredShare(plot, rules)).toBeLessThan(1);
    expect(Math.min(...plot.heaps)).toBe(plot.heaps[2]);
    plot = coverIn(plot);
    expect(plot).toEqual({ stage: 'planted', seed: 'green', water: 0, grownS: 0 });
    expect(thirsty(plot)).toBe(true);
  });

  it('can never fail: every gesture at every step moves it forward or does nothing', () => {
    const [
      [from, to] = [
        { x: 0, z: 0 },
        { x: 0, z: 0 },
      ],
    ] = down;
    const [
      [pFrom, pTo] = [
        { x: 0, z: 0 },
        { x: 0, z: 0 },
      ],
    ] = inFrom(0);
    const gestures = [
      (p: Plot) => dig(p, from, to, rules),
      (p: Plot) => dig(p, to, from, rules),
      (p: Plot) => sow(p, 'golden', rules),
      (p: Plot) => cover(p, pFrom, pTo, rules),
      (p: Plot) => cover(p, pTo, pFrom, rules),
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

/** In the orchard at the first seed plot, with a green seed. */
function atFirstPlot(): GameState {
  const s = giveSeed(newGame(data), 'green', data);
  const at = plotStand(0, data);
  if (!at) throw new Error('No first seed plot');
  return atPlot({ ...s, hero: { ...s.hero, at } }, 0);
}

/** Strokes of her shovel down through the first plot till it's dug (or 20 of them). */
function digIt(state: GameState): GameState {
  let s = state;
  for (let n = 0; n < 20 && s.plots[0]?.stage !== 'dug'; n++) {
    for (const [from, to] of down) s = digPlot(s, from, to, data);
  }
  return s;
}

/** Her hand's strokes in from round the rim of the first plot's hole. */
function coverIt(state: GameState): GameState {
  return round.reduce((s, [from, to]) => coverPlot(s, from, to, data), state);
}

/** Planted in the first seed plot, start to finish, by her gestures. */
function planted(): GameState {
  return coverIt(sowSeed(digIt(holdShovel(atFirstPlot())), 'green', data));
}

describe('planting in the orchard', () => {
  it("plants the green seed her sticker book's first full row gives", () => {
    const { perRow, pool } = data.stickers;
    const ids = pool.map((sticker) => sticker.id);
    // A row all but full, and her finger on its last sticker.
    let s = newGame(data);
    s = {
      ...s,
      stickers: ids.slice(0, perRow - 1).map((sticker) => ({ sticker, at: [0.5, 0.5], tilt: 0 })),
      school: { ...s.school, stars: perRow },
      book: {
        offer: [],
        chosen: ids[perRow - 1] ?? '',
        moving: null,
        prize: null,
        untiedS: null,
        gift: false,
      },
    };
    s = placeSticker(s, [0.5, 0.5], data);
    expect(s.book?.prize).toEqual({ kind: 'seed', apple: 'green' });
    expect(s.seeds).toEqual({ green: 1 });
    s = closeBook(s);
    // In the orchard, a bare plot welcomes her now she has a seed; dug, sown and covered.
    const at = plotStand(0, data);
    if (!at) throw new Error('No first seed plot');
    expect(plotWelcomes(s, 0)).toBe(true);
    s = atPlot({ ...s, hero: { ...s.hero, at } }, 0);
    expect(s.planting).toBe(true);
    s = coverIt(sowSeed(digIt(holdShovel(s)), 'green', data));
    expect(s.seeds['green']).toBe(0);
    expect(s.plots[0]).toMatchObject({ seed: 'green' });
    expect(s.plots[0]?.stage).not.toBe('bare');
  });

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

  it('plants by her gestures: shovel, dig, seed, cover; then ✓ pulses (time to water it)', () => {
    let s = atFirstPlot();
    expect(s.planting).toBe(true);
    expect(jobDone(s)).toBe(false);
    // Without the shovel in her hand, her finger down the plot digs nothing.
    expect(digIt(s)).toBe(s);
    s = holdShovel(s);
    expect(s.held).toEqual({ kind: 'shovel' });
    // A seed can't go in before the hole's dug.
    expect(sowSeed(s, 'green', data)).toBe(s);
    s = digIt(s);
    expect(s.plots[0]?.stage).toBe('dug');
    // Dug, she puts the shovel down (the basket opens with her seeds).
    expect(s.held).toEqual({ kind: 'hand' });
    // Only a seed she has.
    expect(sowSeed(s, 'golden', data)).toBe(s);
    s = sowSeed(s, 'green', data);
    expect(s.plots[0]?.stage).toBe('sown');
    expect(s.seeds['green']).toBe(0);
    s = coverIt(s);
    expect(s.plots[0]?.stage).toBe('planted');
    expect(jobDone(s)).toBe(true);
    // Leaving keeps how far she got.
    expect(leave(s, data).plots[0]?.stage).toBe('planted');
  });

  it('keeps a half-dug plot as it was when she leaves and comes back', () => {
    const once = (state: GameState): GameState =>
      down.reduce((s, [from, to]) => digPlot(s, from, to, data), state);
    let s = once(holdShovel(atFirstPlot()));
    const plot = s.plots[0];
    expect(plot?.stage).toBe('digging');
    const dug = plot?.stage === 'digging' ? plot.dug : 0;
    s = leave(s, data);
    expect(s.planting).toBe(false);
    expect(s.held).toEqual({ kind: 'hand' });
    expect(s.plots[0]).toEqual({ stage: 'digging', dug });
    s = atPlot(s, 0);
    expect(s.planting).toBe(true);
    const again = once(holdShovel(s)).plots[0];
    expect(again?.stage === 'digging' && again.dug).toBeCloseTo(dug * 2);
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
    const s = leave(sowSeed(digIt(holdShovel(atFirstPlot())), 'green', data), data);
    const loaded = fromSave(toSave(s), data);
    expect('state' in loaded && loaded.state.plots).toEqual(s.plots);
    expect('state' in loaded && loaded.state.seeds).toEqual(s.seeds);
  });

  it('throws away a save with a seed or plot that is not in the data', () => {
    const s = leave(digIt(holdShovel(atFirstPlot())), data);
    const saved = JSON.parse(toSave(s)) as { state: Record<string, unknown> };
    const bad = (state: Record<string, unknown>): string =>
      JSON.stringify({ ...saved, state: { ...saved.state, ...state } });
    expect('problem' in fromSave(bad({ seeds: { purple: 1 } }), data)).toBe(true);
    expect('problem' in fromSave(bad({ plots: [barePlot] }), data)).toBe(true);
    expect(
      'problem' in
        fromSave(bad({ plots: [{ stage: 'sown', seed: 'purple', heaps: [1] }, barePlot] }), data),
    ).toBe(true);
    // Its dirt in heaps the data doesn't have.
    const heaps = [{ stage: 'sown', seed: 'green', heaps: [1, 1, 1] }, barePlot];
    expect('problem' in fromSave(bad({ plots: heaps }), data)).toBe(true);
  });
});
