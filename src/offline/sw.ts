import {
  cacheable,
  cacheName,
  rangeOf,
  routeOf,
  staleCaches,
  type OfflineRoute,
  type OfflineRules,
  type PrecacheEntry,
} from '../core/offline';

// The home-screen app's service worker (queue 32): it keeps the built game on the device so it
// plays with the Wi-Fi off, and never holds an installed copy on an old build. Built on its own
// (vite.config.ts's homeApp plugin) as the classic script /sw.js, with the build's file list and
// version in __OFFLINE__. The rules are core/offline.ts's. It never reads, keeps or touches a save
// (those are the page's localStorage, which a worker can't even see), nor the playtest log.
//
// Each build's cache is the whole build, as one: its page, code, models, icons, the voice's
// recordings and the title's song, all kept as it installs (a file the build hasn't changed is
// copied from the build before, so a deploy downloads only what changed). Nothing is added to it as
// she plays, so with the network off she always gets one build whole, never a new page with old
// files or the other way round.

declare const __OFFLINE__: {
  /** This build's version: a hash of every file it keeps. A new one installs a new worker. */
  version: string;
  /** What to keep as it installs ('' is the page), each with its contents' hash. */
  precache: PrecacheEntry[];
  rules: OfflineRules;
  networkTimeoutMs: number;
  cachePrefix: string;
};

// The service worker's own types (TypeScript's DOM library has the page's side only).
interface LifetimeEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}
interface FetchEventLike extends LifetimeEvent {
  readonly request: Request;
  respondWith(answer: Promise<Response>): void;
}
interface WorkerScope {
  readonly registration: { readonly scope: string };
  readonly location: { readonly origin: string };
  readonly clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'install' | 'activate', listener: (event: LifetimeEvent) => void): void;
  addEventListener(type: 'fetch', listener: (event: FetchEventLike) => void): void;
}

const worker = self as unknown as WorkerScope;
const offline = __OFFLINE__;
const current = cacheName(offline.cachePrefix, offline.version);
const scope = worker.registration.scope;
/** The header a kept file carries its contents' hash in (to copy it to the next build). */
const hashHeader = 'x-ranch-hash';

/** A copy of a response with its hash, and none of the network's redirect history. */
async function stamped(response: Response, hash: string): Promise<Response> {
  const headers = new Headers(response.headers);
  headers.set(hashHeader, hash);
  return new Response(await response.blob(), { status: response.status, headers });
}

/** The same file kept by an older build, if its contents are the same. */
async function unchanged(url: string, hash: string, older: string[]): Promise<Response | null> {
  for (const name of older) {
    const copy = await (await caches.open(name)).match(url);
    if (copy?.headers.get(hashHeader) === hash) return copy;
  }
  return null;
}

// Installing: every file the game needs (an unchanged one copied from the build before, the rest
// fresh from the network, never the browser's HTTP cache), then straight in: the next request is
// this build's. One file missing (or answered with the page, as Cloudflare Pages answers a missing
// file) fails the whole install, and the build before stays, whole.
worker.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(current);
      const older = staleCaches(await caches.keys(), offline.cachePrefix, offline.version);
      await Promise.all(
        offline.precache.map(async ({ path, hash }) => {
          const url = new URL(path, scope).href;
          const copy = await unchanged(url, hash, older);
          if (copy) {
            await cache.put(url, copy);
            return;
          }
          const response = await fetch(new Request(url, { cache: 'reload' }));
          const route = path === '' ? 'page' : 'public';
          if (!cacheable(route, response.status, response.headers.get('content-type'))) {
            throw new Error(`Can't keep ${path || 'the page'}: ${String(response.status)}`);
          }
          await cache.put(url, await stamped(response, hash));
        }),
      );
      await worker.skipWaiting();
    })(),
  );
});

// In: older builds' caches go, and the open game is this worker's from now on (its page already
// has every file it loads, so nothing changes under her; the next open is the new build).
worker.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const stale = staleCaches(await caches.keys(), offline.cachePrefix, offline.version);
      await Promise.all(stale.map((name) => caches.delete(name)));
      await worker.clients.claim();
    })(),
  );
});

