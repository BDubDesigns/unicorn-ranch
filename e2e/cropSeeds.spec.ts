import { expect, test, type Page } from '@playwright/test';
import { standPoint } from '../src/core/walk';
import { loadGameData } from '../src/data';
import { unwrap } from './prize';
import { expectReady } from './ready';

/**
 * Crop seeds are earned at school (queue 41; Brandon, Dec 14: "the carrots and strawberries where
 * supposed to be earned from the school"). A fresh game's greenhouse bench has no seed baskets and
 * the greenhouse never invites her; the sticker book's row 2 gives carrot seeds (their packet in
 * the prize box, Dad saying so), their basket goes on the bench and then the greenhouse invites
 * her; row 5 gives strawberry seeds, their basket beside it. Upright and sideways (@sideways).
 */
const data = loadGameData();
const { perRow, prizes } = data.stickers;
const { invites } = data.guides;
const body = (page: Page) => page.locator('body');
const cropRow = (crop: string): number => {
  const fixed = prizes.find((p) => p.prize.kind === 'crop' && p.prize.crop === crop);
  if (!fixed) throw new Error(`No row gives ${crop} seeds`);
  return fixed.row;
};
const carrotRow = cropRow('carrot');
const strawberryRow = cropRow('strawberry');
const carrotBed = data.greenhouse.beds.findIndex((b) => b.crop === 'carrot');
const strawberryBed = data.greenhouse.beds.findIndex((b) => b.crop === 'strawberry');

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
async function call(page: Page, hook: string, ...args: unknown[]): Promise<unknown> {
  return page.evaluate(
    ([name, a]) =>
      (window as unknown as Record<string, (...x: unknown[]) => unknown>)[name]?.(...a),
    [hook, args] as const,
  );
}

/** Dad's lines said so far, by id. */
async function said(page: Page): Promise<string[]> {
  return ((await call(page, 'said')) as { id: string }[]).map((l) => l.id);
}

/** Whether a bed's seed basket is on the bench, on the screen (inside the greenhouse). */
async function basketShown(page: Page, bed: number): Promise<boolean> {
  return (await call(page, 'greenhouseOnScreen', 'seeds', bed, 0, 0)) !== null;
}

/** A first game past the opening, every lesson taught and only the greenhouse not visited. */
async function open(page: Page): Promise<void> {
  await page.goto('/?named&new&test&guide=greenhouseVisit');
  await expectReady(body(page));
}

/** In class with stars for `rows` rows, the book open, and those rows filled to the last. */
async function fillRows(page: Page, rows: number): Promise<void> {
  await call(page, 'giveStars', rows * perRow);
  await call(page, 'atSchool');
  // Through the door and sat down (the book opens in class).
  await expect(body(page)).toHaveAttribute('data-lesson', 'hello', { timeout: 20_000 });
  await call(page, 'openBook');
  await expect(body(page)).toHaveAttribute('data-book', 'pick');
  for (let i = 0; i < rows * perRow; i++) await call(page, 'stickFirst');
  await expect(body(page)).toHaveAttribute('data-placed', String(rows * perRow));
}

/** The prize kept (its ✓), the book shut and out of class by the 🚪, back on the ranch. */
async function outOfClass(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Yours!' }).click();
  await expect(body(page)).not.toHaveAttribute('data-book', 'prize');
  await expect(body(page)).not.toHaveAttribute('data-book', 'prize');
  // (Nothing left to place, the ✓ pulses, so it's never still: a tap lands anyway.)
  await page.getByRole('button', { name: 'Close the book' }).click({ force: true });
  await expect(body(page)).not.toHaveAttribute('data-book');
  await page.getByRole('button', { name: 'Go out' }).click();
  await expect(body(page)).not.toHaveAttribute('data-lesson', /./, { timeout: 20_000 });
}

/** Out on the orchard's lawn by the greenhouse's door, waiting for an invite (or none). */
async function byTheGreenhouse(page: Page): Promise<void> {
  const [x, z] = standPoint('greenhouse', data);
  await call(page, 'putHero', x, z + 1.5);
}

