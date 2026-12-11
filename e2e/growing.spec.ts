import { expect, test, type Page } from '@playwright/test';
import { expectSeen, watchTag } from './seen';

/**
 * Growing up (queue 26). ?foal gives her first and Midnight a foal (married, it follows her first);
 * ?grow=N grows foals up in N seconds of play.
 */

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

interface GameUnicorn {
  look: string;
}

async function call<T>(page: Page, name: string, ...args: unknown[]): Promise<T> {
  return page.evaluate(
    ([n, a]) => (window as unknown as Record<string, (...x: unknown[]) => T>)[n]?.(...a) as T,
    [name, args] as const,
  );
}

test(
  'a foal grows in three sizes, the "All grown up!" card plays once, and it’s a grown unicorn',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'foal-size');
    await watchTag(page, 'said');
    await page.goto('/?named&test&foal&grow=20');
    await expect(body).toHaveAttribute('data-view', 'ready');
    // A foal has no tab: her first and Midnight's only.
    await expect(body).toHaveAttribute('data-tabs', '2');
    await expectSeen(page, 'foal-size', '1', { timeout: 30_000 });
    await expectSeen(page, 'foal-size', '2', { timeout: 30_000 });
    await expect(body).toHaveAttribute('data-grown-up', 'foal1', { timeout: 30_000 });
    // A tap starts the sound: Dad's line is there as the card comes up, or on that first tap.
    await page.getByRole('button', { name: 'Yay!' }).click();
    await expect(body).not.toHaveAttribute('data-grown-up');
    // A grown unicorn: its tab, and with three grown out the card asks who rests.
    await expect(body).toHaveAttribute('data-tabs', '3');
    await expect(body).toHaveAttribute('data-resting', /./, { timeout: 10_000 });
    const foals = await call<{ grown: boolean }[]>(page, 'foals');
    expect(foals[0]?.grown).toBe(true);
    expect(errors).toEqual([]);
  },
);

test('a tap on a foal: it hops and squeaks, and there’s no care view', async ({ page }) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&test&foal');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // The ranch camera on the foal (it stands on its parent's far side from her, which upright can
  // be just off the screen). Once it's standing still, well inside the screen, and a tap where it
  // is would be on it: aimed where it is right then, as a finger would.
  await call(page, 'cameraOn', 'foal1');
  const screen = page.viewportSize() ?? { width: 0, height: 0 };
  const foal = (await call<GameUnicorn[]>(page, 'unicornsOut')).findIndex(
    (u) => u.look === 'foal1',
  );
  type Hit = { kind: string; index?: number } | null;
  const now = (): Promise<{ at: [number, number] | null; hit: Hit; off: Hit[] }> =>
    page.evaluate(() => {
      const w = window as unknown as {
        unicornAt: (look: string) => [number, number] | null;
        tapAt: (x: number, y: number) => Hit;
      };
      const at = w.unicornAt('foal1');
      if (!at) return { at, hit: null, off: [] };
      // Her finger a little off its middle (toward its parent's side, say) is still on the foal:
      // it's small, and a 5-year-old's aim is wide.
      const off = [w.tapAt(at[0] + 30, at[1]), w.tapAt(at[0] - 30, at[1] - 15)];
      return { at, hit: w.tapAt(at[0], at[1]), off };
    });
  let last: [number, number] | null = null;
  await expect
    .poll(async () => {
      const seen = await now();
      const inside =
        seen.at !== null &&
        seen.at[0] > 40 &&
        seen.at[0] < screen.width - 40 &&
        seen.at[1] > 40 &&
        seen.at[1] < screen.height - 40;
      const still =
        inside &&
        seen.at !== null &&
        last !== null &&
        Math.hypot(seen.at[0] - last[0], seen.at[1] - last[1]) < 2;
      last = seen.at;
      return still ? [seen.hit, ...seen.off] : null;
    })
    .toEqual([
      { kind: 'unicorn', index: foal },
      { kind: 'unicorn', index: foal },
      { kind: 'unicorn', index: foal },
    ]);
  const { at } = await now();
  if (!at) throw new Error('No foal on the screen');
  await page.mouse.click(at[0], at[1]);
  await expect(body).toHaveAttribute('data-foal-hops', '1');
  await expect(body).toHaveAttribute('data-goal', 'unicorn');
  await page.waitForTimeout(800);
  await expect(body).not.toHaveAttribute('data-care-ready');
  await expect(body).not.toHaveAttribute('data-camera', 'care');
  expect(errors).toEqual([]);
});
