import { expect, test, type Page } from '@playwright/test';
import { expectReady } from './ready';

// Full screen from inside the game (app.fullscreenOnTap, src/offline/fullscreen.ts): Silk on her
// Fire tablet keeps its bars, so her tap asks the browser (Brandon, Dec 24). A test drives the
// browser, so it's on only with ?fullscreen.

const isFull = (page: Page): Promise<boolean> =>
  page.evaluate(() => document.fullscreenElement !== null);

/** A finger's tap in the middle of the ranch (it only sends Lara walking). */
async function tap(page: Page): Promise<void> {
  const size = page.viewportSize();
  if (!size) throw new Error('No viewport');
  await page.touchscreen.tap(size.width / 2, size.height * 0.7);
}

test('her tap takes the game full screen, and the next one takes it back after she leaves', async ({
  page,
}) => {
  await page.goto('/?named&notitle&fullscreen');
  await expectReady(page.locator('body'));
  expect(await isFull(page)).toBe(false);
  await tap(page);
  await expect.poll(() => isFull(page)).toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await expect.poll(() => isFull(page)).toBe(false);
  await tap(page);
  await expect.poll(() => isFull(page)).toBe(true);
});

test('a browser a test drives stays as it is without ?fullscreen', async ({ page }) => {
  await page.goto('/?named&notitle');
  await expectReady(page.locator('body'));
  await tap(page);
  await page.waitForTimeout(300);
  expect(await isFull(page)).toBe(false);
});
