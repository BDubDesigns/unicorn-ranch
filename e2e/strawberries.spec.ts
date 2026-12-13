import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { wild } from '../src/data/wild';
import { call, feed, goFence, onScreen, said, watchErrors } from './fence';
import { inside, lift, room, touch, water } from './greenhouse';
import { expectSeen, watchTag } from './seen';

// Strawberries and Berrybelle (queue 35): a strawberry seed dragged from its own basket to the
// strawberry bed, watered, the bush growing through its stages to ripe berries (?quickgrow), a tap
// picking a berry off into her basket, the 🍓 bubble over the roof, and Berrybelle at the fence for
// strawberries. Each step is its own short test, run upright and (tagged @sideways) on a phone on
// its side. Fingers are CDP touches at a finger's pace (AGENTS.md).

// Its longest tests (a walk to the fence, an introduction, a bush's whole growing) take about 20 s
// drawn in software: room for twice a slow CI runner's time.
test.describe.configure({ timeout: 90_000 });

/** The strawberry bed (its index among the beds: carrots first). */
const bed = 1;
/** How many strawberries befriend Berrybelle. */
const befriend = wild.arrivals.find((a) => a.look === 'berrybelle')?.befriend ?? 0;

/** A tap: a finger down and up again where it landed, a finger's moment apart. */
async function tap(cdp: CDPSession, page: Page, at: [number, number]): Promise<void> {
  const point = { x: at[0], y: at[1] };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await page.waitForTimeout(30);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** The crop in a bed's spot (the ?test hook), or null. */
async function cropAt(page: Page, spot: number): Promise<{ picked: number } | null> {
  return page.evaluate(
    (s) =>
      (window as unknown as { cropAt: (b: number, s: number) => { picked: number } | null }).cropAt(
        1,
        s,
      ),
    spot,
  );
}

test(
  'the strawberry seed basket glows; its seed goes in the strawberry bed, never the carrots',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'holding');
    await inside(page, '/?named&new&test');
    await expect(body).toHaveAttribute('data-cues', 'seeds');
    const cdp = await page.context().newCDPSession(page);
    await touch(cdp, page, await room(page, 'seeds', bed), await room(page, 'sow', bed, 2), {
      hold: true,
    });
    await expect(body).toHaveAttribute('data-holding', 'seed');
    // Carrying a strawberry seed: the strawberry bed's spots glow (the one it'll go in full), the
    // carrots' don't.
    await expect(body).toHaveAttribute('data-spot-glow', '------ooOooo');
    await lift(cdp);
    await expect(body).toHaveAttribute('data-beds', '------,--S---');
    // Over a carrot spot, a strawberry seed goes nowhere.
    await touch(cdp, page, await room(page, 'seeds', bed), await room(page, 'sow', 0, 1));
    await expect(body).not.toHaveAttribute('data-holding');
    await expect(body).toHaveAttribute('data-beds', '------,--S---');
    expect(errors).toEqual([]);
  },
);

test(
  'watered, a bush grows a sprout, then leaves (thirsty again), then flowers, then ripe berries',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'beds');
    await inside(page, '/?named&new&test&quickgrow');
    await call(page, 'plantAt', bed, 0);
    await expect(body).toHaveAttribute('data-beds', '------,S-----');
    const cdp = await page.context().newCDPSession(page);
    await water(cdp, page, 0, bed);
    await expectSeen(page, 'beds', '------,p-----');
    await expect(body).toHaveAttribute('data-beds', '------,L-----', { timeout: 20_000 });
    await water(cdp, page, 0, bed);
    await expectSeen(page, 'beds', '------,f-----');
    await expect(body).toHaveAttribute('data-beds', '------,r-----', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-ready', '1');
    // Ripe: its berries are there to tap, and the spot glows (tap me).
    await expect(body).toHaveAttribute('data-cues', 'seeds tap');
    await room(page, 'berry', bed, 0, 2);
    expect(errors).toEqual([]);
  },
);

