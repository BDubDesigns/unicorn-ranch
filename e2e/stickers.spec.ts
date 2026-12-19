import { expect, test, type Page } from '@playwright/test';
import { unwrap } from './prize';
import { expectSeen, watchTag } from './seen';
import { stickers } from '../src/data/stickers';
import { wardrobe } from '../src/data/wardrobe';
import { save } from '../src/data/walk';
import { expectReady } from './ready';

/** Collects console errors and uncaught exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Every voice line said so far, by id. */
async function said(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (window as unknown as { said: () => { id: string }[] }).said().map((s) => s.id),
  );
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
  await page.goto('/?named&new&test');
  await expectReady(body);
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

test(
  '@wide stars become stickers: she fills a row (three) and its prize box opens, saved',
  { tag: '@sideways' },
  async ({ page }) => {
    // About 70 s on CI wide (1280 × 800 in software): twice that, so a slow runner can't trip it.
    test.setTimeout(150_000);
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
    // The row's full: the prize box comes with the first prize, a green apple seed, and it's hers;
    // its ribbon pulled loose (queue 42), it falls open and the seed rises.
    await expect(body).toHaveAttribute('data-book', 'prize');
    await expect(body).toHaveAttribute('data-prize', 'seed:green');
    await unwrap(page);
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
    // (Nothing left to place, the ✓ pulses, so it's never still: a tap lands anyway.)
    await page.getByRole('button', { name: 'Close the book' }).click({ force: true });
    await expect(body).not.toHaveAttribute('data-book');
    expect(errors).toEqual([]);
  },
);

test('the first two random rows each give a hair style or shirt, pictured, a different one, both in her closet', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  // The fixed rows are the seeds and crops (1, 2, 4, 5); every other row is a random hair style or
  // shirt (Brandon, Dec 18), picked by the game's seed: so this reads which from the box.
  const random: number[] = [];
  for (let row = 1; random.length < 2; row++) {
    if (!stickers.prizes.some((p) => p.row === row)) random.push(row);
  }
  const [first = 0, second = 0] = random;
  await openBook(page, stickers.perRow * second);
  const closet = (): Promise<{ hair: string[]; shirts: string[] }> =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            prizes: () => { closet: { hair: string[]; shirts: string[] } };
          }
        ).prizes().closet,
    );
  /** The rows up to this one's last sticker stuck by the test hook; the last dragged in. */
  const winRow = async (row: number): Promise<string> => {
    const before = stickers.perRow * (row - 1);
    // (The hook sticks what's left of the rows before: from where the last row left off.)
    const stuck = Number(await body.getAttribute('data-placed'));
    for (let i = stuck; i < before + stickers.perRow - 1; i++) await call(page, 'stickFirst');
    await expect(body).toHaveAttribute('data-placed', String(before + stickers.perRow - 1));
    await dragIn(page, 1 - 0.5 / stickers.perRow);
    await expect(body).toHaveAttribute('data-book', 'prize');
    const prize = (await body.getAttribute('data-prize')) ?? '';
    expect(prize).toMatch(/^(hair|shirt):[a-z0-9-]+$/);
    await unwrap(page);
    const [kind = '', name = ''] = prize.split(':');
    // Pictured (not a stand-in emoji), and hers.
    await expect(page.locator(`#book .prize .picture.${kind}`)).toBeVisible();
    const worn = await closet();
    expect(kind === 'hair' ? worn.hair : worn.shirts).toContain(name);
    await page.getByRole('button', { name: 'Yours!' }).click();
    return prize;
  };
  const one = await winRow(first);
  const two = await winRow(second);
  // Never the same twice: the second is one she hasn't got.
  expect(two).not.toBe(one);
  const worn = await closet();
  expect(worn.hair.length + worn.shirts.length).toBe(
    wardrobe.starters.hair.length + wardrobe.starters.shirts.length + 2,
  );
  expect(errors).toEqual([]);
});

/** Each sticker in the book as saved: its id and where in its row (shares across and down). */
async function savedStickers(page: Page): Promise<{ sticker: string; at: [number, number] }[]> {
  return page.evaluate((key) => {
    const written = JSON.parse(localStorage.getItem(key) ?? '{}') as {
      state?: { stickers?: { sticker: string; at: [number, number] }[] };
    };
    return written.state?.stickers ?? [];
  }, save.key);
}

