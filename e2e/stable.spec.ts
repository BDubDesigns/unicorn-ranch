import { expect, test, type Page } from '@playwright/test';
import { levels } from '../src/data/levels';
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

/** Calls a ?test hook that takes no arguments (atStable, befriend, ...). */
async function call(page: Page, name: string): Promise<void> {
  await page.evaluate((fn) => {
    (window as unknown as Record<string, () => void>)[fn]?.();
  }, name);
}

/** A ?test hook's answer: where something is on the screen (CSS px). */
async function onScreen(page: Page, name: string, ...args: number[]): Promise<[number, number]> {
  const at = await page.evaluate(
    ([fn, rest]) =>
      (window as unknown as Record<string, (...a: number[]) => [number, number] | null>)[fn]?.(
        ...rest,
      ) ?? null,
    [name, args] as const,
  );
  if (!at) throw new Error(`${name} has nothing on the screen`);
  return at;
}

/** What one of her unicorns has from levels. */
async function levelOf(
  page: Page,
  index = 0,
): Promise<{ level: number; horn: string; sparkles: boolean; shimmer: boolean } | null> {
  return page.evaluate(
    (i) =>
      (
        window as unknown as {
          levelOf: (
            i: number,
          ) => { level: number; horn: string; sparkles: boolean; shimmer: boolean } | null;
        }
      ).levelOf(i),
    index,
  );
}

/** Inside the stable (straight there), and up at its mirror with a tap on its glass. */
async function atMirror(page: Page): Promise<void> {
  const body = page.locator('body');
  await call(page, 'atStable');
  await expect(body).toHaveAttribute('data-room', 'stable');
  const [x, y] = await onScreen(page, 'mirrorOnScreen');
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-room', 'mirror');
}

const top = levels.ladder[levels.ladder.length - 1]?.hearts ?? NaN;

test('a tap on the barn walks her to its door and in; the door button brings her out', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  const [x, y] = ((await body.getAttribute('data-map-stable')) ?? '').split(',').map(Number);
  await page.mouse.click(x ?? 0, y ?? 0);
  await expect(body).toHaveAttribute('data-goal', 'stable');
  // She walks to the door; through a fade, the camera's inside, with her unicorn.
  await expect(body).toHaveAttribute('data-room', 'stable', { timeout: 20_000 });
  await expect(body).toHaveAttribute('data-stable', 'room');
  await expect(body).toHaveAttribute('data-at-mirror', '0');
  await page.getByRole('button', { name: 'Go out' }).click();
  await expect(body).not.toHaveAttribute('data-stable');
  await expect(body).not.toHaveAttribute('data-room');
  await expect(body).toHaveAttribute('data-camera', 'follow');
  expect(errors).toEqual([]);
});

test('the mirror puts on each horn and sparkle it has earned, kept after a reload', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto(`/?new&test&hearts=${String(top)}`);
  await expect(body).toHaveAttribute('data-view', 'ready');
  await atMirror(page);
  // Everything it's earned: three horns, its sparkles and its shimmer, what it wears glowing.
  const wear = page.locator('#mirror-tools .wear');
  await expect(wear).toHaveCount(5);
  await expect(page.locator('[data-wear="horn:rainbow"]')).toHaveAttribute('data-on', '');
  await page.locator('[data-wear="horn:gold"]').click();
  await expect(body).toHaveAttribute('data-horn', 'gold');
  await expect(page.locator('[data-wear="horn:gold"]')).toHaveAttribute('data-on', '');
  await page.locator('[data-wear="sparkles"]').click();
  await expect(page.locator('[data-wear="sparkles"]')).not.toHaveAttribute('data-on');
  expect(await levelOf(page)).toMatchObject({ horn: 'gold', sparkles: false, shimmer: true });
  // ✓ back to the room, the door out.
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(body).toHaveAttribute('data-room', 'stable');
  await expect(wear).toHaveCount(0);
  await page.getByRole('button', { name: 'Go out' }).click();
  await expect(body).not.toHaveAttribute('data-stable');
  // Saved every few seconds: what she chose is still on after a reload.
  await page.waitForTimeout((save.everyS + 1) * 1000);
  await page.goto('/?test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  expect(await levelOf(page)).toMatchObject({ horn: 'gold', sparkles: false, shimmer: true });
  expect(errors).toEqual([]);
});

test('only what it has earned: at level 1, its own horn', async ({ page }) => {
  const body = page.locator('body');
  await page.goto('/?new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await atMirror(page);
  await expect(page.locator('#mirror-tools .wear')).toHaveCount(1);
  await expect(page.locator('#mirror-tools .wear')).toHaveAttribute('data-wear', 'horn:classic');
});

test('with two out, a tap on the one in its stall brings it to the mirror', async ({ page }) => {
  const body = page.locator('body');
  await page.goto('/?new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'befriend');
  await expect(body).toHaveAttribute('data-unicorns', '2');
  await call(page, 'atStable');
  await expect(body).toHaveAttribute('data-room', 'stable');
  await expect(body).toHaveAttribute('data-at-mirror', '0');
  const [x, y] = await onScreen(page, 'unicornInside', 1);
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-at-mirror', '1');
  // Its tab does the same, for the first.
  await page.locator('.tab').first().click();
  await expect(body).toHaveAttribute('data-at-mirror', '0');
  await expect(body).not.toHaveAttribute('data-card');
});
