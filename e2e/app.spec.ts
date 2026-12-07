import { expect, test, type Page } from '@playwright/test';

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('opens on the ranch and draws its first frame with no console errors', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(page.locator('#app canvas')).toBeVisible();
  // She starts in her starting clothes, and her unicorn in the starting horn.
  await expect(body).toHaveAttribute('data-hair', 'pigtails');
  await expect(body).toHaveAttribute('data-shirt', 'rainbow');
  await expect(body).toHaveAttribute('data-horn', 'classic');
  expect(errors).toEqual([]);
});

// Everything in the wardrobe draws (try-on links start in it).
const tryOns = [
  ['horn', 'gold'],
  ['horn', 'rainbow'],
  ['hair', 'loose'],
  ['shirt', 'sunny'],
] as const;
for (const [kind, name] of tryOns) {
  test(`puts on the ${name} ${kind} from a try-on link`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/?${kind}=${name}`);
    await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
    await expect(page.locator('body')).toHaveAttribute(`data-${kind}`, name);
    expect(errors).toEqual([]);
  });
}

test('leaves out a try-on that is not in the wardrobe', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?hair=mohawk');
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
  await expect(page.locator('body')).toHaveAttribute('data-hair', 'pigtails');
  expect(errors).toEqual([]);
});

test('shows the frame-rate readout with ?hud', async ({ page }) => {
  await page.goto('/?hud');
  await expect(page.locator('#hud')).toContainText('Lara');
  await expect(page.locator('#hud')).toContainText('fps');
});
