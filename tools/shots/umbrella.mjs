// Screenshots of her umbrella (data/umbrella.ts, data/umbrellas.ts): up in the rain, opening, a
// unicorn shivering in it, and a labelled contact sheet of every design.
//
//   npx vite --port 4343 --strictPort
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/umbrella.mjs --out <folder> [--url http://localhost:4343] \
//       [--sizes 360x640,568x320] [--views umbrella-rain,umbrella-opening] [--sheet] \
//       [--clip x,y,width,height --scale 4]   (a close-up of that part of the page, in CSS px)
//
// It writes <folder>/<view>-<size>.png. --sheet also writes <folder>/sheet-<size>.jpg: every
// umbrella design (the ?umbrellas=all ones) up in the rain, each a crop round her, labelled with
// its id. A GPU browser: it takes the e2e lock like any Playwright run.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args[at + 1];
};
const origin = arg('url', 'http://localhost:4343');
const out = arg('out');
if (!out) throw new Error('--out <folder> is needed');
const sizes = arg('sizes', '360x640,568x320')
  .split(',')
  .map((size) => size.split('x').map(Number));
const only = arg('views', '').split(',').filter(Boolean);
const sheet = args.includes('--sheet');
const clip = arg('clip', '').split(',').filter(Boolean).map(Number);
const scale = Number(arg('scale', '2'));
const clipBox =
  clip.length === 4 ? { x: clip[0], y: clip[1], width: clip[2], height: clip[3] } : null;

async function has(page, name, value) {
  const selector =
    value === undefined ? `body[data-${name}]` : `body[data-${name}="${String(value)}"]`;
  await page.waitForSelector(selector, { state: 'attached', timeout: 60_000 });
}
const settle = (page, ms = 900) => page.waitForTimeout(ms);
const call = (page, name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);
/** Into her room and up to her mirror, its buttons out. */
const mirror = async (page) => {
  await call(page, 'atHome');
  await has(page, 'room', 'home');
  const at = await call(page, 'mirrorOnScreen');
  await page.mouse.click(at[0], at[1]);
  await has(page, 'home', 'mirror');
  await settle(page, 1200);
};
const base = '/?named&new&test&opened&friends=midnight&weather=rain';
/** At her mirror, picks umbrella `id` (from its set's drawer): held open, or caught mid-turn. */
const hold = async (page, id, set, turning) => {
  await mirror(page);
  await page.locator('[data-wear="kind:umbrellas"]').click();
  await settle(page, 300);
  await page.locator(`[data-wear="umbrella-drawer:${set}"]`).click();
  await settle(page, 300);
  await page.locator(`[data-wear="umbrella:${id}"]`).click();
  await has(page, 'umbrella-phase', 'open');
  if (turning) {
    await has(page, 'umbrella-turning');
    await settle(page, 350);
  } else {
    await page.waitForSelector('body:not([data-umbrella-turning])', { timeout: 10_000 });
    await settle(page, 400);
  }
};

