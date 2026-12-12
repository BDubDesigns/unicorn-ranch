import { describe, expect, it } from 'vitest';
import {
  barOf,
  bytesProgress,
  loaded,
  nothingLoaded,
  shownBar,
  type FileBytes,
  type Progress,
} from '../src/core/loading';
import { tourAt, tourLengthS, type TourStop } from '../src/core/tour';
import { loadGameData } from '../src/data';

const data = loadGameData();
const { shares, easeS } = data.title.loading;

describe('the bar from what has loaded', () => {
  it('is empty with nothing loaded and full with everything', () => {
    expect(barOf(nothingLoaded, shares)).toBe(0);
    const all: Progress = { code: 1, models: 1, build: 1, compile: 1, song: 1 };
    expect(barOf(all, shares)).toBeCloseTo(1);
    expect(loaded(all)).toBe(true);
  });

  it('gives each part its share', () => {
    expect(barOf({ ...nothingLoaded, code: 1 }, shares)).toBeCloseTo(shares.code);
    expect(barOf({ ...nothingLoaded, code: 1, models: 0.5 }, shares)).toBeCloseTo(
      shares.code + shares.models / 2,
    );
  });

  it("isn't loaded till every part is, however close", () => {
    expect(loaded({ code: 1, models: 1, build: 1, compile: 1, song: 0.99 })).toBe(false);
  });
});

describe('the models by their bytes', () => {
  const file = (loaded: number, total: number, done = false): FileBytes => ({
    loaded,
    total,
    done,
  });

  it('counts bytes, not files', () => {
    const files = new Map([
      ['big.glb', file(500, 1000)],
      ['small.glb', file(0, 100)],
    ]);
    expect(bytesProgress(files, {})).toBeCloseTo(500 / 1100);
  });

  it("counts a file the build expects before it's started", () => {
    const files = new Map([['small.glb', file(100, 100, true)]]);
    expect(bytesProgress(files, { 'small.glb': 100, 'big.glb': 900 })).toBeCloseTo(0.1);
  });

  it("uses the build's size when the download doesn't say", () => {
    const files = new Map([['big.glb', file(450, 0)]]);
    expect(bytesProgress(files, { 'big.glb': 900 })).toBeCloseTo(0.5);
  });

  it("holds back the end for a file of no known size till it's done", () => {
    const going = new Map([
      ['a.glb', file(100, 100, true)],
      ['mystery.glb', file(50, 0)],
    ]);
    expect(bytesProgress(going, {})).toBeLessThan(1);
    const done = new Map([
      ['a.glb', file(100, 100, true)],
      ['mystery.glb', file(50, 0, true)],
    ]);
    expect(bytesProgress(done, {})).toBe(1);
  });

  it('is nothing before anything starts', () => {
    expect(bytesProgress(new Map(), {})).toBe(0);
    expect(bytesProgress(new Map(), { 'a.glb': 10 })).toBe(0);
  });
});

describe('the bar as drawn', () => {
  it('eases up toward what has loaded, never past it', () => {
    let shown = 0;
    for (let i = 0; i < 5; i++) {
      const next = shownBar(shown, 0.5, 1 / 60, easeS);
      expect(next).toBeGreaterThan(shown);
      expect(next).toBeLessThanOrEqual(0.5);
      shown = next;
    }
  });

  it('only ever rises', () => {
    expect(shownBar(0.6, 0.4, 1 / 60, easeS)).toBe(0.6);
  });

  it('gets there', () => {
    let shown = 0;
    for (let i = 0; i < 300; i++) shown = shownBar(shown, 1, 1 / 60, easeS);
    expect(shown).toBe(1);
  });
});

describe('the tour behind the logo', () => {
  const { stops, fadeS } = data.title.tour;
  const length = tourLengthS(stops);

  it('starts at its first stop, clear (the world fades in on its own)', () => {
    const at = tourAt(stops, fadeS, 0);
    expect(at.index).toBe(0);
    expect(at.fade).toBe(0);
    expect(at.shot.eye).toEqual(stops[0]?.from.eye);
  });

  it('visits every stop in turn, and loops', () => {
    let start = 0;
    for (const [index, stop] of stops.entries()) {
      expect(tourAt(stops, fadeS, start + stop.holdS / 2).index).toBe(index);
      start += stop.holdS;
    }
    expect(tourAt(stops, fadeS, length + 0.01).index).toBe(0);
  });

  it('ends each stop where it says, and fades out going to another place', () => {
    const first = stops[0];
    if (!first) throw new Error('No stops');
    const end = tourAt(stops, fadeS, first.holdS - 1e-6);
    for (const [i, v] of first.to.eye.entries()) expect(end.shot.eye[i]).toBeCloseTo(v, 3);
    expect(end.fade).toBeCloseTo(1, 3);
    expect(tourAt(stops, fadeS, first.holdS / 2).fade).toBe(0);
  });

  it('fades back in at the start of the next', () => {
    const first = stops[0];
    if (!first || stops.length < 2) return;
    expect(tourAt(stops, fadeS, first.holdS + 1e-6).fade).toBeCloseTo(1, 3);
    expect(tourAt(stops, fadeS, first.holdS + fadeS).fade).toBe(0);
  });

  it("doesn't fade between two moves that join up", () => {
    const a: TourStop = {
      id: 'a',
      place: 'ranch',
      holdS: 2,
      from: { eye: [0, 5, 5], look: [0, 0, 0] },
      to: { eye: [5, 5, 5], look: [1, 0, 0] },
    };
    const b: TourStop = { ...a, id: 'b', from: a.to, to: { eye: [9, 5, 5], look: [2, 0, 0] } };
    const c: TourStop = { ...a, id: 'c', place: 'stable' };
    expect(tourAt([a, b, c], 0.5, 1.99).fade).toBe(0);
    expect(tourAt([a, b, c], 0.5, 2.01).fade).toBe(0);
    expect(tourAt([a, b, c], 0.5, 3.99).fade).toBeGreaterThan(0.9);
  });
});
