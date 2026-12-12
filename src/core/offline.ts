/**
 * The home-screen app's offline rules (queue 32): which way the service worker answers each request,
 * what the build lists to cache as the app installs, and how a recording's range request is cut from
 * a cached copy. Pure, so the worker (src/offline/sw.ts), the build (vite.config.ts) and the tests
 * share one copy of them.
 */

/** The rules' settings: the site's base path, Vite's folder of hashed files, and data.app.offline. */
export interface OfflineRules {
  /** The site's base path, ending in `/` (Vite's base). */
  base: string;
  /** Vite's folder of hashed files (build.assetsDir): a file there never changes. */
  hashed: string;
  /** public/ folders of sound <audio> asks for in ranges (the recordings, the song). */
  media: readonly string[];
  /** Folders never cached nor answered by the worker (the playtest log's endpoint). */
  network: readonly string[];
}

/**
 * How a request is answered:
 * - `pass`: not the worker's business; the browser asks the network as if there were no worker.
 * - `page`: the game's page, network first (with a time limit), so a new deploy shows on the next
 *   open; its copy when the network's gone or slow.
 * - `hashed`: a built file whose name has its contents' hash: the cache first, it never changes.
 * - `public`: a file from public/ that keeps its name across deploys (the models, the icons): like
 *   the page, network first, so a deploy that changes one never leaves an old copy in play.
 * - `media`: a recording or the song: cut from the cache (<audio> asks for ranges of it).
 */
export type OfflineRoute = 'pass' | 'page' | 'hashed' | 'public' | 'media';

/** What the worker knows of a request. */
export interface RequestFacts {
  method: string;
  /** The URL's path (no query). */
  path: string;
  /** A page load (a navigation), not a file the page asks for. */
  navigate: boolean;
  /** From the game's own site. */
  sameOrigin: boolean;
}

/** The first folder of a path inside the site (`models` for `models/horse/a.glb`). */
function topFolder(inside: string): string {
  const slash = inside.indexOf('/');
  return slash < 0 ? '' : inside.slice(0, slash);
}

/** Which way a request is answered (see OfflineRoute). */
export function routeOf(request: RequestFacts, rules: OfflineRules): OfflineRoute {
  if (!request.sameOrigin || request.method !== 'GET') return 'pass';
  if (!request.path.startsWith(rules.base)) return 'pass';
  const inside = request.path.slice(rules.base.length);
  const folder = topFolder(inside);
  if (rules.network.includes(folder)) return 'pass';
  if (request.navigate) return inside === '' || inside === 'index.html' ? 'page' : 'pass';
  if (folder === rules.hashed) return 'hashed';
  if (rules.media.includes(folder)) return 'media';
  return 'public';
}

/**
 * Whether an answer may be kept: a whole (200) answer, and the page only as a web page, a file
 * never as one. (A site that answers a missing file with its page, as Cloudflare Pages does, would
 * otherwise have that page kept as a script or a model, and the game would break offline.)
 */
export function cacheable(
  route: OfflineRoute,
  status: number,
  contentType: string | null,
): boolean {
  if (status !== 200 || route === 'pass') return false;
  const html = (contentType ?? '').toLowerCase().startsWith('text/html');
  return route === 'page' ? html : !html;
}

/** A byte range to answer, both ends included. */
export interface ByteRange {
  start: number;
  end: number;
}

/**
 * The bytes a range request (`Range: bytes=…`) asks of a file `size` bytes long: null for the whole
 * file (no header, or one this doesn't read, like several ranges), or 'unsatisfiable' (answered 416)
 * for a range that starts past the end. `bytes=0-`, `bytes=100-199` and `bytes=-500` (the last 500).
 */
export function rangeOf(header: string | null, size: number): ByteRange | 'unsatisfiable' | null {
  if (header === null) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null;
  const [, from = '', to = ''] = match;
  if (from === '' && to === '') return null;
  if (from === '') {
    const last = Number(to);
    if (last === 0) return 'unsatisfiable';
    return { start: Math.max(0, size - last), end: size - 1 };
  }
  const start = Number(from);
  if (start >= size) return 'unsatisfiable';
  const end = to === '' ? size - 1 : Math.min(Number(to), size - 1);
  if (end < start) return null;
  return { start, end };
}

/** The cache for one build's files. */
export function cacheName(prefix: string, version: string): string {
  return `${prefix}-${version}`;
}

/** The caches an older build left (this game's, not this build's): deleted once it's in. */
export function staleCaches(names: readonly string[], prefix: string, version: string): string[] {
  const current = cacheName(prefix, version);
  return names.filter((name) => name.startsWith(`${prefix}-`) && name !== current);
}

/** One file the app keeps as it installs: its path inside the site, and its contents' hash. */
export interface PrecacheEntry {
  path: string;
  hash: string;
}

/**
 * What the app keeps as it installs, as paths inside the site: the page itself (as the site's
 * root, `''`: Cloudflare Pages redirects /index.html there), every built file, and every public
 * file (the models, the icons, the recordings, the song), but dot files, the host's own
 * (`_headers`, `_redirects`), source maps, the packs' credits (.md) and the network-only folders.
 * The worker's own script is never listed (the browser keeps it).
 */
export function precacheList(
  built: readonly string[],
  publicFiles: readonly string[],
  rules: OfflineRules,
  worker: string,
): string[] {
  const keep = (path: string): boolean => {
    const name = path.slice(path.lastIndexOf('/') + 1);
    if (path === worker || name.startsWith('.') || name.startsWith('_')) return false;
    // Source maps and the packs' credits: the game never asks for them.
    if (path.endsWith('.map') || path.endsWith('.md')) return false;
    return !rules.network.includes(topFolder(path));
  };
  const paths = new Set<string>();
  for (const path of [...built, ...publicFiles]) {
    if (!keep(path)) continue;
    paths.add(path === 'index.html' ? '' : path);
  }
  return [...paths].sort();
}
