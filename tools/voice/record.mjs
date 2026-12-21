// The voice recorder (queue 36): npm run voice:record (or voice:pick, to choose takes). A page on
// this laptop that records each voice's lines, one take a line (`recorder.takes`), and a little server for it (a
// browser page can't write files): it saves each take as a lossless WAV with a JSON sidecar in the
// raw folder (never shipped), and picking a take trims it, evens its loudness and encodes the
// game's mono mp3 into public/voice/, then rewrites the recording list. Offline: nothing leaves
// this laptop. Its plan (who records what, in what order, where takes go) is src/core/recorder.ts;
// its numbers are src/data/recorder.ts.
//
//   npm run voice:record [-- --raw <folder>] [--voice-dir <folder>] [--list <file>] [--port <n>]
//                           [--no-open]
//
// Picking is on the same page (each voice's "Pick takes"); npm run voice:pick opens it too.
//
// Raw takes go to `recorder.raw` from the main checkout's root (../unicorn-ranch-assets/voice-raw,
// beside the repo, wherever it's run from), or --raw. Tests point every folder somewhere else.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { createServer as createVite } from 'vite';

const root = resolve(import.meta.dirname, '..', '..');
const args = process.argv.slice(2);
const option = (name) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? undefined : args[at + 1];
};

const vite = await createVite({
  root,
  configFile: false,
  logLevel: 'warn',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false },
  // (Only the recorder's page: not the game's, whose own plugins aren't loaded here.)
  optimizeDeps: { entries: ['tools/voice/recorder.html'] },
});
const load = (path) => vite.ssrLoadModule(path);
const { loadGameData } = await load('/src/data/index.ts');
const plan = await load('/src/core/recorder.ts');
const { recordingList } = await load('/src/core/recordings.ts');
const data = loadGameData();
const { recorder } = data;

/** The main checkout's root (a worktree's raw takes go beside the main checkout, not inside it). */
function mainRoot() {
  try {
    const common = execFileSync(
      'git',
      ['rev-parse', '--path-format=absolute', '--git-common-dir'],
      {
        cwd: root,
        encoding: 'utf8',
      },
    ).trim();
    return dirname(common);
  } catch {
    return root;
  }
}

const rawDir = resolve(option('raw') ?? join(mainRoot(), recorder.raw));
const voiceDir = resolve(option('voice-dir') ?? join(root, 'public', data.voice.recordings.dir));
const listFile = resolve(option('list') ?? join(root, 'docs', 'voice', 'recording-list.md'));
const port = Number(option('port') ?? recorder.port);
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

/** Every file under a folder (paths inside it, with forward slashes). */
function filesIn(dir) {
  try {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'));
  } catch {
    return [];
  }
}

/** The plan as it stands: each voice's items, how many takes each has, and which have shipped. */
function state() {
  const raw = new Set(filesIn(rawDir));
  const shipped = new Set(filesIn(voiceDir));
  return {
    takes: recorder.takes,
    clip: recorder.clip,
    quietDb: recorder.quietDb,
    floorDb: recorder.floorDb,
    rawDir,
    ffmpeg: hasFfmpeg,
    voices: plan.recorderVoices(data).map((voice) => {
      const items = plan.recorderItems(voice, data);
      return {
        ...voice,
        items,
        counts: plan.takesOf(items, raw, recorder.takes),
        shipped: items.map((item) => shipped.has(item.file)),
      };
    }),
  };
}

/** The item a request names (only a file in the plan: nothing else is ever read or written). */
function itemOf(url) {
  const file = url.searchParams.get('file') ?? '';
  for (const voice of plan.recorderVoices(data)) {
    const item = plan.recorderItems(voice, data).find((i) => i.file === file);
    if (item) return item;
  }
  return null;
}

function takeOf(url) {
  const take = Number(url.searchParams.get('take'));
  return Number.isInteger(take) && take >= 1 && take <= recorder.takes ? take : null;
}

function body(request) {
  return new Promise((done, fail) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => done(Buffer.concat(chunks)));
    request.on('error', fail);
  });
}

function send(response, status, value, type = 'application/json') {
  response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  response.end(type === 'application/json' ? JSON.stringify(value) : value);
}

