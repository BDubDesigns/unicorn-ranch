// A strip of a unicorn whinnying (queue 45): its head tossing up, held with a little shake, and
// back down, on the ranch (stood side-on ahead of her) or up close (the care view); under each, a
// close-up of the unicorn and a 3x one of its portrait tab, tossing too.
//
//   npm run dev -- --port 4324 --strictPort
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/whinny.mjs --out <folder> [--url http://localhost:4324] [--size 360x640] \
//       [--where ranch|care] [--who midnight]
//
// It writes <folder>/whinny-<where>-<size>.jpg (the strip). The frames are taken as it plays, so
// each is labelled with how long after the whinny began it was taken.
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
const where = arg('where', 'ranch');
const who = arg('who', '');

// (On the GPU, as the e2e runs locally: a frame in software takes too long to catch the toss.)
const browser = await chromium.launch({
  args: [
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ],
});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const call = (name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);
const has = (selector) => page.waitForSelector(selector, { state: 'attached', timeout: 40_000 });
await page.goto(`${origin}/?named&new&test${who ? `&friends=${who}` : ''}`);
await has('body[data-view="ready"]');
const index = who ? 1 : 0;
if (who) await has('body[data-tabs="2"]');
if (where === 'care') {
  const at = await call('unicornOnScreen', index);
  await page.mouse.click(at[0], at[1]);
  await has('body[data-care-ready]');
} else {
  await page.evaluate((i) => {
    const [x, z] = window.lead();
    window.standUnicorn(i, x - 0.2, z - 1.6, Math.PI / 2);
    if (i === 1) window.standUnicorn(0, x - 2, z + 1.8, Math.PI / 2);
  }, index);
}
// (Long enough for any whinny of its own, coming up to her, to be over.)
await page.waitForTimeout(3000);
await page.waitForFunction(() => !document.body.dataset.whinny, undefined, { timeout: 20_000 });

/** The portrait tab of the unicorn, for a close-up. */
const tab = await page.locator('#tabs button').nth(index).boundingBox();
/** Round the unicorn itself (its middle on the screen), for a close-up of its head. */
const [ux, uy] = await call('unicornOnScreen', index);
const box = Math.round(Math.min(width, height) * 0.45);
const round = {
  x: Math.max(0, Math.min(width - box, ux - box / 2)),
  y: Math.max(0, Math.min(height - box, uy - box * 0.65)),
  width: box,
  height: box,
};
const shots = [];
const shot = async (label) => {
  const full = await page.screenshot();
  const close = tab
    ? await page.screenshot({
        clip: { x: tab.x - 4, y: tab.y - 4, width: tab.width + 8, height: tab.height + 8 },
      })
    : null;
  // (Up close, the whole screen is the close-up already.)
  const it = where === 'care' ? null : await page.screenshot({ clip: round });
  shots.push({ label, full, close, it });
};
await shot('before');
const start = Date.now();
await call('whinny', ...(who ? [who] : []));
for (const ms of [150, 400, 700, 1000, 1300, 1700, 2300]) {
  const wait = start + ms - Date.now();
  if (wait > 0) await page.waitForTimeout(wait);
  await shot(`${((Date.now() - start) / 1000).toFixed(2)} s`);
}

const dir = path.join(out);
await mkdir(dir, { recursive: true });
const sheet = await browser.newPage({
  viewport: { width: (width + 12) * shots.length + 12, height: height * 2 + 300 },
});
const img = (buffer) => `data:image/png;base64,${buffer.toString('base64')}`;
await sheet.setContent(
  `<body style="margin:0;padding:6px;display:flex;gap:12px;font:600 14px system-ui">${shots
    .map(
      (s) =>
        `<figure style="margin:0"><figcaption>${s.label}</figcaption><img src="${img(s.full)}" width="${String(width)}" height="${String(height)}">${s.it ? `<br><img src="${img(s.it)}" width="${String(width)}">` : ''}${
          s.close && tab
            ? `<br><img src="${img(s.close)}" style="image-rendering:pixelated" width="${String((tab.width + 8) * 3)}">`
            : ''
        }</figure>`,
    )
    .join('')}</body>`,
);
const strip = path.join(dir, `whinny-${where}-${String(width)}x${String(height)}.jpg`);
await writeFile(strip, await sheet.screenshot({ type: 'jpeg', quality: 85, fullPage: true }));
console.log(strip);
await browser.close();