test(
  'a tap picks a berry off a ripe bush, popping into her basket; its last leaves the spot bare',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await inside(page, '/?named&new&test&strawberries');
    await expect(body).toHaveAttribute('data-beds', '------,rrrrrr');
    await expect(body).toHaveAttribute('data-cues', 'seeds tap');
    await expect(body).toHaveAttribute('data-spot-glow', '------OOOOOO');
    const cdp = await page.context().newCDPSession(page);
    await tap(cdp, page, await room(page, 'berry', bed, 4, 1));
    await expect(body).toHaveAttribute('data-treats', 'strawberry:1');
    expect((await cropAt(page, 4))?.picked).toBe(1);
    // It flies to her basket and lands.
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (
              window as unknown as { greenhouseHolding: () => { flying: boolean } }
            ).greenhouseHolding().flying,
        ),
      )
      .toBe(false);
    // Two more taps (the berries still on it) and the bush is picked bare.
    await tap(cdp, page, await room(page, 'berry', bed, 4, 0));
    await expect(body).toHaveAttribute('data-treats', 'strawberry:2');
    await tap(cdp, page, await room(page, 'berry', bed, 4, 0));
    await expect(body).toHaveAttribute('data-treats', 'strawberry:3');
    await expect(body).toHaveAttribute('data-beds', '------,rrrr-r');
    // A tap with no berry near it (on her basket) picks nothing.
    await tap(cdp, page, await room(page, 'basket'));
    await page.waitForTimeout(200);
    await expect(body).toHaveAttribute('data-treats', 'strawberry:3');
    expect(errors).toEqual([]);
  },
);

test(
  'with strawberries ripe, a 🍓 bubble floats over the greenhouse roof, turn and turn about with carrots',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'roof-bubble');
    await page.goto('/?named&new&test&strawberries&carrots');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'atTree');
    await expect(body).toHaveAttribute('data-tree-ready', '');
    await page.getByRole('button', { name: 'Done' }).click({ force: true });
    await page.getByRole('button', { name: 'Map' }).click();
    await expect(body).toHaveAttribute('data-map-ready', '');
    await expectSeen(page, 'roof-bubble', 'carrot');
    await expectSeen(page, 'roof-bubble', 'strawberry', { timeout: 15_000 });
    expect(errors).toEqual([]);
  },
);

test(
  'her first strawberry brings Berrybelle to the fence, introduced by name, wanting strawberries',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'intro');
    await inside(page, '/?named&new&test&strawberries');
    const cdp = await page.context().newCDPSession(page);
    await tap(cdp, page, await room(page, 'berry', bed, 0, 1));
    await expect(body).toHaveAttribute('data-treats', 'strawberry:1');
    await page.getByRole('button', { name: 'Go out' }).click();
    await expect(body).not.toHaveAttribute('data-greenhouse', { timeout: 20_000 });
    await call(page, 'goHome');
    await expectSeen(page, 'intro', 'berrybelle');
    await expect(page.locator('#intro-name')).toHaveText('Berrybelle');
    await expect.poll(() => said(page)).toContain('berrybelle-arrives');
    await expect(body).not.toHaveAttribute('data-intro', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-wild', '0');
    await expect(body).toHaveAttribute('data-wild-thought', 'treat');
    expect(errors).toEqual([]);
  },
);

test(
  'a strawberry brings Berrybelle a step nearer; a carrot gets a shake of her head',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'wiggle');
    await watchTag(page, 'decline');
    await page.goto('/?named&test&new&basket=strawberry:1,carrot:1');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'callWild', 'berrybelle');
    await goFence(page);
    await feed(page, 'carrot');
    await expectSeen(page, 'decline', '');
    await expect(body).toHaveAttribute('data-wild', '0');
    await feed(page, 'strawberry');
    await expectSeen(page, 'wiggle', '');
    await expect(body).toHaveAttribute('data-wild', '1');
    await expect.poll(() => said(page)).toContain('treat-strawberry');
    expect(errors).toEqual([]);
  },
);

test(
  'with her last strawberry Berrybelle hops the fence and joins her',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await page.goto(`/?named&test&new&basket=strawberry:1`);
    await expect(body).toHaveAttribute('data-view', 'ready');
    // All but the last already eaten (the unit tests feed every one).
    await call(page, 'callWild', 'berrybelle');
    await call(page, 'wildFed', befriend - 1);
    await goFence(page);
    await expect(body).toHaveAttribute('data-wild', String(befriend - 1));
    await feed(page, 'strawberry');
    await expect(body).toHaveAttribute('data-tabs', '2', { timeout: 30_000 });
    await expect(body).not.toHaveAttribute('data-wild');
    await expect.poll(() => said(page)).toContain('berrybelle-friend');
    expect(errors).toEqual([]);
  },
);

/** Berrybelle's look on the ranch, for the screenshots: one of hers, out with her first. */
test('Berrybelle one of hers, out on the ranch', async ({ page }) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test&friends=berrybelle');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-tabs', '2');
  await expect(page.getByRole('button', { name: 'Berrybelle' })).toBeVisible();
  expect(await onScreen(page, 'unicornOnScreen', 1)).toHaveLength(2);
  expect(errors).toEqual([]);
});
