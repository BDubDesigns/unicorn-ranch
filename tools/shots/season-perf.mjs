// What the season costs a frame (data/seasons.ts): draws and triangles from the ?hud readout, and the
// median frame time over a few seconds, with and without it, on the ranch's follow camera and the
// map's overview. Software-drawn 3D (no GPU: the frame time is the drawing's cost, a stand-in for a
// budget phone's), and with the page's CPU slowed 4x (--throttle 4) if you ask.
//
//   npx vite --port 4344 --strictPort
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/season-perf.mjs [--url http://localhost:4344] [--rounds 3] [--gpu]
//
// It prints a table. It takes the e2e lock like any Playwright run.
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args[at + 1];
};
const origin = arg('url', 'http://localhost:4344');
const rounds = Number(arg('rounds', '3'));
const throttle = Number(arg('throttle', '1'));
const gpu = args.includes('--gpu');

const configs = [
  { name: 'no season', query: 'season=off' },
  { name: 'rain (the existing weather)', query: 'season=off&weather=rain' },
  { name: 'christmas, no snow', query: 'season=christmas&greeting=off&snow=0' },
  { name: 'christmas, light snow', query: 'season=christmas&greeting=off' },
  { name: 'christmas, full snow', query: 'season=christmas&greeting=off&snow=1' },
];
const views = ['ranch', 'map'];

const browser = await chromium.launch({
  args: gpu
    ? ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--enable-gpu']
    : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

/** One run: the readout's draws and triangles, and the mean frame time (ms) over `seconds`. */
async function measure(config, view, seconds = 6) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  if (throttle > 1) {
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  }
  await page.goto(`${origin}/?named&new&test&hud&friends=midnight&${config.query}`);
  await page.waitForSelector('body[data-view="ready"]', { timeout: 90_000 });
  if (view === 'map') {
    await page.getByRole('button', { name: 'Map', exact: true }).click();
    await page.waitForSelector('body[data-map-ready]', { timeout: 60_000 });
  }
  await page.waitForTimeout(2500);
  const frames = await page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        const times = [];
        let last = performance.now();
        const end = last + ms;
        const tick = (now) => {
          times.push(now - last);
          last = now;
          if (now < end) requestAnimationFrame(tick);
          else resolve(times);
        };
        requestAnimationFrame(tick);
      }),
    seconds * 1000,
  );
  const hud = (await page.locator('#hud').textContent()) ?? '';
  await context.close();
  // The mean frame time (the median of a paced run is a multiple of the screen's 16.7 ms).
  const median = frames.reduce((sum, ms) => sum + ms, 0) / Math.max(1, frames.length);
  const draws = Number(/(\d+) draws/.exec(hud)?.[1]);
  const tris = Number(/(\d+) tris/.exec(hud)?.[1]);
  return { median, draws, tris };
}

const results = new Map();
for (let round = 0; round < rounds; round++) {
  for (const view of views) {
    for (const config of configs) {
      const key = `${view} · ${config.name}`;
      const run = await measure(config, view);
      const list = results.get(key) ?? [];
      list.push(run);
      results.set(key, list);
    }
  }
}
await browser.close();
const med = (list, field) => {
  const sorted = list.map((r) => r[field]).sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};
console.log(
  `${gpu ? 'GPU' : 'software'} drawing, CPU x${String(throttle)}, ${String(rounds)} rounds`,
);
console.log('view · config'.padEnd(36), 'draws', 'tris', ' mean frame ms');
for (const [key, list] of results) {
  console.log(
    key.padEnd(36),
    String(med(list, 'draws')).padStart(5),
    String(med(list, 'tris')).padStart(6),
    med(list, 'median').toFixed(1).padStart(10),
    `  (${list.map((r) => r.median.toFixed(1)).join(', ')})`,
  );
}
