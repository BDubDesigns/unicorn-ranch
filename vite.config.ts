import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { voice } from './src/data/voice.ts';

/** Where the voice's recordings are (public/<dir>, from the data). */
const voiceDir = join(import.meta.dirname, 'public', voice.recordings.dir);

/** Every file under a folder (none if it isn't there), as paths inside it with `/`. */
export function filesIn(dir: string): string[] {
  let entries;
  try {
    entries = readdirSync(dir, { recursive: true, withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
}

/**
 * The list of voice recordings shipped with the game, made as it builds (and as the dev server
 * runs, kept up to date as files come and go): `import files from 'virtual:voice-files'`. So the
 * game knows which lines have a file without asking for any that don't (a missing file never
 * errors or waits).
 */
function voiceFiles(): Plugin {
  const id = 'virtual:voice-files';
  const resolved = `\0${id}`;
  return {
    name: 'voice-files',
    resolveId: (source) => (source === id ? resolved : null),
    load: (source) =>
      source === resolved ? `export default ${JSON.stringify(filesIn(voiceDir))};` : null,
    configureServer(server) {
      const changed = (file: string): void => {
        if (!file.startsWith(voiceDir)) return;
        const module = server.moduleGraph.getModuleById(resolved);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', changed);
      server.watcher.on('unlink', changed);
    },
  };
}

/**
 * Every file the game ships under public/ (but the voice's recordings) and its size in bytes, made
 * as it builds: `import bytes from 'virtual:public-bytes'`. The title's loading bar (queue 30)
 * counts the models' real bytes, even when a download doesn't say how big it is.
 */
function publicBytes(): Plugin {
  const id = 'virtual:public-bytes';
  const resolved = `\0${id}`;
  const publicDir = join(import.meta.dirname, 'public');
  return {
    name: 'public-bytes',
    resolveId: (source) => (source === id ? resolved : null),
    load: (source) => {
      if (source !== resolved) return null;
      const sizes: Record<string, number> = {};
      for (const file of filesIn(publicDir)) {
        if (file.startsWith(`${voice.recordings.dir}/`)) continue;
        sizes[file] = statSync(join(publicDir, file)).size;
      }
      return `export default ${JSON.stringify(sizes)};`;
    },
  };
}

/** A git answer, or undefined where there's no git (or no repo). */
function git(...args: string[]): string | undefined {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
}

/**
 * The build the playtest log names (`session.start`, and every log sent): its branch and commit.
 * Cloudflare Pages says them as it builds; elsewhere git does.
 */
const branch = process.env['CF_PAGES_BRANCH'] ?? git('rev-parse', '--abbrev-ref', 'HEAD') ?? '';
const commit = process.env['CF_PAGES_COMMIT_SHA'] ?? git('rev-parse', 'HEAD') ?? '';

export default defineConfig({
  plugins: [voiceFiles(), publicBytes()],
  define: {
    'import.meta.env.VITE_BRANCH': JSON.stringify(branch),
    'import.meta.env.VITE_COMMIT': JSON.stringify(commit),
  },
  build: {
    target: 'es2022',
    // three.js alone is about 550 kB minified: that's expected, not a regression.
    chunkSizeWarningLimit: 800,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
