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
  // Where the foal is, once a tap there would be on it (the camera eases in after loading).
  const foal = (await call<GameUnicorn[]>(page, 'unicornsOut')).findIndex(
    (u) => u.look === 'foal1',
  );
  const aim: { at: [number, number] | null } = { at: null };
  await expect
    .poll(async () => {
      aim.at = await call<[number, number] | null>(page, 'unicornAt', 'foal1');
      if (!aim.at) return null;
      return call<{ kind: string; index?: number } | null>(page, 'tapAt', ...aim.at);
    })
    .toEqual({ kind: 'unicorn', index: foal });
  if (!aim.at) throw new Error('No foal on the screen');
  // Her finger a little off its middle (toward its parent's side, say) is still on the foal: it's
  // small, and a 5-year-old's aim is wide.
  const offAim = await page.evaluate(() => {
    const w = window as unknown as {
      unicornAt: (look: string) => [number, number] | null;
      tapAt: (x: number, y: number) => { kind: string; index?: number } | null;
    };
    const at = w.unicornAt('foal1');
    return at ? [w.tapAt(at[0] + 30, at[1]), w.tapAt(at[0] - 30, at[1] - 15)] : null;
  });
  expect(offAim).toEqual([
    { kind: 'unicorn', index: foal },
    { kind: 'unicorn', index: foal },
  ]);
  await page.mouse.click(aim.at[0], aim.at[1]);
  await expect(body).toHaveAttribute('data-foal-hops', '1');
  await expect(body).toHaveAttribute('data-goal', 'unicorn');
  await page.waitForTimeout(800);
  await expect(body).not.toHaveAttribute('data-care-ready');
  await expect(body).not.toHaveAttribute('data-camera', 'care');
  expect(errors).toEqual([]);
});
