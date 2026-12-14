import { expect, type Page } from '@playwright/test';
import { loadGameData } from '../src/data';

// A sticker book prize's unboxing for the tests (queue 42): the box comes tied, and her finger
// pulls its ribbon's tail loose (a mouse drag at a finger's pace, as a sticker's).

const { unbox } = loadGameData().stickers;

/** Where the ribbon's tail is once the box has landed (its pop-in over: two reads agree). */
async function tailAt(page: Page): Promise<{ x: number; y: number }> {
  const tail = page.locator('#book .prize .tail');
  let last = await tail.boundingBox();
  await expect
    .poll(async () => {
      await page.waitForTimeout(150);
      const now = await tail.boundingBox();
      const still =
        now !== null &&
        last !== null &&
        Math.abs(now.x - last.x) < 1 &&
        Math.abs(now.y - last.y) < 1;
      last = now;
      return still;
    })
    .toBe(true);
  if (!last) throw new Error('No ribbon tail');
  return { x: last.x + last.width / 2, y: last.y + last.height * 0.55 };
}

/**
 * Her finger on the ribbon's tail, pulled `share` of `unbox.pullPx` (down and to the right) and let
 * go: past 1 it comes loose; short of it, it springs back.
 */
export async function pullRibbon(page: Page, share = 1.4): Promise<void> {
  await expect(page.locator('body')).toHaveAttribute('data-unbox', 'tied', { timeout: 15_000 });
  const { x, y } = await tailAt(page);
  const unit = await page.evaluate(
    () => (document.querySelector('#book .probe')?.getBoundingClientRect().width ?? 100) / 100,
  );
  const far = unbox.pullPx * unit * share;
  await page.mouse.move(x, y);
  await page.mouse.down();
  const moves = 12;
  for (let i = 1; i <= moves; i++) {
    await page.mouse.move(x + (far * 0.6 * i) / moves, y + (far * 0.8 * i) / moves);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
}

/** The ribbon pulled loose: it falls open, the prize rises and its ✓ comes. */
export async function unwrap(page: Page): Promise<void> {
  await pullRibbon(page);
  await expect(page.locator('body')).toHaveAttribute('data-unbox', 'shown', { timeout: 15_000 });
}
