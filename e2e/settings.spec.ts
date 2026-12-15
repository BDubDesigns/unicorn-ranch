import { expect, test, type Page } from '@playwright/test';
import { loadGameData } from '../src/data';
import { watchErrors } from './fence';

/**
 * The ⚙️ Settings card (queue 43): from the pause card, open to her. Its slider sets where every
 * tool lands above her finger (a share of the screen's height); far left is off (direct tap, a ring
 * round the spot under her finger). Kept apart from the save.
 */
const { ranch, settings } = loadGameData();

async function hook<T>(page: Page, name: string, ...args: number[]): Promise<T> {
  return page.evaluate(
    ([n, a]) => (window as unknown as Record<string, (...x: number[]) => T>)[n]?.(...a) as T,
    [name, args] as const,
  );
}

/** Paused from the ⏸ button, then the ⚙️ card from the pause card. */
async function openSettings(page: Page): Promise<void> {
  const body = page.locator('body');
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(body).toHaveAttribute('data-paused', '');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(body).toHaveAttribute('data-settings', 'kid');
}

test('the ⚙️ card: its picture moves with the slider, ↺ resets it, and it outlives a reload and starting over', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await openSettings(page);
  const card = page.locator('#settings');
  const slider = page.getByRole('slider', { name: 'How far above your finger things land' });
  const height = page.viewportSize()?.height ?? 640;
  const lift = (share: number): string => String(Math.round(share * height));
  // The default: 10% of the screen above her fingertip, no ring.
  await expect(card).toHaveAttribute('data-lift-px', lift(settings.aim.share));
  await expect(card).not.toHaveAttribute('data-off');
  await expect(page.locator('#settings .apple')).toBeVisible();
  await expect(page.locator('#settings .ring')).toBeHidden();
  // Far left: off, the apple under her fingertip and the ring round it.
  await slider.fill('0');
  await expect(card).toHaveAttribute('data-lift-px', '0');
  await expect(card).toHaveAttribute('data-off', '');
  await expect(page.locator('#settings .ring')).toBeVisible();
  // Far right: about twice as far.
  await slider.fill(String(settings.aim.most));
  await expect(card).toHaveAttribute('data-lift-px', lift(settings.aim.share * settings.aim.most));
  // The apple in the picture really is that far above the fingertip's middle.
  const apple = await page.locator('#settings .apple').boundingBox();
  const ring = await page.locator('#settings .finger').boundingBox();
  const finger = page.locator('#settings .finger');
  const fingerWidth = (await finger.boundingBox())?.width ?? 0;
  const touchY = (ring?.y ?? 0) + fingerWidth / 2;
  const appleY = (apple?.y ?? 0) + (apple?.height ?? 0) * 0.6;
  expect(Math.abs(touchY - appleY - settings.aim.share * settings.aim.most * height)).toBeLessThan(
    2,
  );
  // ↺: back to normal.
  await page.getByRole('button', { name: 'Back to normal' }).click();
  await expect(card).toHaveAttribute('data-lift-px', lift(settings.aim.share));
  expect((await hook<{ aim: number }>(page, 'settingsNow')).aim).toBe(1);
  // Half way to off, kept.
  await slider.fill('0.5');
  expect((await hook<{ aim: number }>(page, 'settingsNow')).aim).toBe(0.5);
  // ✓: back to the pause card; ▶ plays on.
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(body).not.toHaveAttribute('data-settings');
  await expect(body).toHaveAttribute('data-paused', '');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(body).not.toHaveAttribute('data-paused');

  // A reload keeps it; so does starting over (?new clears the save, not the settings).
  await page.reload();
  await expect(body).toHaveAttribute('data-view', 'ready');
  expect((await hook<{ aim: number }>(page, 'settingsNow')).aim).toBe(0.5);
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  expect((await hook<{ aim: number }>(page, 'settingsNow')).aim).toBe(0.5);
  await openSettings(page);
  await expect(card).toHaveAttribute('data-lift-px', lift(settings.aim.share * 0.5));
  expect(errors).toEqual([]);
});

test("over the ⚙️ card the phone's back closes it, back to the pause card", async ({ page }) => {
  const body = page.locator('body');
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await openSettings(page);
  await page.goBack();
  await expect(body).not.toHaveAttribute('data-settings');
  await expect(body).toHaveAttribute('data-paused', '');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('direct tap: with the aim off, a forkful lands right under her finger, a ring round it', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&test&aim=0');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.evaluate(() => {
    (window as unknown as { atManger: () => void }).atManger();
  });
  await expect(body).toHaveAttribute('data-hay-ready', '');
  await expect(body).toHaveAttribute('data-manger', '0');
  // Off, the finger for the manger's middle is the middle itself: at the default it's 10% of the
  // screen lower.
  const height = page.viewportSize()?.height ?? 640;
  const under = await hook<[number, number]>(page, 'forkAt', 0, 0);
  await hook(page, 'setAim', 1);
  const below = await hook<[number, number]>(page, 'forkAt', 0, 0);
  expect(below[0]).toBeCloseTo(under[0], 0);
  expect(below[1] - under[1]).toBeCloseTo(settings.aim.share * height, 0);
  await hook(page, 'setAim', 0);

  // A forkful from the pile, carried to the manger's middle: the ring follows her finger, and it
  // lands where she's pointing.
  const pile = await hook<[number, number]>(page, 'forkAt', ranch.spots.feed.pile.at, 0);
  await page.mouse.move(pile[0], pile[1]);
  await page.mouse.down();
  await page.mouse.move(pile[0] + 2, pile[1]);
  await expect(body).toHaveAttribute('data-load', '');
  await expect(body).toHaveAttribute('data-aim-ring', '');
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(
      pile[0] + ((under[0] - pile[0]) * i) / 8,
      pile[1] + ((under[1] - pile[1]) * i) / 8,
    );
    await page.waitForTimeout(30);
  }
  await expect(body).toHaveAttribute('data-glow', 'manger');
  await expect
    .poll(async () => {
      const ring = await hook<[number, number] | null>(page, 'aimRingAt');
      return ring ? Math.hypot(ring[0] - under[0], ring[1] - under[1]) : Infinity;
    })
    .toBeLessThan(1.5);
  await page.mouse.up();
  await expect(body).not.toHaveAttribute('data-aim-ring');
  await expect(body).not.toHaveAttribute('data-manger', '0');
  expect(errors).toEqual([]);
});

test('at the default the ring never shows', async ({ page }) => {
  const body = page.locator('body');
  await page.goto('/?named&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.evaluate(() => {
    (window as unknown as { atManger: () => void }).atManger();
  });
  await expect(body).toHaveAttribute('data-hay-ready', '');
  const pile = await hook<[number, number]>(page, 'forkAt', ranch.spots.feed.pile.at, 0);
  await page.mouse.move(pile[0], pile[1]);
  await page.mouse.down();
  await page.mouse.move(pile[0] + 2, pile[1]);
  await expect(body).toHaveAttribute('data-load', '');
  await page.waitForTimeout(200);
  await expect(body).not.toHaveAttribute('data-aim-ring');
  await page.mouse.up();
});
