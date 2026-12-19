import { expect, test, type Page } from '@playwright/test';
import { loadGameData, prizeKey } from '../src/data';
import { pullRibbon } from './prize';
import { expectSeen, tagSeen, watchTag } from './seen';
import { expectReady } from './ready';

/**
 * Unboxing a prize (queue 42; Brandon, Dec 14: "Can we let her pull a ribbon to untie the box and
 * it falls open and reveals the item inside?"). For a seed, a hair style and a shirt: the box comes
 * tied, its tail glowing; pulled short and let go, the tail springs back; pulled loose, the box
 * falls open, the prize rises, Dad names it, and its ✓ comes. Upright and sideways (@sideways).
 */
const data = loadGameData();
const { perRow, prizes, unbox } = data.stickers;
const body = (page: Page) => page.locator('body');

/** Collects console errors and uncaught exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Calls a ?test hook. */
async function call(page: Page, hook: string, ...args: unknown[]): Promise<unknown> {
  return page.evaluate(
    ([name, a]) =>
      (window as unknown as Record<string, (...x: unknown[]) => unknown>)[name]?.(...a),
    [hook, args] as const,
  );
}

/** Dad's lines said so far, by id. */
async function said(page: Page): Promise<string[]> {
  return ((await call(page, 'said')) as { id: string }[]).map((l) => l.id);
}

/**
 * Into class with stars for `row` rows (?stars), the book opened from its 📖, and every row up to
 * that one filled (each earlier box untied and shut by the hook): its box comes, tied.
 */
async function toPrize(page: Page, row: number): Promise<void> {
  await page.goto(`/?named&new&test&stars=${String(row * perRow)}`);
  await expectReady(body(page));
  await call(page, 'atSchool');
  await expect(body(page)).toHaveAttribute('data-lesson', 'hello', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Sticker book' }).click();
  await expect(body(page)).toHaveAttribute('data-book', 'pick');
  for (let i = 0; i < row * perRow; i++) await call(page, 'stickFirst');
  await expect(body(page)).toHaveAttribute('data-placed', String(row * perRow));
  await expect(body(page)).toHaveAttribute('data-unbox', 'tied', { timeout: 10_000 });
}

/** The row (from 1) whose fixed prize is this one ('seed:green'). */
function rowOf(key: string): number {
  const fixed = prizes.find((p) => prizeKey(p.prize) === key);
  if (!fixed) throw new Error(`No row gives ${key}`);
  return fixed.row;
}

/** The first row (from 1) with no fixed prize: it gives a random hair style or shirt. */
function firstRandomRow(): number {
  let row = 1;
  while (prizes.some((p) => p.row === row)) row++;
  return row;
}

/** Dad's line for a prize, by its own line or its kind's. */
const lineFor: Record<string, string> = {
  'seed:green': 'prize-green-seed',
  hair: 'prize-hair',
  shirt: 'prize-shirt',
};

for (const { title, row, key } of [
  { title: 'seed:green', row: rowOf('seed:green'), key: /^seed:green$/ },
  {
    title: `a random hair style or shirt (row ${String(firstRandomRow())})`,
    row: firstRandomRow(),
    key: /^(hair|shirt):[a-z0-9-]+$/,
  },
]) {
  test(
    `${title}: the box comes tied; the ribbon pulled loose, it falls open, Dad names it, then its ✓`,
    { tag: '@sideways' },
    async ({ page }) => {
      test.setTimeout(90_000);
      const errors = watchErrors(page);
      // Open lasts `unbox.takeAtS` (2.35 s) before its ✓: on a slow CI machine drawing in software
      // the ribbon's drag can outlast it, so it's checked among every value the tag took.
      await watchTag(page, 'unbox');
      await toPrize(page, row);
      await expect(body(page)).toHaveAttribute('data-book', 'prize');
      await expect(body(page)).toHaveAttribute('data-prize', key);
      const prize = (await body(page).getAttribute('data-prize')) ?? '';
      const kind = prize.split(':')[0] ?? '';
      const line = lineFor[prize] ?? lineFor[kind] ?? '';
      const picture = kind;
      // Tied: the tail's there to pull, no ✓ yet, nothing said about it.
      await expect(page.getByRole('button', { name: 'Pull the ribbon' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Yours!' })).toBeHidden();
      expect(await said(page)).not.toContain(line);
      // Pulled loose: it falls open, the prize rises, Dad names it, then the ✓.
      const before = (await tagSeen(page, 'unbox')).length;
      await pullRibbon(page);
      await expectSeen(page, 'unbox', 'open', { from: before });
      await expect(page.locator('#book .prize')).toHaveClass(/untied/);
      await expect(page.locator(`#book .prize .picture.${picture}`)).toBeVisible();
      await expect.poll(() => said(page), { timeout: 10_000 }).toContain(line);
      await expect(body(page)).toHaveAttribute('data-unbox', 'shown', { timeout: 10_000 });
      await page.getByRole('button', { name: 'Yours!' }).click();
      await expect(body(page)).not.toHaveAttribute('data-book', 'prize');
      expect(errors).toEqual([]);
    },
  );
}

test(
  'pulled short and let go, the ribbon springs back tied; waiting, it wiggles',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await toPrize(page, 1);
    await pullRibbon(page, 0.4);
    await page.waitForTimeout(unbox.backS * 1000 + 300);
    await expect(body(page)).toHaveAttribute('data-unbox', 'tied');
    await expect(page.locator('#book .prize')).not.toHaveClass(/untied/);
    // Left waiting, the tail wiggles now and then (`unbox.wiggleAfterS`, every `wiggleEveryS`).
    await expect
      .poll(async () => page.locator('#book .prize.wiggle').count(), {
        intervals: [100],
        timeout: (unbox.wiggleAfterS + unbox.wiggleEveryS + 2) * 1000,
      })
      .toBe(1);
    expect(errors).toEqual([]);
  },
);
