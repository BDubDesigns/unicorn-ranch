import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { wild } from '../src/data/wild';
import { call, feed, goFence, onScreen, said, watchErrors } from './fence';
import { expectSeen, tagSeen, watchTag } from './seen';

// The greenhouse (queue 34): in through its glass door from the orchard, a seed dragged from the
// basket to a spot, the can dragged over it (it tips and pours), the crop growing through its
// stages (?quickgrow), the 🥕 bubble over its roof, a ready carrot tugged up into her basket, and
// Sunnysnap at the fence for carrots. Each step is its own short test, run upright and (tagged
// @sideways) on a phone on its side. Fingers are CDP touches at a finger's pace (AGENTS.md).

// Its longest tests (a walk to the fence, an introduction, a crop's whole growing) take about
// 20 s drawn in software: room for twice a slow CI runner's time.
test.describe.configure({ timeout: 90_000 });

/** How many carrots befriend Sunnysnap. */
const befriend = wild.arrivals.find((a) => a.look === 'sunnysnap')?.befriend ?? 0;

/** Where a greenhouse thing is on the screen (the ?test hook: seeds, can, spot, leaves, sow, pour). */
async function room(page: Page, what: string, bed = 0, spot = 0): Promise<[number, number]> {
  const at = await page.evaluate(
    ([w, b, s]) =>
      (
        window as unknown as {
          greenhouseOnScreen: (w: string, b: number, s: number) => [number, number] | null;
        }
      ).greenhouseOnScreen(w, b, s),
    [what, bed, spot] as const,
  );
  if (!at) throw new Error(`No ${what} on the screen`);
  return at;
}

/** A finger: down at `from`, moving toward `to` a step every 30 ms, and (unless `hold`) up. */
async function touch(
  cdp: CDPSession,
  page: Page,
  from: [number, number],
  to: [number, number],
  { moves = 12, hold = false }: { moves?: number; hold?: boolean } = {},
): Promise<void> {
  const point = (t: number): { x: number; y: number } => ({
    x: from[0] + (to[0] - from[0]) * t,
    y: from[1] + (to[1] - from[1]) * t,
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
  for (let i = 1; i <= moves; i++) {
    await page.waitForTimeout(30);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [point(i / moves)],
    });
  }
  if (!hold) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** Lifts a finger held down by `touch(..., { hold: true })`. */
async function lift(cdp: CDPSession): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** Straight into the greenhouse (the ?test hook), once the page is ready. */
async function inside(page: Page, at: string): Promise<void> {
  const body = page.locator('body');
  await page.goto(at);
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'atGreenhouse');
  await expect(body).toHaveAttribute('data-room', 'greenhouse', { timeout: 20_000 });
}

/**
 * The can picked up off the bench and held pouring over a spot till its crop's watered (its first
 * drop waters it all the way: its letter in `data-beds` goes lower case, no longer thirsty).
 */
async function water(cdp: CDPSession, page: Page, spot: number): Promise<void> {
  const body = page.locator('body');
  await touch(cdp, page, await room(page, 'can'), await room(page, 'pour', 0, spot), {
    hold: true,
  });
  await expect(body).toHaveAttribute('data-pouring', '');
  await expect
    .poll(async () => {
      const letter = (await body.getAttribute('data-beds'))?.[spot] ?? '';
      return letter !== '' && letter === letter.toLowerCase();
    })
    .toBe(true);
  // The spot it's watering glows full while the can pours on it.
  await expect.poll(async () => (await body.getAttribute('data-spot-glow'))?.[spot]).toBe('O');
  await lift(cdp);
  await expect(body).not.toHaveAttribute('data-holding');
}

test(
  'she walks to the greenhouse in the orchard, its door swings, she goes in and back out',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'greenhouse-door');
    await page.goto('/?named&new&test');
    await expect(body).toHaveAttribute('data-view', 'ready');
    // Into the orchard (at the tree), then the map, and a tap on the greenhouse.
    await call(page, 'atTree');
    await expect(body).toHaveAttribute('data-tree-ready', '');
    await page.getByRole('button', { name: 'Done' }).click({ force: true });
    await expect(body).toHaveAttribute('data-camera', 'follow');
    await page.getByRole('button', { name: 'Map' }).click();
    await expect(body).toHaveAttribute('data-map-ready', '');
    const spot = await body.getAttribute('data-map-greenhouse');
    if (!spot) throw new Error('The greenhouse is not on the map');
    const [x, y] = spot.split(',').map(Number);
    await page.mouse.click(x ?? 0, y ?? 0);
    await expect(body).toHaveAttribute('data-goal', 'greenhouse');
    await expect(body).toHaveAttribute('data-room', 'greenhouse', { timeout: 30_000 });
    await expect(body).toHaveAttribute('data-greenhouse', 'room');
    await expectSeen(page, 'greenhouse-door', 'opening');
    // The 🚪 takes her back out, the door shutting behind her, in the orchard.
    await page.getByRole('button', { name: 'Go out' }).click();
    await expect(body).not.toHaveAttribute('data-greenhouse', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-camera', 'follow');
    await expect(body).toHaveAttribute('data-area', 'orchard');
    await expectSeen(page, 'greenhouse-door', 'shutting');
    expect(errors).toEqual([]);
  },
);

