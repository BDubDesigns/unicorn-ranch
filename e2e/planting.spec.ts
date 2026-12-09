import { expect, test, type Page } from '@playwright/test';
import { orchard } from '../src/data/walk';
import { planting } from '../src/data/planting';

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** A ?test hook's screen point (CSS px), for a seed plot or the tree she's at. */
async function at(page: Page, name: string, index = 0): Promise<[number, number]> {
  return page.evaluate(
    ([fn, i]) =>
      (window as unknown as Record<string, (i: number) => [number, number]>)[fn]?.(i) ?? [0, 0],
    [name, index] as const,
  );
}

/** Calls a ?test hook with a number (atPlot, grow). */
async function call(page: Page, name: string, value: number): Promise<void> {
  await page.evaluate(
    ([fn, v]) => {
      (window as unknown as Record<string, (v: number) => void>)[fn]?.(v);
    },
    [name, value] as const,
  );
}

/**
 * Swipes over the plot at a finger's pace (a move every 30 ms) till its stage is `until`: down the
 * screen to dig, or across and back to cover. Each swipe is a fifth of the screen.
 */
async function swipe(page: Page, way: 'down' | 'across', until: string): Promise<void> {
  const body = page.locator('body');
  const [x, y] = await at(page, 'plotAt');
  const box = await page.locator('#app canvas').boundingBox();
  const reach = (box?.width ?? 360) * 0.2;
  for (let round = 0; round < 12; round++) {
    if ((await body.getAttribute('data-plot-0')) === until) return;
    const from: [number, number] = way === 'down' ? [x, y - reach / 2] : [x - reach / 2, y];
    await page.mouse.move(...from);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) {
      // Down (and lift), or across and back.
      const t = way === 'down' ? i / 8 : i <= 4 ? i / 4 : (8 - i) / 4;
      const p: [number, number] =
        way === 'down' ? [x, from[1] + reach * t] : [from[0] + reach * t, y];
      await page.mouse.move(...p);
      await page.waitForTimeout(30);
    }
    await page.mouse.up();
  }
  await expect(body).toHaveAttribute('data-plot-0', until);
}

/**
 * Taps the first seed plot, once the camera following her has settled (it eases after her for a
 * moment after ✓: a tap mid-swoop lands where the plot was).
 */
async function tapPlot(page: Page): Promise<void> {
  let last = await at(page, 'plotAt');
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(150);
    const now = await at(page, 'plotAt');
    const still = Math.hypot(now[0] - last[0], now[1] - last[1]) < 0.5;
    last = now;
    if (still) break;
  }
  await page.mouse.click(...last);
}

/** A new game in the orchard with a green seed, walking round (by the red tree, ✓ back). */
async function inOrchardWithSeed(page: Page): Promise<void> {
  await page.goto('/?new&test&seed=green');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-seeds', '1');
  await page.evaluate(() => {
    (window as unknown as { atTree: () => void }).atTree();
  });
  await expect(body).toHaveAttribute('data-picking', '');
  await page.getByRole('button', { name: 'Done' }).click({ force: true });
  await expect(body).toHaveAttribute('data-camera', 'follow');
  await expect(body).toHaveAttribute('data-area', 'orchard');
}