/**
 * What a take's WAV says of itself (16-bit PCM, as the page saves it; null for anything else): its
 * sample rate, length (s)
 * and loudest sample (dB of full scale, never below the meter's floor).
 */
function wavFacts(sound) {
  if (sound.length < 44 || sound.toString('latin1', 0, 4) !== 'RIFF') return null;
  // Its chunks, in turn: `fmt ` (how it's stored) and `data` (the samples), past any others.
  let format = null;
  let data = null;
  for (let at = 12; at + 8 <= sound.length;) {
    const id = sound.toString('latin1', at, at + 4);
    const size = sound.readUInt32LE(at + 4);
    if (id === 'fmt ') format = at + 8;
    if (id === 'data') data = { at: at + 8, size: Math.min(size, sound.length - at - 8) };
    at += 8 + size + (size % 2);
  }
  if (format === null || data === null || sound.readUInt16LE(format + 14) !== 16) return null;
  const channels = sound.readUInt16LE(format + 2) || 1;
  const sampleRate = sound.readUInt32LE(format + 4);
  const count = Math.floor(data.size / 2);
  let peak = 0;
  for (let i = 0; i < count; i++) {
    peak = Math.max(peak, Math.abs(sound.readInt16LE(data.at + i * 2)));
  }
  return {
    sampleRate,
    lengthS: count / channels / sampleRate,
    peakDb: plan.toDb(peak / 0x8000, recorder.floorDb),
  };
}

/** Runs ffmpeg, its log as text (it says everything on stderr). */
function ffmpeg(params) {
  return new Promise((done, fail) => {
    const run = spawn('ffmpeg', ['-hide_banner', '-nostats', ...params]);
    let log = '';
    run.stderr.on('data', (chunk) => (log += chunk));
    run.on('error', fail);
    run.on('close', (code) => (code === 0 ? done(log) : fail(new Error(log.slice(-600)))));
  });
}

/**
 * A take made the shipped file: silence trimmed from each end (but `keepS`), evened out to the
 * loudness every line shares (two passes: measured, then set), the game's mono mp3.
 */
async function ship(take, out) {
  const { trimDb, keepS, lufs, peakDb, kbps, sampleRate } = recorder.pick;
  const quiet = `start_periods=1:start_threshold=${String(trimDb)}dB:start_silence=${String(keepS)}`;
  const trim = `silenceremove=${quiet},areverse,silenceremove=${quiet},areverse`;
  const target = `I=${String(lufs)}:TP=${String(peakDb)}:LRA=11`;
  const log = await ffmpeg([
    '-i',
    take,
    '-af',
    `${trim},loudnorm=${target}:print_format=json`,
    '-f',
    'null',
    '-',
  ]);
  const json = log.slice(log.lastIndexOf('{'), log.lastIndexOf('}') + 1);
  const m = JSON.parse(json);
  if (!Number.isFinite(Number(m.input_i))) throw new Error('That take is silent');
  const measured = [
    `measured_I=${m.input_i}`,
    `measured_TP=${m.input_tp}`,
    `measured_LRA=${m.input_lra}`,
    `measured_thresh=${m.input_thresh}`,
    `offset=${m.target_offset}`,
    'linear=true',
  ].join(':');
  mkdirSync(dirname(out), { recursive: true });
  await ffmpeg([
    '-y',
    '-i',
    take,
    '-af',
    `${trim},loudnorm=${target}:${measured}`,
    '-ac',
    '1',
    '-ar',
    String(sampleRate),
    '-codec:a',
    'libmp3lame',
    '-b:a',
    `${String(kbps)}k`,
    out,
  ]);
}

/** The recording list rewritten from what's shipped now (as npm run voice:list does). */
async function writeList() {
  const files = new Set(filesIn(voiceDir));
  const markdown = await format(recordingList(data, files), {
    ...(await resolveConfig(listFile)),
    filepath: listFile,
  });
  mkdirSync(dirname(listFile), { recursive: true });
  writeFileSync(listFile, markdown);
}

