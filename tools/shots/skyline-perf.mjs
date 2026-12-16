// What the skyline costs to draw: the frame's draw calls and triangles (the ?hud's numbers) on the
// screens it shows on, and the frame time with the GPU off and the CPU slowed 4x (a rough stand-in
// for a budget phone: only for comparing one build with another on the same machine; the mean of
// 150 frames, as single frames land on the screen's 17 ms steps).
//
// ONLY=care,tree measures just those screens; SOFT=1 skips the draw counts.
//
//   timeout 900 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/skyline-perf.mjs http://localhost:4408 http://localhost:4407/?skyline=hills ...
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
      if (software) {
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
        row.push(`${name} ${ms.toFixed(1)} ms`);
      } else {
        const hud = await page.locator('#hud').textContent();
        row.push(`${name} ${/(\d+) draws · (\d+) tris/.exec(hud)?.slice(1).join('/') ?? hud}`);
      }
      await context.close();
    }
    console.log(
      `${software ? 'software, CPU 4x slower (mean frame)' : 'draws/tris'}  ${url.search || 'main'}:  ${row.join('  |  ')}`,
    );
  }
  await browser.close();
}
if (!process.env.SOFT) await measure(false);
await measure(true);
