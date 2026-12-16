// What the skyline (and anything else) costs to draw, per screen, two ways:
//
// - On the GPU: the frame's draw calls and triangles (the ?hud's numbers), and the mean frame time
//   with the CPU slowed 4x. This is the budget phone's CPU: the frame waits on the page's own work
//   (three.js walking the scene, the draw calls), as a phone's does on its slow cores.
// - With the GPU off (software GL) and the CPU slowed 4x: the mean frame time. This one is the
//   software renderer filling pixels on the CPU; it hardly moves when the CPU is slowed (Dec 16: the
//   petting screen took 103 ms a frame unslowed, 101 ms slowed 4x), so the page's own work doesn't
//   show in it, and every pixel of sky counts far more than on a real phone's GPU.
//
// Only for comparing one build with another on the same machine (means of 150 frames, as single
// frames land on the screen's 17 ms steps). ONLY=care,tree measures just those screens; SOFT=1 skips
// the GPU pass, GPU=1 the software one.
//
//   timeout 900 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/skyline-perf.mjs http://localhost:4408 http://localhost:4407/?weather=rain ...
import { chromium } from '@playwright/test';

const targets = process.argv.slice(2);
const call = (page, name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);
const has = (page, name, value) =>
  page.waitForSelector(
    value === undefined ? `body[data-${name}]` : `body[data-${name}="${String(value)}"]`,
    { state: 'attached', timeout: 60_000 },
  );
const button = (page, name) => page.getByRole('button', { name, exact: true });
const views = {
  ranch: async () => undefined,
  map: async (page) => {
    await button(page, 'Map').click();
    await has(page, 'map-ready');
  },
  care: async (page) => {
    const at = await call(page, 'unicornOnScreen');
    await page.mouse.click(at[0], at[1]);
    await has(page, 'care-ready');
  },
  tree: async (page) => {
    await call(page, 'atTree');
    await has(page, 'tree-ready');
  },
  greenhouse: async (page) => {
    await call(page, 'atGreenhouse');
    await has(page, 'room', 'greenhouse');
  },
};

async function measure(software) {
  const browser = await chromium.launch({
    args: software
      ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
      : [
          '--use-angle=vulkan',
          '--enable-features=Vulkan',
          '--ignore-gpu-blocklist',
          '--enable-gpu',
        ],
  });
  for (const target of targets) {
    const url = new URL(target);
    const row = [];
    for (const [name, go] of Object.entries(views)) {
      if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue;
      const context = await browser.newContext({
        viewport: { width: 360, height: 640 },
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const page = await context.newPage();
      const extra = url.search ? `&${url.search.slice(1)}` : '';
      await page.goto(`${url.origin}/?named&new&test&hud&friends=midnight&carrots${extra}`);
      await has(page, 'view', 'ready');
      await go(page);
      // (A shower all the way in, if the address asks for one.)
      if (url.search.includes('weather=rain')) {
        await page.waitForSelector('body[data-rain="100"]', { state: 'attached', timeout: 60_000 });
      }
      await page.waitForTimeout(1500);
      const counts = software
        ? ''
        : `${/(\d+) draws · (\d+) tris/
            .exec(await page.locator('#hud').textContent())
            ?.slice(1)
            .join('/')} `;
      const session = await context.newCDPSession(page);
      await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      const ms = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const times = [];
            let last = performance.now();
            const tick = (now) => {
              times.push(now - last);
              last = now;
              if (times.length < 160) requestAnimationFrame(tick);
              else resolve(times.slice(10).reduce((sum, t) => sum + t, 0) / (times.length - 10));
            };
            requestAnimationFrame(tick);
          }),
      );
      row.push(`${name} ${counts}${ms.toFixed(1)} ms`);
      await context.close();
    }
    console.log(
      `${software ? 'software GL, CPU 4x slower (mean frame)' : 'GPU: draws/tris, CPU 4x slower (mean frame)'}  ${url.search || 'main'}:  ${row.join('  |  ')}`,
    );
  }
  await browser.close();
}
if (!process.env.SOFT) await measure(false);
if (!process.env.GPU) await measure(true);
