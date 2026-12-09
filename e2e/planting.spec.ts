import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { orchard } from '../src/data/walk';
import { planting } from '../src/data/planting';
import { scene } from '../src/data/scene';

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

/** Where to put a finger for her shovel's tip (or her hand) on the first plot at (x, z) m. */
async function workAt(page: Page, x: number, z: number): Promise<[number, number]> {
  return page.evaluate(
    ([px, pz]) =>
      (
        window as unknown as { workAt: (i: number, x: number, z: number) => [number, number] }
      ).workAt(0, px, pz),
    [x, z] as const,
  );
}

/** Where heap `heap` round the first plot's hole is now (m from the plot's middle). */
async function heapSpot(page: Page, heap: number): Promise<[number, number]> {
  return page.evaluate(
    (k) =>
      (window as unknown as { heapSpot: (i: number, k: number) => [number, number] }).heapSpot(
        0,
        k,
      ),
    heap,
  );
}

/** A finger's touch drag from one screen point to another, a move every 30 ms (a finger's pace). */
async function drag(
  cdp: CDPSession,
  page: Page,
  from: [number, number],
  to: [number, number],
  moves = 10,
): Promise<void> {
  const point = (t: number): { x: number; y: number } => ({
    x: from[0] + (to[0] - from[0]) * t,
    y: from[1] + (to[1] - from[1]) * t,
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
  for (let i = 1; i <= moves; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [point(i / moves)],
    });
    await page.waitForTimeout(30);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/**
 * Digs the first plot with the shovel: strokes down the screen through the hole (a quarter of the
 * screen each, the second a little to the side) till it's dug, the hole deeper after each.
 */
async function dig(page: Page): Promise<void> {
  const body = page.locator('body');
  const cdp = await page.context().newCDPSession(page);
  const height = page.viewportSize()?.height ?? 640;
  let dug = Number((await body.getAttribute('data-dug')) ?? 0);
  for (let stroke = 0; stroke < 12; stroke++) {
    if ((await body.getAttribute('data-plot-0')) === 'dug') return;
    const [x, y] = await workAt(page, stroke % 2 ? 0.08 : -0.04, -0.25);
    await drag(cdp, page, [x, y], [x, y + height * 0.25]);
    if ((await body.getAttribute('data-plot-0')) === 'dug') break;
    // Deeper with each stroke (it's dug as far as the blade went, not by a count of swipes).
    const now = Number((await body.getAttribute('data-dug')) ?? 0);
    expect(now).toBeGreaterThan(dug);
    dug = now;
  }
  await expect(body).toHaveAttribute('data-plot-0', 'dug');
}

/** Covers the seed: her finger drags in from each heap round the rim toward the middle, till done. */
async function cover(page: Page): Promise<void> {
  const body = page.locator('body');
  const cdp = await page.context().newCDPSession(page);
  let heaps = Number((await body.getAttribute('data-heaps')) ?? 0);
  for (const k of [0, 4, 2, 6, 1, 5, 3, 7, 0, 4]) {
    if ((await body.getAttribute('data-plot-0')) === 'planted') return;
    const [x, z] = await heapSpot(page, k);
    const r = Math.hypot(x, z);
    const out = (r + 0.1) / r;
    await drag(
      cdp,
      page,
      await workAt(page, x * out, z * out),
      await workAt(page, x * 0.1, z * 0.1),
    );
    if ((await body.getAttribute('data-plot-0')) === 'planted') break;
    // Each stroke in pushes some of the dirt round the rim back in.
    const now = Number((await body.getAttribute('data-heaps')) ?? 0);
    expect(now).toBeLessThan(heaps);
    heaps = now;
  }
  await expect(body).toHaveAttribute('data-plot-0', 'planted');
}

/** Takes the shovel from the tray (its hand and shovel, no brush or basket while digging). */
async function takeShovel(page: Page): Promise<void> {
  const shovel = page.getByRole('button', { name: 'Shovel' });
  await expect(shovel).toBeVisible();
  await expect(page.getByRole('button', { name: 'Brush' })).toBeHidden();
  await shovel.click();
  await expect(shovel).toHaveAttribute('aria-pressed', 'true');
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
  await page.goto('/?named&new&test&seed=green');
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

  // Dig: she takes the shovel, and her strokes down the plot dig the hole deeper and deeper, clods
  // flying off the blade onto the heaps round it.
  await expect(body).toHaveAttribute('data-dug', '0.00');
  await takeShovel(page);
  await dig(page);
  await expect(body).toHaveAttribute('data-dug', '1.00');
  await expect(body).toHaveAttribute('data-heaps', planting.cover.sectors.toFixed(2));
  expect(Number(await body.getAttribute('data-flicks'))).toBeGreaterThan(0);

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

  // Cover: her finger drags the dirt in from round the rim; then ✓ pulses (time to water it).
  const flicks = Number(await body.getAttribute('data-flicks'));
  await cover(page);
  expect(Number(await body.getAttribute('data-flicks'))).toBeGreaterThan(flicks);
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
  await takeShovel(page);
  await dig(page);
  expect(errors).toEqual([]);
});

test('a saved half-planted plot loads as it was', async ({ page }) => {
  const errors = watchErrors(page);
  await inOrchardWithSeed(page);
  const body = page.locator('body');
  await call(page, 'atPlot', 0);
  await expect(body).toHaveAttribute('data-plant-ready', '');
  await takeShovel(page);
  await dig(page);
  await page.getByRole('button', { name: 'Done' }).click({ force: true });
  // Saved as she goes (every few seconds, and when the page goes): it loads dug, seed in hand.
  await page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
  });
  await page.goto('/?named&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-plot-0', 'dug');
  await expect(body).toHaveAttribute('data-seeds', '1');
  expect(errors).toEqual([]);
});

