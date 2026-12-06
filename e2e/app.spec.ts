import { expect, test } from '@playwright/test';

test('loads and draws its first frame with no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
  await expect(page.locator('#app canvas')).toBeVisible();
  expect(errors).toEqual([]);
});
