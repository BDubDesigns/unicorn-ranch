// The Christmas present box with the real shirts (the holidays table's), then her mirror with the
// Christmas drawer twinkling: a game opened once, then opened again (Christmas comes the second
// time), the box tied, its ribbon pulled and the five shirts risen, then at her mirror.
//
//   npx vite --port 4341 --strictPort
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/giftbox.mjs --out <folder> [--url http://localhost:4341] [--sizes 360x640,568x320]
//
// Writes <folder>/<size>-1-tied.png, -2-shirts.png (the five risen out) and -3-mirror.png.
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
await mkdir(out, { recursive: true });

const browser = await chromium.launch({
  args: [
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ],
});
for (const [width, height] of sizes) {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const size = `${String(width)}x${String(height)}`;
  const has = (selector) => page.waitForSelector(selector, { state: 'attached', timeout: 40_000 });
  const call = (name) => page.evaluate((n) => window[n]?.(), name);
  const shot = (name) => page.screenshot({ path: path.join(out, `${size}-${name}.png`) });
  // The first visit only notes the day; the second (the same game) brings Christmas's box.
  await page.goto(`${origin}/?named&new&test&today=2026-12-17`);
  await has('body[data-view="ready"]');
  await page.waitForTimeout(2500);
  await page.goto(`${origin}/?named&test&today=2026-12-17`);
  await has('body[data-view="ready"]');
  await has('body[data-unbox="tied"]');
  await page.waitForTimeout(900);
  await shot('1-tied');
  // Pull the ribbon at a finger's pace (down and away from the knot).
  const tail = await page.locator('#book .prize .tail').boundingBox();
  if (!tail) throw new Error('No ribbon tail');
  const [x, y] = [tail.x + tail.width / 2, tail.y + tail.height * 0.55];
  const unit = await page.evaluate(
    () => (document.querySelector('#book .probe')?.getBoundingClientRect().width ?? 100) / 100,
  );
  const far = 90 * unit * 1.4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 14; i++) {
    await page.mouse.move(x + (far * 0.7 * i) / 14, y + (far * i) / 14);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
  await has('body[data-unbox="shown"]');
  await page.waitForTimeout(1500);
  await shot('2-shirts');
  await page.getByRole('button', { name: 'Yours!' }).click();
  await page.waitForSelector('body:not([data-book])', { timeout: 20_000 });
  await call('atHome');
  await has('body[data-room="home"]');
  await page.waitForTimeout(800);
  const at = await call('mirrorOnScreen');
  await page.mouse.click(at[0], at[1]);
  await has('body[data-room="homeMirror"]');
  await page.waitForTimeout(2000);
  await shot('3-mirror');
  await context.close();
}
await browser.close();
