import { expect, test, type Page } from '@playwright/test';

/**
 * Walking about: the camera leads her the way she's going, and unicorns that hold her up she
 * walks through (Brandon's playtest notes, Dec 11).
 */

type Hooks = {
  putHero: (x: number, z: number) => void;
  standUnicorn: (index: number, x: number, z: number, heading: number) => void;
  walkTo: (x: number, z: number) => void;
  heroAt: () => [number, number];
  heroOnScreen: () => [number, number] | null;
  unicornNamed: (look: string) => { at: [number, number] } | null;
  unicornsOut: () => { look: string }[];
  lead: () => [number, number];
};

/** Calls a ?test hook. */
async function call<K extends keyof Hooks>(
  page: Page,
  name: K,
  ...args: Parameters<Hooks[K]>
): Promise<ReturnType<Hooks[K]>> {
  return page.evaluate(
    ([fn, a]) => {
      const hooks = window as unknown as Record<string, (...v: unknown[]) => unknown>;
      return hooks[fn]?.(...a);
    },
    [name, args] as const,
  ) as Promise<ReturnType<Hooks[K]>>;
}

async function start(page: Page): Promise<void> {
  await page.goto('/?named&new&test');
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
}

test(
  'the camera leads her: walking left she sits right of the middle, and back',
  { tag: '@sideways' },
  async ({ page }) => {
    await start(page);
    // Her unicorn out of the way, her on open grass in the yard.
    await call(page, 'standUnicorn', 0, -1.8, -3.6, 0);
    await call(page, 'putHero', 4.3, 3.6);
    const width = await page.evaluate(() => innerWidth);
    await call(page, 'walkTo', -5.4, 3.6);
    // Well under way: the camera's ahead of her, to the left, so she's right of the middle.
    await expect.poll(async () => (await call(page, 'lead'))[0]).toBeLessThan(-0.8);
    await expect
      .poll(async () => (await call(page, 'heroOnScreen'))?.[0] ?? 0)
      .toBeGreaterThan(width * 0.55);
    // Turned round: it swings back through her and leads the other way.
    // (Far enough along that the walk back is long enough to swing it right over.)
    await expect.poll(async () => (await call(page, 'heroAt'))[0]).toBeLessThan(-1.5);
    await call(page, 'walkTo', 4.3, 3.6);
    await expect.poll(async () => (await call(page, 'lead'))[0]).toBeGreaterThan(0.8);
    await expect
      .poll(async () => (await call(page, 'heroOnScreen'))?.[0] ?? width)
      .toBeLessThan(width * 0.45);
  },
);

test('a unicorn across the lane: she walks through it, home from the orchard', async ({ page }) => {
  await start(page);
  const [first] = await call(page, 'unicornsOut');
  if (!first) throw new Error('no unicorn out');
  // Broadside across the lane, by the grove's gap: there's no way round (Brandon, Dec 11).
  await call(page, 'standUnicorn', 0, 12.6, 1.3, 0);
  await call(page, 'putHero', 18.2, 0.4);
  await call(page, 'walkTo', 2, 2);
  // Home on the ranch side of the grove, well within the walk's time (about nine seconds' walk).
  await expect
    .poll(async () => (await call(page, 'heroAt'))[0], { timeout: 20_000 })
    .toBeLessThan(5);
  // It stood its ground: she went through it, not it out of her way.
  const unicorn = await call(page, 'unicornNamed', first.look);
  expect(unicorn?.at[0]).toBeCloseTo(12.6, 1);
  expect(unicorn?.at[1]).toBeCloseTo(1.3, 1);
});
