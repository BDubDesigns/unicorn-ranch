import { expect, test, type Page } from '@playwright/test';
import { sounds } from '../src/data/sounds';
import { hook, turnWheel } from './trough';

// The sound pass (queue 37): after her first tap the game's recorded sounds load (every one, none
// failing), the ranch's music comes on, and a moment of hers plays its own sound (an apple picked).
// Whether they sound right is Brandon's ear; this checks they're there and wired.

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

test('after the first tap the sounds load, the music plays, and an apple picked sounds its pick', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const loaded = new Map<string, number>();
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname;
    if (path.includes(`/${sounds.dir}/`)) loaded.set(path, response.status());
  });
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // Nothing before her first tap (a phone allows no sound till one).
  expect(loaded.size).toBe(0);
  await expect(body).toHaveAttribute('data-music', 'off');
  await page.evaluate(() => {
    (window as unknown as { atTree: () => void }).atTree();
  });
  await expect(body).toHaveAttribute('data-tree-ready', '');
  // Her first tap: on an apple. Every short sound loads, all of them found.
  const files = new Set(Object.values(sounds.samples).flatMap((s) => s.files));
  // (An apple keeps its index once its neighbours are picked.)
  const appleAt = (i: number): Promise<[number, number]> =>
    page.evaluate(
      (index) => (window as unknown as { appleAt: (i: number) => [number, number] }).appleAt(index),
      i,
    );
  const [x, y] = await appleAt(0);
  await page.mouse.click(x, y);
  await expect.poll(() => loaded.size, { timeout: 15_000 }).toBeGreaterThanOrEqual(files.size);
  expect([...loaded.values()].every((status) => status === 200 || status === 206)).toBe(true);
  await expect(body).toHaveAttribute('data-music', 'on');
  // The next apple picked, once its sound's decoded, plays the pick.
  await expect(body).toHaveAttribute('data-basket', '1');
  await expect
    .poll(() =>
      page.evaluate(
        (name) => (window as unknown as { soundReady: (n: string) => boolean }).soundReady(name),
        sounds.on.pick,
      ),
    )
    .toBe(true);
  const [nx, ny] = await appleAt(1);
  await page.mouse.click(nx, ny);
  await expect(body).toHaveAttribute('data-basket', '2');
  await expect(body).toHaveAttribute('data-sound', sounds.on.pick);
  expect(errors).toEqual([]);
});

test('the hose sounds of what it lands on: the grass, the trough filling (rising), then full', async ({
  page,
}) => {
  // Brandon, Dec 13: "It should sound like water hitting water when it's filling the trough ...
  // And then when full it sounds different maybe deeper".
  const errors = watchErrors(page);
  // The link Brandon tries it from: straight to the trough, nearly empty, no unicorn thirsty.
  await page.goto('/?named&test&trough');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-water-ready', '');
  await expect(body).toHaveAttribute('data-valve', '0');
  expect(Number(await body.getAttribute('data-trough'))).toBeLessThan(10);
  // Her first touch opens the valve (and starts the sounds loading). Put down, it runs on the grass.
  await turnWheel(page, -1, 60, async () => (await body.getAttribute('data-valve')) === '100');
  const { hose } = sounds.loops;
  const ready = (): Promise<boolean> =>
    page.evaluate(
      (names) =>
        names.every((n) =>
          (window as unknown as { soundReady: (n: string) => boolean }).soundReady(n),
        ),
      Object.values(hose),
    );
  await expect.poll(ready, { timeout: 15_000 }).toBe(true);
  const held = (): Promise<{ name: string; rate: number }[]> =>
    page.evaluate(() =>
      (window as unknown as { soundsHeld: () => { name: string; rate: number }[] }).soundsHeld(),
    );
  const names = async (): Promise<string[]> => (await held()).map((h) => h.name);
  await expect.poll(names).toEqual([hose.grass]);
  // Picked up and aimed into the trough: water into water, a little higher as it fills.
  const [ax, ay] = await hook(page, 'troughAt');
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move(ax + 4, ay);
  await expect(body).toHaveAttribute('data-hose', 'hand');
  await expect.poll(names).toEqual([hose.water]);
  const rate = async (): Promise<number> =>
    (await held()).find((h) => h.name === hose.water)?.rate ?? 0;
  const low = await rate();
  await page.evaluate(() => {
    (window as unknown as { setTrough: (level: number) => void }).setTrough(0.9);
  });
  await expect.poll(rate).toBeGreaterThan(low);
  // Full: the deeper slosh instead.
  await page.evaluate(() => {
    (window as unknown as { setTrough: (level: number) => void }).setTrough(1);
  });
  await expect.poll(names).toEqual([hose.full]);
  await page.mouse.up();
  expect(errors).toEqual([]);
});
