import {
  cacheable,
  cacheName,
  rangeOf,
  routeOf,
  staleCaches,
  type OfflineRoute,
  type OfflineRules,
} from '../core/offline';

// The home-screen app's service worker (queue 32): it keeps the built game on the device so it
// plays with the Wi-Fi off, and never holds an installed copy on an old build. Built on its own
// (vite.config.ts's homeApp plugin) as the classic script /sw.js, with the build's file list and
// version in __OFFLINE__. The rules are core/offline.ts's. It never reads, keeps or touches a save
// (those are the page's localStorage, which a worker can't even see), nor the playtest log.

declare const __OFFLINE__: {
  /** This build's version: a hash of every file it caches. A new one installs a new worker. */
  version: string;
  /** Paths inside the site to cache as it installs ('' is the page). */
  precache: string[];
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

// Installing: every file the game needs, fresh from the network (never the browser's HTTP cache,
// which could hold the build before), then straight in: the next request is this build's.
worker.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(current);
      await cache.addAll(
        offline.precache.map((path) => new Request(new URL(path, scope), { cache: 'reload' })),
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
      return networkFirst(route, request, scope, event);
    case 'public':
      return networkFirst(route, request, request.url, event);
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
 * The network's answer, kept for next time (in the background: the page gets it as it streams);
 * the kept copy if the network fails or takes longer than networkTimeoutMs (it still refreshes
 * the copy when it comes).
 */
async function networkFirst(
  route: OfflineRoute,
  request: Request,
  key: string,
  event: LifetimeEvent,
): Promise<Response> {
  const cache = await caches.open(current);
  let kept: Promise<unknown> = Promise.resolve();
  const fromNetwork = fetch(request).then((response) => {
    if (cacheable(route, response.status, response.headers.get('content-type'))) {
      kept = cache.put(key, response.clone()).catch(() => undefined);
    }
    return response;
  });
  event.waitUntil(
    fromNetwork.then(
      () => kept,
      () => undefined,
    ),
  );
  const copy = await cache.match(key);
  if (!copy) return fromNetwork;
  // A server error (a deploy mid-way, say) gets the kept copy too.
  return Promise.race([
    fromNetwork.then(
      (response) => (response.ok ? response : copy),
      () => copy,
    ),
    after(offline.networkTimeoutMs, copy),
  ]);
}

/** A built file (its name changes with its contents): the kept copy, or the network's, kept. */
async function cacheFirst(
  route: OfflineRoute,
  request: Request,
  event: LifetimeEvent,
): Promise<Response> {
  // Any build's copy: a page opened before a deploy still asks for its own build's files.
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
 * A recording or the song. <audio> asks for ranges of the file (`Range: bytes=0-`, then on as it
 * streams or loops): a cache can't keep a part (206), so the first time the network answers the
 * range as asked (it starts playing at once) while the whole file is fetched into the cache behind
 * it; after that every range is cut from the kept copy.
 */
async function media(request: Request, event: LifetimeEvent): Promise<Response> {
  const cache = await caches.open(current);
  const range = request.headers.get('range');
  const copy = await cache.match(request.url);
  if (copy) return cut(copy, range);
  if (range === null) {
    const response = await fetch(request);
    if (cacheable('media', response.status, response.headers.get('content-type'))) {
      event.waitUntil(cache.put(request.url, response.clone()).catch(() => undefined));
    }
    return response;
  }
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
