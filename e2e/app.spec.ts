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

test('opens the map, and a tap on the trough there sends Lara to it', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-camera', 'follow');
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-camera', 'map');
  await expect(body).toHaveAttribute('data-map-ready', '');
  const [x, y] = ((await body.getAttribute('data-map-trough')) ?? '').split(',').map(Number);
  await page.mouse.click(x ?? 0, y ?? 0);
  await expect(body).toHaveAttribute('data-goal', 'trough');
  await expect(body).toHaveAttribute('data-camera', 'follow');
  await expect(body).toHaveAttribute('data-arrived', 'trough', { timeout: 15_000 });
  expect(errors).toEqual([]);
});

test('the map button comes back to following Lara', async ({ page }) => {
  await page.goto('/');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-camera', 'map');
  await page.getByRole('button', { name: 'Back to Lara' }).click();
  await expect(body).toHaveAttribute('data-camera', 'follow');
});

test('a tap on the grass up close walks Lara there', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // Just below her, toward the camera: the yard's grass.
  const box = await page.locator('#app canvas').boundingBox();
  await page.mouse.click((box?.width ?? 0) / 2, (box?.height ?? 0) * 0.72);
  await expect(body).toHaveAttribute('data-goal', 'ground');
  await expect(body).toHaveAttribute('data-arrived', 'ground', { timeout: 15_000 });
  expect(errors).toEqual([]);
});

/** Where the unicorn is on the screen now (the ?test hook). */
async function unicornOnScreen(page: Page): Promise<[number, number]> {
  const at = await page.evaluate(() =>
    (window as unknown as { unicornOnScreen: () => [number, number] }).unicornOnScreen(),
  );
  return at;
}

test('a tap on the unicorn walks Lara over to pet it, and the heart is saved', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-hearts', '0');
  const [x, y] = await unicornOnScreen(page);
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-goal', 'unicorn');
  await expect(body).toHaveAttribute('data-hearts', '1', { timeout: 15_000 });
  await expect(page.locator('#hearts')).toHaveText('❤️ 1');
  // Back after closing: the heart is still there. ?new starts over.
  await page.reload();
  await expect(body).toHaveAttribute('data-hearts', '1');
  await page.goto('/?test&new');
  await expect(body).toHaveAttribute('data-hearts', '0');
  expect(errors).toEqual([]);
});

test('rubbing the unicorn keeps the hearts coming', async ({ page }) => {
  await page.goto('/?test');
  const body = page.locator('body');
  // First walk over (a tap), then rub across it at a finger's pace.
  let [x, y] = await unicornOnScreen(page);
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-hearts', '1', { timeout: 15_000 });
  [x, y] = await unicornOnScreen(page);
  await page.mouse.move(x - 50, y);
  await page.mouse.down();
  for (let i = 0; i < 16; i++) {
    await page.mouse.move(x + (i % 2 === 0 ? 50 : -50), y);
    await page.waitForTimeout(60);
  }
  await page.mouse.up();
  const hearts = Number(await body.getAttribute('data-hearts'));
  expect(hearts).toBeGreaterThan(1);
});
