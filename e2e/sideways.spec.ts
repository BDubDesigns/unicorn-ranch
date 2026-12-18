import { expect, test, type Page } from '@playwright/test';
import { loadGameData } from '../src/data';
import { unwrap } from './prize';
import { expectReady } from './ready';

/**
 * A phone held sideways (the `sideways-chromium` project only: a finger, 640 × 360). Brandon, Dec
 * 10: the game plays on, with its buttons their full size, moved to the sides. Every screen's
 * buttons are whole, on the screen, clear of each other and as big as upright; turning the phone
 * mid-chore keeps her place; and "turn me" (the fallback) shows only when it's switched on.
 */
const { scene, logs } = loadGameData();
const sideways = { width: 640, height: 360 };
const upright = { width: 360, height: 640 };

/** Calls a ?test hook. */
async function call(
  page: Page,
  name: string,
  ...args: (number | string | boolean)[]
): Promise<void> {
  await page.evaluate(
    ([n, a]) => {
      (window as unknown as Record<string, (...x: unknown[]) => void>)[n]?.(...a);
    },
    [name, args] as const,
  );
}

/** A tap where a ?test hook says something is on the screen. */
async function tapAt(page: Page, name: string): Promise<void> {
  const at = await page.evaluate(
    (fn) => (window as unknown as Record<string, () => [number, number] | null>)[fn]?.() ?? null,
    name,
  );
  if (!at) throw new Error(`${name} has nothing on the screen`);
  await page.mouse.click(at[0], at[1]);
}

/** In the barn with stand-ins resting (?guests), and the first one stepped forward out of its stall. */
async function stepForward(page: Page): Promise<void> {
  await call(page, 'atStable');
  await expect(body(page)).toHaveAttribute('data-room', 'stable');
  const at = await page.evaluate(() =>
    (
      window as unknown as { unicornInside: (look: string) => [number, number] | null }
    ).unicornInside('guest1'),
  );
  if (!at) throw new Error('guest1 is not in the barn');
  await page.mouse.click(at[0], at[1]);
  await expect(body(page)).toHaveAttribute('data-forward', 'guest1');
}

interface Box {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Every button she can see and tap now (a button under a card that covers the screen isn't one),
 * with its box (CSS px), once the page's pops and slides have finished.
 */
async function buttons(page: Page): Promise<Box[]> {
  return page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      if (animation.effect?.getComputedTiming().iterations !== Infinity) animation.finish();
    }
    const boxes: Box[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('button')) {
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.pointerEvents === 'none') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      // Hers to tap: the top thing at its middle is it (or inside it).
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!top || !(el === top || el.contains(top))) continue;
      // A clear button over the whole screen (the gold star's) isn't a button to lay out.
      if (r.width >= innerWidth) continue;
      // Nor is one in a row that scrolls (her mirror's) while it's not wholly in view: that's the
      // "more this way" its arrows are there for.
      let row = el.parentElement;
      while (row && !/auto|scroll/.test(getComputedStyle(row).overflowX)) row = row.parentElement;
      if (row) {
        const clip = row.getBoundingClientRect();
        if (r.left < clip.left - 0.5 || r.right > clip.right + 0.5) continue;
      }
      const name = el.getAttribute('aria-label') ?? (el.id || el.className);
      boxes.push({ name, x: r.x, y: r.y, width: r.width, height: r.height });
    }
    return boxes;
  });
}

/** The ⏸ button's size (index.html's #pause, 56 px drawn for an upright phone): small and quiet. */
const pauseLeast = 56;

/**
 * Checks a screen's buttons: all on the screen, none overlapping another, none under `least` px
 * (the ⏸ button, quiet, under its own size).
 */
async function expectLaidOut(page: Page, view: string, least: number): Promise<Box[]> {
  const boxes = await buttons(page);
  const { width, height } = page.viewportSize() ?? sideways;
  expect(boxes.length, `${view}: its buttons`).toBeGreaterThan(0);
  for (const box of boxes) {
    const where = `${view}: ${box.name}`;
    expect(box.x, where).toBeGreaterThanOrEqual(0);
    expect(box.y, where).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, where).toBeLessThanOrEqual(width + 0.5);
    expect(box.y + box.height, where).toBeLessThanOrEqual(height + 0.5);
    const floor = box.name === 'Pause' ? Math.min(least, pauseLeast) : least;
    expect(Math.min(box.width, box.height), where).toBeGreaterThanOrEqual(floor);
  }
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      const apart =
        a.x + a.width <= b.x + 0.5 ||
        b.x + b.width <= a.x + 0.5 ||
        a.y + a.height <= b.y + 0.5 ||
        b.y + b.height <= a.y + 0.5;
      expect(apart, `${view}: ${a.name} and ${b.name} overlap`).toBe(true);
    }
  }
  return boxes;
}

