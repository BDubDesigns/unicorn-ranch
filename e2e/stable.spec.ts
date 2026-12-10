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
async function onScreen(
  page: Page,
  name: string,
  ...args: (number | string)[]
): Promise<[number, number]> {
  const at = await page.evaluate(
    ([fn, rest]) =>
      (window as unknown as Record<string, (...a: (number | string)[]) => [number, number] | null>)[
        fn
      ]?.(...rest) ?? null,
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
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  const [x, y] = ((await body.getAttribute('data-map-stable')) ?? '').split(',').map(Number);
  await page.mouse.click(x ?? 0, y ?? 0);
  await expect(body).toHaveAttribute('data-goal', 'stable');
  // She walks to the doors; through a fade, the camera's inside, with her unicorn.
  await expect(body).toHaveAttribute('data-room', 'stable', { timeout: 20_000 });
  await expect(body).toHaveAttribute('data-stable', 'room');
  await expect(body).toHaveAttribute('data-at-mirror', 'first');
  await page.getByRole('button', { name: 'Go out' }).click();
  await expect(body).not.toHaveAttribute('data-stable');
  await expect(body).not.toHaveAttribute('data-room');
  await expect(body).toHaveAttribute('data-camera', 'follow');
  expect(errors).toEqual([]);
});

/** How far round (radians) the barn's doors have swung in, as drawn. */
async function doorAngle(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { doorAngle: () => number }).doorAngle());
}

/**
 * Records, in the page, each change of <body>'s data-doors: its value, the camera then and how
 * far round the doors are drawn (each state lasts well under a second: too quick to poll for).
 */
async function watchDoors(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { doorsSeen: string[] }).doorsSeen = seen;
    const watch = new MutationObserver(() => {
      const tags = document.body.dataset;
      const now = tags['doors'] ?? 'shut';
      if (seen.at(-1)?.split(' ')[0] === now) return;
      const angle = (window as unknown as { doorAngle?: () => number }).doorAngle?.() ?? 0;
      seen.push(`${now} ${tags['camera'] ?? ''} ${angle.toFixed(2)}`);
    });
    document.addEventListener('DOMContentLoaded', () => {
      watch.observe(document.body, { attributes: true, attributeFilter: ['data-doors'] });
    });
  });
}

/** What the doors did, in order (see watchDoors). */
async function doorsSeen(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { doorsSeen: string[] }).doorsSeen);
}

test('the barn doors swing open as she goes in, and shut behind her as she comes out', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await watchDoors(page);
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  expect(await doorAngle(page)).toBe(0);
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  const [x, y] = ((await body.getAttribute('data-map-stable')) ?? '').split(',').map(Number);
  await page.mouse.click(x ?? 0, y ?? 0);
  await expect(body).toHaveAttribute('data-room', 'stable', { timeout: 20_000 });
  // At the doors they swung in (drawn turning on their hinges) while the camera was still on the
  // ranch following her, and were all the way open before she went in.
  const open = (await doorsSeen(page)).map((seen) => seen.split(' '));
  expect(open.map(([doors, camera]) => `${doors ?? ''} ${camera ?? ''}`)).toEqual([
    'opening follow',
    'open follow',
  ]);
  const [opening, wide] = open.map(([, , angle]) => Number(angle));
  expect(opening).toBeGreaterThan(0);
  expect(opening).toBeLessThan(wide ?? 0);
  expect(wide).toBeGreaterThan(1.4);
  // Out: she steps out and the doors swing shut behind her, back on the ranch.
  await page.getByRole('button', { name: 'Go out' }).click();
  await expect(body).not.toHaveAttribute('data-stable');
  const out = (await doorsSeen(page)).slice(2).map((seen) => seen.split(' ').slice(0, 2).join(' '));
  expect(out).toEqual(['shutting follow', 'shut follow']);
  expect(await doorAngle(page)).toBe(0);
  expect(errors).toEqual([]);
});

test('the phone back pauses the doors mid-way in, and pauses inside; play goes on', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  const [x, y] = ((await body.getAttribute('data-map-stable')) ?? '').split(',').map(Number);
  await page.mouse.click(x ?? 0, y ?? 0);
  // On her way in through the doors (well over a second): back pauses, and nothing moves on.
  await page.waitForFunction(() => document.body.dataset['stable'] === 'in', null, {
    polling: 'raf',
    timeout: 20_000,
  });
  await page.goBack();
  await expect(body).toHaveAttribute('data-paused', '');
  const held = await doorAngle(page);
  await page.waitForTimeout(1500);
  expect(await doorAngle(page)).toBe(held);
  await expect(body).toHaveAttribute('data-stable', 'in');
  await expect(body).not.toHaveAttribute('data-room');
  // Play goes on: she goes in.
  const play = page.getByRole('button', { name: 'Play' });
  await play.click();
  await expect(body).not.toHaveAttribute('data-paused');
  await expect(body).toHaveAttribute('data-room', 'stable');
  // Inside, back pauses too, and she's still inside after play; the door still takes her out.
  await page.goBack();
  await expect(body).toHaveAttribute('data-paused', '');
  await expect(body).toHaveAttribute('data-room', 'stable');
  await play.click();
  await expect(body).not.toHaveAttribute('data-paused');
  await page.getByRole('button', { name: 'Go out' }).click();
  await expect(body).not.toHaveAttribute('data-stable');
  await expect(body).toHaveAttribute('data-camera', 'follow');
  expect(errors).toEqual([]);
});

test('the mirror puts on each horn and sparkle it has earned, kept after a reload', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto(`/?named&new&test&hearts=${String(top)}`);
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
  await page.goto('/?named&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  expect(await levelOf(page)).toMatchObject({ horn: 'gold', sparkles: false, shimmer: true });
  expect(errors).toEqual([]);
});

test('only what it has earned: at level 1, its own horn', async ({ page }) => {
  const body = page.locator('body');
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await atMirror(page);
  await expect(page.locator('#mirror-tools .wear')).toHaveCount(1);
  await expect(page.locator('#mirror-tools .wear')).toHaveAttribute('data-wear', 'horn:classic');
});

test('with two out, a tap on the other one’s tab brings it to the mirror', async ({ page }) => {
  const body = page.locator('body');
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'befriend');
  await expect(body).toHaveAttribute('data-unicorns', '2');
  await call(page, 'atStable');
  await expect(body).toHaveAttribute('data-room', 'stable');
  await expect(body).toHaveAttribute('data-at-mirror', 'first');
  await page.locator('.tab').nth(1).click();
  await expect(body).toHaveAttribute('data-at-mirror', 'midnight');
  // Midnight stands at the mirror now; a tap on her goes up to it.
  const [x, y] = await onScreen(page, 'unicornInside', 'midnight');
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-room', 'mirror');
  // Its tab does the same, for the first (its card doesn't open in here).
  await page.locator('.tab').first().click();
  await expect(body).toHaveAttribute('data-at-mirror', 'first');
  await expect(body).not.toHaveAttribute('data-card');
});
