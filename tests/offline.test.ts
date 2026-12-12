import { describe, expect, it } from 'vitest';
import { appName, displayModeOf, iconFiles, manifestOf } from '../src/core/homeApp';
import {
  cacheable,
  precacheList,
  rangeOf,
  routeOf,
  staleCaches,
  type OfflineRules,
  type RequestFacts,
} from '../src/core/offline';
import { loadGameData } from '../src/data';

const data = loadGameData();
const rules: OfflineRules = {
  base: '/',
  hashed: 'assets',
  media: data.app.offline.media,
  network: data.app.offline.network,
};
const get = (path: string, more: Partial<RequestFacts> = {}): RequestFacts => ({
  method: 'GET',
  path,
  navigate: false,
  sameOrigin: true,
  ...more,
});

describe('routeOf', () => {
  it('opens the page network first, whatever its path says', () => {
    expect(routeOf(get('/', { navigate: true }), rules)).toBe('page');
    expect(routeOf(get('/index.html', { navigate: true }), rules)).toBe('page');
  });

  it('leaves other pages alone (the tools, a typo)', () => {
    expect(routeOf(get('/tools/icons/icon.html', { navigate: true }), rules)).toBe('pass');
  });

  it('keeps built files cache first, public ones network first, media cached once', () => {
    expect(routeOf(get('/assets/index-PLyP32Dw.js'), rules)).toBe('hashed');
    expect(routeOf(get('/models/horse/horse_white.glb'), rules)).toBe('public');
    expect(routeOf(get('/manifest.webmanifest'), rules)).toBe('public');
    expect(routeOf(get('/voice/level-up.mp3'), rules)).toBe('media');
    expect(routeOf(get('/music/title.mp3'), rules)).toBe('media');
  });

  it('never touches the playtest log, a POST or another site', () => {
    expect(routeOf(get('/api/logs'), rules)).toBe('pass');
    expect(routeOf(get('/api/logs', { method: 'POST' }), rules)).toBe('pass');
    expect(routeOf(get('/assets/a.js', { method: 'POST' }), rules)).toBe('pass');
    expect(routeOf(get('/assets/a.js', { sameOrigin: false }), rules)).toBe('pass');
  });

  it('answers only inside the site’s base', () => {
    const under = { ...rules, base: '/ranch/' };
    expect(routeOf(get('/ranch/', { navigate: true }), under)).toBe('page');
    expect(routeOf(get('/ranch/assets/a.js'), under)).toBe('hashed');
    expect(routeOf(get('/assets/a.js'), under)).toBe('pass');
  });
});

describe('cacheable', () => {
  it('keeps whole answers only', () => {
    expect(cacheable('hashed', 200, 'text/javascript')).toBe(true);
    expect(cacheable('media', 206, 'audio/mpeg')).toBe(false);
    expect(cacheable('public', 404, 'text/plain')).toBe(false);
    expect(cacheable('pass', 200, 'application/json')).toBe(false);
  });

  it('never keeps the page as a file (a missing file answered with the page)', () => {
    expect(cacheable('hashed', 200, 'text/html; charset=utf-8')).toBe(false);
    expect(cacheable('public', 200, 'TEXT/HTML')).toBe(false);
    expect(cacheable('page', 200, 'text/html; charset=utf-8')).toBe(true);
    expect(cacheable('page', 200, 'application/json')).toBe(false);
    expect(cacheable('page', 200, null)).toBe(false);
  });
});

