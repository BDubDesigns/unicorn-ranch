import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { build, type HtmlTagDescriptor, type Plugin, type ResolvedConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import { appName, hex, iconFiles, manifestOf } from './src/core/homeApp.ts';
import { precacheList, type OfflineRules, type PrecacheEntry } from './src/core/offline.ts';
import { app } from './src/data/app.ts';
import { hero } from './src/data/hero.ts';
import { palette } from './src/data/palette.ts';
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
 * The home-screen app (queue 32), from src/data/app.ts:
 * - the web app manifest (`manifest.webmanifest`, served by the dev server too) and the page's tags
 *   for it (the manifest, the icons, the theme colour, iOS's home-screen tags);
 * - the offline cache's service worker, `/sw.js` (src/offline/sw.ts, built on its own as a classic
 *   script once the game's built), given this build's file list (each file's hash) and a version (a hash of every
 *   file it caches, so any change installs a new worker).
 * A missing icon fails the build (tools/icons/ makes them).
 */
function homeApp(): Plugin {
  // The raw data (the game validates it all as it starts, and data.test.ts on every change).
  const data = { app, palette: palette as Record<string, number>, heroName: hero.name };
  const publicDir = join(import.meta.dirname, 'public');
  const manifestFile = 'manifest.webmanifest';
  const workerFile = 'sw.js';
  let config: ResolvedConfig | undefined;
  const base = (): string => config?.base ?? '/';
  const manifest = (): string =>
    `${JSON.stringify(manifestOf(data.app, data.heroName, data.palette, base()), null, 2)}\n`;
  return {
    name: 'home-app',
    configResolved(resolved) {
      config = resolved;
    },
    buildStart() {
      if (config?.command !== 'build') return;
      for (const icon of iconFiles(data.app.icons)) {
        if (!existsSync(join(publicDir, icon.path))) {
          this.error(`Missing public/${icon.path}: run node tools/icons/make.mjs`);
        }
      }
    },
    transformIndexHtml() {
      const icons = iconFiles(data.app.icons);
      const apple = icons.find((icon) => icon.kind === 'apple');
      const favicon = icons.find((icon) => icon.kind === 'favicon');
      const link = (attrs: Record<string, string>): HtmlTagDescriptor => ({
        tag: 'link',
        attrs,
        injectTo: 'head',
      });
      const meta = (name: string, content: string): HtmlTagDescriptor => ({
        tag: 'meta',
        attrs: { name, content },
        injectTo: 'head',
      });
      const theme = hex(data.palette[data.app.themeColour] ?? 0);
      return [
        link({ rel: 'manifest', href: `${base()}${manifestFile}` }),
        ...(favicon
          ? [link({ rel: 'icon', type: 'image/png', href: `${base()}${favicon.path}` })]
          : []),
        ...(apple ? [link({ rel: 'apple-touch-icon', href: `${base()}${apple.path}` })] : []),
        meta('theme-color', theme),
        meta('mobile-web-app-capable', 'yes'),
        meta('apple-mobile-web-app-capable', 'yes'),
        meta('apple-mobile-web-app-title', data.app.shortName),
        // Full screen on iOS too: the page runs under the status bar (it already keeps clear of
        // the notch with the safe-area insets).
        meta('apple-mobile-web-app-status-bar-style', 'black-translucent'),
        meta('application-name', appName(data.app, data.heroName)),
      ];
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split('?')[0] !== `${base()}${manifestFile}`) {
          next();
          return;
        }
        response.setHeader('Content-Type', 'application/manifest+json');
        response.end(manifest());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: manifestFile, source: manifest() });
    },
    async writeBundle(options, bundle) {
      if (!config) return;
      const outDir = options.dir ?? config.build.outDir;
      const rules: OfflineRules = {
        base: config.base,
        hashed: config.build.assetsDir,
        media: data.app.offline.media,
        network: data.app.offline.network,
      };
      const built = Object.keys(bundle);
      const publicFiles = config.build.copyPublicDir ? filesIn(publicDir) : [];
      const paths = precacheList(built, publicFiles, rules, workerFile);
      // Each file's hash (so the next build copies the ones it hasn't changed), and the version:
      // all of them, and the rules.
      const precache: PrecacheEntry[] = paths.map((path) => ({
        path,
        hash: createHash('sha256')
          .update(readFileSync(join(outDir, path === '' ? 'index.html' : path)))
          .digest('hex')
          .slice(0, 16),
      }));
      const hash = createHash('sha256').update(JSON.stringify(data.app.offline));
      for (const entry of precache) hash.update(`${entry.path}\0${entry.hash}\0`);
      const version = hash.digest('hex').slice(0, 12);
      await build({
        configFile: false,
        logLevel: 'warn',
        define: {
          __OFFLINE__: JSON.stringify({
            version,
            precache,
            rules,
            networkTimeoutMs: data.app.offline.networkTimeoutMs,
            cachePrefix: data.app.offline.cachePrefix,
          }),
        },
        build: {
          outDir,
          emptyOutDir: false,
          copyPublicDir: false,
          target: 'es2022',
          lib: {
            entry: join(import.meta.dirname, 'src', 'offline', 'sw.ts'),
            formats: ['iife'],
            name: 'ranchOffline',
            fileName: () => workerFile,
          },
        },
      });
      config.logger.info(
        `home-app: ${workerFile} caches ${String(precache.length)} files (version ${version})`,
      );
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
  plugins: [voiceFiles(), publicBytes(), homeApp()],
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
