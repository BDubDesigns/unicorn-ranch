// Screenshots of the seasonal ranch (data/seasons.ts): the ranch, the map's overview and the orchard
// dressed for the season, upright and sideways, with and without it.
//
//   npx vite --port 4344 --strictPort
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/season.mjs --out <folder> [--url http://localhost:4344] \
//       [--sizes 360x640,568x320] [--views ranch,map] [--season christmas]
//
// It writes <folder>/<view>-<size>.png. A GPU browser: it takes the e2e lock like any Playwright run.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args[at + 1];
};
const origin = arg('url', 'http://localhost:4344');
const out = arg('out');
if (!out) throw new Error('--out <folder> is needed');
const sizes = arg('sizes', '360x640,568x320')
  .split(',')
  .map((size) => size.split('x').map(Number));
const only = arg('views', '').split(',').filter(Boolean);
const season = arg('season', 'christmas');

async function has(page, name, value) {
  const selector =
    value === undefined ? `body[data-${name}]` : `body[data-${name}="${String(value)}"]`;
  await page.waitForSelector(selector, { state: 'attached', timeout: 60_000 });
}
const call = (page, name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);
const button = (page, name) => page.getByRole('button', { name, exact: true });
const settle = (page, ms = 900) => page.waitForTimeout(ms);

const base = `/?named&new&test&friends=midnight&season=${season}&greeting=off`;
const views = {
  ranch: { at: base, go: (page) => settle(page, 1500) },
  // The same, snowing hard (?snow=1).
  snow: { at: `${base}&snow=1`, go: (page) => settle(page, 2500) },
  map: {
    at: base,
    go: async (page) => {
      await button(page, 'Map').click();
      await has(page, 'map-ready');
      await settle(page, 1800);
    },
  },
  // Up close to the tree (and her presents) and to the snowman, walked to, upright's follow camera.
  tree: {
    at: base,
    go: async (page) => {
      await call(page, 'putHero', -3.3, 4.4);
      await settle(page, 2500);
    },
  },
  // The same view with a tap on the tree switching its lights off (the strings on the buildings keep
  // shining).
  treeoff: {
    at: base,
    go: async (page) => {
      await call(page, 'putHero', -3.3, 4.4);
      await settle(page, 2000);
      const at = await call(page, 'treeOnScreen');
      if (!at) throw new Error('no tree on the screen');
      await page.mouse.click(at[0], at[1]);
      await has(page, 'tree-lights', 'off');
      await settle(page, 1500);
    },
  },
  snowman: {
    at: base,
    go: async (page) => {
      await call(page, 'putHero', 3.3, 4.3);
      await settle(page, 2500);
    },
  },
  barn: {
    at: base,
    go: async (page) => {
      await call(page, 'putHero', 0.2, -1.2);
      await settle(page, 2500);
    },
  },
  school: {
    at: base,
    go: async (page) => {
      await call(page, 'putHero', 4.2, -0.4);
      await settle(page, 2500);
    },
  },
  greenhouse: {
    at: base,
    go: async (page) => {
      await call(page, 'putHero', 15.6, 4.6);
      await settle(page, 3000);
    },
  },
  orchard: {
    at: base,
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'tree-ready');
      await settle(page);
    },
  },
  card: {
    at: `/?named&new&test&friends=midnight&season=${season}`,
    go: (page) => settle(page, 1200),
  },
};

const browser = await chromium.launch({
  args: [
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ],
});
const names = Object.keys(views).filter((name) => only.length === 0 || only.includes(name));
const failed = [];
await mkdir(out, { recursive: true });
const jobs = sizes.flatMap(([width, height]) => names.map((name) => ({ width, height, name })));
const worker = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { width, height, name } = job;
    const size = `${String(width)}x${String(height)}`;
    const view = views[name];
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    try {
      await page.goto(origin + view.at);
      await has(page, 'view', 'ready');
      await view.go(page);
    } catch (error) {
      failed.push(`${size} ${name}: ${String(error).split('\n')[0]}`);
    }
    await page.screenshot({ path: path.join(out, `${name}-${size}.png`) }).catch(() => undefined);
    await context.close();
  }
};
await Promise.all([worker(), worker()]);
await browser.close();
console.log(`${String(names.length * sizes.length)} shots`);
if (failed.length > 0) {
  console.error(`Not reached:\n  ${failed.join('\n  ')}`);
  process.exitCode = 1;
}
