// A strip of a prize's unboxing, step by step (queue 42): the box tied, the ribbon half pulled,
// falling open, the prize up with Dad's line, and its ✓.
//
//   npm run dev -- --port 4324 --strictPort
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/unbox.mjs --out <folder> [--url http://localhost:4324] [--size 360x640] \
//       [--stars 3]
//
// It writes <folder>/<size>/unbox-<n>-<step>.png and <folder>/unbox-<size>.jpg (the strip).
// `--stars` picks the row: 3 (row 1, a green apple seed), 9 (a hair style), 18 (a shirt).
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args[at + 1];
};
const origin = arg('url', 'http://localhost:4324');
const out = arg('out');
if (!out) throw new Error('--out <folder> is needed');
const [width, height] = arg('size', '360x640').split('x').map(Number);
const stars = Number(arg('stars', '3'));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const call = (name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);
const has = (selector) => page.waitForSelector(selector, { state: 'attached', timeout: 40_000 });
await page.goto(`${origin}/?named&new&test&stars=${String(stars)}`);
await has('body[data-view="ready"]');
await call('atSchool');
await has('body[data-lesson="hello"]');
await page.getByRole('button', { name: 'Sticker book' }).click();
await has('body[data-book="pick"]');
for (let i = 0; i < stars; i++) await call('stickFirst');
await has('body[data-unbox="tied"]');

const dir = path.join(out, `${String(width)}x${String(height)}`);
await mkdir(dir, { recursive: true });
const shots = [];
const shot = async (step) => {
  const file = path.join(dir, `unbox-${String(shots.length + 1)}-${step}.png`);
  await page.screenshot({ path: file });
  shots.push({ step, file });
};
await page.waitForTimeout(700);
await shot('tied');
// Half pulled: the finger down on the tail, moved half the way.
const tail = await page.locator('#book .prize .tail').boundingBox();
if (!tail) throw new Error('No ribbon tail');
const [x, y] = [tail.x + tail.width / 2, tail.y + tail.height * 0.7];
const unit = await page.evaluate(
  () => (document.querySelector('#book .probe')?.getBoundingClientRect().width ?? 100) / 100,
);
// (`stickers.unbox.pullPx`, the page's px: --pull if it's changed.)
const pullPx = Number(arg('pull', '90')) * unit;
await page.mouse.move(x, y);
await page.mouse.down();
for (let i = 1; i <= 6; i++) {
  await page.mouse.move(x + (pullPx * 0.5 * i) / 6, y + (pullPx * 0.15 * i) / 6);
  await page.waitForTimeout(30);
}
await shot('pulling');
for (let i = 1; i <= 8; i++) {
  await page.mouse.move(x + pullPx * (0.5 + (0.7 * i) / 8), y + pullPx * 0.2);
  await page.waitForTimeout(30);
}
await page.mouse.up();
await has('body[data-unbox="open"]');
await page.waitForTimeout(450);
await shot('opening');
await page.waitForTimeout(700);
await shot('rising');
await has('body[data-unbox="shown"]');
await page.waitForTimeout(500);
await shot('take');

// The strip: every step side by side, labelled.
const tiles = await Promise.all(
  shots.map(async ({ step, file }) => {
    const { readFile } = await import('node:fs/promises');
    return { step, data: (await readFile(file)).toString('base64') };
  }),
);
const sheet = await browser.newPage({
  viewport: { width: (width + 12) * tiles.length + 12, height: height + 44 },
});
await sheet.setContent(
  `<body style="margin:0;padding:6px;display:flex;gap:12px;font:600 14px system-ui">${tiles
    .map(
      (t) =>
        `<figure style="margin:0"><figcaption>${t.step}</figcaption><img src="data:image/png;base64,${t.data}" width="${String(width)}" height="${String(height)}"></figure>`,
    )
    .join('')}</body>`,
);
const strip = path.join(out, `unbox-${String(width)}x${String(height)}.jpg`);
await writeFile(strip, await sheet.screenshot({ type: 'jpeg', quality: 85, fullPage: true }));
console.log(strip);
await browser.close();
