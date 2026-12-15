import { expect, test, type Page } from '@playwright/test';
import { foals } from '../src/data/foals';
import { expectSeen, tagSeen, watchTag } from './seen';

/**
 * The wedding and the foal's arrival (queue 24). ?guests=N gives her stand-ins resting in the barn
 * (her first and Midnight out); ?family makes two of them sisters; ?quick paces the owl's parts at
 * a quarter (one test keeps the real pace).
 */

/** Collects console errors and uncaught exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Calls a ?test hook in the page. */
async function call<T>(page: Page, name: string, ...args: unknown[]): Promise<T> {
  return page.evaluate(
    ([n, a]) => (window as unknown as Record<string, (...x: unknown[]) => T>)[n]?.(...a) as T,
    [name, args] as const,
  );
}

/** In the orchard by the arch, then a tap on the arch from the map: she walks to it, and the picker comes up. */
async function toArch(page: Page): Promise<void> {
  const body = page.locator('body');
  await call(page, 'nearArch');
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(body).toHaveAttribute('data-map-ready', '', { timeout: 20_000 });
  const at = (await body.getAttribute('data-map-arch'))?.split(',').map(Number);
  if (!at || at.length !== 2) throw new Error('No arch on the map');
  await page.mouse.click(at[0] ?? 0, at[1] ?? 0);
  await expect(body).toHaveAttribute('data-wedding', 'pick', { timeout: 20_000 });
}

/** Drags the garland onto the couple, a finger's pace (about 30 ms between moves). */
async function dragGarland(page: Page): Promise<void> {
  const from = await call<[number, number]>(page, 'garlandAt');
  const to = await call<[number, number] | null>(page, 'coupleAt');
  if (!to) throw new Error('No couple on the screen');
  const cdp = await page.context().newCDPSession(page);
  const point = (t: number): { x: number; y: number } => ({
    x: from[0] + (to[0] - from[0]) * t,
    y: from[1] + (to[1] - from[1]) * t,
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(i / 10)] });
    await page.waitForTimeout(30);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

interface Foal {
  look: string;
  parents: [string, string];
  follows: string;
  grown: boolean;
}

