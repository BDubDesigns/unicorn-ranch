import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { greenhouse } from '../src/data/greenhouse';
import { wild } from '../src/data/wild';
import { call, feed, goFence, onScreen, said, watchErrors } from './fence';
import { inside, lift, room, touch, water } from './greenhouse';
import { expectSeen, watchTag } from './seen';

// Strawberries and Berrybelle (queue 35): a strawberry seed dragged from its own basket to a
// strawberry jar, watered once, the bush growing through its stages to ripe berries (?quickgrow), a
// tap picking a berry off into her basket, the bush back to its leaves and fruiting again on
// another watering, the 🍓 bubble over the roof, and Berrybelle at the fence for strawberries. Each step is its own short test, run upright and (tagged @sideways) on a phone on
// its side. Fingers are CDP touches at a finger's pace (AGENTS.md).

// Its longest tests (a walk to the fence, an introduction, a bush's whole growing) take about 20 s
// drawn in software: room for twice a slow CI runner's time.
test.describe.configure({ timeout: 90_000 });

/** The strawberry jars (their index among the beds: carrots first). */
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
  'the strawberry seed basket glows; its seed goes in a strawberry jar, never the carrots',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'holding');
    await inside(page, '/?named&new&test&cropseeds');
    await expect(body).toHaveAttribute('data-cues', 'seeds');
    const cdp = await page.context().newCDPSession(page);
    await touch(cdp, page, await room(page, 'seeds', bed), await room(page, 'sow', bed, 1), {
      hold: true,
    });
    await expect(body).toHaveAttribute('data-holding', 'seed');
    // Carrying a strawberry seed: the jars glow (the one it'll go in full), the carrots' don't.
    await expect(body).toHaveAttribute('data-spot-glow', '------oO');
    await lift(cdp);
    await expect(body).toHaveAttribute('data-beds', '------,-S');
    // Over a carrot spot, a strawberry seed goes nowhere.
    await touch(cdp, page, await room(page, 'seeds', bed), await room(page, 'sow', 0, 1));
    await expect(body).not.toHaveAttribute('data-holding');
    await expect(body).toHaveAttribute('data-beds', '------,-S');
    // Both jars planted, its seeds go: a bush is planted once (Brandon, Dec 12).
    await call(page, 'plantAt', bed, 0);
    await expect(body).toHaveAttribute('data-beds', '------,SS');
    await expect.poll(() => call(page, 'greenhouseOnScreen', 'seeds', bed)).toBeFalsy();
    expect(errors).toEqual([]);
  },
);

test(
  'watered once, a bush grows a sprout, then leaves, then flowers, then ripe berries',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'beds');
    await inside(page, '/?named&new&test&quickgrow&cropseeds');
    await call(page, 'plantAt', bed, 0);
    await expect(body).toHaveAttribute('data-beds', '------,S-');
    const cdp = await page.context().newCDPSession(page);
    await water(cdp, page, 0, bed);
    await expectSeen(page, 'beds', '------,p-');
    await expectSeen(page, 'beds', '------,l-');
    await expectSeen(page, 'beds', '------,f-');
    await expect(body).toHaveAttribute('data-beds', '------,r-', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-ready', '1');
    // Ripe: its berries are there to tap, and the jar glows on its lip like a ready carrot's spot.
    await expect(body).toHaveAttribute('data-cues', 'seeds tap');
    await expect(body).toHaveAttribute('data-spot-glow', '------O-');
    await room(page, 'berry', bed, 0, 2);
    expect(errors).toEqual([]);
  },
);

