import type { GameData } from '../data';
import { waterPlot, treeThirsty } from './orchard';
import { Rng } from './rng';
import type { GameState } from './state';

/**
 * The weather (queue: rain and the rainbow; Brandon, Dec 15): now and then it rains on the ranch,
 * and when it clears a rainbow comes out. Plain rules: the view draws the drops, the grey and the
 * rainbow from how far through each it is, and main.ts says Dad's line.
 *
 * It keeps its own clock of play time and its own seeded random numbers, apart from the game's:
 * none of it is saved, so the schedule starts afresh each time the game opens, and the game's own
 * random numbers (and so its replays) are the same with or without it.
 */
export interface Weather {
  /**
   * `dry`: waiting for the next shower (`s`: seconds of play till it's due; at 0 it's waiting for
   * a moment it may start in). `rain`: raining (`s`: seconds into the shower). `rainbow`: the rain's
   * over (`s`: seconds since it stopped: the sky clears, then the rainbow comes and goes).
   */
  phase: 'dry' | 'rain' | 'rainbow';
  s: number;
  /** Its random numbers' state (see `Rng`). */
  rng: number;
}

/** The weather as the game opens: dry, the first shower its usual wait away. */
export function newWeather(data: GameData): Weather {
  return dryAgain(new Rng(data.weather.seed).state, data);
}

/** Dry, with the next shower somewhere in its usual wait away. */
function dryAgain(rngState: number, data: GameData): Weather {
  const rng = new Rng(rngState);
  const s = rng.range(...data.weather.everyS);
  return { phase: 'dry', s, rng: rng.state };
}

/**
 * Whether a shower may start now: never in a new game's first minutes, during the opening, a
 * lesson, a wedding, a first-time guide or a photo (opened big, or being taken). One that's due
 * then waits for the moment to pass.
 */
export function rainMayStart(state: GameState, data: GameData): boolean {
  return (
    state.elapsedS >= data.weather.firstAfterS &&
    state.opening === null &&
    state.lesson === null &&
    state.wedding === null &&
    state.guide === null &&
    (state.home?.photo ?? null) === null
  );
}

/** How long (s) the weather after a shower lasts: the clearing, and the rainbow in, held and out. */
export function rainbowS(data: GameData): number {
  const { clearS, fadeInS, holdS, fadeOutS } = data.weather.rainbow;
  return clearS + fadeInS + holdS + fadeOutS;
}

/**
 * A frame of weather, `dtS` of play on (clamped as the game's is; none while it's paused): the
 * wait runs down, a due shower starts once it may, it rains its time, then the rainbow's.
 */
export function stepWeather(
  weather: Weather,
  state: GameState,
  dtS: number,
  data: GameData,
): Weather {
  if (state.paused) return weather;
  const dt = Math.min(Math.max(dtS, 0), data.timing.maxStepS);
  if (weather.phase === 'dry') {
    const s = Math.max(0, weather.s - dt);
    if (s > 0 || !rainMayStart(state, data)) return s === weather.s ? weather : { ...weather, s };
    return { ...weather, phase: 'rain', s: 0 };
  }
  const s = weather.s + dt;
  if (weather.phase === 'rain') {
    return s >= data.weather.rainS ? { ...weather, phase: 'rainbow', s: 0 } : { ...weather, s };
  }
  return s >= rainbowS(data) ? dryAgain(weather.rng, data) : { ...weather, s };
}

/** A shower starting now, whatever the moment (`?weather=rain`). */
export function rainNow(weather: Weather): Weather {
  return { ...weather, phase: 'rain', s: 0 };
}

/** The rain just over: the sky clearing, the rainbow about to come out (`?weather=rainbow`). */
export function rainbowNow(weather: Weather): Weather {
  return { ...weather, phase: 'rainbow', s: 0 };
}

/** No weather, ever (`?weather=off`, and the tests' default): dry, and never due. */
export function noWeather(weather: Weather): Weather {
  return { ...weather, phase: 'dry', s: Infinity };
}