test(
  'a wedding plays through: she picks two (one resting), drags the garland on, and their foal comes',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'wedding');
    await watchTag(page, 'said');
    await page.goto('/?named&test&guests=1&quick');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await toArch(page);
    // Dad asks; the picker offers her grown, unmarried ones, out or resting.
    await expectSeen(page, 'said', 'wed-ask');
    const card = page.locator('#wedding');
    await expect(card.locator('[data-bride]')).toHaveCount(3);
    await card.locator('[data-bride="first"]').click();
    await expect(card.locator('[data-bride="first"]')).toHaveAttribute('data-picked', '');
    // The second: the resting one comes out to marry.
    await card.locator('[data-bride="guest1"]').click();
    await expect(body).not.toHaveAttribute('data-wedding-card');
    await expect(body).not.toHaveAttribute('data-barn', 'guest1');
    // They walk to the arch, the owl opens (with his joke), and asks for the garland.
    await expect(body).toHaveAttribute('data-wedding', 'garland', { timeout: 40_000 });
    await expectSeen(page, 'wedding', 'vows');
    await expectSeen(page, 'said', 'owl-wed-joke');
    await expectSeen(page, 'said', 'owl-wed-garland');
    // Not till she places it.
    await page.waitForTimeout(500);
    await expect(body).toHaveAttribute('data-wedding', 'garland');
    const before = (await tagSeen(page, 'wedding')).length;
    await dragGarland(page);
    await expectSeen(page, 'wedding', 'nuzzle', { from: before });
    await expectSeen(page, 'said', 'owl-wed-nuzzle');
    // The pop: a foal, its reveal card, then the naming card for it.
    await expect(body).toHaveAttribute('data-foals', '1', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-intro', 'foal1');
    await expect(page.locator('#intro-line')).toHaveText('A new friend appeared!');
    await expect(body).toHaveAttribute('data-wedding', 'naming', { timeout: 20_000 });
    await page.locator('#naming').getByRole('button', { name: 'Jellybean' }).click();
    await page.locator('#naming').getByRole('button', { name: 'Keep this name' }).click();
    await expect(body).not.toHaveAttribute('data-wedding');
    // Saved with both parents, following the one with the shorter way home (the second she
    // picked, on the arch's left, nearer the lane: queue 46); it has no tab (three grown out: the
    // card asks who rests).
    const foals = await call<Foal[]>(page, 'foals');
    expect(foals).toEqual([
      expect.objectContaining({
        look: 'foal1',
        parents: ['first', 'guest1'],
        follows: 'guest1',
        grown: false,
      }),
    ]);
    await expect(body).toHaveAttribute('data-resting', /./, { timeout: 10_000 });
    await expect(page.locator('#rest [data-rest]')).toHaveCount(2);
    await expect(page.locator('#rest [data-rest="foal1"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  },
);

test('a wedding at the real pace, the garland placed with a tap; they never wed again', async ({
  page,
}) => {
  // About 52 s on CI: twice that.
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await watchTag(page, 'wedding');
  await page.goto('/?named&test&guests=1');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await toArch(page);
  const card = page.locator('#wedding');
  await card.locator('[data-bride="first"]').click();
  await card.locator('[data-bride="midnight"]').click();
  await expect(body).toHaveAttribute('data-wedding', 'garland', { timeout: 40_000 });
  const garland = await call<[number, number]>(page, 'garlandAt');
  await page.mouse.click(garland[0], garland[1]);
  await expect(body).toHaveAttribute('data-wedding', 'naming', { timeout: 30_000 });
  await expectSeen(page, 'wedding', 'hearts');
  await expectSeen(page, 'wedding', 'reveal');
  await page.locator('#naming').getByRole('button', { name: 'Buttercup' }).click();
  await page.locator('#naming').getByRole('button', { name: 'Keep this name' }).click();
  // (Their family photo first, at its real pace.)
  await expect(body).not.toHaveAttribute('data-wedding', { timeout: 20_000 });
  // At the arch again: the couple shown married, and only the one left unmarried to pick.
  await call(page, 'atArch');
  await expect(body).toHaveAttribute('data-wedding-card', 'pick');
  await expect(card.locator('[data-bride]:not([data-married])')).toHaveCount(1);
  await expect(card.locator('[data-bride][data-married]')).toHaveCount(2);
  await expect(card.locator('[data-bride="guest1"]')).toBeVisible();
  await card.getByRole('button', { name: 'Not now' }).click();
  await expect(body).not.toHaveAttribute('data-wedding');
  expect(errors).toEqual([]);
});

test(
  'family can’t marry: the two bounce in a little house, the owl explains, the second pick clears',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'said');
    await watchTag(page, 'wedding-card');
    await page.goto('/?named&test&family&quick');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'atArch');
    await expect(body).toHaveAttribute('data-wedding-card', 'pick');
    const card = page.locator('#wedding');
    // Her first and Midnight are their parents, so married (shown greyed): only the sisters can marry.
    await expect(card.locator('[data-bride]')).toHaveCount(4);
    await expect(card.locator('[data-bride]:not([data-married])')).toHaveCount(2);
    await card.locator('[data-bride="guest1"]').click();
    await card.locator('[data-bride="guest2"]').click();
    await expectSeen(page, 'wedding-card', 'family');
    await expectSeen(page, 'said', 'owl-wed-sibling');
    await expect(body).toHaveAttribute('data-wedding-card', 'pick', { timeout: 10_000 });
    await expect(card.locator('[data-bride="guest1"]')).toHaveAttribute('data-picked', '');
    await expect(card.locator('[data-bride="guest2"]')).not.toHaveAttribute('data-picked');
    expect(await call<Foal[]>(page, 'foals')).toHaveLength(2);
    expect(errors).toEqual([]);
  },
);

/**
 * Freezes the page's clock about now. (A moment a little ahead of the page's time, tried again if
 * a busy machine has already passed it.)
 */
async function pauseNow(page: Page): Promise<void> {
  for (let i = 0; i < 20; i++) {
    const now = await page.evaluate(() => Date.now());
    try {
      await page.clock.pauseAt(now + 200);
      return;
    } catch {
      // Already past: again, from the page's time now.
    }
  }
  throw new Error('Could not freeze the clock');
}

