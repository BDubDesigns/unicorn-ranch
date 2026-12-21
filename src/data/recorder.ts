import type { GameDataInput } from './schema';

// The voice recorder (queue 36; Brandon, Dec 13: "a script that makes it easy to record a line and
// save it with proper meta data ... starts at the top with the first unrecorded line, and then it
// asks for two takes so we can pick the best ones later"): `npm run voice:record`, a page on the
// laptop that records each voice's lines, `takes` takes a line, then a pick step that ships them.
// A tool, never part of the game; its numbers live here like the game's.
export const recorder = {
  // The page and its little server, on this port (offline: it needs no network).
  port: 5180,
  // Raw takes, lossless WAV with a JSON sidecar each, kept out of the repo (they never ship): this
  // folder, from the main checkout's root (beside it, with the asset packs), mirroring
  // public/voice's paths.
  raw: '../unicorn-ranch-assets/voice-raw',
  // One take a line (Brandon, Dec 20, the night of the big recording: "just do the one line each and
  // play it back and rerecord it if needed"): with ~400 lines, two takes doubled the mic time and
  // left an hour of listening to pick between them. Play it back, redo it at once if it's off, then
  // "Use every take as is" ships the lot. (Raise it and the page asks for more, with a pick again.)
  takes: 1,
  // Who records what: the game's speakers, but a unicorn's lines are said by her first unicorn
  // unless they're a wild one's (a line that `likes` the treat it comes for), so each wild unicorn
  // is a voice of its own. Character names only (the family's names stay in Notion).
  firstUnicorn: 'Her first unicorn',
  // The take's level: a sample at `clip` or over (of full scale) is clipping (a red warning, redo
  // it), and a take whose loudest is under `quietDb` is too quiet (evening it out would raise the
  // room's hiss with it: lean in); the meter runs from `floorDb` up.
  clip: 0.98,
  quietDb: -24,
  floorDb: -60,
  // Picking a take: silence under `trimDb` is cut from each end, keeping `keepS` of it; then it's
  // evened out to `lufs` loudness (peaks no higher than `peakDb`, so every line sounds as loud as
  // the next) and encoded as the game's mono mp3 at `kbps`, `sampleRate`.
  pick: { trimDb: -45, keepS: 0.1, lufs: -16, peakDb: -1.5, kbps: 64, sampleRate: 44100 },
} satisfies GameDataInput['recorder'];
