// The title's logo bounces to the song's beat by itself (queue 30, Brandon, Dec 11: no
// hand-timing, it should "auto work" for any future song). Each frame the view hands in the song's
// spectrum (an AnalyserNode's bins, as plain numbers: no Web Audio here) and this finds onsets: the
// energy in one band jumping well above its own recent average. A jump kicks the logo's scale by how
// hard it hit, and a spring brings it back. Every number is data (src/data/title.ts).

/** A band of the spectrum, in Hz: [lowest, highest]. */
export type Band = readonly [number, number];

/** How one band's onsets are found (title.beat.kick, title.beat.sparkle). */
export interface OnsetTuning {
  /** The band listened to (Hz). */
  band: Band;
  /** How long the band's own average remembers (s): longer, steadier; shorter, quicker to adapt. */
  averageS: number;
  /** An onset is the band's energy at least this many times its average... */
  sensitivity: number;
  /** ...and at least this much above it (energy is 0 to 1), so near-silence never counts. */
  minRise: number;
  /** The least time between two onsets (s): one drum hit is one onset. */
  gapS: number;
  /** How many times its average a hit has to be to count as full strength (1). */
  fullRatio: number;
}

/** What the detector remembers between frames. */
export interface Onsets {
  /** The band's recent average energy (0 to 1), or null before the first frame. */
  average: number | null;
  /** Time since the last onset (s). */
  sinceS: number;
}

export const quiet: Onsets = { average: null, sinceS: Infinity };

/** The bins (from 0 Hz up, each `sampleRate / (2 * bins.length)` wide) that cover a band. */
export function binsOf(band: Band, binCount: number, sampleRate: number): [number, number] {
  const width = sampleRate / 2 / binCount;
  const low = Math.min(binCount - 1, Math.max(0, Math.floor(band[0] / width)));
  const high = Math.min(binCount - 1, Math.max(low, Math.ceil(band[1] / width)));
  return [low, high];
}

/**
 * The energy in a band, 0 to 1: the mean of its bins, each 0 to `full` (an AnalyserNode's byte
 * bins are 0 to 255, already on a decibel scale).
 */
export function bandEnergy(
  bins: ArrayLike<number>,
  band: Band,
  sampleRate: number,
  full = 255,
): number {
  if (bins.length === 0) return 0;
  const [low, high] = binsOf(band, bins.length, sampleRate);
  let sum = 0;
  for (let i = low; i <= high; i++) sum += bins[i] ?? 0;
  return Math.min(1, Math.max(0, sum / (high - low + 1) / full));
}

/**
 * One frame of onset detection: the band's `energy` (0 to 1) after `dtS`. `hit` is 0 for no
 * onset, otherwise how hard it hit (above 0, up to 1: 1 at `fullRatio` times the average or more).
 * The average follows the energy with a time constant of `averageS`, so it doesn't matter how fast
 * the frames come.
 */
export function detect(
  onsets: Onsets,
  energy: number,
  dtS: number,
  tuning: OnsetTuning,
): { onsets: Onsets; hit: number } {
  const sinceS = onsets.sinceS + dtS;
  if (onsets.average === null) return { onsets: { average: energy, sinceS }, hit: 0 };
  const average = onsets.average;
  const ratio = energy / Math.max(average, 1e-6);
  const onset =
    sinceS >= tuning.gapS && ratio >= tuning.sensitivity && energy - average >= tuning.minRise;
  const follow = 1 - Math.exp(-dtS / tuning.averageS);
  const next = average + (energy - average) * follow;
  if (!onset) return { onsets: { average: next, sinceS }, hit: 0 };
  const span = Math.max(tuning.fullRatio - tuning.sensitivity, 1e-6);
  // At least a little, however close to the line: it did count.
  const hit = Math.min(1, Math.max(0.05, (ratio - tuning.sensitivity) / span));
  return { onsets: { average: next, sinceS: 0 }, hit };
}

/** How the logo springs (title.beat.spring). */
export interface SpringTuning {
  /** A hit's kick to the logo's scale (a share of its size): `least` for a faint one, `most` full. */
  least: number;
  most: number;
  /** The most it's ever kicked out at once (a share of its size), however the hits pile up. */
  cap: number;
  /** How hard it's pulled back (per s²) and how much that's damped (per s). */
  stiffness: number;
  damping: number;
}

/** The logo's spring: how far out it is (a share of its size: scale 1 + at) and how fast it moves. */
export interface Spring {
  at: number;
  speed: number;
}

export const still: Spring = { at: 0, speed: 0 };

/** Kicks the spring out by a hit's strength (0 to 1; 0 does nothing). */
export function kick(spring: Spring, hit: number, tuning: SpringTuning): Spring {
  if (hit <= 0) return spring;
  const size = tuning.least + (tuning.most - tuning.least) * Math.min(1, hit);
  return { at: Math.min(tuning.cap, Math.max(spring.at, 0) + size), speed: 0 };
}

/**
 * Moves the spring on by `dtS` (in small steps, so a long frame can't make it fly off), back toward
 * rest.
 */
export function settle(spring: Spring, dtS: number, tuning: SpringTuning): Spring {
  let { at, speed } = spring;
  const steps = Math.max(1, Math.ceil(dtS / (1 / 240)));
  const h = dtS / steps;
  for (let i = 0; i < steps; i++) {
    speed += (-tuning.stiffness * at - tuning.damping * speed) * h;
    at += speed * h;
  }
  if (Math.abs(at) < 1e-5 && Math.abs(speed) < 1e-4) return still;
  return { at, speed };
}
