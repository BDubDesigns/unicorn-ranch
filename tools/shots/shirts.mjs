// Contact sheets of the wardrobe's shirts: her at her mirror (the camera the game uses) in each,
// numbered with its name, one sheet per holiday and one of them all, to judge the Design Lab's
// holiday shirts by eye on a phone-sized screen.
//
//   npx vite --port 4341 --strictPort                       (or a preview of the build)
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/shirts.mjs --out <folder> [--url http://localhost:4341] [--only christmas,easter] \
//       [--size 360x640] [--crop 0.26,0.3,0.48,0.24]
//
// Writes <folder>/<name>.png (a crop of her in the glass, drawn 3x), <folder>/<name>-front.png
// (the mirror button's picture of her from the front), <folder>/<holiday>.jpg and all.jpg. The
// mirror's buttons are hidden for the shots, so they never cover her.
// --only is a list of name prefixes ("christmas" gets christmas-1, -2...; a name with no number is
// that one shirt); with none, every shirt with a "-<number>" in its name (the holiday ones).
// It launches a GPU browser, so it takes the e2e lock like any Playwright run.
import { mkdir, writeFile } from 'node:fs/promises';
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
const [width, height] = arg('size', '360x640').split('x').map(Number);
const only = arg('only', '').split(',').filter(Boolean);
// The crop of the screen kept, as fractions: left, top, width, height.
const crop = arg('crop', '0.26,0.3,0.48,0.24').split(',').map(Number);

const launch = {
  args: [
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ],
};
const browser = await chromium.launch(launch);
const context = await browser.newContext({
  viewport: { width, height },
  hasTouch: true,
  deviceScaleFactor: 3,
});
const page = await context.newPage();
await mkdir(out, { recursive: true });
const has = (name, value) =>
  page.waitForSelector(`body[data-${name}="${value}"]`, { state: 'attached', timeout: 40_000 });
const call = (name) => page.evaluate((n) => window[n]?.(), name);

await page.goto(`${origin}/?named&new&test&closet=all`);
await has('view', 'ready');
await call('atHome');
await has('room', 'home');
await page.waitForTimeout(800);
const at = await call('mirrorOnScreen');
await page.mouse.click(at[0], at[1]);
await has('room', 'homeMirror');
await page.waitForTimeout(1800);

const wears = await page.$$eval('#mirror-tools .wear[data-wear^="shirt:"]', (els) =>
  els.map((el) => el.dataset.wear.slice(6)),
);
const chosen = wears.filter((name) =>
  only.length > 0 ? only.some((o) => name === o || name.startsWith(`${o}-`)) : /-\d+$/.test(name),
);
const shots = [];
await page.addStyleTag({ content: '#mirror-tools { visibility: hidden !important; }' });
for (const name of chosen) {
  // Wear it by clicking its button (it may be scrolled out of reach: a script's click needs no
  // scrolling), and keep the picture on it.
  const front = await page.evaluate((n) => {
    const button = document.querySelector(`#mirror-tools .wear[data-wear="shirt:${n}"]`);
    button?.click();
    return button?.querySelector('img')?.src ?? '';
  }, name);
  await writeFile(
    path.join(out, `${name}-front.png`),
    Buffer.from(front.replace(/^data:image\/png;base64,/, ''), 'base64'),
  );
  // (Her twirl takes a moment to finish.)
  await page.waitForTimeout(2600);
  const file = path.join(out, `${name}.png`);
  await page.screenshot({
    path: file,
    clip: {
      x: crop[0] * width,
      y: crop[1] * height,
      width: crop[2] * width,
      height: crop[3] * height,
    },
  });
  shots.push({ name, file, front: path.join(out, `${name}-front.png`) });
}
await context.close();

/** One labelled sheet of these shots. */
async function sheet(title, list, file) {
  const columns = list.length <= 2 ? list.length : list.length <= 12 ? 3 : 4;
  const cells = list
    .map(
      (s) =>
        `<figure><div><img src="file://${path.resolve(s.file)}" height="230"><img src="file://${path.resolve(s.front)}" height="230"></div><figcaption>${s.name}</figcaption></figure>`,
    )
    .join('');
  const html = `<!doctype html><body style="margin:10px;font:700 28px system-ui;background:#fff">
    <h2 style="margin:4px 4px 10px">${title}</h2>
    <div style="display:grid;grid-template-columns:repeat(${String(columns)},auto);gap:10px;justify-content:start">${cells}</div>
    <style>figure{margin:0}figcaption{padding:4px;text-align:center}div{display:flex;gap:2px}img{display:block;border:1px solid #ccc;background:#f4eefa}</style></body>`;
  const html_file = file.replace(/\.jpg$/, '.html');
  await writeFile(html_file, html);
  const c = await browser.newContext({ viewport: { width: 1500, height: 600 } });
  const p = await c.newPage();
  await p.goto(`file://${path.resolve(html_file)}`);
  await p.screenshot({ path: file, type: 'jpeg', quality: 88, fullPage: true });
  await c.close();
}
const holidays = [...new Set(shots.map((s) => s.name.replace(/-\d+$/, '')))];
for (const holiday of holidays) {
  await sheet(
    holiday,
    shots.filter((s) => s.name.replace(/-\d+$/, '') === holiday),
    path.join(out, `${holiday}.jpg`),
  );
}
await sheet('all shirts', shots, path.join(out, 'all.jpg'));
await browser.close();
console.log(`${String(shots.length)} shirts: ${holidays.join(', ')}`);