test(
  'the seed basket glows; a seed dragged from it to a glowing spot is planted there, thirsty',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'holding');
    await inside(page, '/?named&new&test');
    await expect(body).toHaveAttribute('data-beds', '------');
    // What to touch: the seed basket (every spot's empty), nothing glowing in the bed yet.
    await expect(body).toHaveAttribute('data-cues', 'seeds');
    await expect(body).toHaveAttribute('data-spot-glow', '------');
    const cdp = await page.context().newCDPSession(page);
    await touch(cdp, page, await room(page, 'seeds'), await room(page, 'sow', 0, 4), {
      hold: true,
    });
    await expect(body).toHaveAttribute('data-holding', 'seed');
    // Carrying it: every empty spot glows, the one it'll go in full; the basket's done its job.
    await expect(body).toHaveAttribute('data-spot-glow', 'ooooOo');
    await expect(body).toHaveAttribute('data-cues', '');
    await lift(cdp);
    // Planted where she let go (the front row's middle), thirsty (a capital: its drop over it).
    await expect(body).toHaveAttribute('data-beds', '----S-');
    // Now the can glows too, and the thirsty spot.
    await expect(body).toHaveAttribute('data-cues', 'seeds can');
    await expect(body).toHaveAttribute('data-spot-glow', '----o-');
    // Let go off the beds, a seed goes nowhere.
    await touch(cdp, page, await room(page, 'seeds'), await room(page, 'can'));
    await expect(body).not.toHaveAttribute('data-holding');
    await expect(body).toHaveAttribute('data-beds', '----S-');
    expect(errors).toEqual([]);
  },
);

test(
  'the can dragged over a planted spot tips and pours, and the seed drinks',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'holding');
    await inside(page, '/?named&new&test');
    await call(page, 'plantAt', 0, 1);
    await expect(body).toHaveAttribute('data-beds', '-S----');
    await expect(body).toHaveAttribute('data-cues', 'seeds can');
    const cdp = await page.context().newCDPSession(page);
    await water(cdp, page, 1);
    await expectSeen(page, 'holding', 'can');
    // Its first drop watered it all the way: no longer thirsty, the can's cue gone.
    await expect(body).toHaveAttribute('data-beds', '-s----');
    await expect(body).toHaveAttribute('data-cues', 'seeds');
    await expect(body).toHaveAttribute('data-spot-glow', '------');
    expect(errors).toEqual([]);
  },
);

test(
  'watered, a crop grows a stage at a time, thirsty again partway, till it’s ready',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'beds');
    await watchTag(page, 'spot-timer');
    // Crops grow in a few seconds (?quickgrow); time passes only while she plays.
    await inside(page, '/?named&new&test&quickgrow');
    await call(page, 'plantAt', 0, 0);
    const cdp = await page.context().newCDPSession(page);
    await water(cdp, page, 0);
    await expectSeen(page, 'beds', 'p-----');
    // Watered, its ring counts down (tenths left); thirsty, it's gone and the drop shows.
    await expectSeen(page, 'spot-timer', '9-----');
    await expectSeen(page, 'spot-timer', '0-----');
    // A watering lasts half its growing: thirsty again with its leaves out, it waits.
    await expect(body).toHaveAttribute('data-beds', 'L-----', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-spot-timer', '------');
    await water(cdp, page, 0);
    await expect(body).toHaveAttribute('data-beds', 'r-----', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-ready', '1');
    // Its stages came in order: thirsty again the moment its leaves came (its watering lasts
    // exactly to them), then watered, then ready.
    const seen = (await tagSeen(page, 'beds')).map((b) => b?.[0]);
    const order = ['S', 's', 'p', 'L', 'l', 'r'].map((s) => seen.indexOf(s));
    expect(order.every((at, i) => at >= 0 && (i === 0 || at > (order[i - 1] ?? 0)))).toBe(true);
    expect(errors).toEqual([]);
  },
);

test(
  'with carrots ready, a 🥕 bubble floats over the greenhouse roof on the map',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await page.goto('/?named&new&test&carrots');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await expect(body).toHaveAttribute('data-ready', '6');
    await call(page, 'atTree');
    await expect(body).toHaveAttribute('data-tree-ready', '');
    await page.getByRole('button', { name: 'Done' }).click({ force: true });
    await page.getByRole('button', { name: 'Map' }).click();
    await expect(body).toHaveAttribute('data-map-ready', '');
    await expect(body).toHaveAttribute('data-roof-bubble', '');
    // None ready: no bubble.
    await page.goto('/?named&new&test');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'atTree');
    await page.getByRole('button', { name: 'Done' }).click({ force: true });
    await page.getByRole('button', { name: 'Map' }).click();
    await expect(body).toHaveAttribute('data-map-ready', '');
    await expect(body).not.toHaveAttribute('data-roof-bubble');
    expect(errors).toEqual([]);
  },
);