/**
 * Moves the page's frozen clock on `ms`, a frame every 50 ms (each a jump, so the page draws a
 * third as many frames as at 60 a second: software 3D on a busy machine keeps up).
 */
async function frames(page: Page, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 50) await page.clock.fastForward(Math.min(50, left));
}

/** Runs the page's frozen clock on to `s` s into the wedding's `phase`. */
async function runTo(page: Page, phase: string, s: number): Promise<void> {
  for (let i = 0; i < 3000; i++) {
    const w = await call<{ phase: string; s: number } | null>(page, 'wedding');
    if (w?.phase === phase && w.s >= s) return;
    await frames(page, 50);
  }
  throw new Error(`The wedding never got to ${phase}`);
}

test('the couple stand apart, come cheek to cheek for the garland and rub necks, and nothing passes through anything', async ({
  page,
}) => {
  // (Brandon, Dec 10: their heads passed through each other and the owl was hidden between
  // them; then "they should move their heads next to each other, cheek to cheek … and they just
  // actually nuzzle by rubbing their heads/necks together".) How close the meshes come, as drawn,
  // on a frozen clock: the same moments every run, however busy the machine. Cheek to cheek they
  // touch (`cheeks` about 0) and never overlap (well below 0); the camera's close from the owl's
  // opening to the nuzzle's end.
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.clock.install();
  await page.goto('/?named&test&guests=1&quick');
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
  await call(page, 'atArch');
  await expect(page.locator('body')).toHaveAttribute('data-wedding-card', 'pick');
  await page.locator('[data-bride="first"]').click();
  await page.locator('[data-bride="midnight"]').click();
  await expect(page.locator('body')).toHaveAttribute('data-wedding', 'walk');
  await pauseNow(page);
  type Gaps = Record<string, number>;
  const gaps = async (): Promise<Gaps> => {
    await frames(page, 50);
    const g = await call<Gaps | null>(page, 'weddingGaps');
    if (!g) throw new Error('No wedding drawn');
    return g;
  };
  const shot = async (): Promise<string> =>
    (await call<{ shot: string; there: boolean }>(page, 'weddingShot')).shot;
  expect(await shot()).toBe('wide');
  // (a) Apart, facing each other, the owl behind them on his stump: their noses well clear.
  await runTo(page, 'vows', 1);
  const vows = await gaps();
  expect(vows['noseGap']).toBeGreaterThan(0.5);
  expect(vows['couple']).toBeGreaterThan(0.3);
  expect(Math.min(vows['owlA'] ?? 0, vows['owlB'] ?? 0)).toBeGreaterThan(0.2);
  expect(await shot()).toBe('close');
  // (b) Cheek to cheek for the garland: their heads past each other, side by side, touching.
  await runTo(page, 'garland', 1.2);
  const garland = await gaps();
  expect(garland['noseGap']).toBeLessThan(-0.2);
  expect(garland['couple']).toBeLessThan(0.06);
  expect(garland['cheeks']).toBeGreaterThan(-0.04);
  expect(garland['cheeks']).toBeLessThan(0.06);
  expect(await shot()).toBe('close');
  const at = await call<[number, number]>(page, 'garlandAt');
  await page.mouse.click(at[0], at[1]);
  // (c) The nuzzle: rubbing necks all the way through it, never one through the other, nor near
  // the owl.
  let through = Infinity;
  let touching = Infinity;
  let owl = Infinity;
  for (let i = 0; i < 200; i++) {
    const w = await call<{ phase: string } | null>(page, 'wedding');
    if (w?.phase !== 'garland' && w?.phase !== 'nuzzle') break;
    const g = await gaps();
    if ((await call<{ phase: string } | null>(page, 'wedding'))?.phase !== 'nuzzle') continue;
    through = Math.min(through, g['cheeks'] ?? 0);
    touching = Math.min(touching, g['couple'] ?? 0);
    owl = Math.min(owl, g['owlA'] ?? 0, g['owlB'] ?? 0);
  }
  expect(through).toBeGreaterThan(-0.05);
  expect(touching).toBeLessThan(0.03);
  expect(owl).toBeGreaterThan(0.2);
  // (d) The hearts: still cheek to cheek, the garland round them both (Brandon, Dec 10: it
  // "snaps off and sticks to just one of them" as they stepped apart).
  await runTo(page, 'hearts', 0.2);
  const hearts = await gaps();
  expect(hearts['cheeks']).toBeGreaterThan(-0.05);
  expect(hearts['couple']).toBeLessThan(0.06);
  expect((await call<{ garland: boolean }>(page, 'weddingShot')).garland).toBe(true);
  // (e) The pop: the garland's gone from its first frame, the camera's back out a little, and
  // their foal pops up between them, clear of both all the while they step apart from over it.
  await runTo(page, 'reveal', 0);
  expect((await call<{ garland: boolean }>(page, 'weddingShot')).garland).toBe(false);
  expect(await shot()).toBe('foal');
  let foal = Infinity;
  for (let i = 0; i < 40; i++) {
    const g = await gaps();
    foal = Math.min(foal, g['foalA'] ?? 0, g['foalB'] ?? 0);
  }
  expect(foal).toBeGreaterThan(0.1);
  expect((await gaps())['couple']).toBeGreaterThan(0.3);
  expect(errors).toEqual([]);
});

