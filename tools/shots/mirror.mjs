// The mirror's buttons at a size, for a look: her at her mirror with a closet (default: all of it).
//
//   npx vite --port 4341 --strictPort
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/mirror.mjs --out <folder> [--url http://localhost:4341] \
//       [--sizes 360x640,568x320] [--closet all] [--tap shirt:christmas-1,drawer:halloween]
//
// Writes <folder>/<size>[-<n>].png: one shot after opening the mirror, then one after each --tap
// (a data-wear to click, in order). A closet of "default" is a new game's.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args[at + 1];
};
const origin = arg('url', 'http://localhost:4341');
const out = arg('out');
if (!out) throw new Error('--out <folder> is needed');
const sizes = arg('sizes', '360x640,568x320')
  .split(',')
  .map((s) => s.split('x').map(Number));
const closet = arg('closet', 'all');
const taps = arg('tap', '').split(',').filter(Boolean);

const browser = await chromium.launch({
  args: [
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ],
});
await mkdir(out, { recursive: true });
for (const [width, height] of sizes) {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const has = (name, value) =>
    page.waitForSelector(`body[data-${name}="${value}"]`, { state: 'attached', timeout: 40_000 });
  const call = (name) => page.evaluate((n) => window[n]?.(), name);
  const query = closet === 'default' ? '' : `&closet=${closet}`;
  await page.goto(`${origin}/?named&new&test${query}`);
  await has('view', 'ready');
  await call('atHome');
  await has('room', 'home');
  await page.waitForTimeout(800);
  const at = await call('mirrorOnScreen');
  await page.mouse.click(at[0], at[1]);
  await has('room', 'homeMirror');
  await page.waitForTimeout(2200);
  const size = `${String(width)}x${String(height)}`;
  await page.screenshot({ path: path.join(out, `${size}.png`) });
  if (args.includes('--dump')) {
    // Each row's box and what scrolls, for finding out why a layout is wrong.
    const rows = await page.$$eval('#mirror-tools .shelf', (els) =>
      els.map((el) => {
        const rail = el.querySelector('.rail');
        const r = el.getBoundingClientRect();
        const q = rail?.getBoundingClientRect();
        return {
          row: el.dataset.row,
          shelf: [r.left, r.top, r.right, r.bottom].map(Math.round),
          rail: q && [q.left, q.top, q.right, q.bottom].map(Math.round),
          scrolls: 'scrolls' in el.dataset,
          arrows: el.dataset.arrows ?? '',
          position: getComputedStyle(el).position,
        };
      }),
    );
    console.log(size, JSON.stringify(rows));
  }
  let n = 0;
  for (const tap of taps) {
    await page.locator(`#mirror-tools [data-wear="${tap}"]`).click();
    await page.waitForTimeout(900);
    n += 1;
    await page.screenshot({ path: path.join(out, `${size}-${String(n)}.png`) });
  }
  await context.close();
}
await browser.close();