test(
  'a ready carrot tugged up by its leaves pops out into her basket; let go too soon, it stays',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'holding');
    await inside(page, '/?named&new&test&carrots');
    await expect(body).toHaveAttribute('data-beds', 'rrrrrr');
    // Every ready carrot glows and hops: tug me.
    await expect(body).toHaveAttribute('data-cues', 'tug');
    await expect(body).toHaveAttribute('data-spot-glow', 'OOOOOO');
    const cdp = await page.context().newCDPSession(page);
    const viewport = page.viewportSize() ?? { width: 360, height: 640 };
    const short = Math.min(viewport.width, viewport.height);
    // A little tug and let go: it's still there.
    const [x, y] = await room(page, 'leaves', 0, 2);
    await touch(cdp, page, [x, y], [x, y - short * 0.04], { moves: 4 });
    await expectSeen(page, 'holding', 'tug');
    await expect(body).not.toHaveAttribute('data-holding');
    await expect(body).toHaveAttribute('data-beds', 'rrrrrr');
    // Pulled all the way up: out it pops, into her basket.
    await touch(cdp, page, [x, y], [x, y - short * 0.3], { moves: 14 });
    await expect(body).toHaveAttribute('data-beds', 'rr-rrr');
    await expect(body).toHaveAttribute('data-treats', 'carrot:1');
    expect(errors).toEqual([]);
  },
);

test(
  'her first carrot brings Sunnysnap to the fence, introduced by name, wanting carrots',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'intro');
    await inside(page, '/?named&new&test&carrots');
    const cdp = await page.context().newCDPSession(page);
    const viewport = page.viewportSize() ?? { width: 360, height: 640 };
    const short = Math.min(viewport.width, viewport.height);
    const [x, y] = await room(page, 'leaves', 0, 0);
    await touch(cdp, page, [x, y], [x, y - short * 0.3], { moves: 14 });
    await expect(body).toHaveAttribute('data-treats', 'carrot:1');
    // Out of the greenhouse and home to the ranch: she comes, introduced.
    await page.getByRole('button', { name: 'Go out' }).click();
    await expect(body).not.toHaveAttribute('data-greenhouse', { timeout: 20_000 });
    await call(page, 'goHome');
    await expectSeen(page, 'intro', 'sunnysnap');
    await expect(page.locator('#intro-name')).toHaveText('Sunnysnap');
    await expect.poll(() => said(page)).toContain('sunnysnap-arrives');
    await expect(body).not.toHaveAttribute('data-intro', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-wild', '0');
    await expect(body).toHaveAttribute('data-wild-thought', 'treat');
    expect(errors).toEqual([]);
  },
);

test(
  'a carrot brings Sunnysnap a step nearer; an apple gets a shake of her head',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'wiggle');
    await watchTag(page, 'decline');
    await page.goto('/?named&test&new&basket=carrot:1,red:1');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'callWild', 'sunnysnap');
    await goFence(page);
    await feed(page, 'red');
    await expectSeen(page, 'decline', '');
    await expect(body).toHaveAttribute('data-wild', '0');
    await feed(page, 'carrot');
    await expectSeen(page, 'wiggle', '');
    await expect(body).toHaveAttribute('data-wild', '1');
    await expect.poll(() => said(page)).toContain('treat-carrot');
    expect(errors).toEqual([]);
  },
);

test(
  'with her last carrot Sunnysnap hops the fence and joins her',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await page.goto(`/?named&test&new&basket=carrot:1`);
    await expect(body).toHaveAttribute('data-view', 'ready');
    // All but the last already eaten (the unit tests feed every one).
    await call(page, 'callWild', 'sunnysnap');
    await call(page, 'wildFed', befriend - 1);
    await goFence(page);
    await expect(body).toHaveAttribute('data-wild', String(befriend - 1));
    await feed(page, 'carrot');
    await expect(body).toHaveAttribute('data-tabs', '2', { timeout: 30_000 });
    await expect(body).not.toHaveAttribute('data-wild');
    await expect.poll(() => said(page)).toContain('sunnysnap-friend');
    expect(errors).toEqual([]);
  },
);

/** Sunnysnap's look on the ranch, for the screenshots: one of hers, out with her first. */
test('Sunnysnap one of hers, out on the ranch', async ({ page }) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test&friends=sunnysnap');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-tabs', '2');
  await expect(page.getByRole('button', { name: 'Sunnysnap' })).toBeVisible();
  expect(await onScreen(page, 'unicornOnScreen', 1)).toHaveLength(2);
  expect(errors).toEqual([]);
});
