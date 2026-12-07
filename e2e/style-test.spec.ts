import { expect, test } from '@playwright/test';

// The look test page draws in each of its three looks with no console errors.
for (const look of ['pack', 'shared', 'plush']) {
  test(`style test draws the ${look} look`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(`/style-test.html?look=${look}`);
    await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
    await expect(page.locator('#hud')).toContainText(look);
    expect(errors).toEqual([]);
  });
}

// Every horn draws (a shader that fails to compile logs an error), from the start and when the
// unicorn swaps to it with the button.
for (const horn of ['classic', 'gold', 'rainbow']) {
  test(`style test draws the ${horn} horn`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(`/style-test.html?horn=${horn}`);
    await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
    await expect(page.locator('#hud')).toContainText(`${horn} horn`);
    const other = horn === 'rainbow' ? 'classic' : 'rainbow';
    await page.locator(`#wardrobe button[data-horn="${other}"]`).click();
    await expect(page.locator('#hud')).toContainText(`${other} horn`);
    expect(errors).toEqual([]);
  });
}

// Every hairstyle and shirt builds, from the start and when she changes with the buttons.
for (const [kind, names] of [
  ['hair', ['pigtails', 'loose']],
  ['shirt', ['rainbow', 'sunny']],
] as const) {
  for (const name of names) {
    test(`style test puts on the ${name} ${kind}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));

      await page.goto(`/style-test.html?${kind}=${name}`);
      await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
      await expect(page.locator('#hud')).toContainText(`${name} ${kind}`);
      const other = names.find((n) => n !== name) ?? name;
      await page.locator(`#wardrobe button[data-${kind}="${other}"]`).click();
      await expect(page.locator('#hud')).toContainText(`${other} ${kind}`);
      expect(errors).toEqual([]);
    });
  }
}