test(
  "a fresh game's greenhouse: no seed baskets, no guide, and it never invites her",
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await open(page);
    await byTheGreenhouse(page);
    // Free, with it on the screen, well past an invite's wait: nothing.
    await page.waitForTimeout((invites.afterS + 2) * 1000);
    const state = (await call(page, 'invites')) as { sees: { spots: string[] } };
    expect(state.sees.spots).toContain('greenhouse');
    await expect(body(page)).not.toHaveAttribute('data-invite', /./);
    // Walked in anyway, it's just the room: empty beds, no baskets, no Dad line.
    await call(page, 'atGreenhouse');
    await expect(body(page)).toHaveAttribute('data-room', 'greenhouse', { timeout: 20_000 });
    await expect(body(page)).toHaveAttribute('data-beds', '------,--');
    await page.waitForTimeout(2000);
    expect(await basketShown(page, carrotBed)).toBe(false);
    expect(await basketShown(page, strawberryBed)).toBe(false);
    await expect(body(page)).not.toHaveAttribute('data-cues', /seeds/);
    await expect(body(page)).not.toHaveAttribute('data-guide', /./);
    const lines = await said(page);
    expect(lines.filter((id) => id.startsWith('guide-gh') || id.startsWith('invite'))).toEqual([]);
    expect(errors).toEqual([]);
  },
);

test(
  "row 2's prize is carrot seeds: a packet in the box, Dad says so, the basket's on the bench, then it invites her",
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await open(page);
    await fillRows(page, carrotRow);
    await expect(body(page)).toHaveAttribute('data-book', 'prize');
    await expect(body(page)).toHaveAttribute('data-prize', 'crop:carrot');
    // The packet, its carrot's picture on its front.
    const picture = page.locator('#book .prize .picture.crop svg image');
    await expect(picture).toHaveAttribute('href', /^data:image\/png/);
    await unwrap(page);
    await expect.poll(() => said(page), { timeout: 10_000 }).toContain('prize-carrot-seeds');
    const won = (await call(page, 'prizes')) as { cropSeeds: string[] };
    expect(won.cropSeeds).toEqual(['carrot']);
    await outOfClass(page);
    // Out by the greenhouse: now it invites her.
    await byTheGreenhouse(page);
    await expect(body(page)).toHaveAttribute('data-invite', 'greenhouse', {
      timeout: (invites.afterS + 10) * 1000,
    });
    expect(await said(page)).toContain(invites.lines.greenhouse.say);
    // Inside, the carrot basket's on the bench (the strawberry one isn't yet), glowing.
    await call(page, 'atGreenhouse');
    await expect(body(page)).toHaveAttribute('data-room', 'greenhouse', { timeout: 20_000 });
    await expect(body(page)).toHaveAttribute('data-cues', /seeds/, { timeout: 10_000 });
    expect(await basketShown(page, carrotBed)).toBe(true);
    expect(await basketShown(page, strawberryBed)).toBe(false);
    expect(errors).toEqual([]);
  },
);

test(
  "row 5's prize is strawberry seeds: their basket's on the bench beside the carrots'",
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await open(page);
    await fillRows(page, strawberryRow);
    await expect(body(page)).toHaveAttribute('data-prize', 'crop:strawberry');
    await expect(page.locator('#book .prize .picture.crop svg image')).toHaveAttribute(
      'href',
      /^data:image\/png/,
    );
    await unwrap(page);
    await expect.poll(() => said(page), { timeout: 10_000 }).toContain('prize-strawberry-seeds');
    await outOfClass(page);
    await call(page, 'atGreenhouse');
    await expect(body(page)).toHaveAttribute('data-room', 'greenhouse', { timeout: 20_000 });
    await expect(body(page)).toHaveAttribute('data-cues', /seeds/, { timeout: 10_000 });
    expect(await basketShown(page, carrotBed)).toBe(true);
    expect(await basketShown(page, strawberryBed)).toBe(true);
    // Saved (a real row's last sticker saves at once; the hook's, with the next save).
    const saved = (): Promise<string[] | undefined> =>
      page.evaluate(
        (key) =>
          (JSON.parse(localStorage.getItem(key) ?? '{}') as { state?: { cropSeeds?: string[] } })
            .state?.cropSeeds,
        data.save.key,
      );
    await expect
      .poll(saved, { timeout: (data.save.everyS + 5) * 1000 })
      .toEqual(['carrot', 'strawberry']);
    expect(errors).toEqual([]);
  },
);
