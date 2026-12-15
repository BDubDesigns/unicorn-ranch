// Every tool's landing at the aim settings (queue 43): off (direct tap), the default and the far
// right, each with her finger held where it puts the tool on its target. A pale fingertip marks the
// finger (a real one hides what's under it; this one's see-through so the ring and the spot show).
// One labelled sheet per size.
//
//   npx vite --port 4361 --strictPort &
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/aim.mjs --out <folder> [--url http://localhost:4361] \
//       [--sizes 360x640,568x320] [--tools fork,hose] [--aims 0,1,2]
//
// It writes <folder>/<size>/<tool>-<aim>.png and <folder>/<size>.jpg (the sheet: a row per tool).
import { mkdir, writeFile } from 'node:fs/promises';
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
const sizes = arg('sizes', '360x640,568x320')
  .split(',')
  .map((size) => size.split('x').map(Number));
const only = arg('tools', '').split(',').filter(Boolean);
const aims = arg('aims', '0,1,2').split(',').map(Number);

/** Waits for a test hook on <body> (data-*), to a value if one's given. */
async function has(page, name, value) {
  const selector =
    value === undefined ? `body[data-${name}]` : `body[data-${name}="${String(value)}"]`;
  await page.waitForSelector(selector, { state: 'attached', timeout: 40_000 });
}
const call = (page, name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);
const settle = (page, ms = 900) => page.waitForTimeout(ms);
const button = (page, name) => page.getByRole('button', { name, exact: true });
const middle = async (locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Not on the screen');
  return [box.x + box.width / 2, box.y + box.height / 2];
};

/** A finger held down: touch at `from`, moved to `to` (or to wherever `to()` says) at a finger's pace. */
async function hold(cdp, page, from, to, moves = 12) {
  const p = (x, y) => ({ touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', ...p(from[0], from[1]) });
  let at = from;
  for (let i = 1; i <= moves; i++) {
    await page.waitForTimeout(30);
    const target = typeof to === 'function' ? await to() : to;
    at = [
      from[0] + (target[0] - from[0]) * (i / moves),
      from[1] + (target[1] - from[1]) * (i / moves),
    ];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', ...p(at[0], at[1]) });
  }
  return at;
}

/** The valve at a tap opened all the way (anticlockwise round its wheel), the water on. */
async function openValve(page) {
  const [wx, wy] = await call(page, 'wheelAt');
  await page.mouse.move(wx - 30, wy);
  await page.mouse.down();
  for (let i = 1; i <= 40; i++) {
    if (i % 2 === 0 && (await page.locator('body').getAttribute('data-valve')) === '100') break;
    const a = Math.PI - (i / 2) * Math.PI;
    await page.mouse.move(wx + Math.cos(a) * 30, wy + Math.sin(a) * 30);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
}

/** Into care with her unicorn up close. */
async function care(page) {
  await page.evaluate(() => {
    const [x, y] = window.unicornOnScreen();
    window.__tap = [x, y];
  });
  const at = await page.evaluate(() => window.__tap);
  await page.mouse.click(at[0], at[1]);
  await has(page, 'care-ready');
  await settle(page);
}

/** Each tool: its address, and how to hold her finger so it lands on its target (returns where). */
const tools = {
  fork: {
    go: async (page, cdp) => {
      await call(page, 'atManger');
      await has(page, 'hay-ready');
      await settle(page);
      const pile = await call(page, 'forkAt', 1.15, 0);
      return hold(cdp, page, pile, () => call(page, 'forkAt', -0.2, 0.9));
    },
  },
  hose: {
    go: async (page, cdp) => {
      await call(page, 'atTrough');
      await has(page, 'water-ready');
      await settle(page, 600);
      // The valve opened, then the hose aimed into the trough.
      await openValve(page);
      const to = await call(page, 'troughAt');
      return hold(cdp, page, [to[0], to[1] + 40], () => call(page, 'troughAt'));
    },
  },
  'hose-orchard': {
    go: async (page, cdp) => {
      await call(page, 'atTap');
      await has(page, 'hose-ready');
      await settle(page, 600);
      await openValve(page);
      const to = await call(page, 'rootsAt');
      return hold(cdp, page, [to[0], to[1] + 40], () => call(page, 'rootsAt'));
    },
  },
  apple: {
    at: '/?named&new&test&basket=red:3,green:1',
    go: async (page, cdp) => {
      await care(page);
      await button(page, 'Apples').click();
      await settle(page, 500);
      const chip = await middle(page.locator('[data-apple="red"]').first());
      return hold(cdp, page, chip, () => call(page, 'mouthAt'), 14);
    },
  },
  brush: {
    go: async (page, cdp) => {
      await call(page, 'setNeeds', 0, { thirst: 0 });
      await care(page);
      await button(page, 'Brush').click();
      await has(page, 'held', 'brush');
      const at = await call(page, 'strokeAt');
      return hold(cdp, page, [at[0] - 30, at[1]], at, 6);
    },
  },
  shovel: {
    at: '/?named&new&test&seed=green',
    go: async (page, cdp) => {
      await call(page, 'atPlot', 0);
      await has(page, 'plant-ready');
      await settle(page);
      await button(page, 'Shovel').click();
      const to = await call(page, 'workAt', 0, 0, -0.05);
      return hold(cdp, page, [to[0], to[1] - 30], to, 6);
    },
  },
  'tree-seed': {
    at: '/?named&new&test&seed=green',
    go: async (page, cdp, height) => {
      await call(page, 'atPlot', 0);
      await has(page, 'plant-ready');
      await settle(page);
      // The hole dug first (strokes down the plot with the shovel), then the seed's basket opens.
      await button(page, 'Shovel').click();
      for (let stroke = 0; stroke < 14; stroke++) {
        if ((await page.locator('body').getAttribute('data-plot-0')) === 'dug') break;
        const [x, y] = await call(page, 'workAt', 0, stroke % 2 ? 0.08 : -0.04, -0.25);
        await hold(cdp, page, [x, y], [x, y + height * 0.25], 8);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(100);
      }
      await has(page, 'plot-0', 'dug');
      await settle(page, 500);
      const chip = await middle(page.locator('#tray [data-seed]').first());
      return hold(cdp, page, chip, () => call(page, 'holeAt', 0), 14);
    },
  },
  seed: {
    at: '/?named&new&test&cropseeds',
    go: async (page, cdp) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
      const from = await call(page, 'greenhouseOnScreen', 'seeds', 0, 0, 0);
      return hold(cdp, page, from, () => call(page, 'greenhouseOnScreen', 'sow', 0, 1, 0), 14);
    },
  },
  can: {
    at: '/?named&new&test&carrots',
    go: async (page, cdp) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
      const from = await call(page, 'greenhouseOnScreen', 'can', 0, 0, 0);
      return hold(cdp, page, from, () => call(page, 'greenhouseOnScreen', 'pour', 0, 1, 0), 14);
    },
  },
};

const browser = await chromium.launch({
  args: [
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ],
});
const names = Object.keys(tools).filter((name) => only.length === 0 || only.includes(name));
const failed = [];

for (const [width, height] of sizes) {
  const size = `${String(width)}x${String(height)}`;
  const folder = path.join(out, size);
  await mkdir(folder, { recursive: true });
  const jobs = names.flatMap((name) => aims.map((aim) => ({ name, aim })));
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { name, aim } = job;
      const tool = tools[name];
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      const file = path.join(folder, `${name}-${String(aim)}.png`);
      try {
        const at = (tool.at ?? '/?named&new&test') + `&aim=${String(aim)}`;
        await page.goto(origin + at);
        await has(page, 'view', 'ready');
        const finger = await tool.go(page, cdp, height);
        await settle(page, 400);
        // The fingertip marked, see-through.
        await page.evaluate(([x, y]) => {
          const dot = document.createElement('div');
          Object.assign(dot.style, {
            position: 'fixed',
            left: `${String(x - 17)}px`,
            top: `${String(y - 17)}px`,
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            background: 'rgb(247 215 196 / 45%)',
            border: '2px dashed rgb(120 60 40 / 80%)',
            zIndex: '99',
            pointerEvents: 'none',
          });
          document.body.append(dot);
        }, finger);
        await page.screenshot({ path: file });
      } catch (error) {
        failed.push(`${size} ${name} ${String(aim)}: ${String(error).split('\n')[0]}`);
        await page.screenshot({ path: file }).catch(() => undefined);
      }
      await context.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  // The sheet: a row per tool, off / default / far right across.
  const shown = Math.min(width, 360);
  const label = (aim) => (aim === 0 ? 'off' : aim === 1 ? 'default 10%' : `${String(aim * 10)}%`);
  const rows = names
    .map(
      (name) =>
        `<h4>${name}</h4><div class="row">${aims
          .map(
            (aim) =>
              `<figure><figcaption>${label(aim)}</figcaption><img src="file://${path.resolve(folder, `${name}-${String(aim)}.png`)}" width="${String(shown)}"></figure>`,
          )
          .join('')}</div>`,
    )
    .join('');
  const sheet = `<!doctype html><body style="margin:8px;font:600 15px system-ui;background:#fff">
    <h3 style="margin:4px">${size}: where each tool lands, aim off / default / far right</h3>${rows}
    <style>h4{margin:10px 4px 2px}.row{display:flex;gap:8px}figure{margin:0}figcaption{padding:2px 4px}img{display:block}</style></body>`;
  const html = path.join(out, `${size}.html`);
  await writeFile(html, sheet);
  const context = await browser.newContext({
    viewport: { width: aims.length * (shown + 8) + 16, height: 600 },
  });
  const page = await context.newPage();
  await page.goto(`file://${path.resolve(html)}`);
  await page.screenshot({
    path: path.join(out, `${size}.jpg`),
    type: 'jpeg',
    quality: 82,
    fullPage: true,
  });
  await context.close();
  console.log(`${size}: ${String(names.length)} tools`);
}
await browser.close();
if (failed.length > 0) {
  console.error(`Not reached:\n  ${failed.join('\n  ')}`);
  process.exitCode = 1;
}
