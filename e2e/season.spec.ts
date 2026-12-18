import { expect, test, type Page } from '@playwright/test';
import { expectReady } from './ready';

/**
 * The seasons (core/seasons.ts, data/seasons.ts): from Dec 15 to Jan 2 the ranch is dressed for
 * Christmas by the calendar. In a test (?test) there's none unless a day or the link names one:
 * ?season=christmas forces it (?season=off forbids it), ?today=2026-12-25 plays as that day.
 * ?greeting=off keeps the greeting card away from tests that tap the ranch.
 */

/** Collects console errors and uncaught exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

const body = (page: Page) => page.locator('body');

test('there is no season in a test unless it asks for one', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?named&new&test');
  await expectReady(body(page));
  await page.waitForTimeout(600);
  await expect(body(page)).not.toHaveAttribute('data-season');
  await expect(body(page)).not.toHaveAttribute('data-snow');
  await expect(body(page)).not.toHaveAttribute('data-greeting');
  await expect(body(page)).not.toHaveAttribute('data-tree-lights');
  expect(errors).toEqual([]);
});

test('?season=christmas dresses the ranch: decor in a few draws, lights, snow', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&new&test&season=christmas&greeting=off');
  await expectReady(body(page));
  await expect(body(page)).toHaveAttribute('data-season', 'christmas');
  // A lot of bulbs, in a handful of draws (the budget: merged by colour, the lights one draw).
  expect(Number(await body(page).getAttribute('data-season-bulbs'))).toBeGreaterThan(100);
  expect(Number(await body(page).getAttribute('data-season-draws'))).toBeLessThanOrEqual(40);
  // It snows lightly by itself.
  await expect(body(page)).toHaveAttribute('data-snow', /^\d+$/);
  await expect(body(page)).not.toHaveAttribute('data-greeting');
  expect(errors).toEqual([]);
});

test('?season=off keeps it away, even on Christmas Day', async ({ page }) => {
  await page.goto('/?named&new&test&today=2026-12-25&season=off');
  await expectReady(body(page));
  await page.waitForTimeout(600);
  await expect(body(page)).not.toHaveAttribute('data-season');
  await expect(body(page)).not.toHaveAttribute('data-snow');
  await expect(body(page)).not.toHaveAttribute('data-greeting');
});

test('the date alone decides when no link does: Dec 15 to Jan 2', async ({ page }) => {
  for (const [today, dressed] of [
    ['2026-12-14', false],
    ['2026-12-15', true],
    ['2027-01-02', true],
    ['2027-01-03', false],
  ] as const) {
    await page.goto(`/?named&new&test&greeting=off&today=${today}`);
    await expectReady(body(page));
    await page.waitForTimeout(300);
    if (dressed) await expect(body(page), today).toHaveAttribute('data-season', 'christmas');
    else await expect(body(page), today).not.toHaveAttribute('data-season');
  }
});

test('it never snows while it rains, and not indoors', async ({ page }) => {
  await page.goto('/?named&new&test&season=christmas&greeting=off&weather=rain');
  await expectReady(body(page));
  await expect(body(page)).toHaveAttribute('data-rain', '100', { timeout: 20_000 });
  await expect(body(page)).not.toHaveAttribute('data-snow');
  // Dry weather: snow; then in the barn, none (and none of the decor drawn there).
  await page.goto('/?named&new&test&season=christmas&greeting=off');
  await expectReady(body(page));
  await expect(body(page)).toHaveAttribute('data-snow', /^\d+$/);
  await page.evaluate(() => {
    (window as unknown as { atStable: () => void }).atStable();
  });
  await expect(body(page)).toHaveAttribute('data-room', 'stable');
  await expect(body(page)).not.toHaveAttribute('data-snow');
  await expect(body(page)).not.toHaveAttribute('data-season');
});

test(
  'the greeting: once she is free, "Merry Christmas, Lara!", a tap puts it away for good',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?named&new&test&season=christmas');
    await expectReady(body(page));
    await expect(body(page)).toHaveAttribute('data-greeting', 'christmas', { timeout: 10_000 });
    const card = page.getByRole('dialog', { name: 'Seasonal greeting' });
    await expect(card).toContainText('Merry Christmas');
    await expect(card).toContainText('Lara!');
    // Anywhere on the card puts it away (it covers the whole screen), and it stays away.
    await page.mouse.click(8, 8);
    await expect(body(page)).not.toHaveAttribute('data-greeting');
    await expect(card).toBeHidden();
    await page.waitForTimeout(1500);
    await expect(body(page)).not.toHaveAttribute('data-greeting');
    expect(errors).toEqual([]);
  },
);

test('there is no greeting when there is no season', async ({ page }) => {
  await page.goto('/?named&new&test&today=2026-07-04');
  await expectReady(body(page));
  await page.waitForTimeout(1500);
  await expect(body(page)).not.toHaveAttribute('data-greeting');
});

type TreeHooks = {
  treeOnScreen: () => [number, number] | null;
  tapAt: (x: number, y: number) => { kind: string; id?: string };
  heroAt: () => [number, number];
  putHero: (x: number, z: number) => void;
  walkTo: (x: number, z: number) => void;
};

/** Calls a ?test hook. */
function hook<K extends keyof TreeHooks>(
  page: Page,
  name: K,
  ...args: Parameters<TreeHooks[K]>
): Promise<ReturnType<TreeHooks[K]>> {
  return page.evaluate(
    ([fn, a]) => {
      const hooks = window as unknown as Record<string, (...v: unknown[]) => unknown>;
      return hooks[fn]?.(...a);
    },
    [name, args] as const,
  ) as Promise<ReturnType<TreeHooks[K]>>;
}