test(
  'a tap picks a berry off a ripe bush, popping into her basket; picked bare, the bush stays',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await inside(page, '/?named&new&test&strawberries');
    await expect(body).toHaveAttribute('data-beds', '------,rr');
    // (No carrot seeds won, so no basket of them on the bench to glow: queue 41.)
    await expect(body).toHaveAttribute('data-cues', 'tap');
    await expect(body).toHaveAttribute('data-spot-glow', '------OO');
    const cdp = await page.context().newCDPSession(page);
    await tap(cdp, page, await room(page, 'berry', bed, 1, 1));
    await expect(body).toHaveAttribute('data-treats', 'strawberry:1');
    expect((await cropAt(page, 1))?.picked).toBe(1);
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
    // Two more taps (the berries still on it) and the bush is picked bare: back to its leaves,
    // thirsty (a capital), still in its jar; the can's cue shows.
    await tap(cdp, page, await room(page, 'berry', bed, 1, 0));
    await expect(body).toHaveAttribute('data-treats', 'strawberry:2');
    await tap(cdp, page, await room(page, 'berry', bed, 1, 0));
    await expect(body).toHaveAttribute('data-treats', 'strawberry:3');
    await expect(body).toHaveAttribute('data-beds', '------,rL');
    expect((await cropAt(page, 1))?.picked).toBe(0);
    await expect(body).toHaveAttribute('data-cues', 'can tap');
    // Its ripe glow goes off: only the faint "water me" one, the other jar still ripe.
    await expect(body).toHaveAttribute('data-spot-glow', '------Oo');
    // A tap with no berry near it (on her basket) picks nothing.
    await tap(cdp, page, await room(page, 'basket'));
    await page.waitForTimeout(200);
    await expect(body).toHaveAttribute('data-treats', 'strawberry:3');
    expect(errors).toEqual([]);
  },
);

test(
  'a tap well off a berry still picks it; on a jar, never one off the other jar',
  { tag: '@sideways' },
  async ({ page }) => {
    // Brandon, Dec 13: "you have to tap the correct spot, but a decently oversized hit box".
    const errors = watchErrors(page);
    const body = page.locator('body');
    await inside(page, '/?named&new&test&strawberries');
    await expect(body).toHaveAttribute('data-beds', '------,rr');
    const cdp = await page.context().newCDPSession(page);
    const reach = greenhouse.tap.grabPx;
    // The back jar's last berry (a pocket's), tapped well out to its side: picked, the back jar's.
    const [x, y] = await room(page, 'berry', bed, 0, 2);
    await tap(cdp, page, [x - reach * 0.55, y + reach * 0.2]);
    await expect(body).toHaveAttribute('data-treats', 'strawberry:1');
    expect((await cropAt(page, 0))?.picked).toBe(1);
    expect((await cropAt(page, 1))?.picked).toBe(0);
    // The front jar picked bare: a tap on its body, just under its lip, picks nothing, though one of
    // the back jar's berries hangs within reach of it.
    for (let i = 0; i < 3; i++) {
      await tap(cdp, page, await room(page, 'berry', bed, 1, 0));
      await expect(body).toHaveAttribute('data-treats', `strawberry:${String(2 + i)}`);
    }
    const onFront = await room(page, 'jar', bed, 1);
    const near = await Promise.all([0, 1].map((i) => room(page, 'berry', bed, 0, i)));
    expect(
      Math.min(...near.map(([bx, by]) => Math.hypot(bx - onFront[0], by - onFront[1]))),
    ).toBeLessThan(reach);
    await tap(cdp, page, onFront);
    await page.waitForTimeout(200);
    await expect(body).toHaveAttribute('data-treats', 'strawberry:4');
    expect((await cropAt(page, 0))?.picked).toBe(1);
    expect(errors).toEqual([]);
  },
);

test(
  'a bush picked bare fruits again on one watering: flowers, then ripe berries, no replanting',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'beds');
    await inside(page, '/?named&new&test&quickgrow&strawberries');
    const cdp = await page.context().newCDPSession(page);
    for (let picked = 1; picked <= 3; picked++) {
      await tap(cdp, page, await room(page, 'berry', bed, 0, 0));
      await expect(body).toHaveAttribute('data-treats', `strawberry:${String(picked)}`);
    }
    await expect(body).toHaveAttribute('data-beds', '------,Lr');
    await water(cdp, page, 0, bed);
    await expectSeen(page, 'beds', '------,lr');
    await expectSeen(page, 'beds', '------,fr');
    await expect(body).toHaveAttribute('data-beds', '------,rr', { timeout: 20_000 });
    await room(page, 'berry', bed, 0, 2);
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