const views = {
  // Up in a shower, her chosen one (the rainbow).
  'umbrella-rain': {
    at: base,
    go: async (page) => {
      await has(page, 'umbrella-phase', 'open');
      await settle(page, 1200);
    },
  },
  // As it opens: her arm coming up, the canopy springing open.
  'umbrella-opening': {
    at: base,
    go: async (page) => {
      await has(page, 'umbrella-phase', 'opening');
      await settle(page, 450);
    },
  },
  // A unicorn shaking off the rain, then shivering (the first reaction is due 5 to 9 s in).
  'umbrella-reaction': {
    at: base,
    go: async (page) => {
      await has(page, 'rain-react');
      await settle(page, 250);
    },
  },
  // A unicorn mid-shake and mid-shiver (set off at once, caught a third of the way through).
  'rain-shake': {
    at: base,
    go: async (page) => {
      await has(page, 'umbrella-phase', 'open');
      await page.evaluate(() => window.rainReact('shake'));
      await settle(page, 380);
    },
  },
  'rain-shiver': {
    at: base,
    go: async (page) => {
      await has(page, 'umbrella-phase', 'open');
      await page.evaluate(() => window.rainReact('shiver'));
      await settle(page, 300);
    },
  },
  // Walking away from the camera under it (a tap on the ground ahead of her): is her head still in view?
  'umbrella-walking': {
    at: base,
    go: async (page) => {
      await has(page, 'umbrella-phase', 'open');
      await page.mouse.click(180, 120);
      await has(page, 'goal');
      await settle(page, 1800);
    },
  },
  // Her bedroom mirror: a new game (hair and shirts as on the Design Lab's PR, no umbrella
  // choice), two umbrellas, and everything owned (?closet=all&umbrellas=all); each with the
  // umbrellas' drawers out (the `kind:umbrellas` button, shown once she owns more than one).
  'mirror-day-one': { at: '/?named&new&test&opened', go: mirror },
  'mirror-two': {
    at: '/?named&new&test&opened&umbrellas=umbrella-christmas-1',
    go: mirror,
  },
  'mirror-two-umbrellas': {
    at: '/?named&new&test&opened&umbrellas=umbrella-christmas-1',
    go: async (page) => {
      await mirror(page);
      await page.locator('[data-wear="kind:umbrellas"]').click();
      await settle(page, 600);
    },
  },
  'mirror-everything': {
    at: '/?named&new&test&opened&closet=all&umbrellas=all',
    go: mirror,
  },
  'mirror-everything-umbrellas': {
    at: '/?named&new&test&opened&closet=all&umbrellas=all',
    go: async (page) => {
      await mirror(page);
      await page.locator('[data-wear="kind:umbrellas"]').click();
      await settle(page, 600);
    },
  },
  // Her umbrella held at the mirror, once she has picked a design (and one caught mid-turn).
  ...Object.fromEntries(
    [
      ['rainbow', 'everyday'],
      ['umbrella-base-1', 'everyday'],
      ['umbrella-christmas-1', 'christmas'],
      ['umbrella-christmas-2', 'christmas'],
      ['umbrella-halloween-1', 'halloween'],
      ['umbrella-valentines-1', 'valentines'],
    ].map(([id, set]) => [
      `mirror-held-${id.replace('umbrella-', '')}`,
      { at: '/?named&new&test&opened&umbrellas=all', go: (page) => hold(page, id, set, false) },
    ]),
  ),
  // The same, over each of the hairs she has now (it only has to look right on these: no test
  // holds hair and umbrella apart, so wild wigs can be as big as they like).
  ...Object.fromEntries(
    ['pigtails', 'loose', 'buns', 'ponytail', 'braid'].map((hair) => [
      `mirror-hair-${hair}`,
      {
        at: `/?named&new&test&opened&umbrellas=all&hair=${hair}`,
        go: (page) => hold(page, 'umbrella-christmas-1', 'christmas', false),
      },
    ]),
  ),
  'mirror-held-turning': {
    at: '/?named&new&test&opened&umbrellas=all',
    go: (page) => hold(page, 'umbrella-christmas-1', 'christmas', true),
  },
  // A holiday one, from the side (the camera turned round isn't a thing: the same angle).
  'umbrella-christmas': {
    at: `${base}&umbrella=umbrella-christmas-1`,
    go: async (page) => {
      await has(page, 'umbrella-phase', 'open');
      await settle(page, 1200);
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
const names = Object.keys(views).filter((name) => only.length === 0 || only.includes(name));
const failed = [];
await mkdir(out, { recursive: true });
const jobs = sizes.flatMap(([width, height]) => names.map((name) => ({ width, height, name })));
const run = async (width, height, at, go, file, crop = clipBox, factor = scale) => {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: true,
    deviceScaleFactor: factor,
  });
  const page = await context.newPage();
  try {
    await page.goto(origin + at);
    await has(page, 'view', 'ready');
    await go(page);
  } catch (error) {
    failed.push(`${String(width)}x${String(height)} ${file}: ${String(error).split('\n')[0]}`);
  }
  const shot = await page
    .screenshot({ ...(file ? { path: file } : {}), ...(crop ? { clip: crop } : {}) })
    .catch(() => undefined);
  await context.close();
  return shot;
};
const worker = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { width, height, name } = job;
    const view = views[name];
    const size = `${String(width)}x${String(height)}`;
    await run(width, height, view.at, view.go, path.join(out, `${name}-${size}.png`));
  }
};
await Promise.all([worker(), worker(), worker()]);

if (sheet) {
  // Every design in the rain, one crop each (round her, the middle of the screen), on one page.
  let pictures = {};
  const ids = await (async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${origin}/?named&new&test&opened&umbrellas=all`);
    await has(page, 'view', 'ready');
    const found = await page.evaluate(() => window.umbrellaDesigns?.() ?? []);
    pictures = await page.evaluate(() => window.umbrellaPictures?.() ?? {});
    await context.close();
    return found;
  })();
  for (const [width, height] of sizes) {
    const shots = [];
    const designs = [...ids];
    const take = async () => {
      for (let id = designs.shift(); id; id = designs.shift()) {
        const png = await run(
          width,
          height,
          `${base}&umbrella=${id}`,
          async (page) => {
            await has(page, 'umbrella-phase', 'open');
            await settle(page, 1500);
          },
          '',
          { x: 95, y: 205, width: 150, height: 110 },
          4,
        );
        shots.push({ id, png });
      }
    };
    await Promise.all([take(), take(), take()]);
    shots.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    const cells = shots
      .map(
        ({ id, png }) => `<figure><img src="data:image/png;base64,${png?.toString('base64') ?? ''}">
          <span class="button">${pictures[id] ?? ''}</span><figcaption>${id}</figcaption></figure>`,
      )
      .join('');
    const html = `<style>body{margin:0;background:#fff;font:14px sans-serif}
      main{display:flex;flex-wrap:wrap;gap:8px;padding:8px;width:${String(300 * 4 + 48)}px}
      figure{margin:0;position:relative}img{display:block;width:300px;height:220px}
      .button{position:absolute;right:6px;top:6px;width:76px;height:76px;padding:6px;box-sizing:border-box;border:4px solid #fff;border-radius:50%;background:#c9a8e8}
      .button svg{width:100%;height:100%;display:block}
      figcaption{padding:2px 4px;background:#eee}</style><main>${cells}</main>`;
    const context = await browser.newContext({ viewport: { width: 300 * 4 + 48, height: 400 } });
    const page = await context.newPage();
    await page.setContent(html);
    await page.waitForTimeout(500);
    const jpg = await page.screenshot({ type: 'jpeg', quality: 82, fullPage: true });
    await writeFile(path.join(out, `sheet-${String(width)}x${String(height)}.jpg`), jpg);
    await context.close();
  }
}
await browser.close();
console.log(`${String(names.length * sizes.length)} shots`);
if (failed.length > 0) {
  console.error(`Not reached:\n  ${failed.join('\n  ')}`);
  process.exitCode = 1;
}