worker.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const route = routeOf(
    {
      method: request.method,
      path: url.pathname,
      navigate: request.mode === 'navigate',
      sameOrigin: url.origin === worker.location.origin,
    },
    offline.rules,
  );
  // Not ours (the playtest log, anything not a GET, another site): the network, untouched.
  if (route === 'pass') return;
  event.respondWith(answer(route, request, event));
});

function answer(route: OfflineRoute, request: Request, event: LifetimeEvent): Promise<Response> {
  switch (route) {
    // The page, whatever its test switches (?new, ?named…): one copy, kept as the site's root.
    case 'page':
      return networkFirst(request, scope);
    case 'public':
      return networkFirst(request, request.url);
    case 'hashed':
      return cacheFirst(route, request, event);
    case 'media':
      return media(request, event);
    case 'pass':
      return fetch(request);
  }
}

/** Waits `ms`, then answers `value`. */
function after<T>(ms: number, value: T): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(value);
    }, ms);
  });
}

/**
 * The network's answer (a new deploy's page or model, the moment there is one); this build's copy
 * if the network fails, errs, or takes longer than networkTimeoutMs. What the network says isn't
 * kept: this build's cache stays this build (the new build's worker keeps the new files).
 */
async function networkFirst(request: Request, key: string): Promise<Response> {
  const fromNetwork = fetch(request);
  const copy = await (await caches.open(current)).match(key);
  if (!copy) return fromNetwork;
  return Promise.race([
    fromNetwork.then(
      (response) => (response.ok ? response : copy),
      () => copy,
    ),
    after(offline.networkTimeoutMs, copy),
  ]);
}

/**
 * A built file (its name changes with its contents): any build's copy (a page opened before a
 * deploy still asks for its own build's files), or the network's, kept.
 */
async function cacheFirst(
  route: OfflineRoute,
  request: Request,
  event: LifetimeEvent,
): Promise<Response> {
  const copy = await caches.match(request);
  if (copy) return copy;
  const response = await fetch(request);
  if (cacheable(route, response.status, response.headers.get('content-type'))) {
    const cache = await caches.open(current);
    event.waitUntil(cache.put(request, response.clone()).catch(() => undefined));
  }
  return response;
}

/** Recordings and songs being fetched whole into the cache, so each is fetched once. */
const fetchingWhole = new Set<string>();

/**
 * A recording or the song, which <audio> asks for in ranges (`Range: bytes=0-`, then on as it
 * streams or loops): cut from this build's copy. One the build doesn't list (none should be) is
 * answered by the network as asked, and fetched whole into the cache behind it (a cache can't keep
 * a part).
 */
async function media(request: Request, event: LifetimeEvent): Promise<Response> {
  const cache = await caches.open(current);
  const range = request.headers.get('range');
  const copy = await cache.match(request.url);
  if (copy) return cut(copy, range);
  if (!fetchingWhole.has(request.url)) {
    fetchingWhole.add(request.url);
    event.waitUntil(
      fetch(request.url, { cache: 'no-store' })
        .then(async (whole) => {
          if (cacheable('media', whole.status, whole.headers.get('content-type'))) {
            await cache.put(request.url, whole);
          }
        })
        .catch(() => undefined)
        .finally(() => fetchingWhole.delete(request.url)),
    );
  }
  return fetch(request);
}

/** The range asked for (or the whole file) from a kept copy. */
async function cut(copy: Response, header: string | null): Promise<Response> {
  if (header === null) return copy;
  const body = await copy.blob();
  const range = rangeOf(header, body.size);
  const type = copy.headers.get('content-type') ?? 'application/octet-stream';
  if (range === null) {
    return new Response(body, { status: 200, headers: { 'Content-Type': type } });
  }
  if (range === 'unsatisfiable') {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${String(body.size)}` },
    });
  }
  const part = body.slice(range.start, range.end + 1);
  return new Response(part, {
    status: 206,
    headers: {
      'Content-Type': type,
      'Content-Length': String(part.size),
      'Content-Range': `bytes ${String(range.start)}-${String(range.end)}/${String(body.size)}`,
      'Accept-Ranges': 'bytes',
    },
  });
}
