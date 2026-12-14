import { describe, expect, it } from 'vitest';
import { brush, brushThrows, holdBrush, isMessy, isSmooth, tuftColour } from '../src/core/brush';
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
  stroke,
  wants,
  type GameState,
  type UnicornState,
} from '../src/core/state';
import { Rng } from '../src/core/rng';
import { holdHand } from '../src/core/treats';
import { asks, newVoice } from '../src/core/voice';
import { comeToFence, join } from '../src/core/wild';
import { GameDataError, loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;
const { messy, perS } = data.brush.tangles;
const { pet } = data.care;
// How much of its bar a second of brushing smooths: petting's timer (from when it asks, smooth in
// `fill` beats of `everyS`).
const smoothPerS = messy / (pet.fill * pet.everyS);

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

/** Brushes it a frame at a time (anywhere on it counts) for 10 s: till it's smooth. */
function brushAll(s: GameState): GameState {
  let after = s;
  for (let i = 0; i < 600; i++) after = brush(after, frame, data);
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
    const atFence = startBefriending(comeToFence(s, 'midnight', data));
    expect(atFence.befriending).toBe(true);
    expect(holdBrush(atFence).held.kind).toBe('hand');
    // Back on the ranch, it's put down.
    expect(leave(brushing(), data).held.kind).toBe('hand');
  });

  it('smooths its bar wherever she brushes: brushing one spot over and over fills it', () => {
    expect(rawGameData.brush).not.toHaveProperty('zones');
    const s = brushing({ tangles: 1 });
    // A second smooths a quarter of the bar.
    const some = brush(s, 0.25 / smoothPerS, data);
    expect(unicorn(some).tangles).toBeCloseTo(0.75);
    // The same spot again and again (the side of its body, say): all the way to smooth.
    const done = brushAll(some);
    expect(unicorn(done).tangles).toBe(0);
    expect(isSmooth(unicorn(done))).toBe(true);
    // Smooth, more brushing changes nothing.
    expect(brush(done, 1, data)).toBe(done);
  });

  it('keeps petting’s timer: from when it asks, smooth just as petting fills it with love', () => {
    // Brandon, Dec 13: "It should use whatever petting uses, that's a good timer".
    expect(messy / smoothPerS).toBeCloseTo(pet.fill * pet.everyS);
    // A frame at a time, brushing it and petting a lonely one: done on the same frame, a heart a beat.
    let brushed = brushing({ tangles: messy });
    let petted = holdHand(brushing({ loneliness: 1 }));
    const atBeats: number[] = [];
    const from = unicorn(brushed).hearts;
    let frames = 0;
    while (!isSmooth(unicorn(brushed)) && frames < 1000) {
      brushed = brush(brushed, frame, data);
      petted = stroke(petted, frame, data);
      frames++;
      if (unicorn(brushed).hearts - from > atBeats.length) atBeats.push(frames);
    }
    expect(unicorn(petted).loneliness).toBe(0);
    expect(unicorn(brushed).hearts).toBe(unicorn(petted).hearts);
    expect(frames * frame).toBeCloseTo(pet.fill * pet.everyS, 1);
    expect(atBeats.map((f) => Math.round(f * frame * 10) / 10)).toEqual([1, 2, 3]);
  });

  it('can’t be brushed faster by a jittery or jumpy stroke: only the time counts', () => {
    // Brandon, Dec 13: "it only lets you brush for half a second and then it sparkles". However her
    // hand moves (racing, or jumping between its coat and mane), what's handed to the rules is the
    // time she brushed. Frames of every length, a slow phone's and a 120 Hz one's, mixed up: the same
    // time brushes the same, and nothing short of petting's time brushes it smooth.
    const rng = new Rng(7);
    const fullS = pet.fill * pet.everyS;
    let s = brushing({ tangles: messy });
    let t = 0;
    while (t < fullS - 0.35) {
      const dtS = Math.min(1 / 120 + rng.next() * 0.3, fullS - 0.35 - t);
      s = brush(s, dtS, data);
      t += dtS;
    }
    expect(isSmooth(unicorn(s))).toBe(false);
    expect(unicorn(s).tangles).toBeCloseTo(messy - t * smoothPerS);
    expect(unicorn(s).hearts).toBe(unicorn(brushing()).hearts + 2);
    // The rest of the time, in one long frame: smooth, the third heart.
    s = brush(s, 0.35, data);
    expect(isSmooth(unicorn(s))).toBe(true);
    expect(unicorn(s).hearts).toBe(unicorn(brushing()).hearts + 3);
  });

  it('without the brush in her hand, brushing does nothing', () => {
    const s = holdHand(brushing({ tangles: 1 }));
    expect(brush(s, 1, data)).toBe(s);
  });

  it('brushed from when it asks (25% left) to full: no tangles left, 3 hearts, and the ✓ pulses', () => {
    const s = brushing({ tangles: messy });
    expect(isMessy(unicorn(s), data)).toBe(true);
    expect(jobDone(s)).toBe(false);
    const done = brushAll(s);
    expect(unicorn(done).tangles).toBe(0);
    expect(unicorn(done).hearts).toBe(unicorn(s).hearts + 3);
    expect(jobDone(done)).toBe(true);
    // Its card: brushed full.
    expect(needs(done, 0, data).shine).toBe(1);
  });

  it('pulses the ✓ for a smooth unicorn only with the brush in her hand (not to pet it)', () => {
    const smooth = brushing({ tangles: 0 });
    expect(jobDone(smooth)).toBe(true);
    expect(jobDone(holdHand(smooth))).toBe(false);
  });

  it('gives its hearts as the bar fills, a heart a quarter, not all at the end', () => {
    // A heart a beat of brushing, as petting's, and a beat brushes a quarter of the bar.
    expect(smoothPerS * pet.everyS).toBe(0.25);
    // From empty, a fifth of the bar at a time: a heart once 40% is done.
    let s = brushing({ tangles: 1 });
    const seen: number[] = [];
    for (let i = 0; i < 5; i++) {
      s = brush(s, 0.2 / smoothPerS, data);
      seen.push(unicorn(s).hearts);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4]);
    expect(unicorn(s).tangles).toBe(0);
  });

  it('from 90% it gives none', () => {
    const tidy = brushAll(brushing({ tangles: 0.1 }));
    expect(unicorn(tidy).tangles).toBe(0);
    expect(unicorn(tidy).hearts).toBe(0);
    // The ✓ pulses all the same: it's brushed smooth.
    expect(jobDone(tidy)).toBe(true);
  });

  it('throws tufts while it is tangled; at full, strokes give sparkles and no hearts', () => {
    const s = brushing({ tangles: messy });
    expect(brushThrows(unicorn(s))).toBe('tufts');
    const full = brushAll(s);
    expect(brushThrows(unicorn(full))).toBe('sparkles');
    // Brushed again on another visit: not one more heart.
    const again = brushAll(holdBrush(startCare(leave(full, data), 0, data)));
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
    expect(unicorn(second).brushS).toBeCloseTo(0.05 / smoothPerS);
  });

  it('carries what she brushed toward its next heart from visit to visit', () => {
    const some = brush(brushing({ tangles: 1 }), 0.4, data);
    const back = startCare(leave(some, data), 0, data);
    expect(unicorn(back).brushS).toBeCloseTo(0.4);
    // It stays as smooth as she left it.
    expect(unicorn(back).tangles).toBeCloseTo(unicorn(some).tangles);
  });
});

