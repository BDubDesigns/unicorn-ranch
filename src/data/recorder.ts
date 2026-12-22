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
  // The AI voices (Brandon, Dec 22, the day she gets the game: "let's just use kokoro for every
  // voice"; the family recordings didn't happen in time). npm run voice:ai says every line with
  // Kokoro (Apache 2.0, offline, on this laptop) into its own raw folder (never the family's takes)
  // and ships each through the recorder's pick step, so it's trimmed and evened like a recording.
  // Kokoro's model and voice files and its Python live in `dir`, beside the repo (downloaded files,
  // never committed). Each recorder voice is one of Kokoro's voices at a `speed`; `pitch` raises it
  // (speed and pitch together, as a tape would; `speed` is the final pace). The unicorns are raised
  // a touch so they sound younger than Dad and the owl. A first pick, to swap by ear.
  ai: {
    dir: '../unicorn-ranch-assets/kokoro',
    raw: '../unicorn-ranch-assets/voice-ai',
    model: 'kokoro-v1.0.onnx',
    voices: 'voices-v1.0.bin',
    port: 5181,
    cast: {
      narrator: { voice: 'am_michael', speed: 0.95, pitch: 1 },
      owl: { voice: 'bm_george', speed: 0.92, pitch: 1 },
      unicorn: { voice: 'af_heart', speed: 1, pitch: 1.08 },
      midnight: { voice: 'af_nicole', speed: 0.95, pitch: 1.05 },
      cottonCandy: { voice: 'af_bella', speed: 1.02, pitch: 1.12 },
      honeydrop: { voice: 'bf_emma', speed: 0.97, pitch: 1.08 },
      sunnysnap: { voice: 'af_sarah', speed: 1.05, pitch: 1.1 },
      berrybelle: { voice: 'bf_alice', speed: 1, pitch: 1.12 },
    },
    // The letters, said by name from phonemes (IPA). Their sounds didn't work in Kokoro's owl
    // ("mmm" came out "M M M", and held sounds and stops came out wrong in his accent), so Brandon,
    // Dec 22: "Just say the letter". Spelled out, a lone letter can read as a word ("a"), so it's
    // phonemes; the R is said with its R, for an American 5-year-old.
    phonemes: {
      'sounds/owl-a.mp3': 'ˈeɪ',
      'sounds/owl-b.mp3': 'bˈiː',
      'sounds/owl-c.mp3': 'sˈiː',
      'sounds/owl-d.mp3': 'dˈiː',
      'sounds/owl-e.mp3': 'ˈiː',
      'sounds/owl-f.mp3': 'ˈɛf',
      'sounds/owl-g.mp3': 'ʤˈiː',
      'sounds/owl-h.mp3': 'ˈeɪʧ',
      'sounds/owl-i.mp3': 'ˈaɪ',
      'sounds/owl-l.mp3': 'ˈɛl',
      'sounds/owl-m.mp3': 'ˈɛm',
      'sounds/owl-n.mp3': 'ˈɛn',
      'sounds/owl-o.mp3': 'ˈəʊ',
      'sounds/owl-p.mp3': 'pˈiː',
      'sounds/owl-r.mp3': 'ˈɑːɹ',
      'sounds/owl-s.mp3': 'ˈɛs',
      'sounds/owl-t.mp3': 'tˈiː',
      'sounds/owl-u.mp3': 'jˈuː',
      'sounds/owl-w.mp3': 'dˈʌbəljuː',
      'sounds/owl-x.mp3': 'ˈɛks',
    },
    // Lines that are a real horse's sound, not a voice saying it (Brandon, Dec 22: "a person saying
    // neigh heehee sounds weird ... add actual horse neighs there instead"): a line's id to a cut,
    // `startS` to `endS`, of one of craigsmith's CC0 horse recordings (`from`, beside the repo with
    // the asset packs; see their MANIFEST.md), each unicorn's at its own whinny pitch
    // (`sounds.whinny.pitch`). The level-up is the ranch's own whinny (tools/audio/sounds.sh's cut);
    // a pet's heart a short, mild one (Brandon picked it by ear from five, Dec 22).
    sampled: {
      'level-up': {
        from: 'craigsmith-horse-whinnies/G38-15-perfect-horse-whinny-hq.mp3',
        startS: 10.62,
        endS: 12.45,
      },
      'pet-heart': {
        from: 'craigsmith-horse-whinnies/G38-07-horse-whinnies-hq.mp3',
        startS: 12.2,
        endS: 13.3,
      },
    },
  },
} satisfies GameDataInput['recorder'];