test("she picks a sticker in her row up again and puts it at the row's other end, saved there", async ({
  page,
}) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await openBook(page, 1);
  const id = await dragIn(page, 0.1);
  await expect(body).toHaveAttribute('data-placed', '1');
  await expect(body).toHaveAttribute('data-book', 'look');
  await expect.poll(async () => (await savedStickers(page))[0]?.at[0]).toBeLessThan(0.3);
  // Her finger on it: it peels up off the page and follows her finger.
  const placed = page.locator('#book .row.now [data-index="0"]');
  await expect(placed).toHaveAttribute('data-sticker', id);
  // (Done squishing: it's still where it'll be picked up from.)
  await expect.poll(() => placed.evaluate((el) => el.getAnimations().length)).toBe(0);
  const from = await placed.boundingBox();
  const row = await page.locator('#book .row.now').boundingBox();
  if (!from || !row) throw new Error('No sticker in the row');
  const above = await page.evaluate(
    (px) =>
      ((document.querySelector('#book .probe')?.getBoundingClientRect().width ?? 100) / 100) * px,
    stickers.look.aboveFingerPx,
  );
  const [fx, fy] = [from.x + from.width / 2, from.y + from.height / 2];
  await page.mouse.move(fx, fy);
  await page.mouse.down();
  await expect(body).toHaveAttribute('data-book', 'move');
  await expect(page.locator('#book .sticker.held')).toBeVisible();
  const tx = row.x + row.width * 0.9;
  const ty = row.y + row.height / 2 + above;
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(fx + ((tx - fx) * i) / 10, fy + ((ty - fy) * i) / 10);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
  // Squished down at the other end: still one sticker, one row, nothing given.
  await expect(body).toHaveAttribute('data-book', 'look');
  await expect(body).toHaveAttribute('data-placed', '1');
  await expect(body).toHaveAttribute('data-rows', '1');
  await expect(body).not.toHaveAttribute('data-prize');
  await expect(page.locator('#book .row.now [data-index="0"]')).toHaveClass(/squish/);
  const saved = await savedStickers(page);
  expect(saved).toHaveLength(1);
  expect(saved[0]?.sticker).toBe(id);
  expect(saved[0]?.at[0]).toBeGreaterThan(0.7);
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

test('after a lesson, she taps her gold star, it swoops into the book, its sticker goes in, and the owl asks about another', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await watchTag(page, 'lesson');
  await page.goto('/?named&new&test&quick');
  await expectReady(body);
  // Her first tap (it starts the sound), then into class and on to the lesson's gold star.
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  await call(page, 'atSchool');
  await expectSeen(page, 'lesson', 'hello', { timeout: slowMs });
  await call(page, 'toStar');
  await expect(body).toHaveAttribute('data-lesson', 'star');
  await expect(page.locator('#star')).toBeVisible();
  // Once it's popped in it waits for her, pulsing; the corner door's stepped aside.
  await expect(body).toHaveAttribute('data-star', 'ready', { timeout: slowMs });
  await expect(page.locator('#star')).toHaveClass(/waiting/);
  await expect(page.getByRole('button', { name: 'Go out' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Sticker book' })).toBeVisible();
  // A tap anywhere on the screen collects it: it swoops off into the 📖, and the book opens.
  await page.mouse.click(40, 300);
  await expect(body).not.toHaveAttribute('data-star');
  await expect(body).toHaveAttribute('data-lesson', /swoop|book/);
  await expect(body).toHaveAttribute('data-lesson', 'book', { timeout: slowMs });
  await expect(body).toHaveAttribute('data-book', 'pick');
  await expect(page.locator('#star')).toBeHidden();
  await expect(page.locator('#book [data-pick]')).toHaveCount(stickers.choices);
  // No question about another lesson while the book's open.
  expect((await said(page)).filter((id) => /^owl-(another|one-more)/.test(id))).toEqual([]);
  // Its sticker into her row, then the book shut.
  await dragIn(page, 0.5);
  await expect(body).toHaveAttribute('data-placed', '1');
  await expect(body).toHaveAttribute('data-book', 'look');
  // (Nothing left to place, the ✓ pulses, so it's never still: a tap lands anyway.)
  await page.getByRole('button', { name: 'Close the book' }).click({ force: true });
  await expect(body).not.toHaveAttribute('data-book');
  // Now the owl asks, and the two big buttons are up: 🔁 another lesson, starting there and then.
  await expect(body).toHaveAttribute('data-lesson', 'done');
  await expect(page.getByRole('button', { name: 'Another lesson' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Out the door' })).toBeVisible();
  await expect
    .poll(() => said(page))
    .toContainEqual(expect.stringMatching(/^owl-(another|one-more)/));
  await page.getByRole('button', { name: 'Another lesson' }).click();
  // Words' turn after sums (they take turns): its first card, there and then.
  await expect(body).toHaveAttribute('data-subject', 'words');
  await expect(body).toHaveAttribute('data-lesson', /show|ask/);
  await expect(body).toHaveAttribute('data-question', '0');
  await expect(page.getByRole('button', { name: 'Go out' })).toBeVisible();
  expect(errors).toEqual([]);
});