/** A button's box by name. */
function boxOf(boxes: Box[], name: string): Box {
  const box = boxes.find((b) => b.name === name);
  if (!box) throw new Error(`No ${name} among ${boxes.map((b) => b.name).join(', ')}`);
  return box;
}

/** The page is laid out sideways at full size: its px are whole px. */
async function expectSideways(page: Page): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('data-wide', '');
  expect(
    await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--u')),
  ).toBe('1px');
}

interface Screen {
  name: string;
  at?: string;
  /** The smallest button on it, upright (the page's px): none is smaller sideways. */
  least: number;
  /** For a screen that takes a while to reach (ms). */
  timeout?: number;
  go: (page: Page) => Promise<void>;
}

const body = (page: Page) => page.locator('body');

/** Into class, the book opened from its 📖 and row 1 filled by the hook: its prize box, tied. */
async function toPrizeBox(page: Page): Promise<void> {
  await call(page, 'atSchool');
  await expect(body(page)).toHaveAttribute('data-lesson', 'hello', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Sticker book' }).click();
  await expect(body(page)).toHaveAttribute('data-book', 'pick');
  for (let i = 0; i < 3; i++) await call(page, 'stickFirst');
  await expect(body(page)).toHaveAttribute('data-unbox', 'tied', { timeout: 10_000 });
}

/** Paused, the ⚙️ card, and its 🔒 held till the grown-ups' page opens. */
async function grownUps(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  const lock = await page
    .getByRole('button', { name: 'For grown-ups: press and hold' })
    .boundingBox();
  if (!lock) throw new Error('No 🔒');
  await page.mouse.move(lock.x + lock.width / 2, lock.y + lock.height / 2);
  await page.mouse.down();
  await expect(body(page)).toHaveAttribute('data-settings', 'grown', { timeout: 10_000 });
  await page.mouse.up();
}

const screens: Screen[] = [
  {
    name: 'the title, the logo beside Play',
    at: '/?new&test&title',
    least: 92,
    go: async (page) => {
      await expect(body(page)).toHaveAttribute('data-title', 'ready', { timeout: 30_000 });
    },
  },
  { name: 'the ranch', least: 72, go: () => Promise.resolve() },
  // The pause card's ▶ and ⚙️ (beside it sideways), and the ⚙️ Settings card (queue 43).
  {
    name: 'paused, ▶ and ⚙️',
    least: 72,
    go: async (page) => {
      await page.getByRole('button', { name: 'Pause' }).click();
      await expect(body(page)).toHaveAttribute('data-paused', '');
    },
  },
  {
    name: 'the ⚙️ Settings card, its picture beside the slider, ↺ and ✓',
    least: 72,
    go: async (page) => {
      await page.getByRole('button', { name: 'Pause' }).click();
      await page.getByRole('button', { name: 'Settings' }).click();
      await expect(body(page)).toHaveAttribute('data-settings', 'kid');
    },
  },
  // Its grown-ups' part (queue 44), behind the 🔒 held: their page, and Start over's question.
  {
    name: "the ⚙️ card's grown-ups' page",
    least: 56,
    go: async (page) => {
      await grownUps(page);
    },
  },
  {
    name: "the ⚙️ card's Start over question",
    least: 56,
    go: async (page) => {
      await grownUps(page);
      await page.getByRole('button', { name: 'Start over' }).click();
      await expect(body(page)).toHaveAttribute('data-settings', 'confirm');
    },
  },
  {
    name: 'care, with the tray down the left',
    at: '/?named&new&test&basket=red:3,green:1',
    least: scene.tray.button,
    go: async (page) => {
      await tapAt(page, 'unicornOnScreen');
      await expect(body(page)).toHaveAttribute('data-care-ready', '', { timeout: 20_000 });
    },
  },
  {
    name: "care, with the basket's apples along the bottom",
    at: '/?named&new&test&basket=red:3,green:1,gold:2',
    least: scene.tray.row.least,
    go: async (page) => {
      await tapAt(page, 'unicornOnScreen');
      await expect(body(page)).toHaveAttribute('data-care-ready', '', { timeout: 20_000 });
      await page.getByRole('button', { name: 'Apples', exact: true }).click();
      await expect(page.locator('#tray')).toHaveAttribute('data-row', '');
    },
  },
  {
    name: 'a seed plot',
    at: '/?named&new&test&seed=green',
    least: scene.tray.button,
    go: async (page) => {
      await call(page, 'atPlot', 0);
      await expect(body(page)).toHaveAttribute('data-plant-ready', '', { timeout: 20_000 });
    },
  },
  {
    name: "the stable's mirror",
    at: '/?named&new&test&hearts=40',
    least: 72,
    go: async (page) => {
      await call(page, 'atStable');
      await expect(body(page)).toHaveAttribute('data-room', 'stable');
      await tapAt(page, 'mirrorOnScreen');
      await expect(body(page)).toHaveAttribute('data-room', 'mirror', { timeout: 20_000 });
    },
  },
  {
    name: 'the barn, a resting one stepped forward, 🪞 and ☀️ down the left',
    at: '/?named&test&guests=2',
    least: 72,
    go: async (page) => {
      await stepForward(page);
    },
  },
  {
    name: "the barn's stall row, its arrows at the edges, one stepped forward",
    at: '/?named&test&guests=6',
    least: 72,
    go: async (page) => {
      await stepForward(page);
      await expect(body(page)).toHaveAttribute('data-row-arrows', 'left right');
    },
  },
  {
    name: "the barn's “who goes to rest?” card, its ✗ beside the portraits",
    at: '/?named&test&guests=2',
    least: 64,
    go: async (page) => {
      await stepForward(page);
      await page.getByRole('button', { name: 'Go outside' }).click();
      await expect(body(page)).toHaveAttribute('data-resting', 'guest1');
    },
  },
  {
    name: "a new friend's “who goes to rest?” card",
    at: '/?named&test&arrive',
    least: 120,
    go: async (page) => {
      await expect(body(page)).toHaveAttribute('data-resting', 'guest1');
    },
  },
  // A row's prize box (queue 42): tied, its ribbon's tail to pull; untied and open, its ✓ beside it.
  {
    name: 'a prize box, tied, its ribbon tail to pull',
    at: '/?named&new&test&stars=3',
    least: 60,
    go: async (page) => {
      await toPrizeBox(page);
    },
  },
  {
    name: 'a prize box open, the prize up and its ✓ beside it',
    at: '/?named&new&test&stars=3',
    least: 96,
    go: async (page) => {
      await toPrizeBox(page);
      await unwrap(page);
    },
  },
  {
    name: 'her mirror at home on a new game: hair down the left, her shirts down the right (one drawer, no tabs)',
    at: '/?named&new&test',
    least: 40,
    go: async (page) => {
      await call(page, 'atHome');
      await expect(body(page)).toHaveAttribute('data-room', 'home');
      await tapAt(page, 'mirrorOnScreen');
      await expect(body(page)).toHaveAttribute('data-room', 'homeMirror', { timeout: 20_000 });
    },
  },
  {
    name: 'her mirror at home with umbrellas too: the two kind buttons at the top, the shirts out',
    at: '/?named&new&test&closet=christmas-1,christmas-2,christmas-3,christmas-4,christmas-5&umbrellas=umbrella-base-1,umbrella-christmas-1,umbrella-halloween-1,umbrella-valentines-1',
    least: 40,
    go: async (page) => {
      await call(page, 'atHome');
      await expect(body(page)).toHaveAttribute('data-room', 'home');
      await tapAt(page, 'mirrorOnScreen');
      await expect(body(page)).toHaveAttribute('data-room', 'homeMirror', { timeout: 20_000 });
    },
  },
  {
    name: 'her mirror at home with her umbrellas out: their drawers where the shirts were',
    at: '/?named&new&test&closet=christmas-1,christmas-2,christmas-3,christmas-4,christmas-5&umbrellas=umbrella-base-1,umbrella-christmas-1,umbrella-halloween-1,umbrella-valentines-1',
    least: 40,
    go: async (page) => {
      await call(page, 'atHome');
      await expect(body(page)).toHaveAttribute('data-room', 'home');
      await tapAt(page, 'mirrorOnScreen');
      await expect(body(page)).toHaveAttribute('data-room', 'homeMirror', { timeout: 20_000 });
      await page.locator('[data-wear="kind:umbrellas"]').click();
      await expect(page.locator('[data-wear="umbrella-drawer:everyday"]')).toBeVisible();
    },
  },
  {
    name: 'her mirror at home with Everyday and Christmas drawers, their two tabs along the bottom',
    at: '/?named&new&test&closet=christmas-1,christmas-2,christmas-3,christmas-4,christmas-5',
    least: 40,
    go: async (page) => {
      await call(page, 'atHome');
      await expect(body(page)).toHaveAttribute('data-room', 'home');
      await tapAt(page, 'mirrorOnScreen');
      await expect(body(page)).toHaveAttribute('data-room', 'homeMirror', { timeout: 20_000 });
    },
  },
  {
    name: 'her mirror at home with every drawer, its rows scrolling with their arrows',
    at: '/?named&new&test&closet=all',
    least: 40,
    go: async (page) => {
      await call(page, 'atHome');
      await expect(body(page)).toHaveAttribute('data-room', 'home');
      await tapAt(page, 'mirrorOnScreen');
      await expect(body(page)).toHaveAttribute('data-room', 'homeMirror', { timeout: 20_000 });
      await expect(page.locator('#mirror-tools .shelf[data-arrows]').first()).toBeVisible();
    },
  },
  {
    name: 'the greenhouse, its 🚪 clear of the bench, the carrot bed, both strawberry jars and her basket',
    at: '/?named&new&test&carrots&strawberries',
    least: 72,
    go: async (page) => {
      await call(page, 'atGreenhouse');
      await expect(body(page)).toHaveAttribute('data-room', 'greenhouse', { timeout: 20_000 });
    },
  },
  {
    name: "the owl's numbers",
    at: '/?named&new&test&quick',
    least: 72,
    go: async (page) => {
      await call(page, 'atSchool');
      await expect(body(page)).toHaveAttribute('data-lesson', 'ask', { timeout: 30_000 });
    },
  },
  {
    name: "a reading lesson's pictures",
    at: '/?named&new&test&quick',
    least: 72,
    go: async (page) => {
      await call(page, 'nextLesson', 'reading', true);
      await expect(body(page)).toHaveAttribute('data-lesson', 'ask', { timeout: 30_000 });
    },
  },
  {
    name: 'a level-up, its ✗ and ✓ beside the frame',
    at: '/?named&new&test&hearts=4',
    least: 96,
    go: async (page) => {
      await call(page, 'setHearts', 0, 5);
      await expect(body(page)).toHaveAttribute('data-offer', '', { timeout: 20_000 });
    },
  },
  {
    name: 'the wedding’s picker, eight to choose from, its arch and ✗ beside them',
    at: '/?named&new&test&guests=6',
    least: 64,
    go: async (page) => {
      await call(page, 'atArch');
      await expect(body(page)).toHaveAttribute('data-wedding-card', 'pick');
      await expect(page.locator('#wedding [data-bride]')).toHaveCount(8);
    },
  },
  {
    name: 'the wedding’s picker, family in their little house',
    at: '/?named&new&test&family',
    least: 64,
    go: async (page) => {
      await call(page, 'atArch');
      await page.locator('[data-bride="guest1"]').click();
      await page.locator('[data-bride="guest2"]').click();
      await expect(body(page)).toHaveAttribute('data-wedding-card', 'family');
      // Their bounce together held at its peak, where they're nearest each other: apart then,
      // apart always (measured mid-bounce, it passed or failed by when it was looked at).
      await page.evaluate(() => {
        for (const animation of document.getAnimations()) {
          if (!(animation instanceof CSSAnimation) || animation.animationName !== 'bounce-together')
            continue;
          const { duration } = animation.effect?.getComputedTiming() ?? {};
          animation.pause();
          animation.currentTime = typeof duration === 'number' ? duration / 2 : 0;
        }
      });
    },
  },
  {
    name: 'the wedding’s picker, a married one with its partner and a heart',
    at: '/?named&new&test&photos=2',
    least: 64,
    go: async (page) => {
      await call(page, 'atArch');
      await expect(body(page)).toHaveAttribute('data-wedding-card', 'pick');
      await page.locator('[data-bride="first"]').click();
      await expect(body(page)).toHaveAttribute('data-wedding-married', 'first');
      await expect(page.locator('#wedding [data-bride]')).toHaveCount(2);
    },
  },
  {
    name: 'a family photo opened big, its names beside it',
    at: '/?named&new&test&photos=2',
    least: 48,
    go: async (page) => {
      await call(page, 'atHome');
      await expect(body(page)).toHaveAttribute('data-room', 'home');
      await expect(body(page)).toHaveAttribute('data-photos-drawn', '2', { timeout: 20_000 });
      await tapAt(page, 'photoOnScreen');
      await expect(body(page)).toHaveAttribute('data-photo', '0');
    },
  },
  {
    name: '"All grown up!", its name and ✓ beside the frame',
    at: '/?named&new&test&foal&grow=2',
    least: 96,
    go: async (page) => {
      await expect(body(page)).toHaveAttribute('data-grown-up', 'foal1', { timeout: 20_000 });
    },
  },
  {
    name: 'the grown-ups’ menu, its sections side by side',
    least: 40,
    go: async (page) => {
      for (const corner of logs.gesture.pattern) {
        await page.touchscreen.tap(
          corner.endsWith('left') ? 12 : 628,
          corner.startsWith('top') ? 12 : 348,
        );
        await page.waitForTimeout(120);
      }
      await expect(page.getByRole('dialog', { name: 'Debug menu' })).toBeVisible();
    },
  },
  {
    name: 'the frame-rate tour’s summary, its passes side by side',
    at: '/?named&perf&quick&test',
    least: 56,
    timeout: 90_000,
    go: async (page) => {
      await page.route('**/api/logs', (route) =>
        route.fulfill({ json: { code: 'K7QX', key: 'x' } }),
      );
      await expect(body(page)).toHaveAttribute('data-perf', 'done', { timeout: 60_000 });
    },
  },
  {
    name: 'the opening, the gate shut behind her and the cue on her unicorn',
    at: '/?new&test&quick',
    least: 72,
    go: async (page) => {
      await expect(body(page)).toHaveAttribute('data-cue', 'unicorn', { timeout: 20_000 });
    },
  },
  {
    name: 'naming, the names beside the window',
    at: '/?new&test&opened',
    least: 76,
    go: async (page) => {
      await page.mouse.click(30, 200);
      await expect(body(page)).toHaveAttribute('data-naming', '0');
    },
  },
  {
    name: 'the seasonal greeting, one big card',
    at: '/?named&new&test&season=christmas',
    least: 76,
    go: async (page) => {
      await expect(body(page)).toHaveAttribute('data-greeting', 'christmas', { timeout: 10_000 });
    },
  },
];

for (const screen of screens) {
  test(
    `sideways, ${screen.name}: every button whole, apart and full size`,
    { tag: '@sideways' },
    async ({ page }) => {
      if (screen.timeout) test.setTimeout(screen.timeout);
      await page.goto(screen.at ?? '/?named&new&test');
      await expectReady(body(page));
      await expectSideways(page);
      await screen.go(page);
      const boxes = await expectLaidOut(page, screen.name, screen.least);
      // The ⏸ button: never on a screen the data hides it on (its corner's taken there); anywhere
      // else it's checked whole and clear of the rest with them.
      const on = await page.evaluate(() =>
        (window as unknown as { screenName: () => string }).screenName(),
      );
      if (scene.pause.hideOn.some((name) => name === on)) {
        expect(
          boxes.map((box) => box.name),
          `${screen.name} (${on})`,
        ).not.toContain('Pause');
      }
    },
  );
}

test(
  "sideways, her mirror's buttons grow on a roomier phone: bigger, whole, apart, and more tabs showing",
  { tag: '@sideways' },
  async ({ page }) => {
    await page.goto('/?named&new&test&closet=all');
    await expectReady(body(page));
    await call(page, 'atHome');
    await expect(body(page)).toHaveAttribute('data-room', 'home');
    await tapAt(page, 'mirrorOnScreen');
    await expect(body(page)).toHaveAttribute('data-room', 'homeMirror', { timeout: 20_000 });
    // How many of the drawers' tabs are whole on the screen, and one of its buttons' size.
    const tabs = async (view: string): Promise<{ shown: number; size: number }> => {
      // (Its scroll arrows are a finger's 40 upright, so they're held to that; its picture buttons to 60.)
      const boxes = await expectLaidOut(page, view, 40);
      const pictures = boxes.filter((b) => !/ the row$/.test(b.name));
      const shown = pictures.filter((b) => / shirts$/.test(b.name));
      return { shown: shown.length, size: Math.min(...pictures.map((b) => b.width)) };
    };
    const small = await tabs('mirror 640x360');
    // The tiny tabs row Brandon saw: its buttons the upright 60 (a little over at this size).
    expect(small.size).toBeGreaterThanOrEqual(60);
    for (const [width, height] of [
      [915, 412],
      [2000, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(page.locator('html')).toHaveAttribute('data-wide', '');
      const grown = await tabs(`mirror ${String(width)}x${String(height)}`);
      expect(grown.size, `${String(width)}x${String(height)}: buttons`).toBeGreaterThan(small.size);
      expect(grown.shown, `${String(width)}x${String(height)}: tabs`).toBeGreaterThan(small.shown);
    }
    // And upright, nothing has grown.
    await page.setViewportSize(upright);
    await expect(page.locator('html')).not.toHaveAttribute('data-wide');
    expect((await tabs('mirror upright')).size).toBeCloseTo(60, 0);
  },
);

test(
  'sideways, the tools are down the left and the ✓ bottom right; upright, along the bottom',
  { tag: '@sideways' },
  async ({ page }) => {
    await page.goto('/?named&new&test&basket=red:3,green:1');
    await expectReady(body(page));
    await tapAt(page, 'unicornOnScreen');
    await expect(body(page)).toHaveAttribute('data-care-ready', '', { timeout: 20_000 });
    const wide = await expectLaidOut(page, 'care', scene.tray.button);
    const [hand, brush, basket, done] = ['Hand', 'Brush', 'Apples', 'Done'].map((name) =>
      boxOf(wide, name),
    );
    if (!hand || !brush || !basket || !done) throw new Error('Missing a tool');
    // A column: one above the next, down the left edge (by their middles: the tool in her hand is
    // drawn bigger).
    const midX = (box: Box): number => box.x + box.width / 2;
    const midY = (box: Box): number => box.y + box.height / 2;
    expect(midX(hand)).toBeCloseTo(midX(brush), 0);
    expect(midX(brush)).toBeCloseTo(midX(basket), 0);
    expect(midY(hand)).toBeLessThan(midY(brush));
    expect(midY(brush)).toBeLessThan(midY(basket));
    expect(midX(basket)).toBeLessThan(sideways.width / 4);
    expect(done.x).toBeGreaterThan(sideways.width * 0.75);
    expect(done.y).toBeGreaterThan(sideways.height / 2);
    // Each exactly its upright size.
    expect(brush.width).toBeCloseTo(scene.tray.button, 0);
    expect(done.width).toBeCloseTo(84, 0);
    // Upright: the same tools in a row along the bottom, the same sizes.
    await page.setViewportSize(upright);
    await expect(page.locator('html')).not.toHaveAttribute('data-wide');
    const tall = await expectLaidOut(page, 'care upright', scene.tray.button);
    expect(midY(boxOf(tall, 'Brush'))).toBeCloseTo(midY(boxOf(tall, 'Apples')), 0);
    expect(midX(boxOf(tall, 'Brush'))).toBeLessThan(midX(boxOf(tall, 'Apples')));
    expect(boxOf(tall, 'Brush').width).toBeCloseTo(brush.width, 0);
    expect(boxOf(tall, 'Done').width).toBeCloseTo(done.width, 0);
  },
);

test(
  "turning the phone mid-chore keeps her place: the valve open, the trough's water, the view",
  { tag: '@sideways' },
  async ({ page }) => {
    await page.setViewportSize(upright);
    await page.goto('/?named&new&test');
    await expectReady(body(page));
    await call(page, 'atTrough');
    await expect(body(page)).toHaveAttribute('data-water-ready', '', { timeout: 20_000 });
    await call(page, 'setTrough', 0.4);
    await expect(body(page)).toHaveAttribute('data-trough', '40');
    const elapsed = (): Promise<number> =>
      page.evaluate(() => (window as unknown as { elapsed: () => number }).elapsed());
    const before = await elapsed();
    // Onto its side: laid out sideways, still at the trough, as full as it was, the game going on.
    await page.setViewportSize(sideways);
    await expectSideways(page);
    await expect(body(page)).toHaveAttribute('data-watering', '');
    await expect(body(page)).toHaveAttribute('data-camera', 'water');
    await expect(body(page)).toHaveAttribute('data-trough', '40');
    await expect(body(page)).not.toHaveAttribute('data-paused');
    await expect(body(page)).not.toHaveAttribute('data-turn-me');
    await expect.poll(elapsed).toBeGreaterThan(before);
    // The valve's wheel is still on the screen to turn, and the ✓ to finish.
    const wheel = await page.evaluate(() =>
      (window as unknown as { wheelAt: () => [number, number] | null }).wheelAt(),
    );
    expect(wheel?.[0]).toBeGreaterThan(0);
    expect(wheel?.[0]).toBeLessThan(sideways.width);
    expect(wheel?.[1]).toBeGreaterThan(0);
    expect(wheel?.[1]).toBeLessThan(sideways.height);
    // And back upright: the same again.
    await page.setViewportSize(upright);
    await expect(page.locator('html')).not.toHaveAttribute('data-wide');
    await expect(body(page)).toHaveAttribute('data-watering', '');
    await expect(body(page)).toHaveAttribute('data-trough', '40');
    await page.getByRole('button', { name: 'Done' }).click({ force: true });
    await expect(body(page)).not.toHaveAttribute('data-watering');
  },
);

test(
  'turning the phone with the apple row open keeps it open, beside the basket',
  { tag: '@sideways' },
  async ({ page }) => {
    await page.setViewportSize(upright);
    await page.goto('/?named&new&test&basket=red:3,green:1');
    await expectReady(body(page));
    await tapAt(page, 'unicornOnScreen');
    await expect(body(page)).toHaveAttribute('data-care-ready', '', { timeout: 20_000 });
    await page.getByRole('button', { name: 'Apples', exact: true }).click();
    await expect(page.locator('#tray')).toHaveAttribute('data-row', '');
    await page.setViewportSize(sideways);
    await expectSideways(page);
    await expect(body(page)).toHaveAttribute('data-caring', '0');
    await expect(page.locator('#tray')).toHaveAttribute('data-row', '');
    const boxes = await expectLaidOut(page, 'care, turned', scene.tray.row.least);
    // Its apples in a row to the right of the basket, along the bottom.
    const basket = boxOf(boxes, 'Apples');
    const chips = boxes.filter(
      (b) => b !== basket && b.name !== 'Done' && b.y > sideways.height / 2,
    );
    expect(chips.length).toBe(2);
    for (const chip of chips) expect(chip.x).toBeGreaterThan(basket.x + basket.width - 1);
  },
);

test(
  '"turn me" is off: sideways plays; switched on, it covers the game, which waits behind it',
  { tag: '@sideways' },
  async ({ page }) => {
    const elapsed = (): Promise<number> =>
      page.evaluate(() => (window as unknown as { elapsed: () => number }).elapsed());
    // Off (as shipped): nothing asks her to turn it.
    expect(scene.page.turnMe.on).toBe(false);
    await page.goto('/?named&new&test');
    await expectReady(body(page));
    await expect(body(page)).not.toHaveAttribute('data-turn-me');
    await expect(page.locator('#turn')).toBeHidden();
    // On (?turnme, to try it): the picture over everything, the game stopped behind it.
    await page.goto('/?named&new&test&turnme');
    await expectReady(body(page));
    await expect(body(page)).toHaveAttribute('data-turn-me', '');
    await expect(page.locator('#turn')).toBeVisible();
    const held = await elapsed();
    await page.mouse.click(320, 250);
    await page.waitForTimeout(400);
    expect(await elapsed()).toBe(held);
    await expect(body(page)).not.toHaveAttribute('data-goal');
    // Turned upright it goes, and the game carries on; on its side again, it's back.
    await page.setViewportSize(upright);
    await expect(body(page)).not.toHaveAttribute('data-turn-me');
    await expect(page.locator('#turn')).toBeHidden();
    await expect.poll(elapsed).toBeGreaterThan(held);
    await page.setViewportSize(sideways);
    await expect(body(page)).toHaveAttribute('data-turn-me', '');
    // A tablet or a laptop is never asked to turn.
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(body(page)).not.toHaveAttribute('data-turn-me');
  },
);
