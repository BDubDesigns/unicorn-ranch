import { describe, expect, it } from 'vitest';
import {
  bandEnergy,
  binsOf,
  detect,
  kick,
  quiet,
  settle,
  still,
  type OnsetTuning,
  type Spring,
} from '../src/core/beat';
import { Rng } from '../src/core/rng';
import { loadGameData } from '../src/data';

const data = loadGameData();
const { beat } = data.title;
const sampleRate = 44100;
const binCount = beat.fftSize / 2;

/**
 * A synthetic track as an AnalyserNode's byte bins would show it, one frame every `dtS`: a steady
 * bed of sound everywhere (with a little noise), a kick drum in the kick band at each of `kicks`
 * (s, with how loud: 0 to 1) dying away over about 60 ms, and a hi-hat up in the sparkle band at
 * each of `hats`.
 */
function track(
  lengthS: number,
  dtS: number,
  kicks: readonly (readonly [number, number])[],
  hats: readonly number[] = [],
  seed = 7,
): Uint8Array[] {
  const rng = new Rng(seed);
  const [kickLow, kickHigh] = binsOf(beat.kick.band, binCount, sampleRate);
  const [hatLow, hatHigh] = binsOf(beat.sparkle.band, binCount, sampleRate);
  const frames: Uint8Array[] = [];
  for (let t = 0; t < lengthS; t += dtS) {
    const bins = new Uint8Array(binCount);
    let thump = 0;
    for (const [at, loud] of kicks) if (t >= at) thump += loud * Math.exp(-(t - at) / 0.06);
    let tick = 0;
    for (const at of hats) if (t >= at) tick += Math.exp(-(t - at) / 0.03);
    for (let i = 0; i < binCount; i++) {
      let level = 140 + (rng.next() - 0.5) * 16;
      if (i >= kickLow && i <= kickHigh) level += 80 * thump;
      if (i >= hatLow && i <= hatHigh) level += 70 * tick;
      bins[i] = Math.max(0, Math.min(255, Math.round(level)));
    }
    frames.push(bins);
  }
  return frames;
}

/** Runs the detector over a track's frames: each onset's time (s) and strength. */
function onsetsIn(
  frames: readonly Uint8Array[],
  dtS: number,
  tuning: OnsetTuning,
): { atS: number; hit: number }[] {
  let onsets = quiet;
  const found: { atS: number; hit: number }[] = [];
  frames.forEach((bins, i) => {
    const step = detect(onsets, bandEnergy(bins, tuning.band, sampleRate), dtS, tuning);
    onsets = step.onsets;
    if (step.hit > 0) found.push({ atS: i * dtS, hit: step.hit });
  });
  return found;
}

/** A beat every `everyS` from `fromS` for `lengthS`, every one `loud`. */
function beats(fromS: number, everyS: number, lengthS: number, loud = 1): [number, number][] {
  const out: [number, number][] = [];
  for (let t = fromS; t < lengthS; t += everyS) out.push([t, loud]);
  return out;
}

describe('the band a beat is listened for in', () => {
  it('finds the bins that cover it', () => {
    // 1024 points at 44.1 kHz: 512 bins, each about 43 Hz wide.
    expect(binsOf([150, 400], 512, 44100)).toEqual([3, 10]);
    expect(binsOf([0, 100000], 512, 44100)).toEqual([0, 511]);
  });

  it("measures a band's energy from 0 to 1", () => {
    expect(bandEnergy(new Uint8Array(512).fill(255), [150, 400], sampleRate)).toBe(1);
    expect(bandEnergy(new Uint8Array(512), [150, 400], sampleRate)).toBe(0);
    expect(bandEnergy([], [150, 400], sampleRate)).toBe(0);
  });
});

