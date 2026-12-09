// Writes the recording list, docs/voice/recording-list.md, from the voice lines in src/data and the
// recordings in public/voice: npm run voice:list. (tests/recordings.test.ts fails while it's out of
// date.) Vite loads the TypeScript, so the list is made by the game's own code.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { runnerImport } from 'vite';

const root = join(import.meta.dirname, '..', '..');
const load = async (path) => (await runnerImport(join(root, path))).module;
const { loadGameData } = await load('src/data/index.ts');
const { recordingList } = await load('src/core/recordings.ts');
const { filesIn } = await load('vite.config.ts');

const data = loadGameData();
const files = new Set(filesIn(join(root, 'public', data.voice.recordings.dir)));
const out = join(root, 'docs', 'voice', 'recording-list.md');
const markdown = await format(recordingList(data, files), {
  ...(await resolveConfig(out)),
  filepath: out,
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, markdown);
console.log(`Wrote ${out} (${String(data.voice.lines.length)} lines)`);
