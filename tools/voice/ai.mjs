// The AI voices (Brandon, Dec 22: "let's just use kokoro for every voice"): npm run voice:ai says
// every line in the recording plan with Kokoro, each recorder voice in its own Kokoro voice
// (`recorder.ai` in src/data/recorder.ts), then ships each take through the recorder's own pick
// step (trimmed, evened to the same loudness, the game's mp3) into public/voice/, over whatever is
// there, and rewrites the recording list. Offline: nothing leaves this laptop.
//
//   npm run voice:ai [-- --redo <voice id>[,<voice id>...]]
//
// Takes already said are kept, so a second run only ships; --redo deletes a voice's takes first
// (after changing its Kokoro voice, speed or pitch). Its takes go to `recorder.ai.raw` (beside the
// repo, apart from the family's recorded takes). Needs Kokoro's folder, `recorder.ai.dir`: a
// Python virtualenv (venv/, with kokoro-onnx and soundfile installed) and the model's two files
// (from github.com/thewh1teagle/kokoro-onnx's model-files-v1.0 release), and ffmpeg.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { runnerImport } from 'vite';

const root = resolve(import.meta.dirname, '..', '..');
const args = process.argv.slice(2);
const option = (name) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? undefined : args[at + 1];
};
const load = async (path) => (await runnerImport(join(root, path))).module;
const { loadGameData } = await load('src/data/index.ts');
const plan = await load('src/core/recorder.ts');
const data = loadGameData();
const { ai } = data.recorder;

/** The main checkout's root (a worktree's folders beside the repo are beside the main checkout). */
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

const kokoroDir = resolve(mainRoot(), ai.dir);
const rawDir = resolve(mainRoot(), ai.raw);
const python = join(kokoroDir, 'venv', 'bin', 'python');
for (const needed of [python, join(kokoroDir, ai.model), join(kokoroDir, ai.voices)]) {
  if (!existsSync(needed))
    throw new Error(`Kokoro isn't set up: no ${needed} (see this file's top)`);
}

/** The words as said aloud: notes in brackets are for whoever records the line, not the voice. */
const spoken = (words) =>
  words
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const voices = plan.recorderVoices(data);
const lines = voices.flatMap((voice) =>
  plan.recorderItems(voice, data).map((item) => ({
    file: item.file,
    say: spoken(item.say),
    note: item.note,
    speaker: item.speaker,
    recorderVoice: voice.id,
    phonemes: ai.phonemes[item.file] ?? null,
    ...ai.cast[voice.id],
  })),
);

// --redo: those voices' takes are said again.
const redo = new Set((option('redo') ?? '').split(',').filter(Boolean));
for (const line of lines) {
  if (!redo.has(line.recorderVoice)) continue;
  for (const ext of ['wav', 'json'])
    rmSync(join(rawDir, plan.takeFile(line.file, 1, ext)), { force: true });
}

const run = (command, params, options = {}) =>
  new Promise((done, fail) => {
    const child = spawn(command, params, { stdio: 'inherit', ...options });
    child.on('error', fail);
    child.on('close', (code) =>
      code === 0 ? done() : fail(new Error(`${command} exited ${String(code)}`)),
    );
  });

// 1. Say every line (lines with a take already are skipped).
const scratch = mkdtempSync(join(tmpdir(), 'voice-ai-'));
const job = join(scratch, 'job.json');
writeFileSync(
  job,
  JSON.stringify({
    model: join(kokoroDir, ai.model),
    voices: join(kokoroDir, ai.voices),
    raw: rawDir,
    lines,
  }),
);
await run(python, ['-I', join(root, 'tools', 'voice', 'kokoro.py'), job]);
rmSync(scratch, { recursive: true, force: true });

// 2. Ship every take through the recorder's pick step (its server, on its own port).
const server = spawn(
  process.execPath,
  [
    join(root, 'tools', 'voice', 'record.mjs'),
    '--raw',
    rawDir,
    '--port',
    String(ai.port),
    '--no-open',
  ],
  { stdio: ['ignore', 'pipe', 'inherit'] },
);
await new Promise((done, fail) => {
  server.stdout.on('data', (chunk) => {
    if (String(chunk).includes('The voice recorder:')) done();
  });
  server.on('close', () => fail(new Error('The recorder stopped before it started')));
});
let shipped = 0;
const failed = [];
try {
  for (const line of lines) {
    const url = new URL(`http://127.0.0.1:${String(ai.port)}/api/pick`);
    url.searchParams.set('file', line.file);
    url.searchParams.set('take', '1');
    const response = await fetch(url, { method: 'POST' });
    if (response.ok) shipped++;
    else failed.push(`${line.file}: ${(await response.json()).error}`);
  }
} finally {
  server.kill();
}
console.log(`Shipped ${String(shipped)} of ${String(lines.length)} lines into public/voice/`);
if (failed.length) {
  console.error(failed.join('\n'));
  process.exitCode = 1;
}