test('she plants a green seed (dig, seed, cover), waters it, and it grows to apples she picks', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await inOrchardWithSeed(page);
  const body = page.locator('body');
  // With a seed in her basket, the bare plots show a seed picture.
  await expect(body).toHaveAttribute('data-marked', '0 1');
  await expect(body).toHaveAttribute('data-plot-0', 'bare');
  // A tap on the plot walks her to it, into the planting view.
  await tapPlot(page);
  await expect(body).toHaveAttribute('data-goal', 'plot');
  await expect(body).toHaveAttribute('data-planting', '0', { timeout: 15_000 });
  await expect(body).toHaveAttribute('data-plant-ready', '');
  await expect(body).not.toHaveAttribute('data-done');

  // Dig: swipes down with the shovel, soil flicking out with each dig.
  await swipe(page, 'down', 'dug');
  await expect(body).toHaveAttribute('data-flicks', String(planting.digs));

  // Seed: the basket opens with her seed; dragged over the plot, it drops into the hole.
  const seed = page.locator('#tray [data-seed="green"]');
  await expect(seed).toBeVisible();
  const chip = await seed.boundingBox();
  const [hx, hy] = await at(page, 'holeAt');
  await page.mouse.move((chip?.x ?? 0) + (chip?.width ?? 0) / 2, (chip?.y ?? 0) + 10);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    const cx = (chip?.x ?? 0) + (chip?.width ?? 0) / 2;
    const cy = (chip?.y ?? 0) + 10;
    await page.mouse.move(cx + (hx - cx) * t, cy + (hy - cy) * t);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
  await expect(body).toHaveAttribute('data-plot-0', 'sown');
  await expect(body).toHaveAttribute('data-seeds', '0');

  // Cover: swipes across and back push the soil over it; then ✓ pulses (time to water it).
  await swipe(page, 'across', 'planted');
  await expect(body).toHaveAttribute('data-flicks', String(planting.digs + planting.covers));
  await expect(page.getByRole('button', { name: 'Done' })).toHaveClass(/done/);
  await page.getByRole('button', { name: 'Done' }).click({ force: true });
  await expect(body).not.toHaveAttribute('data-planting');
  // It's thirsty: no more seed pictures (her seed's planted), and at the tap ✓ waits for it.
  await expect(body).toHaveAttribute('data-marked', '');

  // Water: the orchard's hose on its soil; it glows, and ✓ pulses once it's watered.
  await page.evaluate(() => {
    (window as unknown as { atTap: () => void }).atTap();
  });
  await expect(body).toHaveAttribute('data-hose-ready', '');
  await expect(body).not.toHaveAttribute('data-done');
  const [wx, wy] = await at(page, 'wheelAt');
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
  const [ax, ay] = await at(page, 'plotWaterAt');
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move(ax + 2, ay);
  await expect(body).toHaveAttribute('data-glow', 'plot');
  await expect(body).toHaveAttribute('data-done', '', { timeout: 15_000 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Done' }).click({ force: true });

  // It grows while she plays (the fast-growth hook): a sprout, a sapling, a tree, then apples.
  const { growS, stages } = planting;
  const from = stages.map((stage) => stage.from);
  const into = (index: number): number => Math.ceil(growS * (from[index] ?? 0)) + 1;
  await call(page, 'grow', into(0));
  await expect(body).toHaveAttribute('data-plot-0-look', 'sprout');
  await call(page, 'grow', into(1) - into(0));
  await expect(body).toHaveAttribute('data-plot-0-look', 'sapling');
  await call(page, 'grow', into(2) - into(1));
  await expect(body).toHaveAttribute('data-plot-0-look', 'tree');
  await call(page, 'grow', growS + orchard.growS);
  await expect(body).toHaveAttribute('data-plot-0', 'tree');

  // At its tree: green apples, picked into the basket by colour.
  await call(page, 'atPlot', 0);
  await expect(body).toHaveAttribute('data-tree-ready', '');
  await expect(body).toHaveAttribute('data-picking-colour', 'green');
  await expect(body).toHaveAttribute('data-apples', String(orchard.harvest));
  const [x, y] = await at(page, 'appleAt', 0);
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-basket', '1');
  const basket = await page.evaluate(() =>
    (window as unknown as { basket: () => Record<string, number> }).basket(),
  );
  expect(basket['green']).toBe(1);
  expect(basket['red'] ?? 0).toBe(0);
  expect(errors).toEqual([]);
});

test('mid-dig, the back button pauses her planting and ▶ carries on where she was', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await inOrchardWithSeed(page);
  const body = page.locator('body');
  // (Her first tap arms the back button: the tap on the plot.)
  await tapPlot(page);
  await expect(body).toHaveAttribute('data-plant-ready', '', { timeout: 15_000 });
  await page.goBack();
  await expect(body).toHaveAttribute('data-paused', '');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(body).not.toHaveAttribute('data-paused');
  await expect(body).toHaveAttribute('data-planting', '0');
  await swipe(page, 'down', 'dug');
  expect(errors).toEqual([]);
});

test('a saved half-planted plot loads as it was', async ({ page }) => {
  const errors = watchErrors(page);
  await inOrchardWithSeed(page);
  const body = page.locator('body');
  await call(page, 'atPlot', 0);
  await expect(body).toHaveAttribute('data-plant-ready', '');
  await swipe(page, 'down', 'dug');
  await page.getByRole('button', { name: 'Done' }).click({ force: true });
  // Saved as she goes (every few seconds, and when the page goes): it loads dug, seed in hand.
  await page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
  });
  await page.goto('/?test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-plot-0', 'dug');
  await expect(body).toHaveAttribute('data-seeds', '1');
  expect(errors).toEqual([]);
});
