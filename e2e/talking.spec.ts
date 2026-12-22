import { expect, test, type Page } from '@playwright/test';
import { nextFrames } from '@qcfailed/kit/hit-map';
import { hero } from '../src/data/hero';
import { levels } from '../src/data/levels';
import { expectReady } from './ready';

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
  files: string[];
  started: boolean;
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
  await expectReady(body);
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
  // Home on the ranch, by it: it asks, in its own voice, her name from the data. (Beside it: home
  // at her usual spot, it may have wandered past earshot and off the screen, and resting there a
  // few seconds before it heads for the trough, it rightly says nothing.)
  await call(page, 'besideUnicorn');
  await expect(body).toHaveAttribute('data-said', 'thirsty');
  const [line] = (await said(page)).filter((l) => l.on === 'thirsty');
  expect(line).toMatchObject({ id: 'thirsty', by: 'first', words: `${hero.name}, I’m thirsty!` });
  expect(line?.sound).toBe('recording');
  expect(errors).toEqual([]);
});

test('a wild unicorn at the fence asks for its favourite apple, in its own name', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test&new');
  const body = page.locator('body');
  await expectReady(body);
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

test('a line the game ships a recording of plays its file; one whose file won’t load is spoken', async ({
  page,
}) => {
  const errors = watchErrors(page);
  // Every voice file it asks for. Every line has one (the Kokoro voices, Dec 22), so Dad's offer's
  // is made broken, as a damaged download would be: its words are spoken instead.
  const asked: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/voice/')) asked.push(path);
  });
  await page.route('**/voice/want-sparkles.mp3', (route) =>
    route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'not a sound' }),
  );
  const loaded = page.waitForResponse((r) => r.url().endsWith('/voice/level-up.mp3'));
  const first = levels.ladder[0]?.hearts ?? NaN;
  await page.goto(`/?named&test&new&hearts=${String(first - 1)}`);
  const body = page.locator('body');
  await expectReady(body);
  // A tap starts the sound (and loads the recordings), while it needs nothing.
  await setNeeds(page, calm);
  await page.getByRole('button', { name: 'Map' }).click();
  expect((await loaded).status()).toBe(200);
  // Going up a level: its whinny, from its file.
  await page.evaluate((hearts) => {
    (window as unknown as { setHearts: (i: number, h: number) => void }).setHearts(0, hearts);
  }, first);
  await expect(body).toHaveAttribute('data-said', 'level-up');
  await expect
    .poll(async () => (await said(page)).find((l) => l.id === 'level-up'))
    .toMatchObject({ sound: 'recording', files: ['level-up.mp3'], started: true });
  // Then Dad offers the reward: its file never loaded, so it's text-to-speech (or, with no voices in
  // the browser, the chime). Game time runs slow when frames are, so plenty of slack.
  await expect(body).toHaveAttribute('data-said', 'want-sparkles', {
    timeout: levels.celebration.offerS * 1000 * 5,
  });
  const offer = (await said(page)).find((l) => l.id === 'want-sparkles');
  expect(offer).toMatchObject({ started: true });
  expect(['speech', 'placeholder']).toContain(offer?.sound);
  expect(asked).toContain('/voice/level-up.mp3');
  expect(asked).toContain('/voice/want-sparkles.mp3');
  expect(errors).toEqual([]);
});
