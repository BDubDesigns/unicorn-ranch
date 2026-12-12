import { expect, test, type Page } from '@playwright/test';

/**
 * A wide screen with a mouse (a Chromebook): the `wide-chromium` project only, a desktop browser
 * with no touch screen. A mouse works as a finger does, and the page's cards fit.
 */

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** A ?test hook's screen point (CSS px). */
async function hook(page: Page, name: string): Promise<[number, number]> {
  const at = await page.evaluate(
    (fn) => (window as unknown as Record<string, () => [number, number] | null>)[fn]?.() ?? null,
    name,
  );
  if (!at) throw new Error(`${name} has nothing on the screen`);
  return at;
}

/** Every kind of pointer the page has heard press down (to prove it was the mouse). */
async function watchPointers(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen = new Set<string>();
    (window as unknown as { pointers: Set<string> }).pointers = seen;
    document.addEventListener('pointerdown', (event) => seen.add(event.pointerType), true);
  });
}
async function pointers(page: Page): Promise<string[]> {
  return page.evaluate(() => [...(window as unknown as { pointers: Set<string> }).pointers]);
}

test(
  'a care round with a mouse: walk over, pet a heart, then fill the trough',
  { tag: '@wide' },
  async ({ page }) => {
    // Drawn in software on CI, a wide screen is nearly three times a phone's pixels: about 50 s
    // there, so twice that.
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await page.goto('/?named&new&test');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-view', 'ready');
    expect(await page.evaluate(() => matchMedia('(pointer: fine)').matches)).toBe(true);
    await watchPointers(page);
    // A click on the unicorn walks her over to it, up close.
    const [ux, uy] = await hook(page, 'unicornOnScreen');
    await page.mouse.click(ux, uy);
    await expect(body).toHaveAttribute('data-caring', '0', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-care-ready', '');
    // Stroking its neck with the button held, at a hand's pace, till it gives a heart.
    const [sx, sy] = await hook(page, 'strokeAt');
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    for (let i = 0; i < 600; i++) {
      if (i % 5 === 0 && (await body.getAttribute('data-hearts')) !== '0') break;
      await page.mouse.move(sx + Math.sin(i / 6) * 40, sy - 20 + Math.cos(i / 12) * 20);
      await page.waitForTimeout(30);
    }
    await page.mouse.up();
    await expect(body).toHaveAttribute('data-hearts', '1');
    await page.getByRole('button', { name: 'Done' }).click({ force: true });
    await expect(body).not.toHaveAttribute('data-caring');
    // On the map, a click on the trough sends her there, to water.
    await page.getByRole('button', { name: 'Map' }).click();
    await expect(body).toHaveAttribute('data-map-ready', '');
    const [tx, ty] = ((await body.getAttribute('data-map-trough')) ?? '').split(',').map(Number);
    await page.mouse.click(tx ?? 0, ty ?? 0);
    await expect(body).toHaveAttribute('data-water-ready', '', { timeout: 20_000 });
    // The valve wheel, dragged round anticlockwise.
    const [wx, wy] = await hook(page, 'wheelAt');
    await page.mouse.move(wx - 30, wy);
    await page.mouse.down();
    for (let i = 1; i <= 60; i++) {
      if (i % 2 === 0 && (await body.getAttribute('data-valve')) === '100') break;
      const a = Math.PI - (i / 2) * Math.PI;
      await page.mouse.move(wx + Math.cos(a) * 30, wy + Math.sin(a) * 30);
      await page.waitForTimeout(30);
    }
    await page.mouse.up();
    await expect(body).toHaveAttribute('data-valve', '100');
    // The hose, held and aimed into the trough: it fills.
    const before = Number(await body.getAttribute('data-trough'));
    const [ax, ay] = await hook(page, 'troughAt');
    await page.mouse.move(ax, ay);
    await page.mouse.down();
    await page.mouse.move(ax + 4, ay);
    await expect(body).toHaveAttribute('data-hose', 'hand');
    await expect
      .poll(async () => Number(await body.getAttribute('data-trough')), { timeout: 20_000 })
      .toBeGreaterThan(before + 10);
    // Let go over the ✓ (off the 3D view): she puts the hose down, as a finger lifted would.
    const done = await page.getByRole('button', { name: 'Done' }).boundingBox();
    if (!done) throw new Error('No ✓');
    await page.mouse.move(done.x + done.width / 2, done.y + done.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(body).toHaveAttribute('data-hose', 'grass');
    await expect(body).toHaveAttribute('data-watering', '');
    // All of it with the mouse.
    expect(await pointers(page)).toEqual(['mouse']);
    expect(errors).toEqual([]);
  },
);

test(
  'a right click is not a finger: it never walks her off',
  { tag: '@wide' },
  async ({ page }) => {
    await page.goto('/?named&new&test');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-view', 'ready');
    const box = await page.locator('#app canvas').boundingBox();
    await page.mouse.click((box?.width ?? 0) / 2, (box?.height ?? 0) * 0.72, { button: 'right' });
    await page.waitForTimeout(300);
    await expect(body).not.toHaveAttribute('data-goal');
    await page.mouse.click((box?.width ?? 0) / 2, (box?.height ?? 0) * 0.72);
    await expect(body).toHaveAttribute('data-goal', 'ground');
  },
);

/** Whether an element is all on the screen (CSS px). */
async function onScreen(page: Page, selector: string): Promise<boolean> {
  return page.locator(selector).evaluate((element) => {
    const r = element.getBoundingClientRect();
    return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
  });
}

for (const [width, height] of [
  [1280, 800],
  [640, 360],
] as const) {
  test(
    `at ${String(width)}×${String(height)} its card and a level-up's card fit the screen`,
    { tag: '@wide' },
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/?named&new&test&hearts=4');
      const body = page.locator('body');
      await expect(body).toHaveAttribute('data-view', 'ready');
      await page.getByRole('button', { name: 'Your unicorn' }).click();
      await expect(body).toHaveAttribute('data-card', '0');
      expect(await onScreen(page, '#card')).toBe(true);
      await page.getByRole('button', { name: 'Your unicorn' }).click();
      await page.evaluate(() => {
        (window as unknown as { setHearts: (i: number, h: number) => void }).setHearts(0, 5);
      });
      await expect(body).toHaveAttribute('data-offer', '', { timeout: 20_000 });
      for (const part of [
        '#levelup .stage',
        '#levelup .number',
        '#levelup .keep',
        '#levelup .back',
      ])
        expect(await onScreen(page, part), part).toBe(true);
    },
  );
}
