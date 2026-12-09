import { expect, test, type Page } from '@playwright/test';
import { stickers } from '../src/data/stickers';
import { save } from '../src/data/walk';

/** Collects console errors and uncaught exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Calls a ?test hook. */
async function call(page: Page, name: string, ...args: number[]): Promise<void> {
  await page.evaluate(
    ([n, a]) => {
      (window as unknown as Record<string, (...x: number[]) => void>)[n]?.(...a);
    },
    [name, args] as const,
  );
}

/** Game time runs slow when frames are slow (software 3D on CI): a long wait, never a retry. */
const slowMs = 30_000;

/**
 * Into class with this many gold stars to place (her first tap on the map button starts the sound
 * and arms the back guard), and the sticker book opened from its button.
 */
async function openBook(page: Page, stars: number): Promise<void> {
  const body = page.locator('body');
  await page.goto('/?new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  await call(page, 'giveStars', stars);
  await call(page, 'atSchool');
  await expect(body).toHaveAttribute('data-lesson', 'hello', { timeout: slowMs });
  await page.getByRole('button', { name: 'Sticker book' }).click();
  await expect(body).toHaveAttribute('data-book', stars > 0 ? 'pick' : 'look');
}

/**
 * Where one of the three is once it's floated up (it bobs gently for ever after, a few px: never
 * still, so no waiting for it to be).
 */
async function settled(
  page: Page,
  id: string,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const pick = page.locator(`[data-pick="${id}"]`);
  await expect(pick).toBeVisible();
  // (Done floating up: its pick-up animation's over.)
  await expect
    .poll(() =>
      pick.evaluate((el) =>
        el.getAnimations().some((a) => a instanceof CSSAnimation && a.animationName === 'pick-up'),
      ),
    )
    .toBe(false);
  const box = await pick.boundingBox();
  if (!box) throw new Error(`${id} isn't showing`);
  return box;
}

/**
 * Takes the first sticker offered and drags it, at a finger's pace (a move every 30 ms), into the
 * row she's filling, letting go at `share` of the way across it. Returns its id.
 */
async function dragIn(page: Page, share: number): Promise<string> {
  const body = page.locator('body');
  const id = ((await body.getAttribute('data-offer')) ?? '').split(',')[0] ?? '';
  const from = await settled(page, id);
  const row = await page.locator('#book .row.now').boundingBox();
  if (!row) throw new Error('No row to fill');
  const [fx, fy] = [from.x + from.width / 2, from.y + from.height / 2];
  await page.mouse.move(fx, fy);
  await page.mouse.down();
  await expect(body).toHaveAttribute('data-book', 'hold');
  // It's held a little above her fingertip: the finger goes that much below where it lands.
  const above = await page.evaluate(
    (px) =>
      ((document.querySelector('#book .probe')?.getBoundingClientRect().width ?? 100) / 100) * px,
    stickers.look.aboveFingerPx,
  );
  const tx = row.x + row.width * share;
  const ty = row.y + row.height / 2 + above;
  const moves = 10;
  for (let i = 1; i <= moves; i++) {
    const f = i / moves;
    await page.mouse.move(fx + (tx - fx) * f, fy + (ty - fy) * f);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
  return id;
}

test('@wide stars become stickers: she drags four into a row and its prize box opens, saved', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await openBook(page, stickers.perRow);
  await expect(body).toHaveAttribute('data-rows', '1');
  await expect(page.locator('#book [data-pick]')).toHaveCount(stickers.choices);
  const placed: string[] = [];
  for (let i = 0; i < stickers.perRow; i++) {
    // Never one already in the row.
    const offer = ((await body.getAttribute('data-offer')) ?? '').split(',');
    expect(offer).toHaveLength(stickers.choices);
    for (const id of offer) expect(placed).not.toContain(id);
    placed.push(await dragIn(page, (i + 0.5) / stickers.perRow));
    await expect(body).toHaveAttribute('data-placed', String(i + 1));
    await expect(page.locator(`#book .row [data-sticker="${placed[i] ?? ''}"]`)).toBeVisible();
  }
  // The row's full: the prize box opens with the first prize, a green apple seed, and it's hers.
  await expect(body).toHaveAttribute('data-book', 'prize');
  await expect(body).toHaveAttribute('data-prize', 'seed:green');
  await expect(page.locator('#book .prize .picture.seed')).toBeVisible();
  const prizes = await page.evaluate(() =>
    (window as unknown as { prizes: () => { seeds: Record<string, number> } }).prizes(),
  );
  expect(prizes.seeds).toEqual({ green: 1 });
  await page.getByRole('button', { name: 'Yours!' }).click();
  // Nothing left to place: she's looking at her book, a new row ready under the full one.
  await expect(body).toHaveAttribute('data-book', 'look');
  await expect(body).toHaveAttribute('data-rows', '2');
  // Saved, each sticker where she put it: across the row in the order she put them.
  const saved = await page.evaluate((key) => {
    const written = JSON.parse(localStorage.getItem(key) ?? '{}') as {
      state?: { stickers?: { sticker: string; at: [number, number] }[] };
    };
    return written.state?.stickers ?? [];
  }, save.key);
  expect(saved.map((s) => s.sticker)).toEqual(placed);
  const across = saved.map((s) => s.at[0]);
  expect([...across].sort((a, b) => a - b)).toEqual(across);
  await page.getByRole('button', { name: 'Close the book' }).click();
  await expect(body).not.toHaveAttribute('data-book');
  expect(errors).toEqual([]);
});

test('let go away from the row, a sticker floats back to be taken again', async ({ page }) => {
  const body = page.locator('body');
  await openBook(page, 1);
  const id = ((await body.getAttribute('data-offer')) ?? '').split(',')[0] ?? '';
  const pick = page.locator(`[data-pick="${id}"]`);
  const box = await settled(page, id);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(body).toHaveAttribute('data-book', 'hold');
  // The others float away once she's taken one.
  await expect(page.locator('#book [data-pick].gone')).toHaveCount(stickers.choices - 1);
  await page.mouse.move(10, 10, { steps: 5 });
  await page.mouse.up();
  await expect(body).toHaveAttribute('data-book', 'hold');
  await expect(body).not.toHaveAttribute('data-placed', '1');
  await expect(pick).toBeVisible();
  // And taken again, it sticks.
  await dragIn(page, 0.5);
  await expect(body).toHaveAttribute('data-placed', '1');
});

test("over the sticker book, the phone's back pauses the game, and ▶ plays on", async ({
  page,
}) => {
  const body = page.locator('body');
  await openBook(page, 1);
  await page.goBack();
  await expect(body).toHaveAttribute('data-paused', '');
  // The paused card is over the book.
  const onTop = await page.evaluate(() => {
    const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return hit?.closest('#paused') !== null;
  });
  expect(onTop).toBe(true);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(body).not.toHaveAttribute('data-paused');
  await expect(body).toHaveAttribute('data-book', 'pick');
});