describe('rangeOf', () => {
  it('reads the ranges <audio> asks for', () => {
    expect(rangeOf('bytes=0-', 1000)).toEqual({ start: 0, end: 999 });
    expect(rangeOf('bytes=500-', 1000)).toEqual({ start: 500, end: 999 });
    expect(rangeOf('bytes=100-199', 1000)).toEqual({ start: 100, end: 199 });
    expect(rangeOf('bytes=-300', 1000)).toEqual({ start: 700, end: 999 });
  });

  it('stops at the end of the file', () => {
    expect(rangeOf('bytes=900-5000', 1000)).toEqual({ start: 900, end: 999 });
    expect(rangeOf('bytes=-5000', 1000)).toEqual({ start: 0, end: 999 });
  });

  it('says a range past the end can’t be met', () => {
    expect(rangeOf('bytes=1000-', 1000)).toBe('unsatisfiable');
    expect(rangeOf('bytes=-0', 1000)).toBe('unsatisfiable');
  });

  it('gives the whole file for no range, or one it doesn’t read', () => {
    expect(rangeOf(null, 1000)).toBeNull();
    expect(rangeOf('bytes=0-10,20-30', 1000)).toBeNull();
    expect(rangeOf('items=0-5', 1000)).toBeNull();
    expect(rangeOf('bytes=-', 1000)).toBeNull();
    expect(rangeOf('bytes=50-10', 1000)).toBeNull();
  });
});

describe('staleCaches', () => {
  it('deletes older builds’ caches, never this build’s or another site’s', () => {
    const names = ['ranch-aaa', 'ranch-bbb', 'other-aaa', 'ranchy'];
    expect(staleCaches(names, 'ranch', 'bbb')).toEqual(['ranch-aaa']);
  });
});

describe('precacheList', () => {
  it('lists the page as the site’s root, every built file, and every public file the game loads', () => {
    const list = precacheList(
      ['index.html', 'assets/index-abc.js', 'manifest.webmanifest', 'sw.js', 'assets/a.js.map'],
      [
        'models/horse/horse_white.glb',
        'models/horse/CREDITS.md',
        'voice/level-up.mp3',
        'music/title.mp3',
        'icons/icon-192.png',
        '_headers',
        '.DS_Store',
        'api/stub.json',
      ],
      rules,
      'sw.js',
    );
    expect(list).toEqual([
      '',
      'assets/index-abc.js',
      'icons/icon-192.png',
      'manifest.webmanifest',
      'models/horse/horse_white.glb',
      'music/title.mp3',
      'voice/level-up.mp3',
    ]);
  });
});

describe('the manifest', () => {
  const manifest = manifestOf(data.app, data.hero.name, data.palette, '/');

  it('names the app for her, and keeps the label short', () => {
    expect(manifest['name']).toBe(appName(data.app, data.hero.name));
    expect(String(manifest['name'])).toContain(data.hero.name);
    expect(manifest['short_name']).toBe('Unicorn Ranch');
  });

  it('always opens at the site’s root, with no test switch', () => {
    expect(manifest['start_url']).toBe('/');
    expect(manifest['scope']).toBe('/');
  });

  it('opens full screen, either way up, in the sky’s colour', () => {
    expect(manifest['display']).toBe('fullscreen');
    expect(manifest['orientation']).toBe('any');
    expect(manifest['theme_color']).toBe('#cfe9ff');
    expect(manifest['background_color']).toBe('#cfe9ff');
  });

  it('lists the Android icons, a maskable 512 among them', () => {
    const icons = manifest['icons'] as { sizes: string; purpose: string; src: string }[];
    expect(icons).toContainEqual(
      expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
    );
    expect(icons).toContainEqual(expect.objectContaining({ sizes: '192x192', purpose: 'any' }));
    for (const icon of icons) expect(icon.src.startsWith('/icons/')).toBe(true);
  });
});

describe('iconFiles', () => {
  it('names one file per size, and the iOS and tab icons', () => {
    const paths = iconFiles(data.app.icons).map((icon) => icon.path);
    expect(paths).toContain('icons/apple-touch-icon.png');
    expect(new Set(paths).size).toBe(paths.length);
  });
});

describe('displayModeOf', () => {
  it('reads the installed modes first, then iOS’s own flag', () => {
    expect(displayModeOf((mode) => mode === 'fullscreen', false)).toBe('fullscreen');
    expect(displayModeOf((mode) => mode === 'standalone', false)).toBe('standalone');
    expect(displayModeOf(() => false, true)).toBe('standalone');
    expect(displayModeOf(() => false, false)).toBe('browser');
  });
});
