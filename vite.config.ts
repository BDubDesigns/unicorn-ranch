import { readdirSync } from 'node:fs';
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

export default defineConfig({
  plugins: [voiceFiles()],
  build: {
    target: 'es2022',
    // three.js alone is about 550 kB minified: that's expected, not a regression.
    chunkSizeWarningLimit: 800,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
