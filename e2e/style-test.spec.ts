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
