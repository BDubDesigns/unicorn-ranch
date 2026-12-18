import { expect, test, type Page } from '@playwright/test';
import { pullRibbon } from './prize';
import { expectReady } from './ready';

/**
 * The holidays' shirts (Brandon, Dec 17: "she will unlock them if she plays again after those
 * holidays happen"). Opening the game after a holiday has passed, its box comes on the ranch, tied: the
 * sticker book's prize box, one ribbon, all its shirts rising out, and Dad's own line ("A new
 * shirt!…") over the first once. Christmas's comes the second time she opens the game. ?today names
 * the day, ?since the day she last played, ?holidayshirts which shirts the holidays give (the
 * shipped lists are empty till the shirts are picked). Upright and sideways (@sideways).
 */
const body = (page: Page) => page.locator('body');

/** Calls a ?test hook. */
async function call(page: Page, hook: string): Promise<unknown> {
  return page.evaluate(
    (name) => (window as unknown as Record<string, () => unknown>)[name]?.(),
    hook,
  );
}

/** Dad's lines said so far, by id. */
async function said(page: Page): Promise<string[]> {
  return ((await call(page, 'said')) as { id: string }[]).map((l) => l.id);
}

/** A game that last played on Dec 17, 2026, opened on `today`, the holidays giving these shirts. */
const link = (today: string, shirts: string) =>
  `/?named&new&test&since=2026-12-17&today=${today}&holidayshirts=${shirts}`;

test(
  'a holiday gone by brings its shirts in one box: one ribbon, the shirts rising one after another, Dad naming the first',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // Halloween (Oct 31, 2027) and Thanksgiving (Nov 25) have passed by Nov 26; July 4 had too.
    await page.goto(
      link('2027-11-26', 'july4:snowflake,halloween:sunny,halloween:stars,thanksgiving:hearts'),
    );
    await expectReady(body(page));
    // Already in her closet; the first box comes, tied, with nothing of the sticker page round it.
    expect(await call(page, 'outfit')).toMatchObject({
      closet: {
        shirts: expect.arrayContaining(['snowflake', 'sunny', 'stars', 'hearts']) as string[],
      },
    });
    await expect(body(page)).toHaveAttribute('data-book', 'prize', { timeout: 15_000 });
    await expect(page.locator('#book .spread')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Close the book' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Pull the ribbon' })).toBeVisible();
    expect(await said(page)).not.toContain('prize-shirt');
    // One box a holiday, in date order (July 4, Halloween, Thanksgiving), each with all its shirts.
    const boxes: [string, string[]][] = [
      ['july4', ['snowflake']],
      ['halloween', ['sunny', 'stars']],
      ['thanksgiving', ['hearts']],
    ];
    for (const [holiday, shirts] of boxes) {
      await expect(body(page)).toHaveAttribute('data-gift', `${holiday}:${shirts.join(',')}`);
      await expect(page.locator('#book .prize .item')).toHaveCount(shirts.length);
      // Nothing in the box's way: a finger on the ribbon reaches it (not an item or its sparkles).
      const reach = await page.locator('#book .prize .tail').evaluate((tail) => {
        const r = tail.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.55);
        return hit !== null && tail.contains(hit);
      });
      expect(reach).toBe(true);
      await pullRibbon(page);
      await expect(body(page)).toHaveAttribute('data-unbox', 'shown', { timeout: 10_000 });
      // Every shirt out of the one box, side by side, none over another.
      const out = page.locator('#book .prize .item .picture.shirt');
      await expect(out).toHaveCount(shirts.length);
      for (let i = 0; i < shirts.length; i++) await expect(out.nth(i)).toBeVisible();
      const where = await page
        .locator('#book .prize .item')
        .evaluateAll((els) =>
          els.map((el) => el.getBoundingClientRect()).map((r) => [r.left, r.right]),
        );
      for (let i = 1; i < where.length; i++) {
        expect(where[i]?.[0]).toBeGreaterThanOrEqual((where[i - 1]?.[1] ?? 0) - 2);
      }
      await page.getByRole('button', { name: 'Yours!' }).click();
    }
    // Dad's line was said the once, over the first box's shirt, and never for the later ones.
    expect((await said(page)).filter((id) => id === 'prize-shirt')).toHaveLength(1);
    // The last one taken, the box is gone and she's back on the ranch.
    await expect(body(page)).not.toHaveAttribute('data-book', /.*/);
    expect(await call(page, 'holidays')).toMatchObject({ gifts: [] });
    expect(errors).toEqual([]);
  },
);

test('a box carries its holiday’s mark on the bow: Valentine’s heart, in the knot’s place', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto(
    '/?named&new&test&since=2027-02-01&today=2027-02-15&holidayshirts=valentines:sunny',
  );
  await expectReady(body(page));
  await expect(body(page)).toHaveAttribute('data-gift', 'valentines:sunny', { timeout: 15_000 });
  // (Marks that have no drawing yet leave a plain bow; the heart has one.)
  await expect(page.locator('#book .prize .bow .knot path')).toHaveCount(1);
});

/** The second time she opens the game: a game that was opened once, then opened on `today`. */
async function secondVisit(page: Page, shirts: string): Promise<void> {
  // The first visit: a new game, only noted (nothing to unlock the first time).
  await page.goto(`/?named&new&test&today=2026-12-17&greeting=off&holidayshirts=${shirts}`);
  await expectReady(body(page));
  await page.waitForTimeout(2500);
  await expect(body(page)).not.toHaveAttribute('data-book', /.*/);
  expect(await call(page, 'holidays')).toMatchObject({ gifts: [] });
  // Saved as it is, and opened again the same day (no ?new this time: the same game).
  await page.goto(`/?named&test&today=2026-12-17&greeting=off&holidayshirts=${shirts}`);
  await expectReady(body(page));
}

