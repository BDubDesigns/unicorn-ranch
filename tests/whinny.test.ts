import { describe, expect, it } from 'vitest';
import { newGame, pause, type GameState } from '../src/core/state';
import { newFoal } from '../src/core/wedding';
import {
  newWhinnies,
  stepWhinnies,
  whinnyPitch,
  type Whinnies,
  type Whinny,
} from '../src/core/whinny';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

// The unicorn whinnies (queue 45): when she comes up to one, and now and then while one's on the
// screen; never naggy (each rested `againS`, none within `apartS` of another), never over anyone
// talking, never while a moment's staged; each at its own pitch.

const data = loadGameData();
const config = data.sounds.whinny;
const frame = 1 / 60;

/** A new game with her first unicorn on the screen (or not), quiet (or someone talking). */
function game(onScreen = true, quiet = true): GameState {
  const state = newGame(data);
  const looks = onScreen ? state.unicorns.map((u) => u.look) : [];
  return { ...state, sees: { ...state.sees, looks, quiet } };
}

/** Her `metres` from her first unicorn (straight out along x). */
function away(state: GameState, metres: number): GameState {
  const at = state.unicorns[0]?.at ?? [0, 0];
  return { ...state, hero: { ...state.hero, at: [at[0] + metres, at[1]] } };
}

/** Runs `seconds` of frames, collecting every whinny (with when it came). */
function run(
  whinnies: Whinnies,
  state: GameState,
  seconds: number,
): { whinnies: Whinnies; heard: (Whinny & { atS: number })[] } {
  const heard: (Whinny & { atS: number })[] = [];
  let w = whinnies;
  const frames = Math.round(seconds / frame);
  for (let i = 0; i < frames; i++) {
    const out = stepWhinnies(w, state, frame, data);
    w = out.whinnies;
    if (out.whinny) heard.push({ ...out.whinny, atS: w.clockS });
  }
  return { whinnies: w, heard };
}

describe('whinnying as she comes up', () => {
  it('whinnies once as she comes up to one on the screen, at its own pitch', () => {
    const far = away(game(), config.farM + 2);
    const near = away(game(), config.nearM - 0.5);
    let w = run(newWhinnies(data), far, 1).whinnies;
    expect(w.near).toEqual([]);
    const up = run(w, near, 5);
    expect(up.heard).toHaveLength(1);
    expect(up.heard[0]).toMatchObject({ look: near.unicorns[0]?.look, why: 'near' });
    expect(up.heard[0]?.pitch).toBe(config.pitch[data.unicorn.start]);
    // Standing there, no more.
    w = up.whinnies;
    expect(run(w, near, 10).heard).toHaveLength(0);
  });

  it("doesn't whinny again if she steps back and comes up again before `againS`", () => {
    const far = away(game(), config.farM + 2);
    const near = away(game(), config.nearM - 0.5);
    let w = run(run(newWhinnies(data), far, 1).whinnies, near, 1).whinnies;
    expect(w.sinceS).toBeLessThan(1);
    w = run(w, far, 1).whinnies;
    expect(run(w, near, 1).heard).toHaveLength(0);
  });

  it('whinnies again when she comes up again once it has rested `againS`', () => {
    const far = away(game(), config.farM + 2);
    const near = away(game(), config.nearM - 0.5);
    let w = run(run(newWhinnies(data), far, 1).whinnies, near, 1).whinnies;
    // (Off the screen meanwhile, so no now-and-then one comes.)
    w = run(w, { ...far, sees: { ...far.sees, looks: [] } }, config.againS + 1).whinnies;
    expect(run(w, near, 1).heard.map((h) => h.why)).toEqual(['near']);
  });

  it('stays near between `nearM` and `farM` (no flicker at the edge)', () => {
    const between = away(game(), (config.nearM + config.farM) / 2);
    const near = away(game(), config.nearM - 0.5);
    let w = run(newWhinnies(data), near, 1).whinnies;
    expect(w.near).toHaveLength(1);
    w = run(w, between, 1).whinnies;
    expect(w.near).toHaveLength(1);
    w = run(w, away(game(), config.farM + 0.5), frame).whinnies;
    expect(w.near).toHaveLength(0);
  });

  it("doesn't whinny for one off the screen", () => {
    const far = away(game(false), config.farM + 2);
    const near = away(game(false), config.nearM - 0.5);
    const w = run(newWhinnies(data), far, 1).whinnies;
    expect(run(w, near, 5).heard).toHaveLength(0);
  });

  it('waits for quiet (up to `waitS`) rather than whinnying over anyone talking', () => {
    const far = away(game(), config.farM + 2);
    const talking = away(game(true, false), config.nearM - 0.5);
    const quiet = away(game(), config.nearM - 0.5);
    const w = run(newWhinnies(data), far, 1).whinnies;
    const during = run(w, talking, config.waitS / 2);
    expect(during.heard).toHaveLength(0);
    expect(run(during.whinnies, quiet, frame * 2).heard.map((h) => h.why)).toEqual(['near']);
    // Talking on past `waitS`: it lets it go.
    const long = run(w, talking, config.waitS + 0.5);
    expect(run(long.whinnies, quiet, 1).heard).toHaveLength(0);
  });

  it('never whinnies while a moment is staged, or paused', () => {
    const far = away(game(), config.farM + 2);
    const near = away(game(), config.nearM - 0.5);
    const w = run(newWhinnies(data), far, 1).whinnies;
    const staged: GameState[] = [
      pause(near),
      { ...near, levelUp: { index: 0, level: 2, s: 0 } as GameState['levelUp'] },
      { ...near, opening: { step: 'look' } as GameState['opening'] },
    ];
    for (const state of staged) expect(run(w, state, config.everyS.max + 5).heard).toHaveLength(0);
  });
});

