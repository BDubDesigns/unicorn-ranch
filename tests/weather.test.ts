import { describe, expect, it } from 'vitest';
import { newGame, pickApple, type GameState } from '../src/core/state';
import {
  freeToLook,
  gloom,
  newWeather,
  noWeather,
  rainbowNow,
  rainbowS,
  rainbowShown,
  rainfall,
  rainMayStart,
  rainNow,
  rainOn,
  saysRainbow,
  stepWeather,
  type Weather,
} from '../src/core/weather';
import { loadGameData } from '../src/data';

const data = loadGameData();
const { weather: rules } = data;

/** A game well past its first minutes, the opening played and every guide taught: free play. */
function playing(): GameState {
  const fresh = newGame(data);
  return { ...fresh, elapsedS: rules.firstAfterS + 1, opening: null, opened: true, guide: null };
}

/** Steps the weather `seconds` of play on, a frame at a time. */
function run(weather: Weather, state: GameState, seconds: number): Weather {
  let now = weather;
  const dt = data.timing.maxStepS;
  for (let t = 0; t < seconds; t += dt) now = stepWeather(now, state, dt, data);
  return now;
}

describe('the schedule', () => {
  it('opens dry, with the first shower 15 to 20 minutes of play away', () => {
    const weather = newWeather(data);
    expect(weather.phase).toBe('dry');
    expect(weather.s).toBeGreaterThanOrEqual(rules.everyS[0]);
    expect(weather.s).toBeLessThanOrEqual(rules.everyS[1]);
  });

  it('is the same every time from the same seed', () => {
    const state = playing();
    const a = run(newWeather(data), state, 3000);
    const b = run(newWeather(data), state, 3000);
    expect(a).toEqual(b);
    expect(newWeather(data)).toEqual(newWeather(data));
  });

  it('rains for its time, then clears into a rainbow, then is dry till the next', () => {
    const state = playing();
    const start = newWeather(data);
    const justBefore = run(start, state, start.s - 1);
    expect(justBefore.phase).toBe('dry');
    const raining = run(justBefore, state, 2);
    expect(raining.phase).toBe('rain');
    expect(run(raining, state, rules.rainS - 3).phase).toBe('rain');
    const cleared = run(raining, state, rules.rainS);
    expect(cleared.phase).toBe('rainbow');
    const after = run(cleared, state, rainbowS(data));
    expect(after.phase).toBe('dry');
    expect(after.s).toBeGreaterThanOrEqual(rules.everyS[0] - 1);
    expect(after.s).toBeLessThanOrEqual(rules.everyS[1]);
  });

  it('counts play time only: paused, nothing moves on', () => {
    const state = playing();
    const weather = newWeather(data);
    expect(run(weather, { ...state, paused: true }, 5000)).toBe(weather);
    expect(run(rainNow(weather), { ...state, paused: true }, 500)).toEqual(rainNow(weather));
  });

  it("a frame's step is clamped as the game's is", () => {
    const state = playing();
    const weather = newWeather(data);
    const hitch = stepWeather(weather, state, 600, data);
    expect(hitch.s).toBeCloseTo(weather.s - data.timing.maxStepS);
  });

  it("never starts in a new game's first ten minutes: a due shower waits", () => {
    const early = { ...playing(), elapsedS: rules.firstAfterS - 100 };
    const due = run(newWeather(data), early, rules.everyS[1] + 10);
    expect(due).toMatchObject({ phase: 'dry', s: 0 });
    expect(stepWeather(due, playing(), 0.016, data).phase).toBe('rain');
  });

  it('never starts during the opening, a lesson, a wedding, a guide or a photo', () => {
    const base = playing();
    const fresh = newGame(data);
    const blocked: Partial<GameState>[] = [
      { opening: fresh.opening ?? ({ step: 'arrive' } as GameState['opening']) },
      { lesson: {} as GameState['lesson'] },
      { wedding: {} as GameState['wedding'] },
      { guide: {} as GameState['guide'] },
      { home: { photo: 0 } as GameState['home'] },
    ];
    const due = { ...newWeather(data), s: 0 };
    for (const moment of blocked) {
      const state = { ...base, ...moment };
      expect(rainMayStart(state, data), Object.keys(moment)[0]).toBe(false);
      expect(run(due, state, 120), Object.keys(moment)[0]).toMatchObject({ phase: 'dry', s: 0 });
    }
    expect(rainMayStart(base, data)).toBe(true);
    // One that starts once it's raining doesn't stop the shower.
    const raining = rainNow(due);
    expect(run(raining, { ...base, lesson: {} as GameState['lesson'] }, 10).phase).toBe('rain');
  });

  it('never rains with the weather off', () => {
    const off = noWeather(newWeather(data));
    expect(run(off, playing(), 5000).phase).toBe('dry');
  });
});

