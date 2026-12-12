import { expect, test } from '@playwright/test';
import { wild } from '../src/data/wild';
import { call, feed, goFence, onScreen, said, watchErrors } from './fence';
import { expectSeen, watchTag } from './seen';

// Honeydrop (queue 33): the first golden apple Lara picks brings her to the fence; three goldens
// befriend her and she hops in (the same code as Midnight's and Cotton Candy's: only the data
// differs). Each test is short (the arrival, a step, or the last apple), upright and sideways; the
// unit tests feed all three.

/** How many golden apples befriend her. */
const befriend = wild.arrivals.find((a) => a.look === 'honeydrop')?.befriend ?? 0;

test(
  'the first golden apple picked brings Honeydrop, introduced by name',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'intro');
    // Midnight hers already, and a golden tree grown (the sticker book's seed), its apples ripe.
    await page.goto('/?named&test&new&friends=midnight&tree=golden');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await expect(body).toHaveAttribute('data-tabs', '2');
    await expect(body).not.toHaveAttribute('data-wild');
    await call(page, 'atPlot', 0);
    await expect(body).toHaveAttribute('data-tree-ready', '');
    await expect(body).toHaveAttribute('data-picking-colour', 'golden');
    const [x, y] = await onScreen(page, 'appleAt', 0);
    await page.mouse.click(x, y);
    await expect(body).toHaveAttribute('data-basket', '1');
    // She comes the next time Lara's on the ranch, introduced: her name on the card, and Dad's.
    await page.getByRole('button', { name: 'Done' }).click();
    await call(page, 'goHome');
    await expectSeen(page, 'intro', 'honeydrop');
    await expect(page.locator('#intro-name')).toHaveText('Honeydrop');
    await expect.poll(() => said(page)).toContain('honeydrop-arrives');
    // Then she waits at the fence, none eaten, thinking of the apple she loves.
    await expect(body).not.toHaveAttribute('data-intro', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-wild', '0');
    await expect(body).toHaveAttribute('data-wild-thought', 'apple');
    expect(errors).toEqual([]);
  },
);

test(
  'at the fence a red gets a shake of her head; a golden brings her a step nearer befriended',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'decline');
    await watchTag(page, 'wiggle');
    await page.goto('/?named&test&new&basket=red:1,golden:1');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'callWild', 'honeydrop');
    await goFence(page);
    await feed(page, 'red');
    await expectSeen(page, 'decline', '');
    await expect(body).toHaveAttribute('data-held', 'red');
    await expect(body).toHaveAttribute('data-wild', '0');
    // A golden from the basket instead: eaten, with a happy wiggle.
    await feed(page, 'golden');
    await expectSeen(page, 'wiggle', '');
    await expect(body).toHaveAttribute('data-wild', '1');
    expect(errors).toEqual([]);
  },
);

test(
  'with the last golden she hops over and joins, with a tab of her own',
  { tag: '@sideways' },
  async ({ page }) => {
    // Feeding at the fence, the hop and Dad's line play out in game time (as Cotton Candy's).
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'hop');
    await page.goto('/?named&test&new&basket=golden:1');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'callWild', 'honeydrop');
    await call(page, 'wildFed', befriend - 1);
    await expect(body).toHaveAttribute('data-wild', String(befriend - 1));
    await goFence(page);
    await feed(page, 'golden');
    // She hops the fence and joins, with a tab of her own (and Dad says so).
    await expectSeen(page, 'hop', '', { timeout: 20_000 });
    await expect(body).toHaveAttribute('data-unicorns', '2', { timeout: 20_000 });
    await expect(body).not.toHaveAttribute('data-wild');
    await expect.poll(() => said(page)).toContain('honeydrop-friend');
    await expect(page.getByRole('button', { name: 'Honeydrop' })).toBeVisible();
    expect(errors).toEqual([]);
  },
);
