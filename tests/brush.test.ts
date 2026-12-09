import { describe, expect, it } from 'vitest';
import {
  brush,
  brushedFull,
  brushThrows,
  brushZone,
  holdBrush,
  isMessy,
  tuftColour,
} from '../src/core/brush';
import { petSpots } from '../src/core/care';
import { mood, needs, thoughts } from '../src/core/mood';
import { fromSave, toSave } from '../src/core/save';
import {
  chooseNeed,
  jobDone,
  leave,
  newGame,
  startBefriending,
  startCare,
  step,
  wants,
  type GameState,
  type UnicornState,
} from '../src/core/state';
import { holdHand } from '../src/core/treats';
import { asks, newVoice } from '../src/core/voice';
import { comeToFence, join } from '../src/core/wild';
import { GameDataError, loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;
const { messy, perS } = data.brush.tangles;
const zones = data.brush.zones.length;

function run(state: GameState, seconds: number): GameState {
  let s = state;
  for (let t = 0; t < seconds; t += frame) s = step(s, frame, data);
  return s;
}

function unicorn(s: GameState): UnicornState {
  const u = s.unicorns[0];
  if (!u) throw new Error('No unicorn');
  return u;
}

/** A game with the first unicorn changed, wanting nothing else unless the change says so. */
function withUnicorn(change: Partial<UnicornState>, s = newGame(data)): GameState {
  const calm = { thirst: 0, hunger: 0, loneliness: 0, restS: 0 };
  return { ...s, unicorns: s.unicorns.map((u, i) => (i === 0 ? { ...u, ...calm, ...change } : u)) };
}

/** Lara caring for the first unicorn (changed so), the brush in her hand. */
function brushing(change: Partial<UnicornState> = {}): GameState {
  const s = withUnicorn(change);
  const at = petSpots(unicorn(s), data)[0];
  return holdBrush(startCare({ ...s, hero: { ...s.hero, at } }, 0, data));
}

/** Brushes every zone full, a little at a time. */
function brushAll(s: GameState): GameState {
  let after = s;
  for (let zone = 0; zone < zones; zone++) {
    for (let i = 0; i < 20; i++) after = brush(after, zone, data.brush.strokeM / 10, data);
  }
  return after;
}

describe('the need to be brushed', () => {
  it('builds three times slower than hunger and loneliness, at 1/900 a second', () => {
    expect(perS).toBeCloseTo(1 / 900);
    expect(perS * 3).toBeCloseTo(data.hay.hunger.perS);
    expect(perS * 3).toBeCloseTo(data.attention.loneliness.perS);
    const after = run(withUnicorn({ tangles: 0 }), 90);
    expect(unicorn(after).tangles).toBeCloseTo(90 / 900, 2);
  });

  it('asks only at 25% left: about eleven minutes after a full brush', () => {
    expect(messy).toBe(0.75);
    const asksAfterS = messy / perS;
    expect(asksAfterS / 60).toBeGreaterThan(11);
    expect(asksAfterS / 60).toBeLessThan(12);
    const nearly = withUnicorn({ tangles: messy - perS * 2 });
    expect(isMessy(unicorn(nearly), data)).toBe(false);
    expect(isMessy(unicorn(run(nearly, 2.1)), data)).toBe(true);
  });

  it('does not build while she is with it', () => {
    const s = brushing({ tangles: 0.5 });
    expect(unicorn(run(s, 30)).tangles).toBeCloseTo(0.5);
  });

  it('shows in its bubble and on its card (red), and its mood', () => {
    const s = withUnicorn({ tangles: 1 });
    expect(wants(unicorn(s), data)).toEqual(['brush']);
    expect(thoughts(s, 0, data)).toEqual(['brush']);
    expect(mood(s, 0, data)).toBe('messy');
    expect(needs(s, 0, data)).toMatchObject({ shine: 0, messy: true });
    const tidy = withUnicorn({ tangles: 0.2 });
    expect(needs(tidy, 0, data)).toMatchObject({ shine: 0.8, messy: false });
  });

  it('is the least urgent: on a tie, the others come first', () => {
    const s = withUnicorn({ tangles: messy + 0.1, thirst: data.water.thirst.thirsty + 0.1 });
    expect(wants(unicorn(s), data)).toEqual(['water', 'brush']);
  });

  it('never makes it walk anywhere: it wanders as if it wanted nothing', () => {
    const s = withUnicorn({ tangles: 1 });
    expect(chooseNeed(unicorn(s), { water: 1, hay: 1, attention: 1 }, data)).toBeNull();
    const calm = withUnicorn({ tangles: 0 });
    // The same seeded wandering, step for step.
    expect(unicorn(run(s, 20)).at).toEqual(unicorn(run(calm, 20)).at);
  });

  it('hides from its bubble while she brushes it, and shows again with her hand', () => {
    const s = brushing({ tangles: 1 });
    expect(thoughts(s, 0, data)).toEqual([]);
    expect(thoughts(holdHand(s), 0, data)).toEqual(['brush']);
  });

  it('asks to be brushed, in its own voice', () => {
    const s = withUnicorn({ tangles: 1 });
    expect(asks(s, newVoice(), 0, new Set(['first']), data)).toEqual([
      { on: 'messy', by: 'first' },
    ]);
  });
});

describe('the brush', () => {
  it('is in her hand only from the tray up close with her own unicorn, not at the fence', () => {
    const s = withUnicorn({});
    expect(holdBrush(s).held.kind).toBe('hand');
    expect(brushing().held.kind).toBe('brush');
    const atFence = startBefriending(comeToFence(s, data));
    expect(atFence.befriending).toBe(true);
    expect(holdBrush(atFence).held.kind).toBe('hand');
    // Back on the ranch, it's put down.
    expect(leave(brushing(), data).held.kind).toBe('hand');
  });

  it('finds the zone she is brushing: its mane or its coat, along it; nowhere else counts', () => {
    for (const [index, zone] of data.brush.zones.entries()) {
      const middle = (zone.along[0] + zone.along[1]) / 2;
      expect(brushZone(zone.part, middle, data)).toBe(index);
    }
    expect(brushZone('coat', -5, data)).toBeNull();
    expect(brushZone('mane', 5, data)).toBeNull();
  });

  it('fills a zone and smooths a share of its tangles; a full zone takes no more', () => {
    const s = brushing({ tangles: 1 });
    const half = brush(s, 0, data.brush.strokeM / 2, data);
    expect(unicorn(half).brushed[0]).toBeCloseTo(0.5);
    expect(unicorn(half).tangles).toBeCloseTo(1 - 0.5 / zones);
    const full = brush(half, 0, data.brush.strokeM, data);
    expect(unicorn(full).brushed[0]).toBe(1);
    expect(unicorn(full).tangles).toBeCloseTo(1 - 1 / zones);
    // Over and over the same zone: no more.
    expect(brush(full, 0, data.brush.strokeM, data)).toBe(full);
  });

  it('without the brush in her hand, brushing does nothing', () => {
    const s = holdHand(brushing({ tangles: 1 }));
    expect(brush(s, 0, 1, data)).toBe(s);
  });

  it('brushed all over from when it asks (25% left): no tangles left, 3 hearts, and the ✓ pulses', () => {
    const s = brushing({ tangles: messy });
    expect(isMessy(unicorn(s), data)).toBe(true);
    expect(jobDone(s)).toBe(false);
    const done = brushAll(s);
    expect(unicorn(done).tangles).toBe(0);
    expect(unicorn(done).hearts).toBe(unicorn(s).hearts + 3);
    expect(brushedFull(unicorn(done))).toBe(true);
    expect(jobDone(done)).toBe(true);
    // Its card: brushed full.
    expect(needs(done, 0, data).shine).toBe(1);
  });

  it('gives its hearts as the bar fills, a heart a quarter, not all at the end', () => {
    expect(data.brush.heartEvery).toBe(0.25);
    // From empty, each zone brushes away a fifth of it: a heart once two zones (40%) are done.
    let s = brushing({ tangles: 1 });
    const seen: number[] = [];
    for (let zone = 0; zone < zones; zone++) {
      s = brush(s, zone, data.brush.strokeM, data);
      seen.push(unicorn(s).hearts);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4]);
  });

  it('from 90% it gives none', () => {
    const tidy = brushAll(brushing({ tangles: 0.1 }));
    expect(unicorn(tidy).tangles).toBe(0);
    expect(unicorn(tidy).hearts).toBe(0);
    // The ✓ pulses all the same: it's brushed all over.
    expect(jobDone(tidy)).toBe(true);
  });

  it('throws tufts while it is tangled; at full, strokes give sparkles and no hearts', () => {
    const s = brushing({ tangles: messy });
    expect(brushThrows(unicorn(s))).toBe('tufts');
    const full = brushAll(s);
    expect(brushThrows(unicorn(full))).toBe('sparkles');
    // Brushed again on another visit: every zone over, and not one more heart.
    const again = brushAll(holdBrush(startCare(leave(full, data), 0, data)));
    expect(brushedFull(unicorn(again))).toBe(true);
    expect(unicorn(again).hearts).toBe(unicorn(full).hearts);
    expect(brushThrows(unicorn(again))).toBe('sparkles');
  });

  it('throws wisps of hair the colour of the part it brushes, never the colour under it', () => {
    const first = data.herd['first'];
    const midnight = data.herd['midnight'];
    if (!first || !midnight) throw new Error('No first unicorn or Midnight');
    // Its coat: the coat's colour, wherever on it (not its muzzle's, mark's or hooves').
    for (const share of [0, 0.5, 1]) {
      expect(tuftColour('first', 'coat', share, data)).toBe(first.coat);
      expect(tuftColour('midnight', 'coat', share, data)).toBe(midnight.coat);
    }
    expect(tuftColour('first', 'coat', 0, data)).not.toBe(first.muzzle);
    // Its mane: the band there, from its forehead back, as the puffs are coloured.
    expect(first.mane).toHaveLength(6);
    expect(tuftColour('first', 'mane', 0, data)).toBe(first.mane[0]);
    expect(tuftColour('first', 'mane', 3 / 9, data)).toBe(first.mane[2]);
    expect(tuftColour('first', 'mane', 8 / 9, data)).toBe(first.mane[5]);
    expect(tuftColour('first', 'mane', 1, data)).toBe(first.mane[5]);
    // One with two bands: its front half one, its back half the other.
    expect(tuftColour('midnight', 'mane', 0.2, data)).toBe(midnight.mane[0]);
    expect(tuftColour('midnight', 'mane', 0.7, data)).toBe(midnight.mane[1]);
  });

  it('has no hidden floor: any brushing counts toward its next heart', () => {
    expect(rawGameData.brush).not.toHaveProperty('worth');
    expect(rawGameData.brush).not.toHaveProperty('hearts');
    // Two little brushes of 15%, on two visits, add up to a heart (and 5% toward the next).
    const first = brushAll(brushing({ tangles: 0.15 }));
    expect(unicorn(first).hearts).toBe(0);
    const later = withUnicorn({ ...unicorn(first), tangles: 0.15, thirst: 0 }, first);
    const second = brushAll(holdBrush(startCare(leave(later, data), 0, data)));
    expect(unicorn(second).hearts).toBe(1);
    expect(unicorn(second).combed).toBeCloseTo(0.05);
  });

  it('starts its zones over each time she comes up to it', () => {
    const half = brush(brushing({ tangles: 1 }), 0, data.brush.strokeM, data);
    const away = leave(half, data);
    const back = startCare(away, 0, data);
    expect(unicorn(back).brushed).toEqual(data.brush.zones.map(() => 0));
    // What she brushed toward its next heart carries over.
    expect(unicorn(back).combed).toBeCloseTo(unicorn(half).combed);
    expect(unicorn(back).combed).toBeGreaterThan(0);
    // It stays as smooth as she left it.
    expect(unicorn(back).tangles).toBeCloseTo(unicorn(half).tangles);
  });
});