describe('how it looks', () => {
  it('the rain comes in and goes, and the grey lifts as it clears', () => {
    const weather = newWeather(data);
    const rain = rainNow(weather);
    expect(rainfall(weather, data)).toBe(0);
    expect(rainfall(rain, data)).toBe(0);
    expect(rainfall({ ...rain, s: rules.rainS / 2 }, data)).toBe(1);
    expect(rainfall({ ...rain, s: rules.rainS }, data)).toBeCloseTo(0);
    expect(gloom({ ...rain, s: rules.rainS / 2 }, data)).toBe(1);
    const clearing = rainbowNow(weather);
    expect(gloom(clearing, data)).toBe(1);
    expect(gloom({ ...clearing, s: rules.rainbow.clearS }, data)).toBeCloseTo(0);
    expect(gloom(weather, data)).toBe(0);
  });

  it('the rainbow fades in after the clearing, holds, and fades out', () => {
    const { clearS, fadeInS, holdS, fadeOutS } = rules.rainbow;
    const at = (s: number): number => rainbowShown({ ...rainbowNow(newWeather(data)), s }, data);
    expect(at(0)).toBe(0);
    expect(at(clearS)).toBe(0);
    expect(at(clearS + fadeInS / 2)).toBeCloseTo(0.5);
    expect(at(clearS + fadeInS)).toBe(1);
    expect(at(clearS + fadeInS + holdS)).toBe(1);
    expect(at(clearS + fadeInS + holdS + fadeOutS / 2)).toBeCloseTo(0.5);
    expect(at(clearS + fadeInS + holdS + fadeOutS)).toBeCloseTo(0);
    expect(rainbowShown(rainNow(newWeather(data)), data)).toBe(0);
  });

  it("Dad's line is due once, as the rainbow comes out", () => {
    const state = playing();
    let weather = rainbowNow(newWeather(data));
    let said = 0;
    const dt = data.timing.maxStepS;
    for (let t = 0; t < rainbowS(data) + 5; t += dt) {
      const next = stepWeather(weather, state, dt, data);
      if (saysRainbow(weather, next, data)) said++;
      weather = next;
    }
    expect(said).toBe(1);
  });

  it("she's free to look up out on the ranch, not up close or in a lesson", () => {
    const state = playing();
    expect(freeToLook(state)).toBe(true);
    expect(freeToLook({ ...state, caring: 0 })).toBe(false);
    expect(freeToLook({ ...state, picking: true })).toBe(false);
    expect(freeToLook({ ...state, lesson: {} as GameState['lesson'] })).toBe(false);
    expect(freeToLook({ ...state, wedding: {} as GameState['wedding'] })).toBe(false);
    expect(freeToLook({ ...state, paused: true })).toBe(false);
  });
});

describe('what the rain does', () => {
  /** The red tree picked bare (thirsty), and the trough empty. */
  function dryRanch(): GameState {
    let state: GameState = { ...playing(), picking: true, trough: 0 };
    for (let i = 0; i < 20; i++) state = pickApple(state, data);
    return { ...state, picking: false, tree: { ...state.tree, apples: 0, water: 0 } };
  }
  const rainFor = (state: GameState, seconds: number, weather: Weather): GameState => {
    let now = state;
    const dt = data.timing.maxStepS;
    for (let t = 0; t < seconds; t += dt) now = rainOn(now, weather, dt, data);
    return now;
  };

  it('waters a thirsty tree, as her hose does, and it stops there', () => {
    const rain = rainNow(newWeather(data));
    const wet = rainFor(dryRanch(), rules.rainS, rain);
    expect(wet.tree.water).toBe(1);
    const half = rainFor(dryRanch(), 2, rain);
    expect(half.tree.water).toBeCloseTo(data.orchard.fillPerS * rules.waters.valve * 2, 1);
  });

  it('leaves a tree with apples on it alone', () => {
    const state = { ...playing(), tree: { water: 0, grownS: 0, apples: 3, harvests: 1 } };
    expect(rainFor(state, 30, rainNow(newWeather(data))).tree).toBe(state.tree);
  });

  it('waters a planted seed and a thirsty grown tree in the other plots', () => {
    const state: GameState = {
      ...dryRanch(),
      plots: [
        { stage: 'planted', seed: 'green', water: 0, grownS: 0 },
        { stage: 'tree', seed: 'gold', tree: { water: 0, grownS: 0, apples: 0, harvests: 1 } },
        { stage: 'bare' },
      ].slice(0, dryRanch().plots.length) as GameState['plots'],
    };
    const wet = rainFor(state, rules.rainS, rainNow(newWeather(data)));
    for (const plot of wet.plots) {
      if (plot.stage === 'planted') expect(plot.water).toBe(1);
      if (plot.stage === 'tree') expect(plot.tree.water).toBe(1);
      if (plot.stage === 'bare') expect(plot).toEqual({ stage: 'bare' });
    }
  });

  it('fills the trough slowly to full over a shower', () => {
    const rain = rainNow(newWeather(data));
    const state = dryRanch();
    const early = rainFor(state, rules.waters.troughS / 4, rain);
    expect(early.trough).toBeGreaterThan(0.2);
    expect(early.trough).toBeLessThan(0.3);
    expect(rainFor(state, rules.rainS, rain).trough).toBe(1);
    expect(rules.waters.troughS).toBeLessThanOrEqual(rules.rainS);
  });

  it('does nothing when it is not raining, or paused, and leaves the greenhouse dry', () => {
    const state = dryRanch();
    expect(rainFor(state, 30, newWeather(data))).toBe(state);
    expect(rainFor(state, 30, rainbowNow(newWeather(data)))).toBe(state);
    expect(rainFor({ ...state, paused: true }, 30, rainNow(newWeather(data))).trough).toBe(0);
    expect(rainFor(state, 30, rainNow(newWeather(data))).beds).toBe(state.beds);
  });
});
