import { expect, test } from '@playwright/test';
import { wild } from '../src/data/wild';
import { call, feed, goFence, onScreen, said, watchErrors } from './fence';
import { expectSeen, watchTag } from './seen';

// Cotton Candy (queue 27): the first green apple Lara picks brings her to the fence; three greens
// befriend her, as three reds do Midnight (the same code: only the data differs). Each test is
// short (a step, or the last apple), as Midnight's are; the unit tests feed all three.

/** How many green apples befriend her. */
const befriend = wild.arrivals.find((a) => a.look === 'cottonCandy')?.befriend ?? 0;

test('the first green apple picked brings Cotton Candy, introduced by name', async ({ page }) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await watchTag(page, 'intro');
  // Midnight hers already (as after M2), and a green tree grown, its apples ripe.
  await page.goto('/?named&test&new&friends=midnight&tree=green');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-tabs', '2');
  await expect(body).not.toHaveAttribute('data-wild');
  await call(page, 'atPlot', 0);
  await expect(body).toHaveAttribute('data-tree-ready', '');
  await expect(body).toHaveAttribute('data-picking-colour', 'green');
  const [x, y] = await onScreen(page, 'appleAt', 0);
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-basket', '1');
  // She comes the next time Lara's on the ranch, introduced: her name on the card, and Dad's.
  await page.getByRole('button', { name: 'Done' }).click();
  await call(page, 'goHome');
  await expectSeen(page, 'intro', 'cottonCandy');
  await expect(page.locator('#intro-name')).toHaveText('Cotton Candy');
  await expect.poll(() => said(page)).toContain('cotton-candy-arrives');
  expect(await said(page)).not.toContain('midnight-arrives');
  // Then she waits at the fence, none eaten, thinking of the apple she loves.
  await expect(body).not.toHaveAttribute('data-intro', { timeout: 20_000 });
  await expect(body).toHaveAttribute('data-wild', '0');
  await expect(body).toHaveAttribute('data-wild-thought', 'treat');
  await expect(body).toHaveAttribute('data-tabs', '2');
  expect(errors).toEqual([]);
});

test('at the fence a red gets a shake of her head, and stays in Lara’s hand', async ({ page }) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await watchTag(page, 'decline');
  await page.goto('/?named&test&new&basket=red:1,green:1');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'callWild', 'cottonCandy');
  await goFence(page);
  await feed(page, 'red');
  await expectSeen(page, 'decline', '');
  await expect(body).toHaveAttribute('data-held', 'red');
  await expect(page.locator('[data-apple="red"]')).toHaveAttribute('data-count', '1');
  await expect(body).toHaveAttribute('data-wild', '0');
  expect(errors).toEqual([]);
});

test('a green brings her a step nearer befriended, saved for her next visit', async ({ page }) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await watchTag(page, 'wiggle');
  await page.goto('/?named&test&new&basket=green:1');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'callWild', 'cottonCandy');
  await goFence(page);
  await feed(page, 'green');
  // Her favourite: eaten, with a happy wiggle, one nearer befriended.
  await expectSeen(page, 'wiggle', '');
  await expect(body).toHaveAttribute('data-wild', '1');
  await expect(body).toHaveAttribute('data-basket', '0');
  // Saved: after a reload she's still at the fence, one green nearer.
  await page.waitForTimeout(300);
  await page.goto('/?named&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-wild', '1');
  expect(errors).toEqual([]);
});

test('with the last green she hops over and joins, and the rest card asks who rests', async ({
  page,
}) => {
  // Feeding at the fence, the hop and Dad's line play out in game time: about 19 s on CI's
  // software 3D, and 30 s or more on a busy machine (main, too), at the default limit.
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await watchTag(page, 'hop');
  // Midnight hers already, so Cotton Candy makes three out.
  await page.goto('/?named&test&new&friends=midnight&basket=green:1');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'callWild', 'cottonCandy');
  await call(page, 'wildFed', befriend - 1);
  await expect(body).toHaveAttribute('data-wild', String(befriend - 1));
  await goFence(page);
  await feed(page, 'green');
  // She hops the fence and joins, with a tab of her own (and Dad says so).
  await expectSeen(page, 'hop', '', { timeout: 20_000 });
  await expect(body).toHaveAttribute('data-unicorns', '3', { timeout: 20_000 });
  await expect(body).not.toHaveAttribute('data-wild');
  await expect.poll(() => said(page)).toContain('cotton-candy-friend');
  // Three out: the card asks who goes to rest, her first and Midnight on it.
  await expect(body).toHaveAttribute('data-resting', 'cottonCandy', { timeout: 10_000 });
  const card = page.locator('#rest');
  await expect(card.locator('[data-rest]')).toHaveCount(2);
  await card.locator('[data-rest="midnight"]').click();
  // Midnight walks off to the barn for a rest (the barn's own tests follow her in): her tab goes,
  // and Cotton Candy's is there.
  await expect(body).not.toHaveAttribute('data-resting');
  await expect(body).toHaveAttribute('data-tabs', '2');
  await expect(page.getByRole('button', { name: 'Cotton Candy' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Midnight' })).toBeHidden();
  // (Saved as one of hers: the same code as Midnight's, whose test reloads; and a unit test.)
  expect(errors).toEqual([]);
});

test(
  'each tab’s level star sits on its frame, clear of its name and of the next tab',
  { tag: ['@wide', '@sideways'] },
  async ({ page }) => {
    // Brandon, Dec 10: the star covered the end of "Cotton Candy" and "Midnight".
    const errors = watchErrors(page);
    await page.goto('/?named&test&new&friends=cottonCandy');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await expect(body).toHaveAttribute('data-tabs', '2');
    const tabs = page.locator('#tabs .tab');
    type Box = { x: number; y: number; width: number; height: number };
    const boxOf = async (locator: ReturnType<typeof page.locator>): Promise<Box> => {
      const box = await locator.boundingBox();
      if (!box) throw new Error('Not on the screen');
      return box;
    };
    const overlap = (a: Box, b: Box): boolean =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    const all = await Promise.all([0, 1].map((i) => boxOf(tabs.nth(i))));
    for (const i of [0, 1]) {
      const star = await boxOf(tabs.nth(i).locator('.level'));
      const plate = await boxOf(tabs.nth(i).locator('.plate'));
      const tab = all[i];
      if (!tab) throw new Error('No tab');
      expect(overlap(star, plate), `tab ${String(i)}: star over its name`).toBe(false);
      // Its own: its middle on its tab.
      const middle = {
        x: star.x + star.width / 2,
        y: star.y + star.height / 2,
        width: 0,
        height: 0,
      };
      expect(overlap(middle, tab), `tab ${String(i)}: star off its tab`).toBe(true);
      const next = all[i + 1];
      if (next) expect(overlap(star, next), `tab ${String(i)}: star on the next tab`).toBe(false);
    }
    expect(errors).toEqual([]);
  },
);
