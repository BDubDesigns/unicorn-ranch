// A strip of frames of Lara walking left across the yard and then back right, to see the follow
// camera lead her (camera.lead): a thin line marks the screen's middle. One strip per size.
//
//   npx vite --port 4361 --strictPort          (in the background)
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/lead.mjs --out <folder> [--url http://localhost:4361] [--sizes 360x640,640x360]
//       [--font <a .ttf for the labels>]
//
// It writes <folder>/<size>/<n>.png and <folder>/<size>.jpg (the strip, labelled; needs
// ImageMagick's `montage`). Frames are taken on the page's own clock as it plays, so they vary a
// little run to run.
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args[at + 1];
};
const origin = arg('url', 'http://localhost:4361');
const out = arg('out');
if (!out) throw new Error('--out <folder> is needed');
const sizes = arg('sizes', '360x640,640x360')
  .split(',')
  .map((size) => size.split('x').map(Number));

// Across the yard's open grass, from the right to the left and back (m).
const right = [4.3, 3.6];
const left = [-5.4, 3.6];
// Each frame: which way she's walking, and how long after setting off (s).
const frames = [
  { go: 'left', s: 0, label: 'still' },
  { go: 'left', s: 0.5, label: 'left 0.5 s' },
  { go: 'left', s: 1.5, label: 'left 1.5 s' },
  { go: 'left', s: 3, label: 'left 3 s' },
  { go: 'right', s: 0.5, label: 'turned 0.5 s' },
  { go: 'right', s: 1.2, label: 'right 1.2 s' },
  { go: 'right', s: 2.5, label: 'right 2.5 s' },
  { go: 'right', s: 4.5, label: 'right 4.5 s' },
  { go: 'right', s: 7, label: 'stopped' },
];

const browser = await chromium.launch({
  args: [
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ],
});
for (const [width, height] of sizes) {
  const name = `${width}x${height}`;
  const folder = path.join(out, name);
  await mkdir(folder, { recursive: true });
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
  await page.goto(`${origin}/?named&new&test`);
  await page.waitForSelector('body[data-view="ready"]');
  await page.evaluate(
    ([r]) => {
      const hooks = window;
      hooks.standUnicorn(0, -1.8, -3.6, 0);
      hooks.putHero(r[0], r[1]);
      const line = document.createElement('div');
      line.style.cssText =
        'position:fixed;left:50%;top:0;bottom:0;border-left:2px dashed rgba(255,255,255,.8);pointer-events:none;z-index:99';
      document.body.append(line);
    },
    [right],
  );
  await page.waitForTimeout(1500);
  const files = [];
  let leg = null;
  let since = 0;
  for (const [n, frame] of frames.entries()) {
    if (frame.go !== leg) {
      leg = frame.go;
      const to = leg === 'left' ? left : right;
      await page.evaluate(([x, z]) => window.walkTo(x, z), to);
      since = Date.now();
    }
    const wait = frame.s * 1000 - (Date.now() - since);
    if (wait > 0) await page.waitForTimeout(wait);
    const file = path.join(folder, `${n}.png`);
    await page.screenshot({ path: file });
    files.push(['-label', frame.label, file]);
  }
  await page.close();
  execFileSync('montage', [
    ...files.flat(),
    // Upright in one row; sideways (each frame wider than tall) three to a row.
    '-tile',
    width > height ? '3x' : `${String(frames.length)}x1`,
    '-geometry',
    '+4+4',
    '-font',
    arg('font', '/usr/share/fonts/noto/NotoSans-Regular.ttf'),
    '-pointsize',
    '16',
    path.join(out, `${name}.jpg`),
  ]);
  console.log(path.join(out, `${name}.jpg`));
}
await browser.close();
