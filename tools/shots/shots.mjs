// Screenshots of every view at every screen size, one labelled sheet per size: the way to judge a
// layout change on every screen at once (a phone upright and sideways, a tablet, a laptop).
//
//   npm run dev -- --port 4324 --strictPort          (or a preview of the build)
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/shots.mjs --out <folder> [--url http://localhost:4324] \
//       [--sizes 640x360,844x390] [--views ranch,care] [--turn]
//
// It writes <folder>/<size>/<view>.png and <folder>/<size>.jpg (the sheet). --turn also takes each
// view after turning the phone there (upright first, then to the size), to show a turn mid-chore
// keeps her place. It launches a GPU browser, so it takes the e2e lock like any Playwright run.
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
const sizes = arg('sizes', '360x640,640x360,844x390,1024x768,1280x800')
  .split(',')
  .map((size) => size.split('x').map(Number));
const only = arg('views', '').split(',').filter(Boolean);
const turn = args.includes('--turn');

const body = (page) => page.locator('body');
/** Waits for a test hook on <body> (data-*), to a value if one's given. */
async function has(page, name, value) {
  const selector =
    value === undefined ? `body[data-${name}]` : `body[data-${name}="${String(value)}"]`;
  await page.waitForSelector(selector, { state: 'attached', timeout: 40_000 });
}
const call = (page, name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);
const button = (page, name) => page.getByRole('button', { name, exact: true });
/** A tap where a ?test hook says something is on the screen. */
async function tapAt(page, name, ...rest) {
  const at = await call(page, name, ...rest);
  if (!at) throw new Error(`${name} has nothing on the screen`);
  await page.mouse.click(at[0], at[1]);
}
/** Lets the camera and the page's animations settle. */
const settle = (page, ms = 900) => page.waitForTimeout(ms);
/** Waits till `check` (run on the page) holds. */
const until = (page, check) => page.waitForFunction(check, undefined, { timeout: 40_000 });
/** Strokes the unicorn up close at a finger's pace till `done` (run on the page) holds. */
async function strokeTill(page, done, most = 800) {
  const [x, y] = await call(page, 'strokeAt');
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 0; i < most && !(await page.evaluate(done)); i++) {
    await page.mouse.move(x + Math.sin(i / 6) * 40, y - 20 + Math.cos(i / 12) * 20);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
}
/** The opening (?quick) on to its care job: up close, petted full of love, named. */
async function openingToCare(page) {
  await has(page, 'cue', 'unicorn');
  await tapAt(page, 'unicornOnScreen');
  await has(page, 'care-ready');
  await strokeTill(page, () => document.body.dataset.opening !== 'pet');
  await has(page, 'naming', 0);
  await page.locator('#naming .name').first().click();
  await button(page, 'Keep this name').click();
  await has(page, 'cue', 'trough');
}

/** Every view: the address it starts from, and how to get there once the page is ready. */
const views = {
  // The title screen (queue 30): loading (?title=loading holds the bar), ready with Play, and
  // mid-tour inside the barn (?tourAt).
  'title-loading': {
    at: '/?new&test&title=loading',
    go: async (page) => settle(page, 1500),
  },
  title: {
    at: '/?new&test&title',
    go: async (page) => {
      await has(page, 'title', 'ready');
      await settle(page, 1500);
    },
  },
  'title-tour': {
    at: '/?new&test&title&tourAt=22',
    go: async (page) => {
      await has(page, 'title', 'ready');
      await settle(page, 1500);
    },
  },
  ranch: { go: async (page) => settle(page, 300) },
  'ranch-two': {
    go: async (page) => {
      await call(page, 'befriend');
      await has(page, 'tabs', 2);
      await settle(page);
    },
  },
  map: {
    go: async (page) => {
      await button(page, 'Map').click();
      await has(page, 'map-ready');
    },
  },
  card: {
    go: async (page) => {
      await page.getByRole('button', { name: /Your unicorn/ }).click();
      await has(page, 'card', 0);
      await settle(page, 300);
    },
  },
  care: {
    at: '/?named&new&test&basket=red:3,green:1',
    go: async (page) => {
      await tapAt(page, 'unicornOnScreen');
      await has(page, 'care-ready');
      await settle(page);
    },
  },
  'care-apples': {
    at: '/?named&new&test&basket=red:3,green:1,gold:2',
    go: async (page) => {
      await tapAt(page, 'unicornOnScreen');
      await has(page, 'care-ready');
      await button(page, 'Apples').click();
      await settle(page);
    },
  },
  // A strawberry in her hand at her unicorn's mouth (queue 35), from the treats row.
  'care-strawberry': {
    at: '/?named&new&test&basket=strawberry:2,carrot:1',
    go: async (page) => {
      await tapAt(page, 'unicornOnScreen');
      await has(page, 'care-ready');
      await button(page, 'Apples').click();
      await settle(page, 400);
      const chip = await page.locator('[data-apple="strawberry"]').boundingBox();
      if (!chip) throw new Error('No strawberry chip');
      await page.mouse.move(chip.x + chip.width / 2, chip.y + chip.height / 2);
      await page.mouse.down();
      await page.mouse.move(chip.x + chip.width / 2, chip.y - 120, { steps: 8 });
      await settle(page, 500);
    },
  },
  'care-thought': {
    go: async (page) => {
      await call(page, 'setNeeds', 0, { thirst: 1 });
      await tapAt(page, 'unicornOnScreen');
      await has(page, 'care-ready');
      await settle(page, 4000);
    },
  },
  trough: {
    go: async (page) => {
      await call(page, 'atTrough');
      await has(page, 'water-ready');
      await settle(page);
    },
  },
  hay: {
    go: async (page) => {
      await call(page, 'atManger');
      await has(page, 'hay-ready');
      await settle(page);
    },
  },
  orchard: {
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'tree-ready');
      await button(page, 'Done').click({ force: true });
      await has(page, 'camera', 'follow');
      await settle(page, 1500);
    },
  },
  tree: {
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'tree-ready');
      await settle(page);
    },
  },
  // Crates (queue 47). The apple crates, a farm stand behind the tap (queue 46), from the map there
  // (the whole orchard) empty, with a few and full, and from the follow camera at the tree; the greenhouse's
  // crate for each crop with a few, just before and after a strawberry's picked, and full.
  ...Object.fromEntries(
    [
      ['empty', ''],
      ['few', '&basket=red:4,green:2'],
      ['full', '&basket=red:9,green:9,golden:9'],
    ].map(([name, basket]) => [
      `orchard-crates-${name}`,
      {
        at: `/?named&new&test${basket}`,
        go: async (page) => {
          await call(page, 'atTree');
          await has(page, 'tree-ready');
          await button(page, 'Done').click({ force: true });
          await has(page, 'camera', 'follow');
          await button(page, 'Map').click();
          await has(page, 'map-ready');
          await settle(page, 1200);
        },
      },
    ]),
  ),
  'orchard-crates': {
    at: '/?named&new&test&basket=red:9,green:3',
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'tree-ready');
      await button(page, 'Done').click({ force: true });
      await has(page, 'camera', 'follow');
      await settle(page, 1500);
    },
  },
  'greenhouse-crates-before': {
    at: '/?named&new&test&carrots&strawberries&basket=carrot:3,strawberry:2',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
    },
  },
  'greenhouse-crates-after': {
    at: '/?named&new&test&carrots&strawberries&basket=carrot:3,strawberry:2',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
      // A strawberry picked: it lands in its own crate, and the carrots stay put.
      await tapAt(page, 'greenhouseOnScreen', 'berry', 1, 1, 0);
      await settle(page, 1500);
    },
  },
  'greenhouse-crates-full': {
    at: '/?named&new&test&carrots&strawberries&basket=carrot:10,strawberry:8',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
    },
  },
  tap: {
    go: async (page) => {
      await call(page, 'atTap');
      await has(page, 'hose-ready');
      await settle(page);
    },
  },
  planting: {
    at: '/?named&new&test&seed=green',
    go: async (page) => {
      await call(page, 'atPlot', 0);
      await has(page, 'plant-ready');
      await settle(page);
    },
  },
  fence: {
    at: '/?named&new&test&basket=red:3,green:1',
    go: async (page) => {
      await call(page, 'callWild');
      await has(page, 'wild');
      await button(page, 'Map').click();
      await has(page, 'map-ready');
      await tapAt(page, 'wildOnScreen');
      await has(page, 'befriending');
      await has(page, 'care-ready');
      await settle(page);
    },
  },
  // Cotton Candy (queue 27) at the fence, wanting a green apple.
  'fence-cotton': {
    at: '/?named&new&test&friends=midnight&basket=red:1,green:3',
    go: async (page) => {
      await call(page, 'callWild', 'cottonCandy');
      await has(page, 'wild');
      await button(page, 'Map').click();
      await has(page, 'map-ready');
      await tapAt(page, 'wildOnScreen');
      await has(page, 'befriending');
      await has(page, 'care-ready');
      await settle(page);
    },
  },
  // Cotton Candy one of hers, out on the ranch with her first (her flower mark on her flank).
  'ranch-cotton': {
    at: '/?named&new&test&friends=cottonCandy',
    go: async (page) => {
      await has(page, 'tabs', 2);
      await settle(page);
    },
  },
  // Honeydrop (queue 33) at the fence, wanting a golden apple, her hooves sparkling.
  'fence-honey': {
    at: '/?named&new&test&friends=midnight&basket=red:1,golden:3',
    go: async (page) => {
      await call(page, 'callWild', 'honeydrop');
      await has(page, 'wild');
      await button(page, 'Map').click();
      await has(page, 'map-ready');
      await tapAt(page, 'wildOnScreen');
      await has(page, 'befriending');
      await has(page, 'care-ready');
      await settle(page);
    },
  },
  // Honeydrop one of hers, out on the ranch with her first (her honey drop mark on her flank).
  'ranch-honey': {
    at: '/?named&new&test&friends=honeydrop',
    go: async (page) => {
      await has(page, 'tabs', 2);
      await settle(page);
    },
  },
  // Sunnysnap (queue 34) at the fence wanting a carrot, and one of hers on the ranch.
  'fence-sunnysnap': {
    at: '/?named&new&test&basket=carrot:3',
    go: async (page) => {
      await call(page, 'callWild', 'sunnysnap');
      await has(page, 'wild');
      await button(page, 'Map').click();
      await has(page, 'map-ready');
      await tapAt(page, 'wildOnScreen');
      await has(page, 'befriending');
      await has(page, 'care-ready');
      await settle(page);
    },
  },
  // Stood side-on just ahead of her, where the camera looks, so her green mane and tail show.
  'ranch-sunnysnap': {
    at: '/?named&new&test&friends=sunnysnap',
    go: async (page) => {
      await has(page, 'tabs', 2);
      await page.evaluate(() => {
        const [x, z] = window.lead();
        window.standUnicorn(0, x + 1.8, z - 1.2, Math.PI / 2);
        window.standUnicorn(1, x - 1.2, z + 1.6, Math.PI / 2);
      });
      await settle(page, 1500);
    },
  },
  barn: {
    go: async (page) => {
      await call(page, 'atStable');
      await has(page, 'room', 'stable');
      await settle(page, 1500);
    },
  },
  // The barn's stalls (queue 10): stand-ins resting (?guests), one stepped forward with 🪞 and ☀️,
  // the "who goes to rest?" card from the barn, and a new friend's card on the ranch.
  stalls: {
    at: '/?named&test&guests=3',
    go: async (page) => {
      await call(page, 'atStable');
      await has(page, 'room', 'stable');
      await settle(page, 1200);
      await tapAt(page, 'unicornInside', 'guest1');
      await has(page, 'forward', 'guest1');
      await settle(page, 1200);
    },
  },
  // Six resting: the row's arrows at its edges, then slid on to the far end.
  'stall-row': {
    at: '/?named&test&guests=6',
    go: async (page) => {
      await call(page, 'atStable');
      await has(page, 'room', 'stable');
      await has(page, 'row-arrows', 'left');
      await settle(page, 1200);
    },
  },
  'stall-row-end': {
    at: '/?named&test&guests=6',
    go: async (page) => {
      await call(page, 'atStable');
      await has(page, 'room', 'stable');
      await has(page, 'row-arrows', 'left');
      for (let i = 0; i < 8; i++) {
        if ((await body(page).getAttribute('data-row-arrows')) === 'right') break;
        await button(page, 'On along the stalls').click();
        await settle(page, 900);
      }
      await settle(page, 600);
    },
  },
  'rest-card': {
    at: '/?named&test&guests=3',
    go: async (page) => {
      await call(page, 'atStable');
      await has(page, 'room', 'stable');
      await settle(page, 1200);
      await tapAt(page, 'unicornInside', 'guest1');
      await has(page, 'forward', 'guest1');
      await button(page, 'Go outside').click();
      await has(page, 'resting', 'guest1');
      await settle(page);
    },
  },
  'new-friend': {
    at: '/?named&test&arrive',
    go: async (page) => {
      await has(page, 'resting', 'guest1');
      await settle(page);
    },
  },
  mirror: {
    at: '/?named&new&test&hearts=40',
    go: async (page) => {
      await call(page, 'atStable');
      await has(page, 'room', 'stable');
      await settle(page, 800);
      await tapAt(page, 'mirrorOnScreen');
      await has(page, 'room', 'mirror');
      await settle(page, 1800);
    },
  },
  house: {
    go: async (page) => {
      await call(page, 'atHome');
      await has(page, 'room', 'home');
      await settle(page, 1500);
    },
  },
  'house-mirror': {
    at: '/?named&new&test&closet=loose,buns,braid,sunny,hearts,stars,snowflake',
    go: async (page) => {
      await call(page, 'atHome');
      await has(page, 'room', 'home');
      await settle(page, 800);
      await tapAt(page, 'mirrorOnScreen');
      await has(page, 'room', 'homeMirror');
      await settle(page, 1800);
    },
  },
  // Her mirror's shirt drawers (Design Lab, Dec 17): a new game's (everyday only, so no tabs), Everyday and Christmas with the
  // Christmas drawer open, and every drawer with every shirt (rows that scroll, with their arrows).
  'house-mirror-default': {
    at: '/?named&new&test',
    go: async (page) => {
      await call(page, 'atHome');
      await has(page, 'room', 'home');
      await settle(page, 800);
      await tapAt(page, 'mirrorOnScreen');
      await has(page, 'room', 'homeMirror');
      await settle(page, 1800);
    },
  },
  'house-mirror-christmas': {
    at: '/?named&new&test&closet=christmas-1,christmas-2,christmas-3,christmas-4,christmas-5',
    go: async (page) => {
      await call(page, 'atHome');
      await has(page, 'room', 'home');
      await settle(page, 800);
      await tapAt(page, 'mirrorOnScreen');
      await has(page, 'room', 'homeMirror');
      await settle(page, 1200);
      await page.locator('#mirror-tools [data-wear="drawer:christmas"]').click();
      await settle(page, 1200);
    },
  },
  'house-mirror-all': {
    at: '/?named&new&test&closet=all',
    go: async (page) => {
      await call(page, 'atHome');
      await has(page, 'room', 'home');
      await settle(page, 800);
      await tapAt(page, 'mirrorOnScreen');
      await has(page, 'room', 'homeMirror');
      await settle(page, 1800);
    },
  },
  // The greenhouse (queue 34): inside with its beds ready to tug, and the orchard's map with its
  // bubble over the roof.
  greenhouse: {
    at: '/?named&new&test&carrots&basket=carrot:2',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
    },
  },
  // The bench before and after the sticker book's seeds (queue 41): bare in a fresh game, the
  // carrots' basket (row 2's prize), then the strawberries' beside it (row 5's).
  'greenhouse-bare': {
    at: '/?named&new&test',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
    },
  },
  'greenhouse-carrot-seeds': {
    at: '/?named&new&test&cropseeds=carrot',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
    },
  },
  'greenhouse-both-seeds': {
    at: '/?named&new&test&cropseeds',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
    },
  },
  // Growing at the normal pace (so the rings hold still for the shot): a thirsty seed, one just
  // watered (its ring nearly full), one halfway (half), and leaves three quarters there.
  'greenhouse-growing': {
    at: '/?named&new&test&cropseeds',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      for (const [spot, seconds] of [
        [0, 0],
        [1, 6],
        [2, 54],
        [3, 90],
      ]) {
        await call(page, 'plantAt', 0, spot);
        if (seconds > 0) await call(page, 'growCrops', seconds, 0, spot);
      }
      await settle(page, 1200);
    },
  },
  // Strawberries (queue 35): the carrot bed and both strawberry jars ready, two berries in her
  // basket.
  strawberries: {
    at: '/?named&new&test&carrots&strawberries&basket=strawberry:2',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
    },
  },
  // The strawberry jars growing at the normal pace, each with its ring: sprouts in the top and the
  // pockets a while after its watering, and one in flower nearly ripe; carrots growing beside them.
  'strawberries-growing': {
    at: '/?named&new&test&cropseeds',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      for (const [spot, seconds] of [
        [0, 15],
        [1, 50],
      ]) {
        await call(page, 'plantAt', 1, spot);
        if (seconds > 0) await call(page, 'growCrops', seconds, 1, spot);
      }
      for (const [spot, seconds] of [
        [1, 10],
        [4, 40],
      ]) {
        await call(page, 'plantAt', 0, spot);
        await call(page, 'growCrops', seconds, 0, spot);
      }
      await settle(page, 1200);
    },
  },
  // A strawberry mid-pick: tapped off its bush, swelling with its sparkles on its way to her basket.
  'strawberry-tap': {
    at: '/?named&new&test&strawberries',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 1200);
      await tapAt(page, 'greenhouseOnScreen', 'berry', 1, 1, 0);
      await page.waitForTimeout(170);
    },
  },
  // A jar picked bare stays (Brandon, Dec 12): the back jar's plants back to their leaves, thirsty
  // (its water drop over it); the front one's watered again and in flower (its ring), after it was
  // picked bare too.
  'strawberries-regrow': {
    at: '/?named&new&test&strawberries',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 800);
      for (const spot of [0, 1]) {
        for (let picked = 0; picked < 3; picked++) {
          await tapAt(page, 'greenhouseOnScreen', 'berry', 1, spot, 0);
          await page.waitForTimeout(250);
        }
      }
      await has(page, 'treats', 'strawberry:6');
      await call(page, 'growCrops', 40, 1, 1);
      await settle(page, 1500);
    },
  },
  // Berrybelle (queue 35) at the fence wanting a strawberry, her reveal card, and one of hers.
  'fence-berrybelle': {
    at: '/?named&new&test&basket=strawberry:3',
    go: async (page) => {
      await call(page, 'callWild', 'berrybelle');
      await has(page, 'wild');
      await button(page, 'Map').click();
      await has(page, 'map-ready');
      await tapAt(page, 'wildOnScreen');
      await has(page, 'befriending');
      await has(page, 'care-ready');
      await settle(page);
    },
  },
  'reveal-berrybelle': {
    at: '/?named&new&test&friends=midnight&strawberries',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'room', 'greenhouse');
      await settle(page, 800);
      await tapAt(page, 'greenhouseOnScreen', 'berry', 1, 0, 0);
      await has(page, 'treats', 'strawberry:1');
      await button(page, 'Go out').click();
      await page.waitForSelector('body:not([data-greenhouse])', { timeout: 20_000 });
      await call(page, 'goHome');
      await has(page, 'intro-card');
      await settle(page, 700);
    },
  },
  // (Stood side-on by Lara, as Sunnysnap is, so her coat and mane show.)
  'ranch-berrybelle': {
    at: '/?named&new&test&friends=berrybelle',
    go: async (page) => {
      await has(page, 'tabs', 2);
      await page.evaluate(() => {
        const [x, z] = window.lead();
        window.standUnicorn(0, x + 1.8, z - 1.2, Math.PI / 2);
        window.standUnicorn(1, x - 1.2, z + 1.6, Math.PI / 2);
      });
      await settle(page, 1500);
    },
  },
  'greenhouse-outside': {
    at: '/?named&new&test&carrots',
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'tree-ready');
      await button(page, 'Done').click({ force: true });
      await has(page, 'camera', 'follow');
      await button(page, 'Map').click();
      await has(page, 'map-ready');
      await has(page, 'roof-bubble');
      await settle(page, 1200);
    },
  },
  school: {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'atSchool');
      await has(page, 'lesson', 'ask');
      await settle(page, 600);
    },
  },
  reading: {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'nextLesson', 'reading', true);
      await has(page, 'lesson', 'ask');
      await settle(page, 600);
    },
  },
  sounds: {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'nextLesson', 'first-sounds', true);
      await has(page, 'lesson', 'ask');
      await settle(page, 600);
    },
  },
  spelling: {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'nextLesson', 'spelling', true);
      await has(page, 'lesson', 'ask');
      await settle(page, 600);
    },
  },
  star: {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'atSchool');
      await has(page, 'lesson');
      await call(page, 'toStar');
      await has(page, 'star', 'ready');
      await settle(page, 600);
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
      for (let i = 0; i < 2; i++) await call(page, 'stickFirst');
      await settle(page, 1200);
    },
  },
  prize: {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'giveStars', 5);
      await call(page, 'atSchool');
      await has(page, 'lesson', 'ask');
      await call(page, 'openBook');
      await has(page, 'book', 'pick');
      for (let i = 0; i < 3; i++) {
        await call(page, 'stickFirst');
        await settle(page, 600);
      }
      await has(page, 'prize');
      await settle(page, 1800);
    },
  },
  // A crop's seeds in the prize box (queue 41): row 2's carrot packet, row 5's strawberry one.
  'prize-carrot': {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'giveStars', 6);
      await call(page, 'atSchool');
      await has(page, 'lesson', 'ask');
      await call(page, 'openBook');
      await has(page, 'book', 'pick');
      for (let i = 0; i < 6; i++) await call(page, 'stickFirst');
      await has(page, 'prize', 'crop:carrot');
      await settle(page, 1800);
    },
  },
  'prize-strawberry': {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'giveStars', 15);
      await call(page, 'atSchool');
      await has(page, 'lesson', 'ask');
      await call(page, 'openBook');
      await has(page, 'book', 'pick');
      for (let i = 0; i < 15; i++) await call(page, 'stickFirst');
      await has(page, 'prize', 'crop:strawberry');
      await settle(page, 1800);
    },
  },
  after: {
    at: '/?named&new&test&quick',
    go: async (page) => {
      await call(page, 'atSchool');
      await has(page, 'lesson');
      await call(page, 'toStar');
      await has(page, 'star', 'ready');
      await page.mouse.click(40, 200);
      await has(page, 'book', 'pick');
      await call(page, 'stickFirst');
      await settle(page, 400);
      await page.getByRole('button', { name: 'Close the book' }).click({ force: true });
      await has(page, 'lesson', 'done');
      await settle(page, 600);
    },
  },
  // The wedding (queue 24): the arch's picker (eight to pick from), the owl explaining about
  // family, the garland waiting for her, and the foal's reveal.
  'wedding-pick': {
    at: '/?named&test&guests=6',
    go: async (page) => {
      await call(page, 'atArch');
      await has(page, 'wedding-card', 'pick');
      await settle(page);
    },
  },
  'wedding-family': {
    at: '/?named&test&family',
    go: async (page) => {
      await call(page, 'atArch');
      await has(page, 'wedding-card', 'pick');
      await page.locator('[data-bride="guest1"]').click();
      await page.locator('[data-bride="guest2"]').click();
      await has(page, 'wedding-card', 'family');
      await settle(page, 1200);
    },
  },
  'wedding-garland': {
    at: '/?named&test&guests=1&quick',
    go: async (page) => {
      await call(page, 'atArch');
      await has(page, 'wedding-card', 'pick');
      await page.locator('[data-bride="first"]').click();
      await page.locator('[data-bride="midnight"]').click();
      await has(page, 'wedding', 'garland');
      await settle(page, 1200);
    },
  },
  'wedding-reveal': {
    at: '/?named&test&guests=1&quick',
    go: async (page) => {
      await call(page, 'atArch');
      await has(page, 'wedding-card', 'pick');
      await page.locator('[data-bride="first"]').click();
      await page.locator('[data-bride="midnight"]').click();
      await has(page, 'wedding', 'garland');
      await settle(page, 600);
      await tapAt(page, 'garlandAt');
      await has(page, 'intro-card');
      await settle(page, 1500);
    },
  },
  // The family photo (Brandon, Dec 11): the married ones in the picker (one tapped, its partner
  // beside it), the snap at a wedding's end, her photo wall, and a photo opened big.
  'wedding-married': {
    at: '/?named&test&photos=2',
    go: async (page) => {
      await call(page, 'atArch');
      await has(page, 'wedding-card', 'pick');
      await settle(page, 600);
      await page.locator('[data-bride="first"]').click();
      await has(page, 'wedding-married', 'first');
      await settle(page, 700);
    },
  },
  'wedding-snap': {
    at: '/?named&test&guests=1&quick',
    go: async (page) => {
      await call(page, 'atArch');
      await has(page, 'wedding-card', 'pick');
      await page.locator('[data-bride="first"]').click();
      await page.locator('[data-bride="midnight"]').click();
      await has(page, 'wedding', 'garland');
      await settle(page, 600);
      await tapAt(page, 'garlandAt');
      await has(page, 'wedding', 'naming');
      await page.locator('#naming').getByRole('button', { name: 'Jellybean' }).click();
      await page.locator('#naming').getByRole('button', { name: 'Keep this name' }).click();
      await has(page, 'snapped');
      await has(page, 'snap', 'show');
      await settle(page, 150);
    },
  },
  'photo-wall': {
    at: '/?named&test&photos=2',
    go: async (page) => {
      await call(page, 'atHome');
      await has(page, 'room', 'home');
      await has(page, 'photos-drawn', 2);
      await settle(page, 1200);
    },
  },
  'photo-big': {
    at: '/?named&test&photos=2',
    go: async (page) => {
      await call(page, 'atHome');
      await has(page, 'room', 'home');
      await has(page, 'photos-drawn', 2);
      await settle(page, 600);
      await tapAt(page, 'photoOnScreen', 0);
      await has(page, 'photo', 0);
      await settle(page, 800);
    },
  },
  // Growing up (queue 26): the "All grown up!" card.
  'grown-up': {
    at: '/?named&test&foal&grow=2',
    go: async (page) => {
      await has(page, 'grown-up', 'foal1');
      await settle(page, 1500);
    },
  },
  levelup: {
    at: '/?named&new&test&hearts=4',
    go: async (page) => {
      await call(page, 'setHearts', 0, 5);
      await has(page, 'offer');
      await settle(page, 600);
    },
  },
  reveal: {
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'tree-ready');
      await tapAt(page, 'appleAt', 0);
      await has(page, 'basket', 1);
      await button(page, 'Done').click({ force: true });
      await call(page, 'goHome');
      await has(page, 'intro-card');
      await settle(page, 700);
    },
  },
  // Cotton Candy's reveal: the first green apple picked (Midnight hers already).
  'reveal-cotton': {
    at: '/?named&new&test&friends=midnight&tree=green',
    go: async (page) => {
      await call(page, 'atPlot', 0);
      await has(page, 'tree-ready');
      await tapAt(page, 'appleAt', 0);
      await has(page, 'basket', 1);
      await button(page, 'Done').click({ force: true });
      await call(page, 'goHome');
      await has(page, 'intro-card');
      await settle(page, 700);
    },
  },
  // Honeydrop's reveal: the first golden apple picked (Midnight hers already).
  'reveal-honey': {
    at: '/?named&new&test&friends=midnight&tree=golden',
    go: async (page) => {
      await call(page, 'atPlot', 0);
      await has(page, 'tree-ready');
      await tapAt(page, 'appleAt', 0);
      await has(page, 'basket', 1);
      await button(page, 'Done').click({ force: true });
      await call(page, 'goHome');
      await has(page, 'intro-card');
      await settle(page, 700);
    },
  },
  // The opening (queue 31): a new game's first minute. Up the lane to the gate, waiting at it,
  // outside it as it opens, in with it shut behind her, her unicorn saying hello (her surprise),
  // and the green cue on it for her first pet.
  'opening-lane': {
    at: '/?new&test',
    go: async (page) => {
      await has(page, 'opening', 'arrive');
      await settle(page, 1200);
    },
  },
  'opening-wait': {
    at: '/?new&test',
    go: async (page) => {
      await has(page, 'opening', 'gate');
      await settle(page, 300);
    },
  },
  'opening-gate': {
    at: '/?new&test',
    go: async (page) => {
      await has(page, 'gate', 'open');
    },
  },
  'opening-shutting': {
    at: '/?new&test',
    go: async (page) => {
      await until(
        page,
        () =>
          !['arrive', 'gate'].includes(document.body.dataset.opening) &&
          document.body.dataset.gate === 'moving',
      );
      await settle(page, 450);
    },
  },
  'opening-shut': {
    at: '/?new&test',
    go: async (page) => {
      await until(
        page,
        () =>
          !['arrive', 'gate'].includes(document.body.dataset.opening) &&
          document.body.dataset.gate === 'shut',
      );
    },
  },
  'opening-surprise': {
    at: '/?new&test',
    go: async (page) => {
      await has(page, 'opening', 'greet');
      await settle(page, 450);
    },
  },
  'opening-greet': {
    at: '/?new&test',
    go: async (page) => {
      await has(page, 'opening', 'greet');
      await settle(page, 2600);
    },
  },
  'opening-pet': {
    at: '/?new&test',
    go: async (page) => {
      await has(page, 'cue', 'unicorn');
      await settle(page, 700);
    },
  },
  // Up close for the first pet: no ✓ (she stays till it's full of love), then a few hearts in.
  'opening-close': {
    at: '/?new&test&quick',
    go: async (page) => {
      await has(page, 'cue', 'unicorn');
      await tapAt(page, 'unicornOnScreen');
      await has(page, 'care-ready');
      await settle(page);
    },
  },
  'opening-hearts': {
    at: '/?new&test&quick',
    go: async (page) => {
      await has(page, 'cue', 'unicorn');
      await tapAt(page, 'unicornOnScreen');
      await has(page, 'care-ready');
      await strokeTill(page, () => false, 30);
      await settle(page, 300);
    },
  },
  // Its care job: walked along with it, the trough glowing; at the trough; filled to the top.
  'opening-care': {
    at: '/?new&test&quick',
    go: async (page) => {
      await openingToCare(page);
      await settle(page, 1500);
    },
  },
  'opening-water': {
    at: '/?new&test&quick',
    go: async (page) => {
      await openingToCare(page);
      await settle(page, 1500);
      await tapAt(page, 'troughOnScreen');
      await has(page, 'water-ready');
      await settle(page);
    },
  },
  'opening-full': {
    at: '/?new&test&quick',
    go: async (page) => {
      await openingToCare(page);
      await settle(page, 1500);
      await tapAt(page, 'troughOnScreen');
      await has(page, 'water-ready');
      await call(page, 'fillTrough');
      await has(page, 'opening', 'praise');
      await settle(page, 600);
    },
  },
  // First-time guides (queue 39): hay's manger, its pile, its rim with a forkful on her fork;
  // brushing's unicorn and the brush in the tray.
  'guide-hay': {
    at: '/?named&new&test&quick&guide=hay',
    go: async (page) => {
      await call(page, 'setNeeds', 0, { thirst: 0 });
      await has(page, 'guide-cue', 'manger');
      await settle(page, 1200);
    },
  },
  'guide-hay-pile': {
    at: '/?named&new&test&quick&guide=hay',
    go: async (page) => {
      await call(page, 'setNeeds', 0, { thirst: 0 });
      await has(page, 'guide-cue', 'manger');
      await tapAt(page, 'mangerOnScreen');
      await has(page, 'guide-cue', 'pile');
      await settle(page);
    },
  },
  'guide-hay-drop': {
    at: '/?named&new&test&quick&guide=hay',
    go: async (page) => {
      await call(page, 'setNeeds', 0, { thirst: 0 });
      await has(page, 'guide-cue', 'manger');
      await tapAt(page, 'mangerOnScreen');
      await has(page, 'guide-cue', 'pile');
      await settle(page);
      const pile = await call(page, 'forkAt', 1.15, 0);
      const to = await call(page, 'forkAt', -0.2, 0.9);
      await page.mouse.move(pile[0], pile[1]);
      await page.mouse.down();
      await page.mouse.move(pile[0] + 2, pile[1]);
      await has(page, 'load');
      for (let i = 1; i <= 6; i++) {
        await page.mouse.move(
          pile[0] + ((to[0] - pile[0]) * i) / 6,
          pile[1] + ((to[1] - pile[1]) * i) / 6,
        );
        await page.waitForTimeout(30);
      }
      await settle(page, 500);
    },
  },
  'guide-brush': {
    at: '/?named&new&test&quick&guide=brush',
    go: async (page) => {
      await call(page, 'setNeeds', 0, { thirst: 0 });
      await has(page, 'guide-cue', 'unicorn');
      await settle(page, 1200);
    },
  },
  'guide-brush-pick': {
    at: '/?named&new&test&quick&guide=brush',
    go: async (page) => {
      await call(page, 'setNeeds', 0, { thirst: 0 });
      await has(page, 'guide-cue', 'unicorn');
      await tapAt(page, 'unicornOnScreen');
      await has(page, 'guide-cue', 'brush');
      await settle(page);
    },
  },
  // The buildings' invites (queue 40): the school glowing round its foot.
  'invite-school': {
    at: '/?named&new&test&guide=schoolVisit',
    go: async (page) => {
      await call(page, 'putHero', 3.2, 0.6);
      await has(page, 'invite', 'school');
      await settle(page, 1500);
    },
  },
  'invite-house': {
    at: '/?named&new&test&guide=houseVisit',
    go: async (page) => {
      await call(page, 'putHero', -3.2, 0.6);
      await has(page, 'invite', 'house');
      await settle(page, 1500);
    },
  },
  // The places' first-time guides (queue 40): what glows at each.
  'guide-orchard': {
    at: '/?named&new&test&guide=orchard',
    go: async (page) => {
      await call(page, 'putHero', 15.6, 1.0);
      await has(page, 'guide-cue', 'tree');
      await settle(page, 1200);
    },
  },
  'guide-apples': {
    at: '/?named&new&test&guide=orchard',
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'guide-cue', 'apples');
      await settle(page, 1500);
    },
  },
  'guide-tree-water': {
    at: '/?named&new&test&guide=treeWater',
    go: async (page) => {
      await call(page, 'setTree', 0, 0);
      await call(page, 'putHero', 15.6, 1.0);
      await has(page, 'guide-cue', 'tap');
      await settle(page, 1200);
    },
  },
  'guide-tree-roots': {
    at: '/?named&new&test&guide=treeWater',
    go: async (page) => {
      await call(page, 'setTree', 0, 0);
      await call(page, 'atTap');
      await has(page, 'guide-cue', 'roots');
      await settle(page, 1200);
    },
  },
  'guide-plant': {
    at: '/?named&new&test&guide=plant&seed=green',
    go: async (page) => {
      await call(page, 'putHero', 15.6, 1.0);
      await has(page, 'guide-cue', 'plot');
      await settle(page, 1200);
    },
  },
  'guide-plant-dig': {
    at: '/?named&new&test&guide=plant&seed=green',
    go: async (page) => {
      await call(page, 'atTree');
      await has(page, 'picking');
      await page.getByRole('button', { name: 'Done' }).click({ force: true });
      await has(page, 'camera', 'follow');
      await settle(page, 1500);
      await has(page, 'guide-cue', 'plot');
      await tapAt(page, 'plotAt', 0);
      await has(page, 'guide-cue', 'shovel');
      await settle(page);
    },
  },
  'guide-greenhouse': {
    at: '/?named&new&test&guide=greenhouse',
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await has(page, 'guide-cue', 'seeds');
      await settle(page, 1200);
    },
  },
  'guide-house': {
    at: '/?named&new&test&guide=house&closet=loose',
    go: async (page) => {
      await call(page, 'atHome');
      await has(page, 'guide-cue', 'mirror');
      await settle(page, 1200);
    },
  },
  'guide-house-wear': {
    at: '/?named&new&test&guide=house&closet=loose',
    go: async (page) => {
      await call(page, 'atHome');
      await has(page, 'guide-cue', 'mirror');
      await tapAt(page, 'mirrorOnScreen');
      await has(page, 'guide-cue', 'wear');
      await settle(page);
    },
  },
  'guide-house-door': {
    at: '/?named&new&test&guide=house&closet=loose',
    go: async (page) => {
      await call(page, 'atHome');
      await has(page, 'guide-cue', 'mirror');
      await tapAt(page, 'mirrorOnScreen');
      await has(page, 'guide-cue', 'wear');
      await page.locator('#mirror-tools .wear[data-wear="hair:loose"]').click();
      await page.locator('#done').click();
      await has(page, 'guide-cue', 'door');
      await settle(page, 600);
    },
  },
  'guide-book': {
    at: '/?named&new&test&guide=book,prize',
    go: async (page) => {
      await page.getByRole('button', { name: 'Map' }).click();
      await call(page, 'giveStars', 3);
      await call(page, 'atSchool');
      await has(page, 'lesson', 'hello');
      await page.getByRole('button', { name: 'Sticker book' }).click();
      await has(page, 'guide-cue', 'picks');
      await settle(page, 1200);
    },
  },
  'guide-prize': {
    at: '/?named&new&test&guide=book,prize',
    go: async (page) => {
      await page.getByRole('button', { name: 'Map' }).click();
      await call(page, 'giveStars', 3);
      await call(page, 'atSchool');
      await has(page, 'lesson', 'hello');
      await page.getByRole('button', { name: 'Sticker book' }).click();
      await has(page, 'guide-cue', 'picks');
      for (let i = 0; i < 3; i++) await call(page, 'stickFirst');
      await has(page, 'guide-cue', 'take');
      await settle(page, 600);
    },
  },
  naming: {
    at: '/?new&test&opened',
    go: async (page) => {
      await page.mouse.click(30, 200);
      await has(page, 'naming', 0);
      await settle(page, 600);
      await page.locator('#naming .name').first().click();
      await settle(page, 500);
    },
  },
  'turn-me': {
    at: '/?named&new&test&turnme',
    go: async (page) => {
      await settle(page, 1700);
    },
  },
  // The grown-ups' menu (logs.gesture: top-left twice, top-right twice, top-left), after a Send.
  'grown-ups': {
    go: async (page) => {
      await page.route('**/api/logs', (route) =>
        route.fulfill({ json: { code: 'K7QX', key: 'x' } }),
      );
      const { width } = page.viewportSize();
      for (const corner of ['top-left', 'top-left', 'top-right', 'top-right', 'top-left']) {
        await page.mouse.click(corner.endsWith('left') ? 12 : width - 12, 12);
        await settle(page, 120);
      }
      await button(page, 'Send logs').click();
      await page.waitForSelector('.qc-debug-panel[data-sent]');
      await settle(page, 200);
    },
  },
  // ?perf's summary card, after a quick tour.
  'perf-summary': {
    at: '/?named&perf&quick&test',
    go: async (page) => {
      await has(page, 'perf', 'done');
      await settle(page, 400);
    },
  },
  paused: {
    go: async (page) => {
      await tapAt(page, 'unicornOnScreen');
      await has(page, 'care-ready');
      await page.goBack();
      await has(page, 'paused');
      await settle(page, 300);
    },
  }, // The ⚙️ Settings card (queues 43 and 44): her part (the aim off, the volumes turned down), the
  // 🔒 half held, the grown-ups' page and Start over's question.
  settings: {
    go: async (page) => {
      await openSettings(page);
      await page.locator('#settings .aim input').fill('0');
      await page.getByRole('slider', { name: 'Music' }).fill('0.4');
      await page.getByRole('slider', { name: 'Voices' }).fill('0.75');
      await settle(page, 300);
    },
  },
  'settings-hold': {
    go: async (page) => {
      await openSettings(page);
      await holdLock(page, 1500, false);
    },
  },
  'settings-grown': {
    go: async (page) => {
      await openSettings(page);
      await holdLock(page, 3300, true);
      await has(page, 'settings', 'grown');
      await settle(page, 300);
    },
  },
  'settings-confirm': {
    go: async (page) => {
      await openSettings(page);
      await holdLock(page, 3300, true);
      await button(page, 'Start over').click();
      await has(page, 'settings', 'confirm');
      await settle(page, 300);
    },
  },
};

