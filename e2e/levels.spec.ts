import { expect, test, type Page } from '@playwright/test';
import { levels } from '../src/data/levels';

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Gives one of her unicorns this many hearts (as if she'd just given them). */
async function setHearts(page: Page, index: number, hearts: number): Promise<void> {
  await page.evaluate(
    ([i, h]) => {
      (window as unknown as { setHearts: (i: number, h: number) => void }).setHearts(i, h);
    },
    [index, hearts] as const,
  );
}

/** What one of her unicorns has from levels. */
async function levelOf(
  page: Page,
  index = 0,
): Promise<{ level: number; horn: string; sparkles: boolean; shimmer: boolean } | null> {
  return page.evaluate(
    (i) =>
      (
        window as unknown as {
          levelOf: (
            i: number,
          ) => { level: number; horn: string; sparkles: boolean; shimmer: boolean } | null;
        }
      ).levelOf(i),
    index,
  );
}

/** Every voice line said so far, by id. */
async function said(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (window as unknown as { said: () => { id: string }[] }).said().map((s) => s.id),
  );
}

const rung = (index: number): number => levels.ladder[index]?.hearts ?? NaN;

/**
 * How long to wait for the offer: the celebration is `offerS` of game time, and game time runs
 * slower than the clock when frames are slow (each frame's step is clamped to `timing.maxStepS`),
 * as on a machine busy with other browsers, so a 5 s wait for a 2.6 s celebration ran out under
 * the full parallel run. Plenty of slack, never a retry.
 */
const offerWaitMs = levels.celebration.offerS * 1000 * 5;

test('a level-up plays mid-chore, puts the reward on, then offers it: ✓ keeps it, saved', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto(`/?named&new&test&hearts=${String(rung(0) - 1)}`);
  await expect(body).toHaveAttribute('data-view', 'ready');
  const tab = page.locator('.tab').first();
  await expect(tab).toHaveAttribute('data-level', '1');
  // At the trough, in the middle of a chore.
  await page.evaluate(() => {
    (window as unknown as { atTrough: () => void }).atTrough();
  });
  await expect(body).toHaveAttribute('data-watering', '');
  await setHearts(page, 0, rung(0));
  // The celebration: its card, its number, the rear-up; no ✓ or ✗ yet.
  await expect(body).toHaveAttribute('data-level-up', '0:2');
  await expect(body).toHaveAttribute('data-rear', '');
  await expect(page.locator('#levelup .number')).toHaveText('2');
  await expect(page.getByRole('button', { name: 'Keep it' })).toBeHidden();
  // Its new level, in its old look till the swap; then the sparkles are on it.
  await expect(body).not.toHaveAttribute('data-swapped');
  await expect(body).toHaveAttribute('data-swapped', '', { timeout: offerWaitMs });
  expect(await levelOf(page)).toMatchObject({ level: 2, sparkles: true });
  // Then the offer.
  await expect(body).toHaveAttribute('data-offer', '', { timeout: offerWaitMs });
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(body).not.toHaveAttribute('data-level-up');
  await expect(body).not.toHaveAttribute('data-offer');
  // Back at the trough, as she was; the tab shows its new level.
  await expect(body).toHaveAttribute('data-watering', '');
  await expect(tab).toHaveAttribute('data-level', '2');
  expect(await said(page)).toEqual(expect.arrayContaining(['level-up', 'want-sparkles']));
  // Saved: it's still level 2 with its sparkles on after a reload.
  await page.goto('/?named&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(page.locator('.tab').first()).toHaveAttribute('data-level', '2');
  expect(await levelOf(page)).toMatchObject({ level: 2, sparkles: true });
  expect(errors).toEqual([]);
});

test('✗ puts the old horn back, and it stays at its new level', async ({ page }) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto(`/?named&new&test&hearts=${String(rung(1) - 1)}`);
  await expect(body).toHaveAttribute('data-view', 'ready');
  const before = await levelOf(page);
  await setHearts(page, 0, rung(1));
  await expect(body).toHaveAttribute('data-level-up', '0:3');
  // Its old horn first, then the gold one goes on, before it's offered.
  await expect(body).toHaveAttribute('data-horn', before?.horn ?? '');
  await expect(body).toHaveAttribute('data-horn', 'gold', { timeout: offerWaitMs });
  await expect(body).toHaveAttribute('data-offer', '', { timeout: offerWaitMs });
  await page.getByRole('button', { name: 'Put the old one back' }).click();
  await expect(body).not.toHaveAttribute('data-level-up');
  await expect(body).toHaveAttribute('data-horn', before?.horn ?? '');
  expect(await levelOf(page)).toMatchObject({ level: 3, horn: before?.horn });
  expect(errors).toEqual([]);
});

test('its card shows its own level and hearts, and its meter toward the next', async ({ page }) => {
  const body = page.locator('body');
  const hearts = rung(0) + 2;
  await page.goto(`/?named&new&test&hearts=${String(hearts)}`);
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.locator('.tab').first().click();
  const card = page.locator('#card');
  await expect(card).toHaveAttribute('data-level', '2');
  await expect(card).toHaveAttribute('data-hearts', String(hearts));
  await expect(page.locator('#card-hearts')).toHaveText(`❤️ ${String(hearts)}`);
  const share = Math.round((2 / (rung(1) - rung(0))) * 100);
  await expect(page.locator('.tab').first()).toHaveAttribute('data-meter', String(share));
});

/** Where a level-up's card frames the new thing (see the `levelFraming` test hook). */
async function framing(
  page: Page,
): Promise<{ part: string; centre: [number, number]; reach: number } | null> {
  return page.evaluate(() =>
    (
      window as unknown as {
        levelFraming: () => { part: string; centre: [number, number]; reach: number } | null;
      }
    ).levelFraming(),
  );
}

// Each reward's card zooms in on it, centred, all of it in the round window (Brandon, Dec 8: the
// unicorn was off to one side and the horn cut off). One test per level, so they split across
// machines.
for (const [index, { reward }] of levels.ladder.entries()) {
  // The horn's card (level 3) on a wide screen too: its camera frames by its window, any screen.
  const wide = index === 1 ? { tag: ['@wide', '@sideways'] } : {};
  test(
    `the level ${String(index + 2)} card centres its ${reward.kind}, all of it in the window`,
    wide,
    async ({ page }) => {
      const errors = watchErrors(page);
      const body = page.locator('body');
      await page.goto(`/?named&new&test&hearts=${String(rung(index) - 1)}`);
      await expect(body).toHaveAttribute('data-view', 'ready');
      await setHearts(page, 0, rung(index));
      // Once it's still and wearing the new thing, at the offer.
      await expect(body).toHaveAttribute('data-offer', '', { timeout: offerWaitMs });
      const framed = await framing(page);
      expect(framed?.part).toBe(levels.card.focus[reward.kind].part);
      // Near the middle: the camera eases after its head as it moves (its idle nods), a little
      // behind, so never exactly.
      expect(Math.abs(framed?.centre[0] ?? 1)).toBeLessThan(0.2);
      expect(Math.abs(framed?.centre[1] ?? 1)).toBeLessThan(0.2);
      expect(framed?.reach).toBeLessThan(1);
      expect(errors).toEqual([]);
    },
  );
}
