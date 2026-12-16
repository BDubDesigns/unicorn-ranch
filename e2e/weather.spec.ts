import { expect, test, type Page } from '@playwright/test';
import { expectSeen, tagSeen, watchTag } from './seen';

/**
 * The weather (core/weather.ts): now and then it rains, which waters the orchard's thirsty trees
 * and fills the trough, and as it clears a rainbow comes out behind the barn and Dad points it
 * out. In the tests there's none unless asked for: ?weather=rain is a shower now, ?weather=rainbow
 * one just over.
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

interface Hooks {
  thirstyTree: () => void;
  setTrough: (level: number) => void;
  troughNow: () => number;
  weatherOn: (seconds: number) => void;
}
test('there is no weather in a test unless it asks for some', async ({ page }) => {
  const body = page.locator('body');
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-weather', 'dry');
  await page.evaluate(() => {
    (window as unknown as Hooks).weatherOn(3600);
  });
  await expect(body).toHaveAttribute('data-weather', 'dry');
  await expect(body).not.toHaveAttribute('data-rain');
});

test(
  'rain waters a thirsty tree and fills the trough, then clears',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await page.goto('/?named&new&test&weather=rain');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await expect(body).toHaveAttribute('data-weather', 'rain');
    await page.evaluate(() => {
      (window as unknown as Hooks).thirstyTree();
      (window as unknown as Hooks).setTrough(0);
    });
    // Its drops come in, and the tree's roots and the trough both get wetter as it falls.
    await expect(body).toHaveAttribute('data-rain', /\d+/);
    await expect
      .poll(async () => Number(await body.getAttribute('data-tree-water')), { timeout: 20_000 })
      .toBeGreaterThan(5);
    await expect
      .poll(() => page.evaluate(() => (window as unknown as Hooks).troughNow()))
      .toBeGreaterThan(0.02);
    expect(await page.evaluate(() => (window as unknown as Hooks).troughNow())).toBeLessThan(1);
    // The rest of the shower at once: the tree watered all the way, the trough full, and the rain
    // over (the rainbow's turn).
    await page.evaluate(() => {
      (window as unknown as Hooks).weatherOn(60);
    });
    await expect(body).toHaveAttribute('data-tree-water', '100');
    expect(await page.evaluate(() => (window as unknown as Hooks).troughNow())).toBe(1);
    await expect(body).toHaveAttribute('data-weather', 'rainbow');
    await expect(body).not.toHaveAttribute('data-rain');
    expect(errors).toEqual([]);
  },
);

test(
  'as the rain clears the rainbow comes out, Dad points it out and the camera lifts to it',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'said');
    await watchTag(page, 'lift');
    await watchTag(page, 'rainbow');
    await page.goto('/?named&new&test&weather=rainbow');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await expect(body).toHaveAttribute('data-weather', 'rainbow');
    // The sky clears, then it fades in (from nothing: its first showing is faint), Dad says so,
    // and (she's out on the ranch, her finger up) the camera lifts.
    await expect(body).toHaveAttribute('data-rainbow', /\d+/, { timeout: 40_000 });
    const shown = (await tagSeen(page, 'rainbow')).filter((value) => value !== null);
    expect(Number(shown[0])).toBeLessThan(30);
    await expectSeen(page, 'said', 'rainbow', { timeout: 40_000 });
    await expectSeen(page, 'lift', '', { timeout: 40_000 });
    // And comes back down by itself.
    await expect(body).not.toHaveAttribute('data-lift', { timeout: 40_000 });
    await expect(body).toHaveAttribute('data-camera', 'follow');
    // All the way out, it stays a while.
    await expect(body).toHaveAttribute('data-rainbow', '100', { timeout: 40_000 });
    expect(errors).toEqual([]);
  },
);

test('up close with a unicorn Dad still says it, but the camera stays put', async ({ page }) => {
  const body = page.locator('body');
  await watchTag(page, 'said');
  await watchTag(page, 'lift');
  await page.goto('/?named&new&test&weather=rainbow');
  await expect(body).toHaveAttribute('data-view', 'ready');
  const at = await page.evaluate(() =>
    (window as unknown as { unicornOnScreen: () => [number, number] }).unicornOnScreen(),
  );
  await page.mouse.click(at[0], at[1]);
  await expect(body).toHaveAttribute('data-care-ready', '');
  await expectSeen(page, 'said', 'rainbow', { timeout: 40_000 });
  await page.waitForTimeout(500);
  expect(await tagSeen(page, 'lift')).toEqual([]);
});

test('the patter stops the moment the game goes into the background, and comes back after', async ({
  page,
}) => {
  // (Brandon's phone, Dec 15: switching apps, the music paused but the rain played on for 5 to 10
  // s: its level is set every frame, and a hidden page gets none.)
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test&weather=rain');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // A first touch lets the sound start (a phone keeps it quiet till then).
  await page.mouse.click(20, 300);
  await expect(body).toHaveAttribute('data-patter', 'outdoors');
  const visibility = (state: 'hidden' | 'visible'): Promise<void> =>
    page.evaluate((to) => {
      Object.defineProperty(document, 'visibilityState', { value: to, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await visibility('hidden');
  await expect(body).not.toHaveAttribute('data-patter');
  await visibility('visible');
  await expect(body).toHaveAttribute('data-patter', 'outdoors');
  expect(errors).toEqual([]);
});

test('indoors the rain sounds like rain on a roof, and outdoors again when she comes out', async ({
  page,
}) => {
  // (Brandon, Dec 15: "yes rain on a roof would sound better for sure inside". data-patter is
  // "outdoors" or "roof", set on the frame it changes; the glide between them is in the sound.)
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test&weather=rain');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // A first touch lets the sound start (a phone keeps it quiet till then).
  await page.mouse.click(20, 300);
  await expect(body).toHaveAttribute('data-patter', 'outdoors');
  const go = (hook: string): Promise<void> =>
    page.evaluate((name) => {
      (window as unknown as Record<string, () => void>)[name]?.();
    }, hook);
  for (const place of ['atHome', 'atGreenhouse', 'atStable']) {
    await go(place);
    await expect(body).toHaveAttribute('data-patter', 'roof');
    await go('atTree');
    await expect(body).toHaveAttribute('data-patter', 'outdoors');
  }
  // (Class last: the hook that starts a lesson has no way out.)
  await go('atSchool');
  await expect(body).toHaveAttribute('data-patter', 'roof');
  expect(errors).toEqual([]);
});
