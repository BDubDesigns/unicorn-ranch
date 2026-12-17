import { expect, test, type Page } from '@playwright/test';
import { pullRibbon } from './prize';
import { expectReady } from './ready';

/**
 * The holidays' shirts (Brandon, Dec 17: "she will unlock them if she plays again after those
 * holidays happen"). Opening the game after a holiday has passed, a box comes on the ranch, tied: the
 * sticker book's prize box, with Dad's own line ("A new shirt!…"), one shirt at a time. ?today names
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
  'a holiday gone by brings its shirts as presents, one box at a time, Dad naming each',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // Halloween (Oct 31, 2027) and Thanksgiving (Nov 25) have passed by Nov 26; July 4 had too.
    await page.goto(link('2027-11-26', 'july4:snowflake,halloween:sunny,thanksgiving:stars'));
    await expectReady(body(page));
    // Already in her closet; the first box comes, tied, with nothing of the sticker page round it.
    expect(await call(page, 'outfit')).toMatchObject({
      closet: { shirts: expect.arrayContaining(['snowflake', 'sunny', 'stars']) as string[] },
    });
    await expect(body(page)).toHaveAttribute('data-book', 'prize', { timeout: 15_000 });
    await expect(body(page)).toHaveAttribute('data-prize', 'shirt:snowflake');
    await expect(page.locator('#book .spread')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Close the book' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Pull the ribbon' })).toBeVisible();
    expect(await said(page)).not.toContain('prize-shirt');
    for (const shirt of ['snowflake', 'sunny', 'stars']) {
      await expect(body(page)).toHaveAttribute('data-prize', `shirt:${shirt}`);
      await pullRibbon(page);
      await expect(page.locator(`#book .prize .picture.shirt`)).toBeVisible();
      await expect.poll(() => said(page), { timeout: 10_000 }).toContain('prize-shirt');
      await expect(body(page)).toHaveAttribute('data-unbox', 'shown', { timeout: 10_000 });
      await page.getByRole('button', { name: 'Yours!' }).click();
    }
    // The last one taken, the box is gone and she's back on the ranch.
    await expect(body(page)).not.toHaveAttribute('data-book', /.*/);
    expect(await call(page, 'holidays')).toMatchObject({ gifts: [] });
    expect(errors).toEqual([]);
  },
);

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
