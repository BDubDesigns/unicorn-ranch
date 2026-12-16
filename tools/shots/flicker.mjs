// A check for flicker in the sky (the skyline's clouds once z-fought: lighter and darker patches
// inside each cloud changed every frame). It takes a run of frames with the camera pinned looking
// up at nothing but sky and clouds, everything but the game's canvas hidden, the clouds drifting a
// sixtieth of a second between each, and counts the pixels that change from each frame to the next
// in whole patches: a pixel counts only if it and all eight round it changed. A drifting cloud's
// edge moves a fraction of a pixel in a frame (a fifth of a degree a second), which that leaves
// out; a flickering patch is solid.
// (e2e/skyline.spec.ts checks the same thing.)
//
//   npx vite --port 4407 --strictPort
//   timeout 600 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/flicker.mjs --out <folder> [--url http://localhost:4407] [--software]
//
// It writes <folder>/frame-<n>.png, <folder>/changed-<n>.png (what changed from frame n to the
// next, in red over the frame) and <folder>/sheet.png (the first frames and their changes side by
// side), and prints the counts. --software draws with no GPU, as CI does. A browser: it takes the
// e2e lock like any Playwright run.
import { execFileSync } from 'node:child_process';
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
const software = args.includes('--software');
const frames = Number(arg('frames', '8'));
// The camera's pinned looking up at the sky, north over the barn, where a few clouds are as the
// game opens; the crop is the sky between her unicorns' portraits (they move) and the barn's roof.
const clip = { x: 0, y: 110, width: 360, height: 250 };
const sky = { eye: [0, 2, 3], look: [0, 6.2, -10] };

const browser = await chromium.launch({
  args: software
    ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    : ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--enable-gpu'],
});
const context = await browser.newContext({
  viewport: { width: 360, height: 640 },
  hasTouch: true,
  deviceScaleFactor: 2,
});
const page = await context.newPage();
await page.goto(`${origin}/?named&new&test&friends=midnight`);
await page.waitForSelector('body[data-view="ready"]', { state: 'attached', timeout: 60_000 });
await page.evaluate(({ eye, look }) => window.pinCamera(eye, look), sky);
// Only the game's canvas: no tabs, hearts or buttons over the sky.
await page.addStyleTag({
  content: 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important; }',
});
await page.waitForTimeout(1200);
await mkdir(out, { recursive: true });
const shots = [];
// Each frame the clouds drift one sixtieth of a second on, by hand (they stop drifting by
// themselves), so the frames are a known step apart however slowly this machine draws.
for (let i = 0; i < frames; i++) {
  await page.evaluate(() => window.skyStep(1 / 60));
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  shots.push((await page.screenshot({ clip })).toString('base64'));
}

/** In the page: the pixels that changed in whole patches between two PNGs, and a picture of them. */
const compare = ([a, b]) =>
  (async () => {
    const load = async (png) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return { canvas, context, pixels: context.getImageData(0, 0, image.width, image.height) };
    };
    const [first, second] = [await load(a), await load(b)];
    const { width, height, data } = first.pixels;
    const other = second.pixels.data;
    const changed = new Uint8Array(width * height);
    for (let i = 0; i < width * height; i++) {
      const d = Math.max(
        Math.abs(data[i * 4] - other[i * 4]),
        Math.abs(data[i * 4 + 1] - other[i * 4 + 1]),
        Math.abs(data[i * 4 + 2] - other[i * 4 + 2]),
      );
      changed[i] = d > 3 ? 1 : 0;
    }
    let solid = 0;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let all = 1;
        for (let dy = -1; dy <= 1 && all; dy++) {
          for (let dx = -1; dx <= 1 && all; dx++) all = changed[(y + dy) * width + x + dx];
        }
        if (!all) continue;
        solid++;
        const at = (y * width + x) * 4;
        data[at] = 235;
        data[at + 1] = 30;
        data[at + 2] = 60;
      }
    }
    first.context.putImageData(first.pixels, 0, 0);
    return { solid, picture: first.canvas.toDataURL('image/png').split(',')[1] };
  })();

const counts = [];
for (let i = 0; i + 1 < shots.length; i++) {
  const { solid, picture } = await page.evaluate(compare, [shots[i], shots[i + 1]]);
  counts.push(solid);
  await writeFile(path.join(out, `frame-${String(i)}.png`), Buffer.from(shots[i], 'base64'));
  await writeFile(path.join(out, `changed-${String(i)}.png`), Buffer.from(picture, 'base64'));
}
await browser.close();
const first = [0, 1, 2].flatMap((i) => [
  path.join(out, `frame-${String(i)}.png`),
  path.join(out, `changed-${String(i)}.png`),
]);
execFileSync('magick', [
  'montage',
  ...first,
  '-tile',
  '2x3',
  '-geometry',
  '+3+3',
  path.join(out, 'sheet.png'),
]);
const total = clip.width * 2 * clip.height * 2;
console.log(
  `${software ? 'software' : 'GPU'}: pixels changed in whole patches, frame to frame, of ${String(total)}: ${counts.join(', ')}`,
);