describe('finding the kicks in a track (the data’s tuning)', () => {
  const dtS = 1 / 60;
  // 120 BPM, a kick every half second.
  const kicks = beats(0.5, 0.5, 8);

  it('finds every kick, each on its frame', () => {
    const found = onsetsIn(track(8, dtS, kicks), dtS, beat.kick);
    expect(found.length).toBe(kicks.length);
    for (const [i, [at]] of kicks.entries()) {
      expect(Math.abs((found[i]?.atS ?? Infinity) - at)).toBeLessThanOrEqual(dtS * 1.01);
    }
  });

  it('finds the same kicks however fast the frames come', () => {
    for (const step of [1 / 30, 1 / 90, 1 / 120]) {
      expect(onsetsIn(track(8, step, kicks), step, beat.kick).length).toBe(kicks.length);
    }
  });

  it('hears nothing in a steady sound, or in hi-hats alone', () => {
    expect(onsetsIn(track(6, dtS, []), dtS, beat.kick)).toEqual([]);
    const hats = beats(0.25, 0.5, 6).map(([at]) => at);
    expect(onsetsIn(track(6, dtS, [], hats), dtS, beat.kick)).toEqual([]);
  });

  it('kicks harder for a louder hit', () => {
    const mixed: [number, number][] = beats(0.5, 0.5, 8).map(([at], i) => [at, i % 2 ? 1 : 0.6]);
    const found = onsetsIn(track(8, dtS, mixed), dtS, beat.kick);
    expect(found.length).toBe(mixed.length);
    const soft = found.filter((_, i) => i % 2 === 0).map((f) => f.hit);
    const loud = found.filter((_, i) => i % 2 === 1).map((f) => f.hit);
    expect(Math.max(...soft)).toBeLessThan(Math.min(...loud));
  });

  it('counts one drum hit once, however long it rings', () => {
    const found = onsetsIn(track(3, dtS, [[1, 1]]), dtS, beat.kick);
    expect(found.length).toBe(1);
  });

  it('keeps up when the song gets louder', () => {
    // Quiet kicks for four seconds, then twice as loud: every one is still found.
    const rising: [number, number][] = beats(0.5, 0.5, 8).map(([at]) => [at, at < 4 ? 0.5 : 1]);
    expect(onsetsIn(track(8, dtS, rising), dtS, beat.kick).length).toBe(rising.length);
  });
});

describe('the sparkles (the same analyser, a higher band)', () => {
  it('twinkle on the hi-hats, not the kicks', () => {
    const dtS = 1 / 60;
    const hats = beats(0.25, 0.5, 6).map(([at]) => at);
    const found = onsetsIn(track(6, dtS, beats(0.5, 0.5, 6), hats), dtS, beat.sparkle);
    expect(found.length).toBe(hats.length);
  });
});

describe("the logo's spring", () => {
  const tuning = beat.spring;

  /** The spring's furthest out, and whether it's back at rest, over `seconds` after a hit. */
  function ride(start: Spring, seconds: number, dtS = 1 / 60): { most: number; rest: boolean } {
    let spring = start;
    let most = spring.at;
    for (let t = 0; t < seconds; t += dtS) {
      spring = settle(spring, dtS, tuning);
      most = Math.max(most, spring.at);
    }
    return { most, rest: Math.abs(spring.at) < 0.002 };
  }

  it('jumps out by how hard the hit was, then comes back to rest', () => {
    const soft = kick(still, 0.05, tuning);
    const hard = kick(still, 1, tuning);
    expect(soft.at).toBeGreaterThanOrEqual(tuning.least);
    expect(hard.at).toBeCloseTo(tuning.most);
    expect(soft.at).toBeLessThan(hard.at);
    expect(ride(hard, 1).rest).toBe(true);
  });

  it('never goes past its cap, however the hits pile up', () => {
    let spring = still;
    for (let i = 0; i < 10; i++) spring = kick(settle(spring, 1 / 60, tuning), 1, tuning);
    expect(spring.at).toBeLessThanOrEqual(tuning.cap);
    expect(ride(spring, 1).most).toBeLessThanOrEqual(tuning.cap);
  });

  it('settles the same in one long frame as in many short ones', () => {
    const hard = kick(still, 1, tuning);
    const long = settle(hard, 0.1, tuning);
    let short = hard;
    for (let i = 0; i < 10; i++) short = settle(short, 0.01, tuning);
    expect(long.at).toBeCloseTo(short.at, 3);
  });

  it('does nothing for no hit', () => {
    expect(kick(still, 0, tuning)).toBe(still);
  });
});
