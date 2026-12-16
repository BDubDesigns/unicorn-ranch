import { expect, type Locator } from '@playwright/test';

/**
 * The first wait of nearly every test: the page's first frame is drawn (`data-view="ready"`).
 * Startup builds the scene and compiles every shader, and shader compiles queue on one GPU, so
 * the time grows with the browsers starting at once (measured Dec 15 on this laptop: 2.4 s for
 * one, 3.9 s for four, 7 s for eight, 10 s for twelve). Playwright's 5 s expect limit is for a
 * check after the page is up, not for this; give startup its own, longer one.
 */
export const readyTimeoutMs = 20_000;

export async function expectReady(body: Locator): Promise<void> {
  await expect(body).toHaveAttribute('data-view', 'ready', { timeout: readyTimeoutMs });
}
