// Screenshots of the weather (data/weather.ts): rain on the ranch, the map, a close-up and through
// the greenhouse's glass, and the rainbow after it with the camera lifted to it, upright and
// sideways.
//
//   npx vite --port 4407 --strictPort
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/rain.mjs --out <folder> [--url http://localhost:4407] \
//       [--sizes 360x640,568x320] [--views rain-ranch,rainbow]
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
const origin = arg('url', 'http://localhost:4407');
const out = arg('out');
if (!out) throw new Error('--out <folder> is needed');
const sizes = arg('sizes', '360x640,568x320')
  .split(',')
  .map((size) => size.split('x').map(Number));
const only = arg('views', '').split(',').filter(Boolean);

async function has(page, name, value) {
  const selector =
    value === undefined ? `body[data-${name}]` : `body[data-${name}="${String(value)}"]`;
  await page.waitForSelector(selector, { state: 'attached', timeout: 60_000 });
}
const call = (page, name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);
const button = (page, name) => page.getByRole('button', { name, exact: true });
const settle = (page, ms = 900) => page.waitForTimeout(ms);
/** A full shower: its drops and grey all the way in. */
const pouring = (page) => has(page, 'rain', 100);

const rain = '/?named&new&test&friends=midnight&weather=rain';
const views = {
  'rain-ranch': { at: rain, go: pouring },
  'rain-map': {
    at: rain,
    go: async (page) => {
      await button(page, 'Map').click();
      await has(page, 'map-ready');
      await pouring(page);
    },
  },
  'rain-care': {
    at: rain,
    go: async (page) => {
      const at = await call(page, 'unicornOnScreen');
      await page.mouse.click(at[0], at[1]);
      await has(page, 'care-ready');
      await pouring(page);
    },
  },
  'rain-tree': {
    at: rain,
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'tree-ready');
      await pouring(page);
    },
  },
  'rain-greenhouse': {
    at: `${rain}&carrots&basket=carrot:2`,
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await pouring(page);
      await settle(page, 600);
    },
  },
  // The rainbow out, Dad pointing at it, the camera lifted to it (its hold's middle).
  rainbow: {
    at: '/?named&new&test&friends=midnight&weather=rainbow',
    go: async (page) => {
      await has(page, 'said', 'rainbow');
      await settle(page, 1600);
    },
  },
  // And a minute on: all of it out, her camera back where it was, and from the apple tree.
  'rainbow-ranch': {
    at: '/?named&new&test&friends=midnight&rainbow=1',
    go: (page) => settle(page, 600),
  },
  'rainbow-tree': {
    at: '/?named&new&test&friends=midnight&rainbow=1',
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'tree-ready');
      await settle(page);
    },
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
await Promise.all([worker(), worker(), worker()]);
await browser.close();
console.log(`${String(names.length * sizes.length)} shots`);
if (failed.length > 0) {
  console.error(`Not reached:\n  ${failed.join('\n  ')}`);
  process.exitCode = 1;
}
