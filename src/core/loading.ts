// The title's loading bar (queue 30, Brandon, Dec 11: "id love a real loading bar"): it fills from
// what has actually loaded, never a timer. The load is a few parts, each a share of the bar
// (title.loading.shares): the game's code arriving, the models' bytes, building the ranch,
// warming up its shaders, and the song's first chunk. A part is done (1), not yet (0), or, for
// bytes, how far through. The bar only ever rises.

/** The parts of the load, each its share of the bar (they add up to 1). */
export const loadParts = ['code', 'models', 'build', 'compile', 'song'] as const;
export type LoadPart = (typeof loadParts)[number];

export type Shares = Readonly<Record<LoadPart, number>>;

/** How far through each part is (0 to 1). */
export type Progress = Readonly<Record<LoadPart, number>>;

export const nothingLoaded: Progress = { code: 0, models: 0, build: 0, compile: 0, song: 0 };

/** One file's bytes so far, and how many it has (0: not known yet). */
export interface FileBytes {
  loaded: number;
  total: number;
  done: boolean;
}

/**
 * How far through a set of files is, by bytes (0 to 1). A file's size is what its download says,
 * or else what the build measured (`expected`, by its path); a file with neither counts as nothing
 * until it's done. Files the build expects that haven't started yet count too, so the bar can't
 * fill on the first file alone.
 */
export function bytesProgress(
  files: ReadonlyMap<string, FileBytes>,
  expected: Readonly<Record<string, number>>,
): number {
  let total = 0;
  let loaded = 0;
  for (const [path, size] of Object.entries(expected)) {
    if (files.has(path)) continue;
    total += size;
  }
  let unknown = 0;
  let unknownDone = 0;
  for (const [path, file] of files) {
    const size = file.total > 0 ? file.total : (expected[path] ?? 0);
    if (size <= 0) {
      unknown++;
      if (file.done) unknownDone++;
      continue;
    }
    total += size;
    loaded += file.done ? size : Math.min(size, file.loaded);
  }
  if (total <= 0) return unknown > 0 ? unknownDone / unknown : 0;
  const share = loaded / total;
  // Files of no known size: each holds back the end till it's done.
  return unknown > unknownDone ? Math.min(share, 0.99) : share;
}

/** The whole bar (0 to 1): each part's progress times its share. */
export function barOf(progress: Progress, shares: Shares): number {
  let sum = 0;
  for (const part of loadParts) sum += Math.min(1, Math.max(0, progress[part])) * shares[part];
  return Math.min(1, Math.max(0, sum));
}

/** Whether every part is done. */
export function loaded(progress: Progress): boolean {
  return loadParts.every((part) => progress[part] >= 1);
}

/**
 * The bar as drawn: it eases up toward what's loaded (over about `easeS`), never past it, and
 * never back down. Full only once everything is.
 */
export function shownBar(shown: number, real: number, dtS: number, easeS: number): number {
  if (real <= shown) return shown;
  const follow = easeS <= 0 ? 1 : 1 - Math.exp(-dtS / easeS);
  const next = shown + (real - shown) * follow;
  // Close enough is there (an ease never quite arrives).
  return real - next < 0.002 ? real : next;
}