test(
  'the real Christmas box brings all five shirts, and her mirror twinkles a Christmas drawer for them',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    // The first visit: a new game, which has no Christmas drawer (only Everyday: no tabs at all).
    await page.goto('/?named&new&test&today=2026-12-17&greeting=off');
    await expectReady(body(page));
    await page.waitForTimeout(2500);
    expect(await call(page, 'holidays')).toMatchObject({ gifts: [] });
    // The second visit: the box, with the shipped table's five.
    await page.goto('/?named&test&today=2026-12-17&greeting=off');
    await expectReady(body(page));
    await expect(body(page)).toHaveAttribute(
      'data-gift',
      'christmas:christmas-1,christmas-2,christmas-3,christmas-4,christmas-5',
      { timeout: 15_000 },
    );
    await expect(page.locator('#book .prize .item')).toHaveCount(5);
    await pullRibbon(page);
    await expect(body(page)).toHaveAttribute('data-unbox', 'shown', { timeout: 10_000 });
    await expect(page.locator('#book .prize .item .picture.shirt')).toHaveCount(5);
    await page.getByRole('button', { name: 'Yours!' }).click();
    await expect(body(page)).not.toHaveAttribute('data-book', /.*/);
    // At her mirror, Everyday is open and the Christmas tab twinkles till she opens it.
    await call(page, 'atHome');
    await expect(body(page)).toHaveAttribute('data-room', 'home');
    const at = (await call(page, 'mirrorOnScreen')) as [number, number];
    await page.mouse.click(at[0], at[1]);
    await expect(body(page)).toHaveAttribute('data-home', 'mirror');
    const tab = page.locator('[data-wear="drawer:christmas"]');
    await expect(page.locator('[data-wear="drawer:everyday"]')).toHaveAttribute('data-on', '');
    await expect(tab).toHaveAttribute('data-fresh', '');
    await expect(page.locator('[data-wear="drawer:everyday"]')).not.toHaveAttribute('data-fresh');
    await tab.click();
    await expect(tab).not.toHaveAttribute('data-fresh');
    await expect(page.locator('#mirror-tools [data-wear^="shirt:christmas-"]')).toHaveCount(5);
  },
);

test('Christmas comes the second time she opens the game, even the same day, not the first', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await secondVisit(page, 'christmas:sunny,christmas:stars');
  await expect(body(page)).toHaveAttribute('data-gift', 'christmas:sunny,stars', {
    timeout: 15_000,
  });
  await expect(page.locator('#book .prize .item')).toHaveCount(2);
  await pullRibbon(page);
  await expect.poll(() => said(page), { timeout: 10_000 }).toContain('prize-shirt');
  await expect(body(page)).toHaveAttribute('data-unbox', 'shown', { timeout: 10_000 });
  await page.getByRole('button', { name: 'Yours!' }).click();
  await expect(body(page)).not.toHaveAttribute('data-book', /.*/);
  // Hers now: a third visit brings nothing.
  await page.goto(
    `/?named&test&today=2026-12-17&greeting=off&holidayshirts=christmas:sunny,christmas:stars`,
  );
  await expectReady(body(page));
  await page.waitForTimeout(2500);
  await expect(body(page)).not.toHaveAttribute('data-book', /.*/);
});

test('no holiday gone by, her first game, or the ?test links alone: no box', async ({ page }) => {
  test.setTimeout(60_000);
  // Halloween's shirt, but she played on Nov 1, 2027 and it's Nov 5: nothing has passed.
  await page.goto(
    '/?named&new&test&since=2027-11-01&today=2027-11-05&holidayshirts=halloween:sunny',
  );
  await expectReady(body(page));
  await page.waitForTimeout(2500);
  await expect(body(page)).not.toHaveAttribute('data-book', /.*/);
  expect(await call(page, 'holidays')).toMatchObject({ lastOpened: expect.any(String), gifts: [] });
  // The same days with no ?since (a game that's never been opened): it only notes today.
  await page.goto('/?named&new&test&today=2027-11-05&holidayshirts=halloween:sunny');
  await expectReady(body(page));
  await page.waitForTimeout(2500);
  await expect(body(page)).not.toHaveAttribute('data-book', /.*/);
  // Under ?test with no ?today the check is skipped altogether (like the weather).
  await page.goto('/?named&new&test&since=2026-12-17&holidayshirts=halloween:sunny');
  await expectReady(body(page));
  await page.waitForTimeout(2500);
  await expect(body(page)).not.toHaveAttribute('data-book', /.*/);
  expect(await call(page, 'holidays')).toMatchObject({ lastOpened: null, gifts: [] });
});

test('a test day isn’t kept: the game keeps the real day she last played', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(link('2027-11-01', 'halloween:sunny'));
  await expectReady(body(page));
  await expect(body(page)).toHaveAttribute('data-prize', 'shirt:sunny', { timeout: 15_000 });
  await pullRibbon(page);
  await page.getByRole('button', { name: 'Yours!' }).click();
  // The day she last played is the real one (today, on this machine), never Nov 1, 2027.
  const { lastOpened } = (await call(page, 'holidays')) as { lastOpened: string };
  expect(lastOpened).not.toBe('2027-11-01');
  expect(lastOpened).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});
