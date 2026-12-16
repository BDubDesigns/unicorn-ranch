import { expect, type Page } from '@playwright/test';
import { expectReady } from './ready';

// The trough's water view, for the specs that use it (app.spec.ts's valve and hose, sounds.spec.ts's
// water sounds).

/**
 * Turns the valve wheel round with a finger: clockwise on the screen (`way` 1) or anticlockwise
 * (-1), a quarter of a turn a move (each move waits a frame, slow on CI's software drawing: at an
 * eighth a move, two turns to open it ran the valve test out of time; the game counts turning the
 * short way round, so a quarter is safe), for `moves` moves or till `done` says so.
 */
export async function turnWheel(
  page: Page,
  way: 1 | -1,
  moves: number,
  done: () => Promise<boolean> = () => Promise.resolve(false),
): Promise<void> {
  const [wx, wy] = await hook(page, 'wheelAt');
  await page.mouse.move(wx - 30, wy);
  await page.mouse.down();
  for (let i = 1; i <= moves; i++) {
    if (i % 2 === 0 && (await done())) break;
    const a = Math.PI + way * (i / 2) * Math.PI;
    await page.mouse.move(wx + Math.cos(a) * 30, wy + Math.sin(a) * 30);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
}

/** A ?test hook's screen point (CSS px). */
export async function hook(
  page: Page,
  name: 'wheelAt' | 'troughAt' | 'rootsAt' | 'treeAt',
): Promise<[number, number]> {
  return page.evaluate(
    (fn) => (window as unknown as Record<string, () => [number, number]>)[fn]?.() ?? [0, 0],
    name,
  );
}

/** Straight to the trough, in the water view (walking there is the map test's). */
export async function goWater(page: Page): Promise<void> {
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expectReady(body);
  await page.evaluate(() => {
    (window as unknown as { atTrough: () => void }).atTrough();
  });
  await expect(body).toHaveAttribute('data-water-ready', '');
  await expect(body).toHaveAttribute('data-valve', '0');
}
