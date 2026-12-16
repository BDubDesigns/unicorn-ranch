// Every element's box on the page in a set of views, as JSON: run it against two builds (main and
// a branch) and diff the files to prove a layout change left a screen size alone.
//
//   node tools/shots/boxes.mjs --url http://localhost:4324 --sizes 360x640,412x915 > branch.json
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args[at + 1];
};
const origin = arg('url', 'http://localhost:4324');
const sizes = arg('sizes', '360x640,412x915,360x560')
  .split(',')
  .map((size) => size.split('x').map(Number));

async function has(page, name, value) {
  const selector =
    value === undefined ? `body[data-${name}]` : `body[data-${name}="${String(value)}"]`;
  await page.waitForSelector(selector, { state: 'attached', timeout: 40_000 });
}
const call = (page, name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);
async function tapAt(page, name) {
  const at = await call(page, name);
  await page.mouse.click(at[0], at[1]);
}

const views = {
  ranch: { go: async () => undefined },
  card: {
    go: async (page) => {
      await page.getByRole('button', { name: /Your unicorn/ }).click();
      await has(page, 'card', 0);
    },
  },
  apples: {
    at: '/?named&new&test&basket=red:3,green:1,gold:2',
    go: async (page) => {
      await tapAt(page, 'unicornOnScreen');
      await has(page, 'care-ready');
      await page.getByRole('button', { name: 'Apples', exact: true }).click();
    },
  },
  levelup: {
    at: '/?named&new&test&hearts=4',
    go: async (page) => {
      await call(page, 'setHearts', 0, 5);
      await has(page, 'offer');
    },
  },
  // ?opened skips the opening (queue 31), so the first unicorn is named from the ranch as before.
  naming: {
    at: '/?new&test&opened',
    go: async (page) => {
      await page.mouse.click(30, 200);
      await has(page, 'naming', 0);
    },
  },
  mirror: {
    at: '/?named&new&test&hearts=40',
    go: async (page) => {
      await call(page, 'atStable');
      await has(page, 'room', 'stable');
      await page.waitForTimeout(800);
      await tapAt(page, 'mirrorOnScreen');
      await has(page, 'room', 'mirror');
    },
  },
  'house-mirror': {
    at: '/?named&new&test&closet=loose,buns,braid,sunny,hearts,stars,snowflake',
    go: async (page) => {
      await call(page, 'atHome');
      await has(page, 'room', 'home');
      await page.waitForTimeout(800);
      await tapAt(page, 'mirrorOnScreen');
      await has(page, 'room', 'homeMirror');
    },
  },
  school: {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'atSchool');
      await has(page, 'lesson', 'ask');
    },
  },
  reading: {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'nextLesson', 'reading', true);
      await has(page, 'lesson', 'ask');
    },
  },
  spelling: {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'nextLesson', 'spelling', true);
      await has(page, 'lesson', 'ask');
    },
  },
  book: {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'giveStars', 3);
      await call(page, 'atSchool');
      await has(page, 'lesson', 'ask');
      await call(page, 'openBook');
      await has(page, 'book', 'pick');
    },
  },
};

const browser = await chromium.launch();
const result = {};
for (const [width, height] of sizes) {
  for (const [name, view] of Object.entries(views)) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
    const page = await context.newPage();
    await page.goto(origin + (view.at ?? '/?named&new&test'));
    await has(page, 'view', 'ready');
    await view.go(page);
    // Animations finished (pops, slides), so every box is where it ends up.
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        if (animation.effect?.getComputedTiming().iterations !== Infinity) animation.finish();
        else animation.cancel();
      }
    });
    result[`${String(width)}x${String(height)} ${name}`] = await page.evaluate(() => {
      const boxes = [];
      for (const el of document.body.querySelectorAll('*')) {
        if (el.closest('svg') && el.tagName !== 'svg') continue;
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (style.display === 'none' || (r.width === 0 && r.height === 0)) continue;
        // A mirror's buttons are in groups on the branch (boxes of their own only sideways).
        if (el.classList.contains('group') || el.id === 'turn') continue;
        const round = (n) => Math.round(n * 10) / 10;
        const key = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}.${[...el.classList].join('.')}`;
        boxes.push(
          `${key} ${round(r.x)},${round(r.y)} ${round(r.width)}x${round(r.height)} ${style.fontSize} ${style.borderTopWidth} ${style.paddingTop}`,
        );
      }
      return boxes;
    });
    await context.close();
  }
}
await browser.close();
console.log(JSON.stringify(result, null, 1));
