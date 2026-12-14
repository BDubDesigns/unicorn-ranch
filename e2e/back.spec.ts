import { expect, test, type Page } from '@playwright/test';
import { save } from '../src/data/walk';

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Time played (s), from the ?test hook. */
async function elapsed(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { elapsed: () => number }).elapsed());
}

/** Time played (s) in the save on the device. */
async function savedElapsed(page: Page): Promise<number> {
  return page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}') as {
      state?: { elapsedS?: number };
    };
    return saved.state?.elapsedS ?? NaN;
  }, save.key);
}

test("after her first tap the phone's back pauses the game; ▶ plays on, and back twice leaves", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&new&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  const game = page.url();
  // Her first tap (on the grass just below her: it walks her there).
  const box = await page.locator('#app canvas').boundingBox();
  await page.mouse.click((box?.width ?? 0) / 2, (box?.height ?? 0) * 0.72);
  await expect(body).toHaveAttribute('data-goal', 'ground');
  // Back: still here, paused, the ▶ over the game.
  await page.goBack();
  expect(page.url()).toBe(game);
  await expect(body).toHaveAttribute('data-paused', '');
  const play = page.getByRole('button', { name: 'Play' });
  await expect(play).toBeVisible();
  // Game time stands still, and the save has it as it stopped.
  const stopped = await elapsed(page);
  await page.waitForTimeout(1000);
  expect(await elapsed(page)).toBe(stopped);
  expect(await savedElapsed(page)).toBe(stopped);
  // ▶ plays on from there.
  await play.click();
  await expect(body).not.toHaveAttribute('data-paused');
  await expect(play).toBeHidden();
  await expect.poll(() => elapsed(page)).toBeGreaterThan(stopped);
  // Back pauses again (the ▶ tap armed it again), and a second back while paused leaves.
  await page.goBack();
  await expect(body).toHaveAttribute('data-paused', '');
  expect(page.url()).toBe(game);
  await page.goBack();
  await expect(page).toHaveURL('about:blank');
  expect(errors).toEqual([]);
});

test('the ⏸ button bottom left pauses as back does: ▶ plays on, and it hides while paused', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&new&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  const pause = page.getByRole('button', { name: 'Pause' });
  await expect(pause).toBeVisible();
  // Small and quiet, in the bottom-left corner, clear of the map button.
  const box = await pause.boundingBox();
  const size = page.viewportSize();
  expect(box && size && box.x < size.width / 4 && box.y > size.height * 0.75).toBe(true);
  await pause.click();
  await expect(body).toHaveAttribute('data-paused', '');
  await expect(pause).toBeHidden();
  const stopped = await elapsed(page);
  await page.waitForTimeout(600);
  expect(await elapsed(page)).toBe(stopped);
  expect(await savedElapsed(page)).toBe(stopped);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(body).not.toHaveAttribute('data-paused');
  await expect(pause).toBeVisible();
  await expect.poll(() => elapsed(page)).toBeGreaterThan(stopped);
  // And the phone's back still pauses (▶ armed it).
  await page.goBack();
  await expect(body).toHaveAttribute('data-paused', '');
  expect(errors).toEqual([]);
});

test('the ⏸ button is not on the title', async ({ page }) => {
  await page.goto('/?new&test&title');
  await expect(page.locator('body')).toHaveAttribute('data-title', 'ready', { timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Pause' })).toBeHidden();
});

test('before her first tap, back leaves as it always does', async ({ page }) => {
  await page.goto('/?named&new&test');
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
  await page.goBack();
  await expect(page).toHaveURL('about:blank');
});

test('a drag can never pull to refresh or pinch-zoom: the page leaves no touch gesture to the browser', async ({
  page,
}) => {
  await page.goto('/?named&new&test');
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
  // The browser handles no touch gesture of its own (touch-action: none on the page round
  // everything, so on whatever a drag starts on), and the page never pulls to refresh.
  const styles = await page.evaluate(() =>
    ['html', 'body'].map((selector) => {
      const style = getComputedStyle(document.querySelector(selector) ?? document.body);
      return [style.touchAction, style.overscrollBehaviorY];
    }),
  );
  expect(styles).toEqual([
    ['none', 'none'],
    ['none', 'none'],
  ]);
  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
  // (A pinch simulated in headless Chrome doesn't zoom even a page that allows it, so the check is
  // the page's own settings: no zooming, and no touch gesture left to the browser.)
  expect(viewport).toContain('user-scalable=no');
  expect(viewport).toContain('maximum-scale=1');
});
