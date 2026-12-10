import { expect, test, type Page } from '@playwright/test';
import { expectSeen, tagSeen, watchTag } from './seen';

/**
 * The wedding and the foal's arrival (queue 24). ?guests=N gives her stand-ins resting in the barn
 * (her first and Midnight out); ?family makes two of them sisters; ?quick paces the owl's parts at
 * a quarter (one test keeps the real pace).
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

/** Calls a ?test hook in the page. */
async function call<T>(page: Page, name: string, ...args: unknown[]): Promise<T> {
  return page.evaluate(
    ([n, a]) => (window as unknown as Record<string, (...x: unknown[]) => T>)[n]?.(...a) as T,
    [name, args] as const,
  );
}

/** In the orchard by the arch, then a tap on the arch from the map: she walks to it, and the picker comes up. */
async function toArch(page: Page): Promise<void> {
  const body = page.locator('body');
  await call(page, 'nearArch');
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(body).toHaveAttribute('data-map-ready', '', { timeout: 20_000 });
  const at = (await body.getAttribute('data-map-arch'))?.split(',').map(Number);
  if (!at || at.length !== 2) throw new Error('No arch on the map');
  await page.mouse.click(at[0] ?? 0, at[1] ?? 0);
  await expect(body).toHaveAttribute('data-wedding', 'pick', { timeout: 20_000 });
}

/** Drags the garland onto the couple, a finger's pace (about 30 ms between moves). */
async function dragGarland(page: Page): Promise<void> {
  const from = await call<[number, number]>(page, 'garlandAt');
  const to = await call<[number, number] | null>(page, 'coupleAt');
  if (!to) throw new Error('No couple on the screen');
  const cdp = await page.context().newCDPSession(page);
  const point = (t: number): { x: number; y: number } => ({
    x: from[0] + (to[0] - from[0]) * t,
    y: from[1] + (to[1] - from[1]) * t,
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(i / 10)] });
    await page.waitForTimeout(30);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

interface Foal {
  look: string;
  parents: [string, string];
  follows: string;
  grown: boolean;
}

test(
  'a wedding plays through: she picks two (one resting), drags the garland on, and their foal comes',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'wedding');
    await watchTag(page, 'said');
    await page.goto('/?named&test&guests=1&quick');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await toArch(page);
    // Dad asks; the picker offers her grown, unmarried ones, out or resting.
    await expectSeen(page, 'said', 'wed-ask');
    const card = page.locator('#wedding');
    await expect(card.locator('[data-bride]')).toHaveCount(3);
    await card.locator('[data-bride="first"]').click();
    await expect(card.locator('[data-bride="first"]')).toHaveAttribute('data-picked', '');
    // The second: the resting one comes out to marry.
    await card.locator('[data-bride="guest1"]').click();
    await expect(body).not.toHaveAttribute('data-wedding-card');
    await expect(body).not.toHaveAttribute('data-barn', 'guest1');
    // They walk to the arch, the owl opens (with his joke), and asks for the garland.
    await expect(body).toHaveAttribute('data-wedding', 'garland', { timeout: 40_000 });
    await expectSeen(page, 'wedding', 'vows');
    await expectSeen(page, 'said', 'owl-wed-joke');
    await expectSeen(page, 'said', 'owl-wed-garland');
    // Not till she places it.
    await page.waitForTimeout(500);
    await expect(body).toHaveAttribute('data-wedding', 'garland');
    const before = (await tagSeen(page, 'wedding')).length;
    await dragGarland(page);
    await expectSeen(page, 'wedding', 'nuzzle', { from: before });
    await expectSeen(page, 'said', 'owl-wed-nuzzle');
    // The pop: a foal, its reveal card, then the naming card for it.
    await expect(body).toHaveAttribute('data-foals', '1', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-intro', 'foal1');
    await expect(page.locator('#intro-line')).toHaveText('A new friend appeared!');
    await expect(body).toHaveAttribute('data-wedding', 'naming', { timeout: 20_000 });
    await page.locator('#naming').getByRole('button', { name: 'Clover' }).click();
    await page.locator('#naming').getByRole('button', { name: 'Keep this name' }).click();
    await expect(body).not.toHaveAttribute('data-wedding');
    // Saved with both parents; it has no tab (three grown out: the card asks who rests).
    const foals = await call<Foal[]>(page, 'foals');
    expect(foals).toEqual([
      expect.objectContaining({
        look: 'foal1',
        parents: ['first', 'guest1'],
        follows: 'first',
        grown: false,
      }),
    ]);
    await expect(body).toHaveAttribute('data-resting', /./, { timeout: 10_000 });
    await expect(page.locator('#rest [data-rest]')).toHaveCount(2);
    await expect(page.locator('#rest [data-rest="foal1"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  },
);

test('a wedding at the real pace, the garland placed with a tap; they never wed again', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await watchTag(page, 'wedding');
  await page.goto('/?named&test&guests=1');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await toArch(page);
  const card = page.locator('#wedding');
  await card.locator('[data-bride="first"]').click();
  await card.locator('[data-bride="midnight"]').click();
  await expect(body).toHaveAttribute('data-wedding', 'garland', { timeout: 40_000 });
  const garland = await call<[number, number]>(page, 'garlandAt');
  await page.mouse.click(garland[0], garland[1]);
  await expect(body).toHaveAttribute('data-wedding', 'naming', { timeout: 30_000 });
  await expectSeen(page, 'wedding', 'hearts');
  await expectSeen(page, 'wedding', 'reveal');
  await page.locator('#naming').getByRole('button', { name: 'Daisy' }).click();
  await page.locator('#naming').getByRole('button', { name: 'Keep this name' }).click();
  await expect(body).not.toHaveAttribute('data-wedding');
  // At the arch again: only the one left unmarried.
  await call(page, 'atArch');
  await expect(body).toHaveAttribute('data-wedding-card', 'pick');
  await expect(card.locator('[data-bride]')).toHaveCount(1);
  await expect(card.locator('[data-bride="guest1"]')).toBeVisible();
  await card.getByRole('button', { name: 'Not now' }).click();
  await expect(body).not.toHaveAttribute('data-wedding');
  expect(errors).toEqual([]);
});

test(
  'family can’t marry: the two bounce in a little house, the owl explains, the second pick clears',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'said');
    await watchTag(page, 'wedding-card');
    await page.goto('/?named&test&family&quick');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'atArch');
    await expect(body).toHaveAttribute('data-wedding-card', 'pick');
    const card = page.locator('#wedding');
    // Her first and Midnight are their parents, so married: only the sisters are offered.
    await expect(card.locator('[data-bride]')).toHaveCount(2);
    await card.locator('[data-bride="guest1"]').click();
    await card.locator('[data-bride="guest2"]').click();
    await expectSeen(page, 'wedding-card', 'family');
    await expectSeen(page, 'said', 'owl-wed-sibling');
    await expect(body).toHaveAttribute('data-wedding-card', 'pick', { timeout: 10_000 });
    await expect(card.locator('[data-bride="guest1"]')).toHaveAttribute('data-picked', '');
    await expect(card.locator('[data-bride="guest2"]')).not.toHaveAttribute('data-picked');
    expect(await call<Foal[]>(page, 'foals')).toHaveLength(2);
    expect(errors).toEqual([]);
  },
);
