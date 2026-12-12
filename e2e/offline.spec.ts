import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { rangeOf } from '../src/core/offline';
import { app } from '../src/data/app';
import { title } from '../src/data/title';

/**
 * The home-screen app's offline cache (queue 32): the only tests with its service worker (the game
 * registers it under a test only with ?sw, so no other test ever gets a file it kept). Each test
 * serves its own copy of the built game (dist/, built by Playwright's web server first) from a
 * small server of its own, as Cloudflare Pages does (a missing file gets the page, ranges for
 * <audio>), so it can go offline, swap in a new deploy and count what reaches /api/logs.
 * What only a real phone shows: the install prompt itself, the icon on its home screen, and that it
 * opens full screen (Owner's checklist).
 */

const dist = join(process.cwd(), 'dist');
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.md': 'text/markdown',
};

/** A deploy of the built game on a port of its own, its files swappable, counting the log's hits. */
class Site {
  readonly #server: Server;
  readonly #root: string;
  /** Requests that reached /api/logs (the network), by method. */
  readonly logHits: string[] = [];
  /** Every path asked of the network, in order. */
  readonly asked: string[] = [];
  origin = '';

  constructor() {
    if (!existsSync(join(dist, 'sw.js'))) throw new Error('No dist/sw.js: build the game first');
    this.#root = mkdtempSync(join(tmpdir(), 'ranch-offline-'));
    cpSync(dist, this.#root, { recursive: true });
    this.#server = createServer((request, response) => {
      const path = decodeURIComponent((request.url ?? '/').split('?')[0] ?? '/');
      this.asked.push(path);
      if (path.startsWith('/api/')) {
        this.logHits.push(request.method ?? '');
        response.setHeader('Content-Type', 'application/json');
        response.end(JSON.stringify({ hits: this.logHits.length }));
        return;
      }
      let file = join(this.#root, normalize(path === '/' ? '/index.html' : path));
      // Cloudflare Pages answers a missing file with the page.
      if (!file.startsWith(this.#root) || !existsSync(file) || statSync(file).isDirectory()) {
        file = join(this.#root, 'index.html');
      }
      const body = readFileSync(file);
      response.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
      response.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      response.setHeader('Accept-Ranges', 'bytes');
      const range = rangeOf(request.headers.range ?? null, body.length);
      if (range === null || range === 'unsatisfiable') {
        response.end(body);
        return;
      }
      response.statusCode = 206;
      response.setHeader(
        'Content-Range',
        `bytes ${String(range.start)}-${String(range.end)}/${String(body.length)}`,
      );
      response.end(body.subarray(range.start, range.end + 1));
    });
  }

  async start(): Promise<this> {
    await new Promise<void>((resolve) => this.#server.listen(0, '127.0.0.1', resolve));
    const { port } = this.#server.address() as AddressInfo;
    this.origin = `http://localhost:${String(port)}`;
    return this;
  }

  /**
   * A new deploy: the page changes (here a `build` meta tag, as a new build's page names new
   * files), and so does the worker: the page's hash in its list, and its version, as every new
   * build's do. Everything else is unchanged, as most files are from one deploy to the next.
   */
  deploy(build: string): void {
    const page = join(this.#root, 'index.html');
    const html = readFileSync(page, 'utf8').replace(
      '</head>',
      `<meta name="build" content="${build}"></head>`,
    );
    writeFileSync(page, html);
    const pageHash = createHash('sha256').update(html).digest('hex').slice(0, 16);
    const worker = join(this.#root, 'sw.js');
    writeFileSync(
      worker,
      readFileSync(worker, 'utf8')
        .replace(/version:`[0-9a-f]+`/, `version:\`${build}\``)
        .replace(/path:``,hash:`[0-9a-f]+`/, `path:\`\`,hash:\`${pageHash}\``),
    );
  }

  async stop(): Promise<void> {
    this.#server.closeAllConnections();
    await new Promise((resolve) => this.#server.close(resolve));
    rmSync(this.#root, { recursive: true, force: true });
  }
}

/** Collects console errors and uncaught exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Opens the game with its worker and waits for the worker to have it (every file kept). */
async function openInstalled(page: Page, site: Site, link = '/?sw&test&named'): Promise<void> {
  await page.goto(`${site.origin}${link}`);
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready', { timeout: 60_000 });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
    timeout: 30_000,
  });
}

/** The caches the page can see, and what's in them (paths). */
function cached(page: Page): Promise<Record<string, string[]>> {
  return page.evaluate(async () => {
    const all: Record<string, string[]> = {};
    for (const name of await caches.keys()) {
      const keys = await (await caches.open(name)).keys();
      all[name] = keys.map((request) => new URL(request.url).pathname);
    }
    return all;
  });
}

let site: Site;
test.beforeEach(async () => {
  site = await new Site().start();
});
test.afterEach(async () => {
  await site.stop();
});

test('a reload with the network off still plays, test switches and all', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await openInstalled(page, site);
  // The whole build is kept as it installs, its sounds too.
  const caches = await cached(page);
  expect(Object.keys(caches)).toHaveLength(1);
  const kept = Object.values(caches)[0] ?? [];
  for (const path of [
    '/',
    '/models/horse/horse_white.glb',
    '/voice/level-up.mp3',
    `/${title.song.file}`,
  ])
    expect(kept).toContain(path);
  await context.setOffline(true);
  const asked = site.asked.length;
  // Another test switch than the first load's: the kept page serves any of them.
  await page.goto(`${site.origin}/?sw&test&named&hearts=3`);
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready', { timeout: 60_000 });
  await expect(body).toHaveAttribute('data-hearts', '3');
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
  // It plays: the map opens and the camera flies up to it.
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '', { timeout: 20_000 });
  // Nothing reached the network but the worker's own update check: the browser makes that itself,
  // past Playwright's offline switch (on a phone with no network it just fails).
  expect(site.asked.slice(asked).filter((path) => path !== '/sw.js')).toEqual([]);
  expect(errors).toEqual([]);
});

/** Presses the title's Play: twice if the song was waiting for her first tap (e2e/title.spec.ts). */
async function pressPlay(page: Page): Promise<void> {
  const body = page.locator('body');
  const play = page.locator('#title-play');
  await expect(body).toHaveAttribute('data-title', 'ready', { timeout: 60_000 });
  // (It pulses for ever, so it's never "stable" to Playwright: tapped where it is.)
  await play.tap({ force: true });
  if ((await body.getAttribute('data-title')) === 'ready') await play.tap({ force: true });
  await expect(body).not.toHaveAttribute('data-title', 'ready');
}

test('offline, it opens through the title, its song plays from the copy, and Play goes in', async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  // As she opens it: the title, no test switches.
  await page.goto(`${site.origin}/?sw&named`);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
    timeout: 30_000,
  });
  await pressPlay(page);
  await expect(body).toHaveAttribute('data-song', /playing|off/);
  await context.setOffline(true);
  await page.goto(`${site.origin}/?sw&named`);
  await pressPlay(page);
  await expect(body).toHaveAttribute('data-song', /playing|off/);
  await expect(body).toHaveAttribute('data-view', 'ready', { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test('a new deploy reaches an installed copy the next time it opens', async ({ page, context }) => {
  // Three loads of the whole game (drawn in software on CI: about 10 s each).
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await openInstalled(page, site);
  const before = Object.keys(await cached(page));
  site.deploy('b0b0b0b0b0b0');
  // The next open is the new build at once (the page asks the network first)…
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready', { timeout: 60_000 });
  await expect(page.locator('meta[name="build"]')).toHaveAttribute('content', 'b0b0b0b0b0b0');
  // …and the new build's worker takes over, its cache replacing the old one…
  await expect
    .poll(async () => Object.keys(await cached(page)), { timeout: 30_000 })
    .toEqual([`${app.offline.cachePrefix}-b0b0b0b0b0b0`]);
  // …with the files the deploy didn't change copied over, not downloaded again (the song: nobody
  // plays it under ?test, so only the first install ever asked for it).
  expect(site.asked.filter((path) => path === `/${title.song.file}`)).toHaveLength(1);
  expect(Object.values(await cached(page)).flat()).toContain(`/${title.song.file}`);
  expect(before).not.toContain(`${app.offline.cachePrefix}-b0b0b0b0b0b0`);
  // Offline after, it's the new build it opens, not the one installed first.
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready', { timeout: 60_000 });
  await expect(page.locator('meta[name="build"]')).toHaveAttribute('content', 'b0b0b0b0b0b0');
  expect(errors).toEqual([]);
});

test('the playtest log always goes to the network, never a cache', async ({ page, context }) => {
  await openInstalled(page, site);
  const answers = await page.evaluate(async () => {
    const hits = async (init?: RequestInit): Promise<number> =>
      ((await (await fetch('/api/logs', init)).json()) as { hits: number }).hits;
    return [await hits(), await hits(), await hits({ method: 'POST', body: '{}' })];
  });
  expect(answers).toEqual([1, 2, 3]);
  expect(site.logHits).toEqual(['GET', 'GET', 'POST']);
  const kept = Object.values(await cached(page)).flat();
  expect(kept.filter((path) => path.startsWith('/api/'))).toEqual([]);
  // Offline it fails as it would without the worker: no old answer from a cache.
  await context.setOffline(true);
  const offline = await page.evaluate(() =>
    fetch('/api/logs').then(
      () => 'answered',
      () => 'failed',
    ),
  );
  expect(offline).toBe('failed');
});

// A recording, and the title's song (streamed by <audio>, queue 30).
for (const file of ['/voice/level-up.mp3', `/${title.song.file}`]) {
  test(`${file} is kept as it installs, and plays offline from its range requests`, async ({
    page,
    context,
  }) => {
    await openInstalled(page, site);
    const size = statSync(join(dist, file)).size;
    // <audio> asks for ranges: each is cut from the kept copy.
    const first = await page.evaluate(async (url) => {
      const response = await fetch(url, { headers: { Range: 'bytes=0-' } });
      return response.status;
    }, file);
    expect(first).toBe(206);
    expect(Object.values(await cached(page)).flat()).toContain(file);
    await context.setOffline(true);
    const part = await page.evaluate(async (url) => {
      const response = await fetch(url, { headers: { Range: 'bytes=10-19' } });
      return {
        status: response.status,
        range: response.headers.get('content-range'),
        bytes: (await response.arrayBuffer()).byteLength,
      };
    }, file);
    expect(part).toEqual({ status: 206, range: `bytes 10-19/${String(size)}`, bytes: 10 });
    // And an <audio> element, as the game's song is, loads it from the cache with the network off.
    const played = await page.evaluate(
      (url) =>
        new Promise<string>((resolve) => {
          const audio = new Audio(url);
          audio.addEventListener('loadedmetadata', () => {
            resolve('loaded');
          });
          audio.addEventListener('error', () => {
            resolve('error');
          });
        }),
      file,
    );
    expect(played).toBe('loaded');
  });
}