test(
  'a tap on the Christmas tree switches its lights off and on, and she stays put',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?named&new&test&season=christmas&greeting=off');
    await expectReady(body(page));
    // On to begin with.
    await expect(body(page)).toHaveAttribute('data-tree-lights', 'on');
    const bulbs = await body(page).getAttribute('data-season-bulbs');
    await page.getByRole('button', { name: 'Map' }).click();
    await expect(body(page)).toHaveAttribute('data-map-ready', '');
    const at = await hook(page, 'treeOnScreen');
    if (!at) throw new Error('The tree is not on the screen');
    const [x, y] = at;
    expect(await hook(page, 'tapAt', x, y)).toEqual({ kind: 'decor', id: 'tree' });
    const stood = await hook(page, 'heroAt');
    // A tap: off, the very frame (the hook says so), and again: on.
    await page.mouse.click(x, y);
    await expect(body(page)).toHaveAttribute('data-tree-lights', 'off');
    await page.mouse.click(x, y);
    await expect(body(page)).toHaveAttribute('data-tree-lights', 'on');
    // Only the tree's lights are a switch: the strings along the buildings are all still hung, and
    // she didn't walk anywhere.
    await expect(body(page)).toHaveAttribute('data-season-bulbs', bulbs ?? '');
    expect(await hook(page, 'heroAt')).toEqual(stood);
    expect(errors).toEqual([]);
  },
);

test('she cannot walk through the Christmas tree, only round it', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?named&new&test&season=christmas&greeting=off');
  await expectReady(body(page));
  // Her in front of it, sent to the grass straight behind it.
  await hook(page, 'putHero', -5, 3.6);
  await hook(page, 'walkTo', -5, 5.9);
  // (Its footprint is 0.6 m each way from its middle at (-5, 4.95), and she is 0.3 m round.)
  const nearest = await page.evaluate(async () => {
    const hooks = window as unknown as { heroAt: () => [number, number] };
    let inside = Infinity;
    let farthest = 0;
    const start = performance.now();
    while (performance.now() - start < 6000) {
      const [hx, hz] = hooks.heroAt();
      inside = Math.min(inside, Math.max(Math.abs(hx + 5) - 0.6, Math.abs(hz - 4.95) - 0.6));
      farthest = Math.max(farthest, Math.hypot(hx + 5, hz - 3.6));
      await new Promise((frame) => requestAnimationFrame(frame));
    }
    return { inside, farthest };
  });
  // Never into its box grown by her radius (a hair of rounding allowed), and she did walk.
  expect(nearest.inside).toBeGreaterThanOrEqual(0.3 - 0.02);
  expect(nearest.farthest).toBeGreaterThan(0.4);
  expect(errors).toEqual([]);
});