describe('the save', () => {
  it('keeps how tangled it is, not how much she brushed it this visit', () => {
    const s = brush(brushing({ tangles: 0.9 }), 0, data.brush.strokeM, data);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(unicorn(loaded.state).tangles).toBeCloseTo(unicorn(s).tangles);
    expect(unicorn(loaded.state).brushed).toEqual(data.brush.zones.map(() => 0));
    // What she's brushed toward its next heart is in memory only: the save's shape is unchanged.
    expect(unicorn(s).combed).toBeGreaterThan(0);
    expect(unicorn(loaded.state).combed).toBe(0);
    const saved = JSON.parse(toSave(s)) as { state: { unicorns: Record<string, unknown>[] } };
    expect(saved.state.unicorns[0]).not.toHaveProperty('brushed');
    expect(saved.state.unicorns[0]).not.toHaveProperty('combed');
    const first = saved.state.unicorns[0];
    if (first) first['tangles'] = 2;
    expect(fromSave(JSON.stringify(saved), data)).toHaveProperty('problem');
  });

  it('starts a friend who joins a little tangled, as the data says', () => {
    const joined = join(comeToFence(newGame(data), data), data);
    expect(joined.unicorns[1]?.tangles).toBe(data.wild.start.tangles);
    expect(joined.unicorns[1]?.brushed).toEqual(data.brush.zones.map(() => 0));
  });
});

describe('the data', () => {
  it('fails loudly on a zone that runs backwards', () => {
    const bad = {
      ...rawGameData,
      brush: {
        ...rawGameData.brush,
        zones: [{ part: 'coat' as const, along: [1, 0] as [number, number] }],
      },
    };
    expect(() => parseGameData(bad)).toThrow(GameDataError);
    expect(() => parseGameData(bad)).toThrow(/brush\.zones\[0\]\.along/);
  });

  it('fails loudly when brushing it as it asks would give no hearts', () => {
    const bad = { ...rawGameData, brush: { ...rawGameData.brush, heartEvery: 0.9 } };
    expect(() => parseGameData(bad)).toThrow(/brush\.heartEvery/);
  });
});
