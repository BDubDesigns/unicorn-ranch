import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { expectSeen, tagSeen, watchTag } from './seen';

/**
 * The barn (queue 10): who's out on the ranch. ?guests=N gives her stand-in unicorns resting in
 * the stalls (with her two out), and ?arrive one more arriving now, as a new friend does.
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

/** Where one of her unicorns (by who it is) is on the screen inside the stable (CSS px). */
async function inside(page: Page, look: string): Promise<[number, number]> {
  const at = await page.evaluate(
    (who) =>
      (
        window as unknown as { unicornInside: (look: string) => [number, number] | null }
      ).unicornInside(who),
    look,
  );
  if (!at) throw new Error(`${look} isn't in the stable`);
  return at;
}

/** Straight into the stable (a test hook), looking round the room. */
async function intoStable(page: Page): Promise<void> {
  const body = page.locator('body');
  await page.evaluate(() => {
    (window as unknown as { atStable: () => void }).atStable();
  });
  await expect(body).toHaveAttribute('data-room', 'stable');
}

test(
  'a resting one steps forward, goes outside (☀️) and swaps with the one she picks',
  {
    tag: '@sideways',
  },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'said');
    await page.goto('/?named&test&guests=1');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await expect(body).toHaveAttribute('data-unicorns', '2');
    await expect(body).toHaveAttribute('data-barn', 'guest1');
    await intoStable(page);
    // A tap on it in its stall: it steps forward, with the mirror and the sun.
    const [x, y] = await inside(page, 'guest1');
    await page.mouse.click(x, y);
    await expect(body).toHaveAttribute('data-forward', 'guest1');
    await expect(page.getByRole('button', { name: 'To the mirror' })).toBeVisible();
    // ☀️: the card asks which of the two out comes in for a rest.
    await page.getByRole('button', { name: 'Go outside' }).click();
    await expect(body).toHaveAttribute('data-resting', 'guest1');
    // Dad asks out loud as it comes up (her taps have turned the sound on already).
    await expectSeen(page, 'said', 'rest-ask');
    const card = page.locator('#rest');
    await expect(card.locator('[data-rest]')).toHaveCount(2);
    await expect(card.locator('[data-rest="first"]')).toBeVisible();
    await expect(card.locator('[data-rest="midnight"]')).toBeVisible();
    await card.locator('[data-rest="midnight"]').click();
    await expect(body).not.toHaveAttribute('data-resting');
    // They swap: Midnight takes the stall, the stand-in's out (and its tab with her first's).
    await expect(body).toHaveAttribute('data-barn', 'midnight');
    await expect(page.locator('.tab')).toHaveCount(2);
    await expect(page.locator('.tab').nth(1)).toHaveAttribute('aria-label', 'Clover');
    // The swap plays (one trots out, the other walks in), then it's over.
    await expect(body).not.toHaveAttribute('data-swap', { timeout: 15_000 });
    await expect(body).not.toHaveAttribute('data-forward');
    expect(errors).toEqual([]);
  },
);

test('the card from the barn has a ✗, and 🪞 takes the one stepped forward to the mirror', async ({
  page,
}) => {
  const body = page.locator('body');
  await page.goto('/?named&test&guests=2');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await intoStable(page);
  // The second stall peeks in at the edge, under the arrow: the arrow brings it to the middle.
  await page.getByRole('button', { name: 'On along the stalls' }).click();
  expect(await settled(page)).toBe(1);
  const [x, y] = await inside(page, 'guest2');
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-forward', 'guest2');
  await page.getByRole('button', { name: 'Go outside' }).click();
  await expect(body).toHaveAttribute('data-resting', 'guest2');
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(body).not.toHaveAttribute('data-resting');
  await expect(body).toHaveAttribute('data-barn', 'guest1,guest2');
  await page.getByRole('button', { name: 'To the mirror' }).click();
  await expect(body).toHaveAttribute('data-at-mirror', 'guest2');
  await expect(body).toHaveAttribute('data-room', 'mirror');
  await expect(page.locator('#mirror-tools .wear')).toHaveCount(1);
});

test(
  'a new friend with two out: she picks who rests, and it walks into the barn',
  {
    tag: '@sideways',
  },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'doors');
    await watchTag(page, 'said');
    await page.goto('/?named&test&arrive');
    await expect(body).toHaveAttribute('data-view', 'ready');
    // Nobody leaves without her choosing: the card's up, with no ✗.
    await expect(body).toHaveAttribute('data-resting', 'guest1');
    await expect(page.getByRole('button', { name: 'Not now' })).toBeHidden();
    await expect(body).toHaveAttribute('data-unicorns', '3');
    // Up before she's touched anything, the sound's still off (a phone's rule), so it can't ask
    // yet: her first tap turns the sound on and Dad asks, and the card stays up (Brandon, Dec 10:
    // "It should also actually ask out loud which unicorn should go to the barn").
    expect(await tagSeen(page, 'said')).not.toContain('rest-ask');
    const first = page.locator('#rest [data-rest="first"]');
    await first.click();
    await expectSeen(page, 'said', 'rest-ask');
    await expect(body).toHaveAttribute('data-resting', 'guest1');
    // Now a tap chooses.
    await first.click();
    await expect(body).not.toHaveAttribute('data-resting');
    // She's chosen: its tab's gone at once, as it walks off.
    await expect(body).toHaveAttribute('data-tabs', '2');
    // It walks to the barn's doors, they swing open, it goes in to the first stall, and they
    // swing shut behind it (recorded as they go: each swing is over in well under a second).
    await expect(body).toHaveAttribute('data-barn', 'first', { timeout: 40_000 });
    await expect(body).toHaveAttribute('data-unicorns', '2');
    await expectSeen(page, 'doors', 'shutting', { timeout: 10_000 });
    await expect(body).not.toHaveAttribute('data-doors', { timeout: 10_000 });
    const doors = (await tagSeen(page, 'doors')).filter((d) => d !== null);
    expect(doors).toEqual(['opening', 'open', 'shutting']);
    expect(errors).toEqual([]);
  },
);