test('home from the wedding, the foal walks beside its parent: never touching it, never at its heel but to round a building', async ({
  page,
}) => {
  // (Brandon, Dec 10: its head was "constantly stuck at crotch level".) The wedding as it plays,
  // then the walk home on a frozen clock, how close their meshes come every 0.2 s.
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.clock.install();
  await page.goto('/?named&test&guests=1&quick');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'atArch');
  await expect(body).toHaveAttribute('data-wedding-card', 'pick');
  await page.locator('[data-bride="first"]').click();
  await page.locator('[data-bride="midnight"]').click();
  await expect(body).toHaveAttribute('data-wedding', 'garland', { timeout: 40_000 });
  const at = await call<[number, number]>(page, 'garlandAt');
  await page.mouse.click(at[0], at[1]);
  await expect(body).toHaveAttribute('data-wedding', 'naming', { timeout: 30_000 });
  await page.locator('#naming').getByRole('button', { name: 'Buttercup' }).click();
  await page.locator('#naming').getByRole('button', { name: 'Keep this name' }).click();
  await pauseNow(page);
  // Never at its heel, but to get round a building whose wall cut it off from its side (Brandon,
  // Dec 13: "Let it trail"), by that wall on the way, for at most `corner.maxS`.
  const { maxS } = foals.follow.corner;
  const walkS = 16;
  let closest = Infinity;
  let back = Infinity;
  let roundingS = 0;
  // Each time it falls in behind: how long for, how far back, and whether it was by a wall then.
  let run = { s: 0, back: Infinity, byWall: false };
  const ended = (): void => {
    if (run.byWall) roundingS = Math.max(roundingS, run.s);
    else back = Math.min(back, run.back);
    run = { s: 0, back: Infinity, byWall: false };
  };
  // The whole way out of the orchard and well up the lane: past the arch and the greenhouse, and
  // long enough for any trail there to end. (Queue 46: 8 s hid the end of one, by the greenhouse,
  // that lasted till 10.2 s.)
  for (let t = 0; t < walkS; t += 0.2) {
    await frames(page, 200);
    const [beside] = await call<{ parent: number; ahead: number; byBuilding: boolean }[]>(
      page,
      'foalGaps',
    );
    if (!beside) continue;
    closest = Math.min(closest, beside.parent);
    if (beside.ahead <= -0.3) {
      run = {
        s: run.s + 0.2,
        back: Math.min(run.back, beside.ahead),
        byWall: run.byWall || beside.byBuilding,
      };
    } else {
      ended();
      back = Math.min(back, beside.ahead);
    }
  }
  ended();
  expect(closest).toBeGreaterThan(0.005);
  expect(back).toBeGreaterThan(-0.3);
  expect(roundingS).toBeLessThan(maxS);
  expect(errors).toEqual([]);
});