describe('the save', () => {
  it('keeps how tangled it is, not what she brushed toward its next heart', () => {
    const s = brush(brushing({ tangles: 0.9 }), 0.4, data);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(unicorn(loaded.state).tangles).toBeCloseTo(unicorn(s).tangles);
    // What she's brushed toward its next heart is in memory only: the save's shape is unchanged.
    expect(unicorn(s).brushS).toBeGreaterThan(0);
    expect(unicorn(loaded.state).brushS).toBe(0);
    const saved = JSON.parse(toSave(s)) as { state: { unicorns: Record<string, unknown>[] } };
    expect(saved.state.unicorns[0]).not.toHaveProperty('brushS');
    const first = saved.state.unicorns[0];
    if (first) first['tangles'] = 2;
    expect(fromSave(JSON.stringify(saved), data)).toHaveProperty('problem');
  });

  it('starts a friend who joins a little tangled, as the data says', () => {
    const joined = join(comeToFence(newGame(data), 'midnight', data), data);
    expect(joined.unicorns[1]?.tangles).toBe(data.wild.start.tangles);
  });
});

describe('the data', () => {
  it('fails loudly on a unicorn that never wants brushing (nothing to brush when it asks)', () => {
    const tangles = { ...rawGameData.brush.tangles, messy: 0 };
    const bad = { ...rawGameData, brush: { ...rawGameData.brush, tangles } };
    expect(() => parseGameData(bad)).toThrow(GameDataError);
    expect(() => parseGameData(bad)).toThrow(/brush\.tangles\.messy/);
  });

  it('keeps no distance numbers: brushing is timed by petting’s', () => {
    for (const gone of ['fullM', 'jumpM', 'heartEvery']) {
      expect(rawGameData.brush).not.toHaveProperty(gone);
    }
  });
});