/** What the barn's view says about the stall row (the rowView hook). */
interface Row {
  pan: number;
  to: number;
  middle: number | null;
}
async function rowView(page: Page): Promise<Row> {
  const row = await page.evaluate(() =>
    (window as unknown as { rowView: () => Row | null }).rowView(),
  );
  if (!row) throw new Error('Not looking round the barn');
  return row;
}

/** Waits for the stall row to settle, and says which stall is whole in the middle of the view. */
async function settled(page: Page): Promise<number | null> {
  await expect
    .poll(
      async () => {
        const row = await rowView(page);
        return Math.abs(row.pan - row.to) < 1e-6;
      },
      { timeout: 10_000, intervals: [100], message: 'the stall row settles' },
    )
    .toBe(true);
  return (await rowView(page)).middle;
}

/** A finger's swipe across the screen, a move every 30 ms (a finger's pace). */
async function swipe(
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

test('swiping the stall row: from the mirror end to the sixth stall, a whole stall in the middle each time', async ({
  page,
}) => {
  // Each slide settles over about a second of game time, slower than the clock on CI's software
  // 3D: a few slides and their checks need more than the default 30 s there.
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&test&guests=6');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await intoStable(page);
  // More stalls than fit: an arrow on along the row, none back (it's at the mirror end).
  await expect(body).toHaveAttribute('data-row-arrows', 'left');
  const cdp = await page.context().newCDPSession(page);
  // The first swipe starts on a unicorn in its stall: a swipe is never a tap on it.
  const [x, y] = await inside(page, 'guest1');
  const middles: (number | null)[] = [];
  let from: [number, number] = [x, y];
  for (let i = 0; i < 12; i++) {
    if ((await body.getAttribute('data-row-arrows'))?.includes('left') !== true) break;
    await swipe(cdp, page, from, [from[0] + 220, from[1]]);
    middles.push(await settled(page));
    // The next starts on the arrow (it invites a swipe): the row follows the finger all the same.
    const arrow =
      i === 0
        ? await page.getByRole('button', { name: 'On along the stalls' }).boundingBox()
        : null;
    from = arrow ? [arrow.x + arrow.width / 2, arrow.y + arrow.height / 2] : [100, y];
  }
  expect(await body.getAttribute('data-forward')).toBeNull();
  // Each swipe settled with a whole stall in the middle, on along the row, to the last.
  expect(middles.every((m) => m !== null)).toBe(true);
  for (let i = 1; i < middles.length; i++) {
    expect(middles[i] ?? -1).toBeGreaterThan(middles[i - 1] ?? -1);
  }
  expect(middles.at(-1)).toBe(5);
  // At the end: no arrow on, only back; and a swipe on past it stays at the last stall.
  await expect(body).toHaveAttribute('data-row-arrows', 'right');
  await swipe(cdp, page, [100, y], [300, y]);
  expect(await settled(page)).toBe(5);
  expect(errors).toEqual([]);
});

test("the stall row's arrows move it a stall at a time, and hide at the ends", async ({ page }) => {
  // Each slide settles over about a second of game time, slower than the clock on CI's software
  // 3D: a few slides and their checks need more than the default 30 s there.
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&test&guests=6');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await intoStable(page);
  const on = page.getByRole('button', { name: 'On along the stalls' });
  const back = page.getByRole('button', { name: 'Back along the stalls' });
  await expect(on).toBeVisible();
  await expect(back).toBeHidden();
  const middles: (number | null)[] = [];
  for (let i = 0; i < 12 && (await on.isVisible()); i++) {
    await on.click();
    middles.push(await settled(page));
  }
  // One stall at a time (from the first not whole on the screen), each whole in the middle, to
  // the sixth; then that arrow's gone.
  expect(middles).toEqual([1, 2, 3, 4, 5]);
  await expect(on).toBeHidden();
  await expect(back).toBeVisible();
  // A tap on a stall still steps its unicorn forward.
  const [x, y] = await inside(page, 'guest6');
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-forward', 'guest6');
  // Back a stall.
  await back.click();
  expect(await settled(page)).toBe(4);
  await expect(on).toBeVisible();
  expect(errors).toEqual([]);
});
