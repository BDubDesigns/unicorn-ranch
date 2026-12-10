import { expect, test, type Page } from '@playwright/test';

/**
 * The barn (queue 10): who's out on the ranch. ?guests=N gives her stand-in unicorns resting in
 * the stalls (with her two out), and ?arrive one more arriving now, as a new friend does.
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

/** Where one of her unicorns (by who it is) is on the screen inside the stable (CSS px). */
async function inside(page: Page, look: string): Promise<[number, number]> {
  const at = await page.evaluate(
    (who) =>
      (
        window as unknown as { unicornInside: (look: string) => [number, number] | null }
      ).unicornInside(who),
    look,
  );
  if (!at) throw new Error(`${look} isn't in the stable`);
  return at;
}

/** Straight into the stable (a test hook), looking round the room. */
async function intoStable(page: Page): Promise<void> {
  const body = page.locator('body');
  await page.evaluate(() => {
    (window as unknown as { atStable: () => void }).atStable();
  });
  await expect(body).toHaveAttribute('data-room', 'stable');
}

test(
  'a resting one steps forward, goes outside (☀️) and swaps with the one she picks',
  {
    tag: '@sideways',
  },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await page.goto('/?named&test&guests=1');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await expect(body).toHaveAttribute('data-unicorns', '2');
    await expect(body).toHaveAttribute('data-barn', 'guest1');
    await intoStable(page);
    // A tap on it in its stall: it steps forward, with the mirror and the sun.
    const [x, y] = await inside(page, 'guest1');
    await page.mouse.click(x, y);
    await expect(body).toHaveAttribute('data-forward', 'guest1');
    await expect(page.getByRole('button', { name: 'To the mirror' })).toBeVisible();
    // ☀️: the card asks which of the two out comes in for a rest.
    await page.getByRole('button', { name: 'Go outside' }).click();
    await expect(body).toHaveAttribute('data-resting', 'guest1');
    const card = page.locator('#rest');
    await expect(card.locator('[data-rest]')).toHaveCount(2);
    await expect(card.locator('[data-rest="first"]')).toBeVisible();
    await expect(card.locator('[data-rest="midnight"]')).toBeVisible();
    await card.locator('[data-rest="midnight"]').click();
    await expect(body).not.toHaveAttribute('data-resting');
    // They swap: Midnight takes the stall, the stand-in's out (and its tab with her first's).
    await expect(body).toHaveAttribute('data-barn', 'midnight');
    await expect(page.locator('.tab')).toHaveCount(2);
    await expect(page.locator('.tab').nth(1)).toHaveAttribute('aria-label', 'Clover');
    // The swap plays (one trots out, the other walks in), then it's over.
    await expect(body).not.toHaveAttribute('data-swap', { timeout: 15_000 });
    await expect(body).not.toHaveAttribute('data-forward');
    expect(errors).toEqual([]);
  },
);

test('the card from the barn has a ✗, and 🪞 takes the one stepped forward to the mirror', async ({
  page,
}) => {
  const body = page.locator('body');
  await page.goto('/?named&test&guests=2');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await intoStable(page);
  const [x, y] = await inside(page, 'guest2');
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-forward', 'guest2');
  await page.getByRole('button', { name: 'Go outside' }).click();
  await expect(body).toHaveAttribute('data-resting', 'guest2');
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(body).not.toHaveAttribute('data-resting');
  await expect(body).toHaveAttribute('data-barn', 'guest1,guest2');
  await page.getByRole('button', { name: 'To the mirror' }).click();
  await expect(body).toHaveAttribute('data-at-mirror', 'guest2');
  await expect(body).toHaveAttribute('data-room', 'mirror');
  await expect(page.locator('#mirror-tools .wear')).toHaveCount(1);
});

test(
  'a new friend with two out: she picks who rests, and it walks into the barn',
  {
    tag: '@sideways',
  },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await page.goto('/?named&test&arrive');
    await expect(body).toHaveAttribute('data-view', 'ready');
    // Nobody leaves without her choosing: the card's up, with no ✗.
    await expect(body).toHaveAttribute('data-resting', 'guest1');
    await expect(page.getByRole('button', { name: 'Not now' })).toBeHidden();
    await expect(body).toHaveAttribute('data-unicorns', '3');
    await page.locator('#rest [data-rest="first"]').click();
    await expect(body).not.toHaveAttribute('data-resting');
    // She's chosen: its tab's gone at once, as it walks off.
    await expect(body).toHaveAttribute('data-tabs', '2');
    // It walks to the barn's doors and in, to the first stall.
    await expect(body).toHaveAttribute('data-barn', 'first', { timeout: 40_000 });
    await expect(body).toHaveAttribute('data-unicorns', '2');
    expect(errors).toEqual([]);
  },
);