async function api(request, response, url) {
  if (url.pathname === '/api/state') return send(response, 200, state());
  const item = itemOf(url);
  const take = takeOf(url);
  if (!item || take === null) return send(response, 400, { error: 'No such line or take' });
  const wav = join(rawDir, plan.takeFile(item.file, take, 'wav'));
  const sidecar = join(rawDir, plan.takeFile(item.file, take, 'json'));
  if (url.pathname === '/api/take' && request.method === 'GET') {
    if (!existsSync(wav)) return send(response, 404, { error: 'No such take' });
    return send(response, 200, readFileSync(wav), 'audio/wav');
  }
  if (url.pathname === '/api/take' && request.method === 'POST') {
    // The take's sound, then its sidecar: it counts as saved once both are there.
    const sound = await body(request);
    const facts = wavFacts(sound);
    if (!facts) return send(response, 400, { error: 'That isn’t a WAV' });
    const meta = JSON.parse(url.searchParams.get('meta') ?? '{}');
    mkdirSync(dirname(wav), { recursive: true });
    writeFileSync(wav, sound);
    const saved = {
      file: item.file,
      voice: item.voice,
      speaker: item.speaker,
      say: item.say,
      note: item.note,
      take,
      recordedAt: String(meta.recordedAt ?? new Date().toISOString()),
      ...facts,
      // (Clipping as the page heard it: a level at `recorder.clip` or over.)
      clipped: Boolean(meta.clipped) || facts.peakDb >= plan.toDb(recorder.clip, recorder.floorDb),
      mic: String(meta.mic ?? ''),
    };
    writeFileSync(sidecar, `${JSON.stringify(saved, null, 2)}\n`);
    return send(response, 200, { saved: plan.takeFile(item.file, take, 'wav') });
  }
  if (url.pathname === '/api/pick' && request.method === 'POST') {
    if (!hasFfmpeg) return send(response, 500, { error: 'ffmpeg isn’t installed on this laptop' });
    if (!existsSync(wav)) return send(response, 404, { error: 'No such take' });
    // (`unless-shipped`, from "Use every take as is": never over a line that's in the game already.)
    if (url.searchParams.has('unless-shipped') && existsSync(join(voiceDir, item.file))) {
      return send(response, 200, { skipped: item.file });
    }
    try {
      await ship(wav, join(voiceDir, item.file));
    } catch (error) {
      return send(response, 500, { error: String(error.message ?? error) });
    }
    // Mark which take shipped in the sidecars, and the list.
    for (let n = 1; n <= recorder.takes; n++) {
      const other = join(rawDir, plan.takeFile(item.file, n, 'json'));
      if (!existsSync(other)) continue;
      const meta = JSON.parse(readFileSync(other, 'utf8'));
      writeFileSync(other, `${JSON.stringify({ ...meta, picked: n === take }, null, 2)}\n`);
    }
    await writeList();
    return send(response, 200, { shipped: item.file });
  }
  return send(response, 404, { error: 'Not found' });
}

const page = join(root, 'tools', 'voice', 'recorder.html');
const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://localhost:${String(port)}`);
  if (url.pathname.startsWith('/api/')) {
    api(request, response, url).catch((error) => send(response, 500, { error: String(error) }));
    return;
  }
  if (url.pathname === '/' || url.pathname === '/index.html') {
    vite
      .transformIndexHtml(url.pathname, readFileSync(page, 'utf8'))
      .then((html) => send(response, 200, html, 'text/html'))
      .catch((error) => send(response, 500, { error: String(error) }));
    return;
  }
  vite.middlewares(request, response, () => send(response, 404, { error: 'Not found' }));
});
// Only this laptop can reach it.
server.listen(port, '127.0.0.1', () => {
  // (--port 0: any free port, as the tests ask; this is the one it got.)
  const address = `http://localhost:${String(server.address().port)}/`;
  console.log(`The voice recorder: ${address}`);
  console.log(`Raw takes: ${rawDir}`);
  if (!hasFfmpeg) console.log('ffmpeg isn’t installed: takes record, but picking needs it.');
  if (args.includes('--no-open')) return;
  // (Opens the laptop's browser; with none to open, the address above is the way in.)
  const open = spawn('xdg-open', [address], { stdio: 'ignore', detached: true });
  open.on('error', () => undefined);
  open.unref();
});
