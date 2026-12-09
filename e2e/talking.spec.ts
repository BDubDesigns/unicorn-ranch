import { expect, test, type Page } from '@playwright/test';
import { nextFrames } from '@qcfailed/kit/hit-map';
import { hero } from '../src/data/hero';

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** One line said, as the ?test hook lists it. */
interface Said {
  id: string;
  on: string;
  by: string | null;
  words: string;
  sound: string;
}

/** Every line said so far. */
async function said(page: Page): Promise<Said[]> {
  return page.evaluate(() => (window as unknown as { said: () => Said[] }).said());
}

/** Calls a ?test hook that takes no arguments (goHome, callWild, atTree, ...). */
async function call(page: Page, name: string): Promise<void> {
  await page.evaluate((fn) => {
    (window as unknown as Record<string, () => void>)[fn]?.();
  }, name);
}

/** Her first unicorn as thirsty, hungry and lonely as this (0 to 1 each). */
async function setNeeds(page: Page, needs: Record<string, number>): Promise<void> {
  await page.evaluate((n) => {
    (window as unknown as { setNeeds: (i: number, n: Record<string, number>) => void }).setNeeds(
      0,
      n,
    );
  }, needs);
}

const calm = { thirst: 0, hunger: 0, loneliness: 0 };

test('a thirsty unicorn far off the screen is quiet, and asks for water by her name once near', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test&new');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // A tap starts the sound (the unicorns ask only once there is some), while it needs nothing.
  await setNeeds(page, calm);
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-camera', 'map');
  await page.getByRole('button', { name: `Back to ${hero.name}` }).click();
  await expect(body).toHaveAttribute('data-camera', 'follow');
  // In the orchard, at the tree: the unicorn's back on the ranch, far off and off the screen.
  await call(page, 'atTree');
  await expect(body).toHaveAttribute('data-picking', '');
  // (Once the camera's there: on its swoop over, the ranch is still on the screen.)
  await expect(body).toHaveAttribute('data-tree-ready', '');
  await setNeeds(page, { thirst: 1 });
  await nextFrames(page, 30);
  expect((await said(page)).filter((line) => line.on === 'thirsty')).toEqual([]);
  // Home on the ranch, by it: it asks, in its own voice, her name from the data.
  await call(page, 'goHome');
  await expect(body).toHaveAttribute('data-said', 'thirsty');
  const [line] = (await said(page)).filter((l) => l.on === 'thirsty');
  expect(line).toMatchObject({ id: 'thirsty', by: 'first', words: `${hero.name}, I’m thirsty!` });
  expect(['speech', 'placeholder']).toContain(line?.sound);
  expect(errors).toEqual([]);
});

test('a wild unicorn at the fence asks for its favourite apple, in its own name', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test&new');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await setNeeds(page, calm);
  await call(page, 'callWild');
  await expect(body).toHaveAttribute('data-wild', '0');
  // The map (a tap, which starts the sound) shows the whole ranch, the fence and all.
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-said', 'wants-red');
  const asked = (await said(page)).filter((l) => l.on === 'wantsApple');
  expect(asked).toEqual([
    expect.objectContaining({ by: 'midnight', words: 'Do you have a red apple?' }),
  ]);
  expect(errors).toEqual([]);
});
