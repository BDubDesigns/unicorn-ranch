import { expect, test, type Page, type Route } from '@playwright/test';
import { loadGameData } from '../src/data';
import { expectSeen, watchTag } from './seen';

/**
 * The title screen (queue 30): every launch opens on it (?test skips it for every other test;
 * ?title shows it anyway). Her logo and a real loading bar at once, the bar only rising, Play only
 * once everything's loaded, the tour round the ranch and its buildings behind the logo without the
 * game moving or saving, and Play going in (to the opening on a new game). Upright, and
 * sideways (@sideways).
 */
const data = loadGameData();
const { tour } = data.title;
const body = (page: Page) => page.locator('body');
const play = (page: Page) => page.locator('#title-play');

/** Holds back the unicorn's model (the biggest download) till the returned function lets it go. */
async function holdModel(page: Page): Promise<() => void> {
  let release: () => void = () => {};
  const held = new Promise<void>((done) => {
    release = done;
  });
  await page.route(`**/${data.unicorn.model}`, async (route: Route) => {
    await held;
    await route.continue();
  });
  return release;
}

/** Presses Play: twice if the song was waiting for her first tap (that one only starts it). */
async function pressPlay(page: Page): Promise<void> {
  // (It pulses for ever, so it's never "stable" to Playwright: tapped where it is.)
  await play(page).tap({ force: true });
  if ((await body(page).getAttribute('data-title')) === 'ready') {
    await play(page).tap({ force: true });
  }
  await expect(body(page)).not.toHaveAttribute('data-title', 'ready');
}

test(
  'shows the logo and the loading bar at once, and Play only once everything has loaded',
  { tag: '@sideways' },
  async ({ page }) => {
    const release = await holdModel(page);
    await page.goto('/?new&test&title');
    await expect(page.locator('#title .logo')).toBeVisible();
    await expect(page.locator('#title .logo')).toContainText(`${data.hero.name}'s`);
    await expect(page.locator('#title .logo')).toContainText(data.title.logo.name);
    await expect(page.locator('#title .bar')).toBeVisible();
    await expect(body(page)).toHaveAttribute('data-title', 'loading');
    // Not yet: the models aren't in, so there's no Play (and the world hasn't drawn a frame).
    await expect(play(page)).toBeHidden();
    await expect(play(page)).toBeDisabled();
    await page.waitForTimeout(500);
    await expect(body(page)).toHaveAttribute('data-title', 'loading');
    await expect(body(page)).not.toHaveAttribute('data-view', 'ready');
    const held = Number(await page.locator('#title .bar').getAttribute('data-progress'));
    expect(held).toBeLessThan(1);
    release();
    await expect(body(page)).toHaveAttribute('data-title', 'ready', { timeout: 30_000 });
    await expect(play(page)).toBeVisible();
    await expect(play(page)).toBeEnabled();
    await expect(play(page)).toContainText(data.title.button.word);
    await expect(page.locator('#title .bar')).toBeHidden();
  },
);