/** Paused from ⏸, then the ⚙️ card. */
async function openSettings(page) {
  await settle(page, 600);
  await button(page, 'Pause').click();
  await has(page, 'paused');
  await button(page, 'Settings').click();
  await has(page, 'settings', 'kid');
  await settle(page, 300);
}
/** A finger on the grown-ups' 🔒 for `ms` (let go after, or held for the shot). */
async function holdLock(page, ms, letGo) {
  const box = await button(page, 'For grown-ups: press and hold').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  if (letGo) await page.mouse.up();
}

const launch = {
  args: [
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ],
};
const browser = await chromium.launch(launch);
const names = Object.keys(views).filter((name) => only.length === 0 || only.includes(name));
const failed = [];

for (const [width, height] of sizes) {
  const size = `${String(width)}x${String(height)}`;
  const folder = path.join(out, size);
  await mkdir(folder, { recursive: true });
  // A phone (a finger) under 600 px on its short side; a mouse otherwise.
  const phone = Math.min(width, height) < 600;
  // A few at a time: more GPU pages than that slow each other's frames.
  const queue = [...names];
  const worker = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const view = views[name];
      const start = turn ? { width: height, height: width } : { width, height };
      const context = await browser.newContext({ viewport: start, hasTouch: phone });
      const page = await context.newPage();
      try {
        await page.goto(origin + (view.at ?? '/?named&new&test'));
        await has(page, 'view', 'ready');
        await view.go(page);
        if (turn) {
          await page.setViewportSize({ width, height });
          await settle(page, 1200);
        }
        await page.screenshot({ path: path.join(folder, `${name}.png`) });
      } catch (error) {
        failed.push(`${size} ${name}: ${String(error).split('\n')[0]}`);
        await page.screenshot({ path: path.join(folder, `${name}.png`) }).catch(() => undefined);
      }
      await context.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  // The sheet: every view at this size, labelled, on one page.
  const columns = width > height ? (width > 900 ? 3 : 4) : 6;
  const shown = Math.min(width, width > 900 ? 480 : width);
  const cells = names
    .map(
      (name) =>
        `<figure><figcaption>${name}</figcaption><img src="file://${path.resolve(folder, `${name}.png`)}" width="${String(shown)}"></figure>`,
    )
    .join('');
  const sheet = `<!doctype html><body style="margin:8px;font:600 15px system-ui;background:#fff">
    <h3 style="margin:4px">${size}${turn ? ' (turned there from upright)' : ''}</h3>
    <div style="display:grid;grid-template-columns:repeat(${String(columns)},${String(shown)}px);gap:8px">${cells}</div>
    <style>figure{margin:0}figcaption{padding:2px 4px}img{display:block}</style></body>`;
  const file = path.join(out, `${size}.html`);
  await writeFile(file, sheet);
  const context = await browser.newContext({
    viewport: { width: columns * (shown + 8) + 16, height: 600 },
  });
  const page = await context.newPage();
  await page.goto(`file://${path.resolve(file)}`);
  await page.screenshot({
    path: path.join(out, `${size}.jpg`),
    type: 'jpeg',
    quality: 82,
    fullPage: true,
  });
  await context.close();
  console.log(`${size}: ${String(names.length)} views`);
}
await browser.close();
if (failed.length > 0) {
  console.error(`Not reached:\n  ${failed.join('\n  ')}`);
  process.exitCode = 1;
}