const smooth = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** How hard it's raining (0 dry, 1 a full shower): it comes in over `easeS` and goes over it. */
export function rainfall(weather: Weather, data: GameData): number {
  if (weather.phase !== 'rain') return 0;
  const { rainS, easeS } = data.weather;
  return smooth(Math.min(weather.s, rainS - weather.s) / easeS);
}

/**
 * How grey the sky is (0 clear, 1 a shower's grey): with the rain, and lifting over the clearing
 * after it.
 */
export function gloom(weather: Weather, data: GameData): number {
  const { rainS, easeS, rainbow } = data.weather;
  if (weather.phase === 'rain') return smooth(weather.s / easeS);
  if (weather.phase === 'rainbow' && rainS > 0)
    return 1 - smooth(weather.s / Math.max(rainbow.clearS, 1e-6));
  return 0;
}

/** How much of the rainbow shows (0 none, 1 all): in after the clearing, held, and out. */
export function rainbowShown(weather: Weather, data: GameData): number {
  if (weather.phase !== 'rainbow') return 0;
  const { clearS, fadeInS, holdS, fadeOutS } = data.weather.rainbow;
  const t = weather.s - clearS;
  if (t <= 0) return 0;
  if (t < fadeInS) return smooth(t / fadeInS);
  return 1 - smooth((t - fadeInS - holdS) / fadeOutS);
}

/** Whether Dad's line about the rainbow is due between two frames' weather: once, as it comes out. */
export function saysRainbow(before: Weather, after: Weather, data: GameData): boolean {
  const at = data.weather.rainbow.clearS + data.weather.rainbow.sayAtS;
  const was = before.phase === 'rainbow' ? before.s : -1;
  return after.phase === 'rainbow' && was < at && after.s >= at;
}

/**
 * How far the camera's eased back to look up at the rainbow (0 not, 1 all the way), `s` seconds
 * after Dad pointed it out: there over `easeS`, held, and back over `easeS`, `liftS` in all.
 */
export function liftShare(s: number, data: GameData): number {
  const { liftS, easeS } = data.weather.rainbow.lift;
  if (s <= 0 || s >= liftS) return 0;
  return smooth(Math.min(s, liftS - s) / easeS);
}

/**
 * Whether she's free to look up at the rainbow (the camera's lift): out walking the ranch or the
 * orchard, with nothing up close, no card up and nothing playing that holds her.
 */
export function freeToLook(state: GameState): boolean {
  return (
    !state.paused &&
    state.caring === null &&
    !state.befriending &&
    !state.watering &&
    !state.hosing &&
    !state.haying &&
    !state.picking &&
    !state.planting &&
    state.opening === null &&
    state.guide === null &&
    state.lesson === null &&
    state.wedding === null &&
    state.intro === null &&
    state.naming === null &&
    state.levelUp === null &&
    state.resting === null &&
    state.grownUp === null &&
    state.book === null &&
    state.stable === null &&
    state.home === null &&
    state.greenhouse === null
  );
}

/**
 * What `dtS` of rain does (nothing unless it's raining): every thirsty tree and planted seed out in
 * the orchard is watered as her hose waters it, its valve `waters.valve` open, and the trough
 * fills, from empty to full in `waters.troughS`. The greenhouse is indoors: its crops stay as dry
 * as they were.
 */
export function rainOn(state: GameState, weather: Weather, dtS: number, data: GameData): GameState {
  if (weather.phase !== 'rain' || state.paused) return state;
  const dt = Math.min(Math.max(dtS, 0), data.timing.maxStepS);
  if (dt <= 0) return state;
  const { valve, troughS } = data.weather.waters;
  const trough = Math.min(1, state.trough + dt / troughS);
  const tree = treeThirsty(state.tree)
    ? { ...state.tree, water: Math.min(1, state.tree.water + data.orchard.fillPerS * valve * dt) }
    : state.tree;
  const plots = state.plots.map((plot) => waterPlot(plot, dt, valve, data));
  const wetter = plots.some((plot, index) => plot !== state.plots[index]);
  if (trough === state.trough && tree === state.tree && !wetter) return state;
  return { ...state, trough, tree, plots: wetter ? plots : state.plots };
}