describe('whinnying now and then', () => {
  it('comes `everyS` apart while one is on the screen and it is quiet', () => {
    // Far off (never "coming up"), on the screen, for a long while.
    const far = away(game(), config.farM + 5);
    const { heard } = run(newWhinnies(data), far, config.everyS.max * 6);
    expect(heard.length).toBeGreaterThanOrEqual(6);
    expect(heard.every((h) => h.why === 'now')).toBe(true);
    expect(heard[0]?.atS).toBeGreaterThanOrEqual(config.everyS.min);
    expect(heard[0]?.atS).toBeLessThanOrEqual(config.everyS.max + frame);
    for (const [i, h] of heard.entries()) {
      const before = heard[i - 1];
      if (!before) continue;
      const gap = h.atS - before.atS;
      expect(gap).toBeGreaterThanOrEqual(config.everyS.min - frame);
      expect(gap).toBeLessThanOrEqual(config.everyS.max + frame);
    }
  });

  it("doesn't count while none is on the screen, or while someone talks", () => {
    const offScreen = away(game(false), config.farM + 5);
    const talking = away(game(true, false), config.farM + 5);
    const start = newWhinnies(data);
    for (const state of [offScreen, talking]) {
      const { heard, whinnies } = run(start, state, config.everyS.max * 3);
      expect(heard).toHaveLength(0);
      expect(whinnies.untilS).toBe(start.untilS);
    }
  });

  it('never two within `apartS`: coming up just after a now-and-then one waits', () => {
    const far = away(game(), config.farM + 5);
    const near = away(game(), config.nearM - 0.5);
    // Run up to just after the first now-and-then whinny.
    let w = newWhinnies(data);
    let heardAt = -1;
    while (heardAt < 0) {
      const out = stepWhinnies(w, far, frame, data);
      w = out.whinnies;
      if (out.whinny) heardAt = w.clockS;
    }
    // (Rested: as if its last was long ago, so only `apartS` holds it.)
    w = { ...w, lastS: {} };
    const up = run(w, near, config.apartS + 1);
    expect(up.heard).toHaveLength(0);
  });

  it('plays the same way every time (seeded)', () => {
    const far = away(game(), config.farM + 5);
    const one = run(newWhinnies(data), far, 400).heard.map((h) => h.atS);
    const two = run(newWhinnies(data), far, 400).heard.map((h) => h.atS);
    expect(one).toEqual(two);
  });
});

describe('each its own pitch', () => {
  it('gives every unicorn in the herd its own pitch', () => {
    const state = newGame(data);
    const pitches = Object.keys(data.herd).map((look) => whinnyPitch(state, look, data));
    expect(new Set(pitches).size).toBe(pitches.length);
  });

  it("gives a foal its parents' middle pitch, higher while it's little", () => {
    const state = newGame(data);
    const looks = data.herd['midnight'];
    if (!looks) throw new Error('no Midnight');
    const parents: [string, string] = ['midnight', 'cottonCandy'];
    const foal = newFoal('foal-1', looks, parents, 10, data);
    const grown = newFoal('foal-2', looks, parents, 10, data, true);
    const withFoals = { ...state, foals: [foal, grown] };
    const middle = ((config.pitch['midnight'] ?? 0) + (config.pitch['cottonCandy'] ?? 0)) / 2;
    expect(whinnyPitch(withFoals, 'foal-1', data)).toBeCloseTo(middle * config.foal);
    expect(whinnyPitch(withFoals, 'foal-2', data)).toBeCloseTo(middle);
  });
});

describe('its data', () => {
  const whinny = (change: object): unknown => ({
    ...rawGameData,
    sounds: { ...rawGameData.sounds, whinny: { ...rawGameData.sounds.whinny, ...change } },
  });
  const { pitch } = rawGameData.sounds.whinny;

  it('fails loudly on a unicorn with no pitch, two the same, or one not in the herd', () => {
    const noMidnight = Object.fromEntries(
      Object.entries(pitch).filter(([who]) => who !== 'midnight'),
    );
    expect(() => parseGameData(whinny({ pitch: noMidnight }))).toThrow(
      /No whinny pitch for midnight/,
    );
    expect(() => parseGameData(whinny({ pitch: { ...pitch, midnight: pitch.first } }))).toThrow(
      /midnight whinnies at first's pitch/,
    );
    expect(() => parseGameData(whinny({ pitch: { ...pitch, snowball: 1.3 } }))).toThrow(
      /No snowball in the herd/,
    );
  });

  it('fails loudly on `farM` inside `nearM`, or a sound there isn’t', () => {
    expect(() => parseGameData(whinny({ farM: 1 }))).toThrow(/farM/);
    expect(() => parseGameData(whinny({ sample: 'moo' }))).toThrow(/No sound "moo"/);
  });
});