test('a tap near a plot’s corner picks it, the far plot too, from the orchard’s map', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await inOrchardWithSeed(page);
  const body = page.locator('body');
  // From the map (the whole orchard, so the far plot is small): every corner of each seed plot's
  // square picks that plot, and its wooden edge (a little past it), and its seed picture
  // (Brandon, Dec 9: not just its middle).
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  const tapAt = async (index: number, x: number, z: number, up = 0.05): Promise<unknown> => {
    const [sx, sy] = await page.evaluate(
      ([i, cx, cz, u]) =>
        (
          window as unknown as {
            plotAt: (i: number, x: number, z: number, up: number) => [number, number];
          }
        ).plotAt(i, cx, cz, u),
      [index, x, z, up] as const,
    );
    return page.evaluate(
      ([px, py]) =>
        (window as unknown as { tapAt: (x: number, y: number) => unknown }).tapAt(px, py),
      [sx, sy] as const,
    );
  };
  const { marker } = scene.plot;
  for (const index of [0, 1]) {
    for (const [x, z] of [
      [-0.9, -0.9],
      [0.9, -0.9],
      [-0.9, 0.9],
      [0.9, 0.9],
      [1.1, 0],
      [0, 1.1],
      [-1.1, 1.1],
    ] as const) {
      expect(await tapAt(index, x, z)).toEqual({ kind: 'plot', index });
    }
    // Its seed picture, floating over it.
    const picture = marker.above + marker.size / 2;
    expect(await tapAt(index, 0, 0, picture)).toEqual({ kind: 'plot', index });
  }
  // A real tap near the far plot's front corner walks her there, into its planting view.
  const [x, y] = await page.evaluate(() =>
    (window as unknown as { plotAt: (i: number, x: number, z: number) => [number, number] }).plotAt(
      1,
      0.85,
      0.85,
    ),
  );
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-goal', 'plot');
  await expect(body).toHaveAttribute('data-planting', '1', { timeout: 20_000 });
  expect(errors).toEqual([]);
});
