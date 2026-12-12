import { z } from 'zod';

// The playtest log (qc-kit's logs, perf and debug-menu): what the phone keeps, how it's sent to
// /api/logs (functions/api/logs.ts, which reads `logs.upload` itself) and kept in the LOGS KV
// namespace, the secret way into the grown-ups' menu, the frame-rate samples, and the ?perf tour
// for a budget phone nobody's holding (Samsung's Remote Test Lab, Galaxy A15). Brandon, Dec 11:
// the menu stays on her own link too, behind a corner pattern a five-year-old won't hit.
// Its own schema here (not in schema.ts) so the Pages Function needn't load the game's.

const corner = z.enum(['top-left', 'top-right', 'bottom-left', 'bottom-right']);
const positive = z.number().positive();
const count = z.number().int().positive();

/** The screens the frame rate is logged by: `core/events.ts`'s `screenOf`. */
export const screens = [
  'ranch',
  'orchard',
  'map',
  'care',
  'water',
  'hose',
  'hay',
  'tree',
  'plant',
  'intro',
  'stable',
  'mirror',
  'school',
  'home',
  'homeMirror',
  'wedding',
  // Inside the greenhouse (queue 34).
  'greenhouse',
  // The title screen and its tour behind the logo (queue 30).
  'title',
] as const;
export type Screen = (typeof screens)[number];

export const logsSchema = z.object({
  /** The phone's IndexedDB database for the log, and how many events it keeps (oldest go). */
  dbName: z.string().min(1),
  keepEvents: count,
  /** "Save logs to a file" names it `<filePrefix>-<time>.json.txt`. */
  filePrefix: z.string().min(1),
  /** qc-kit's UploadRules: the endpoint's cap (bytes), days kept, the code's length, the key's branch. */
  upload: z.object({
    maxBytes: count,
    keepDays: count,
    codeLength: z.number().int().min(4),
    branchChars: count,
  }),
  /** The secret corner taps that open the menu (checked with qc-kit's gestureProblems). */
  gesture: z.object({
    pattern: z.array(corner).min(3),
    windowMs: positive,
    cornerPx: positive,
  }),
  /** qc-kit's RecorderRules: a frame-rate sample per screen at most every sampleS. */
  recorder: z.object({
    sampleS: positive,
    minS: positive,
    slowMs: positive,
    pauseMs: positive,
  }),
  /** A walk that's made no headway this long (s) before it ends counts as stalled (`walk.stall`). */
  stallS: positive,
  /**
   * ?perf: a tour of the game's screens, each for `seconds`, once per pass at each pass's pixel
   * ratio cap (null: the game's own, `scene.maxPixelRatio`), then a summary card. With ?quick
   * (tests), every step lasts `quick` of its time.
   */
  perf: z.object({
    steps: z.array(z.object({ id: z.enum(screens), seconds: positive })).min(1),
    passes: z.array(z.object({ id: z.string().min(1), pixelRatioCap: positive.nullable() })).min(1),
    quick: positive.max(1),
  }),
});

export type LogsData = z.output<typeof logsSchema>;

export const logs = {
  dbName: 'unicorn-ranch-logs',
  // About 300 bytes each: 50,000 is a few weeks of play, sent as the latest 2 MB.
  keepEvents: 50_000,
  filePrefix: 'unicorn-ranch-log',
  // Warchest's numbers: a few days of play is well under 1 MB; KV takes values up to 25 MB.
  upload: { maxBytes: 2 * 1024 * 1024, keepDays: 90, codeLength: 4, branchChars: 40 },
  // Top-left twice, top-right twice, top-left, within 4 s. One corner mashed never opens it.
  gesture: {
    pattern: ['top-left', 'top-left', 'top-right', 'top-right', 'top-left'],
    windowMs: 4000,
    cornerPx: 56,
  },
  // 33 ms: under 30 fps, a hitch you can see. A frame over a second is the page in the background.
  recorder: { sampleS: 30, minS: 1, slowMs: 33, pauseMs: 1000 },
  stallS: 2,
  // About 3 minutes: 15 s a screen, twice (Brandon's phone first at the game's own cap of 2, then
  // at 1.5, to see what a lower cap buys on a Galaxy A15). Guesses, to tune from the first run.
  perf: {
    steps: [
      { id: 'ranch', seconds: 15 },
      { id: 'orchard', seconds: 15 },
      { id: 'home', seconds: 15 },
      { id: 'stable', seconds: 15 },
      { id: 'greenhouse', seconds: 15 },
      { id: 'school', seconds: 15 },
      { id: 'wedding', seconds: 15 },
    ],
    passes: [
      { id: 'full', pixelRatioCap: null },
      { id: 'capped', pixelRatioCap: 1.5 },
    ],
    quick: 0.1,
  },
} satisfies z.input<typeof logsSchema>;