test('the loading bar only ever rises, and is full when Play shows', async ({ page }) => {
  // Every frame from the start, what the bar's drawn at.
  await page.addInitScript(() => {
    const seen: number[] = [];
    Object.assign(window, { barSeen: seen });
    const look = (): void => {
      const value = document.querySelector('#title .bar')?.getAttribute('data-progress');
      if (value != null) seen.push(Number(value));
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const release = await holdModel(page);
  await page.goto('/?new&test&title');
  await expect(body(page)).toHaveAttribute('data-title', 'loading');
  await page.waitForTimeout(300);
  release();
  await expect(body(page)).toHaveAttribute('data-title', 'ready', { timeout: 30_000 });
  const seen = await page.evaluate(() => (window as unknown as { barSeen: number[] }).barSeen);
  expect(seen.length).toBeGreaterThan(5);
  expect(seen[0]).toBeLessThan(1);
  for (const [i, value] of seen.entries()) {
    if (i > 0) expect(value, `frame ${String(i)}`).toBeGreaterThanOrEqual(seen[i - 1] ?? 0);
  }
  expect(seen.at(-1)).toBe(1);
  // Some of it filled while the model was held, some after: it's real progress, not a timer.
  expect(seen.some((v) => v > 0 && v < 1)).toBe(true);
});

test(
  'the tour visits every place behind the logo without moving the game or saving',
  { tag: '@sideways' },
  async ({ page }) => {
    // A game in the save first (played a moment, then saved as the page goes).
    await page.goto('/?named&new&test');
    await expect(body(page)).toHaveAttribute('data-view', 'ready', { timeout: 30_000 });
    await page.goto('about:blank');
    const key = data.save.key;
    await page.goto('/?test&title');
    const saved = await page.evaluate((k) => localStorage.getItem(k), key);
    expect(saved).not.toBeNull();
    await expect(body(page)).toHaveAttribute('data-title', 'ready', { timeout: 30_000 });
    const elapsed = (): Promise<number> =>
      page.evaluate(() => (window as unknown as { elapsed: () => number }).elapsed());
    const playedS = await elapsed();
    // Each stop in turn: its place drawn (the barn, her house and the school are their rooms).
    const rooms = { ranch: 'map', stable: 'stable', home: 'home', school: 'school' } as const;
    let start = 0;
    for (const stop of tour.stops) {
      await page.evaluate(
        (s) => {
          (window as unknown as { tourTo: (s: number) => void }).tourTo(s);
        },
        start + stop.holdS / 2,
      );
      await expect(body(page)).toHaveAttribute('data-tour', stop.id);
      await expect(body(page)).toHaveAttribute('data-camera', rooms[stop.place]);
      start += stop.holdS;
    }
    // And round again.
    await page.evaluate((s) => {
      (window as unknown as { tourTo: (s: number) => void }).tourTo(s);
    }, start + 0.5);
    await expect(body(page)).toHaveAttribute('data-tour', tour.stops[0]?.id ?? '');
    // The game never moved, nor saved.
    expect(await elapsed()).toBe(playedS);
    expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(saved);
    await page.evaluate(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBe(saved);
  },
);

test(
  'Play goes in: the camera flies down to her outside the gate, and a new game opens',
  {
    tag: '@sideways',
  },
  async ({ page }) => {
    // No console errors or uncaught exceptions, the title through to the opening (a shader that
    // fails to compile, warming up or touring, logs one).
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await watchTag(page, 'opening');
    await watchTag(page, 'gate');
    await page.goto('/?new&test&title');
    await expect(body(page)).toHaveAttribute('data-title', 'ready', { timeout: 30_000 });
    await pressPlay(page);
    await expect(body(page)).toHaveAttribute('data-title', 'going');
    await expect(body(page)).toHaveAttribute('data-camera', 'follow');
    // The title fades as she goes in, out on the lane (queue 31: the opening); she walks up to the
    // gate, it opens once the camera's down, and the naming card waits for its turn, after her
    // first pet.
    // (A step lasts a second or two: checked in the tag's history, so a slow poll can't miss it.)
    await expectSeen(page, 'opening', 'arrive');
    await expect(body(page)).not.toHaveAttribute('data-title', /./, { timeout: 10_000 });
    await expect(page.locator('#title')).toBeHidden();
    await expectSeen(page, 'gate', 'open', { timeout: 10_000 });
    await expect(body(page)).not.toHaveAttribute('data-naming');
    await expect(page.locator('#naming')).toBeHidden();
    expect(errors).toEqual([]);
  },
);

test('Play from inside a building fades out onto the ranch, then flies down to her', async ({
  page,
}) => {
  await page.goto('/?named&new&test&title');
  await expect(body(page)).toHaveAttribute('data-title', 'ready', { timeout: 30_000 });
  const barn = tour.stops.findIndex((stop) => stop.place === 'stable');
  const before = tour.stops.slice(0, barn).reduce((sum, stop) => sum + stop.holdS, 0);
  await page.evaluate((s) => {
    (window as unknown as { tourTo: (s: number) => void }).tourTo(s);
  }, before + 2);
  await expect(body(page)).toHaveAttribute('data-camera', 'stable');
  await pressPlay(page);
  await expect(body(page)).toHaveAttribute('data-camera', 'follow');
  await expect(body(page)).not.toHaveAttribute('data-title', /./, { timeout: 10_000 });
  // Her unicorn's named already: no naming card, and the game's going.
  await expect(page.locator('#naming')).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { elapsed: () => number }).elapsed()))
    .toBeGreaterThan(0);
});

test('Play cannot be pressed while loading: a tap there does nothing', async ({ page }) => {
  const release = await holdModel(page);
  await page.goto('/?new&test&title');
  await expect(page.locator('#title .bar')).toBeVisible();
  const box = await page.locator('#title .bar').boundingBox();
  if (!box) throw new Error('No bar');
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(300);
  await expect(body(page)).toHaveAttribute('data-title', 'loading');
  release();
  await expect(body(page)).toHaveAttribute('data-title', 'ready', { timeout: 30_000 });
});
