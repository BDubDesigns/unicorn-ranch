// Screenshots for judging the skyline (the sky, clouds, hills and treeline past the ranch's
// edges): the ranch's usual camera, the map, the orchard, the greenhouse and the opening's first
// shot, and the eye-level close-ups, upright and sideways.
//
//   npx vite --port 4407 --strictPort
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/skyline.mjs --out <folder> [--url http://localhost:4407] \
//       [--label rainbow --extra rainbow=1] [--sizes 360x640,568x320] [--views ranch,map] [--jpeg]
//
// It writes <folder>/<label>-<view>-<size>.png (or .jpg with --jpeg) and a sheet
// <folder>/<label>.jpg (label: "skyline" unless given; --extra adds to every view's address). A GPU browser: it takes the e2e lock like any Playwright run.
import { mkdir, writeFile } from 'node:fs/promises';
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
const versions = [arg('label', 'skyline')];
const extra = arg('extra', '');
const sizes = arg('sizes', '360x640,568x320')
  .split(',')
  .map((size) => size.split('x').map(Number));
const only = arg('views', '').split(',').filter(Boolean);
const jpeg = args.includes('--jpeg');

async function has(page, name, value) {
  const selector =
    value === undefined ? `body[data-${name}]` : `body[data-${name}="${String(value)}"]`;
  await page.waitForSelector(selector, { state: 'attached', timeout: 40_000 });
}
const call = (page, name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);
const button = (page, name) => page.getByRole('button', { name, exact: true });
const settle = (page, ms = 900) => page.waitForTimeout(ms);

const game = '/?named&new&test&friends=midnight';
const views = {
  ranch: { at: game, go: (page) => settle(page, 600) },
  map: {
    at: game,
    go: async (page) => {
      await button(page, 'Map').click();
      await has(page, 'map-ready');
      await settle(page, 1200);
    },
  },
  orchard: {
    at: game,
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'tree-ready');
      await button(page, 'Done').click({ force: true });
      await has(page, 'camera', 'follow');
      await settle(page, 1500);
    },
  },
  'orchard-map': {
    at: game,
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'tree-ready');
      await button(page, 'Done').click({ force: true });
      await has(page, 'camera', 'follow');
      await button(page, 'Map').click();
      await has(page, 'map-ready');
      await settle(page, 1200);
    },
  },
  greenhouse: {
    at: `${game}&carrots&basket=carrot:2`,
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
    },
  },
  // The eye-level close-ups, where the most sky shows: petting her unicorn, and her apple tree.
  care: {
    at: game,
    go: async (page) => {
      const at = await call(page, 'unicornOnScreen');
      await page.mouse.click(at[0], at[1]);
      await has(page, 'care-ready');
      await settle(page);
    },
  },
  tree: {
    at: game,
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'tree-ready');
      await settle(page);
    },
  },
  // Looking the other way, over the field's fence at a wild one (south), and down at the manger.
  fence: {
    at: '/?named&new&test&basket=red:3,green:1',
    go: async (page) => {
      await call(page, 'callWild');
      await has(page, 'wild');
      await button(page, 'Map').click();
      await has(page, 'map-ready');
      const at = await call(page, 'wildOnScreen');
      await page.mouse.click(at[0], at[1]);
      await has(page, 'befriending');
      await has(page, 'care-ready');
      await settle(page);
    },
  },
  hay: {
    at: game,
    go: async (page) => {
      await call(page, 'atManger');
      await has(page, 'hay-ready');
      await settle(page);
    },
  },
  // The title's tour behind the logo, over the ranch and then the orchard.
  title: {
    at: '/?new&test&title&tourAt=4',
    go: async (page) => {
      await has(page, 'title', 'ready');
      await settle(page, 1500);
    },
  },
  'title-orchard': {
    at: '/?new&test&title&tourAt=15',
    go: async (page) => {
      await has(page, 'title', 'ready');
      await settle(page, 1500);
    },
  },
  opening: {
    at: '/?new&test',
    go: async (page) => {
      await has(page, 'opening', 'arrive');
      await settle(page, 1200);
    },
  },
  'opening-gate': {
    at: '/?new&test',
    go: async (page) => {
      await has(page, 'opening', 'gate');
      await settle(page, 300);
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
const ext = jpeg ? 'jpg' : 'png';
const shot = (file) => (jpeg ? { path: file, type: 'jpeg', quality: 80 } : { path: file });

for (const version of versions) {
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
      const file = path.join(out, `${version}-${name}-${size}.${ext}`);
      try {
        await page.goto(`${origin}${view.at}${extra ? `&${extra}` : ''}`);
        await has(page, 'view', 'ready');
        await view.go(page);
      } catch (error) {
        failed.push(`${version} ${size} ${name}: ${String(error).split('\n')[0]}`);
      }
      await page.screenshot(shot(file)).catch(() => undefined);
      await context.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  // The sheet: every view, upright in one row and sideways in the next.
  const rows = sizes
    .map(([width, height]) => {
      const size = `${String(width)}x${String(height)}`;
      const cells = names
        .map(
          (name) =>
            `<figure><figcaption>${name} ${size}</figcaption><img src="file://${path.resolve(out, `${version}-${name}-${size}.${ext}`)}" width="${String(width)}"></figure>`,
        )
        .join('');
      return `<div style="display:flex;gap:8px;margin-bottom:8px">${cells}</div>`;
    })
    .join('');
  const sheet = `<!doctype html><body style="margin:8px;font:600 15px system-ui;background:#fff">
    <h3 style="margin:4px">skyline: ${version}</h3>${rows}
    <style>figure{margin:0}figcaption{padding:2px 4px}img{display:block}</style></body>`;
  const file = path.join(out, `${version}.html`);
  await writeFile(file, sheet);
  const context = await browser.newContext({ viewport: { width: 1200, height: 600 } });
  const page = await context.newPage();
  await page.goto(`file://${path.resolve(file)}`);
  await page.screenshot({
    path: path.join(out, `${version}.jpg`),
    type: 'jpeg',
    quality: 82,
    fullPage: true,
  });
  await context.close();
  console.log(`${version}: ${String(names.length * sizes.length)} shots`);
}
await browser.close();
if (failed.length > 0) {
  console.error(`Not reached:\n  ${failed.join('\n  ')}`);
  process.exitCode = 1;
}
