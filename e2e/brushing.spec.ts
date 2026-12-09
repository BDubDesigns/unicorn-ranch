import { expect, test, type Page } from '@playwright/test';
import { nextFrames } from '@qcfailed/kit/hit-map';
import { herd } from '../src/data/herd';
import { hero } from '../src/data/hero';
import { brush } from '../src/data/walk';

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Her first unicorn as thirsty, hungry, lonely and tangled as this (0 to 1 each). */
async function setNeeds(page: Page, needs: Record<string, number>): Promise<void> {
  await page.evaluate((n) => {
    (window as unknown as { setNeeds: (i: number, n: Record<string, number>) => void }).setNeeds(
      0,
      n,
    );
  }, needs);
}

/** Wanting nothing but brushing: as tangled as can be, and nothing else. */
const messy = { thirst: 0, hunger: 0, loneliness: 0, tangles: 1 };

/** Where the unicorn is on the screen now (the ?test hook). */
async function unicornOnScreen(page: Page): Promise<[number, number]> {
  return page.evaluate(() =>
    (window as unknown as { unicornOnScreen: () => [number, number] }).unicornOnScreen(),
  );
}

/** Taps the unicorn and waits for Lara to walk over and the care view to settle. */
async function goCare(page: Page): Promise<void> {
  const body = page.locator('body');
  const [x, y] = await unicornOnScreen(page);
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-caring', '0', { timeout: 15_000 });
  await expect(body).toHaveAttribute('data-care-ready', '');
}

/** Where to put a finger for her hand to be on each of its zones (the ?test hook). */
async function zonesAt(page: Page): Promise<([number, number] | null)[]> {
  return page.evaluate(() =>
    (window as unknown as { brushZonesAt: () => ([number, number] | null)[] }).brushZonesAt(),
  );
}

/**
 * Brushes each of the unicorn's zones (`zones`, where to put a finger on each) in turn, round and
 * round in circles over it at a finger's pace (a move every 30 ms, 30 px apart, each waiting for a
 * frame), till one more zone is full, then the next, till the ✓ pulses or `most` moves are up.
 * Returns how many moves it took. Each move gets a frame of its own: brushing counts how far her
 * brush went from one frame to the next, and drawn in software a frame can take half a second, so
 * several moves in one frame would partly cancel out (a whole circle in a frame, entirely). (The
 * zones are found once: finding them aims her hand all over the screen, which takes a few
 * seconds.)
 */
async function brushAll(
  page: Page,
  zones: ([number, number] | null)[],
  most = 160,
): Promise<number> {
  const body = page.locator('body');
  const full = async (): Promise<number> => Number(await body.getAttribute('data-brushed'));
  let moves = 0;
  while (moves < most) {
    for (const at of zones) {
      if (!at) continue;
      const [x, y] = at;
      const before = await full();
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let i = 0; i < 24 && moves < most; i++) {
        const turn = (i * Math.PI * 2) / 8;
        await page.mouse.move(x + Math.cos(turn) * 40, y + Math.sin(turn) * 40);
        await page.waitForTimeout(30);
        await nextFrames(page, 1);
        moves++;
        if (i % 4 === 3 && (await full()) > before) break;
      }
      await page.mouse.up();
      if ((await body.getAttribute('data-done')) !== null) return moves;
    }
  }
  return moves;
}

test('a tangled unicorn shows the brush in its bubble and on its card, and asks for it', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await setNeeds(page, messy);
  await expect(body).toHaveAttribute('data-thought', 'brush');
  // Its card: the brushed bar empty and red, its mood messy.
  await page.getByRole('button', { name: 'Your unicorn' }).click();
  const card = page.getByRole('dialog', { name: 'How your unicorn feels' });
  await expect(card).toHaveAttribute('data-shine', '0');
  await expect(card).toHaveAttribute('data-mood', 'messy');
  await expect(page.locator('#brush-need')).toHaveClass(/low/);
  await page.getByRole('button', { name: 'Your unicorn' }).click();
  // A tap starts the sound: it asks to be brushed, by her name.
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-said', 'messy');
  const asked = await page.evaluate(() =>
    (window as unknown as { said: () => { on: string; words: string }[] })
      .said()
      .filter((line) => line.on === 'messy'),
  );
  expect(asked).toEqual([expect.objectContaining({ words: `Can you brush me, ${hero.name}?` })]);
  expect(errors).toEqual([]);
});

/**
 * Brushes round and round in circles at `at` for this many moves (as brushAll does), `radius` px
 * across, stopping early once `done` says so.
 */
async function brushAt(
  page: Page,
  [x, y]: [number, number],
  moves: number,
  radius = 40,
  done: () => Promise<boolean> = () => Promise.resolve(false),
): Promise<void> {
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 0; i < moves && !(await done()); i++) {
    const turn = (i * Math.PI * 2) / 8;
    await page.mouse.move(x + Math.cos(turn) * radius, y + Math.sin(turn) * radius);
    await page.waitForTimeout(30);
    await nextFrames(page, 1);
  }
  await page.mouse.up();
}

/**
 * Brushes in small circles at `at` till a burst of wisps of hair flies from there (they come every
 * `tufts.everyS` of frames her finger moved in, and a test's finger moves only every few frames),
 * and returns their colour.
 */
async function tuftsAt(page: Page, at: [number, number]): Promise<string | null> {
  const body = page.locator('body');
  const before = Number(await body.getAttribute('data-brush-tufts'));
  const flown = async (): Promise<boolean> =>
    Number(await body.getAttribute('data-brush-tufts')) > before;
  await brushAt(page, at, 120, 15, flown);
  expect(await flown()).toBe(true);
  return body.getAttribute('data-tuft-colour');
}

test('brushing it all over with the brush from the tray: tufts, 3 hearts, a shimmer and ✓, then sparkles and no more hearts', async ({
  page,
}) => {
  // Brushing it all over takes sixty-odd moves of her finger, and drawn in software (CI, or
  // PW_SOFTWARE=1) each takes a third of a second or more: half a minute of brushing.
  test.slow(!!process.env['CI'] || !!process.env['PW_SOFTWARE'], 'drawn in software');
  const errors = watchErrors(page);
  // ?tangled: as tangled as when it first asks (25% left), wanting nothing else.
  await page.goto('/?test&tangled');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await setNeeds(page, { thirst: 0, hunger: 0, loneliness: 0 });
  await goCare(page);
  // The brush on the tray: tapped, it's in her hand.
  const brushButton = page.getByRole('button', { name: 'Brush' });
  await brushButton.click();
  await expect(body).toHaveAttribute('data-held', 'brush');
  await expect(brushButton).toHaveAttribute('aria-pressed', 'true');
  await expect(body).toHaveAttribute('data-brushed', '0');
  await expect(body).toHaveAttribute('data-brush-sparkles', '0');
  await expect(body).toHaveAttribute('data-brush-tufts', '0');
  await expect(body).toHaveAttribute('data-shimmers', '0');
  await expect(body).toHaveAttribute('data-hearts', '0');
  // Every zone it shows her can be reached.
  const zones = await zonesAt(page);
  expect(zones.every((at) => at !== null)).toBe(true);
  // Its wisps of hair are the colour of what she brushes (small circles, to stay on it): its
  // coat's on its cheek and throat, its mane's first band on the big puff by its head.
  const throat = brush.zones.findIndex(
    (z) => z.part === 'coat' && z.along[0] > 0 && z.along[1] < 1,
  );
  const coatZone = zones[throat];
  const maneZone = zones[brush.zones.findIndex((zone) => zone.part === 'mane')];
  if (!coatZone || !maneZone) throw new Error('No coat or mane to brush');
  expect(await tuftsAt(page, coatZone)).toBe(herd.first.coat);
  expect(await tuftsAt(page, maneZone)).toBe(herd.first.mane[0]);
  await brushAll(page, zones);
  await expect(body).toHaveAttribute('data-done', '');
  await expect(body).toHaveAttribute('data-brushed', String(brush.zones.length));
  // A heart for each quarter of its bar: from 25% left to full, three.
  const hearts = String(Math.floor(brush.tangles.messy / brush.heartEvery));
  expect(hearts).toBe('3');
  await expect(body).toHaveAttribute('data-hearts', hearts);
  // Tufts of fluff flew off as she brushed out its tangles. (Few: they come every
  // `tufts.everyS` of frames her finger moved in, and here it moves only every few frames.)
  expect(Number(await body.getAttribute('data-brush-tufts'))).toBeGreaterThan(0);
  // A shimmer swept through it.
  await expect(body).toHaveAttribute('data-shimmers', '1');
  // Brushed again, now it's smooth: its sparkles fly, and not one more heart.
  const sparkles = Number(await body.getAttribute('data-brush-sparkles'));
  const tufts = await body.getAttribute('data-brush-tufts');
  const [first] = zones;
  if (!first) throw new Error('No zone to brush');
  await brushAt(page, first, 32);
  expect(Number(await body.getAttribute('data-brush-sparkles'))).toBeGreaterThan(sparkles);
  await expect(body).toHaveAttribute('data-brush-tufts', tufts ?? '');
  await expect(body).toHaveAttribute('data-hearts', hearts);
  // Its card: brushed full, its bar's picture the pink hairbrush (no emoji).
  await page.getByRole('button', { name: 'Your unicorn' }).click();
  await expect(page.getByRole('dialog', { name: 'How your unicorn feels' })).toHaveAttribute(
    'data-shine',
    '100',
  );
  await expect(page.locator('#brush-need svg')).toBeVisible();
  await expect(page.locator('#brush-need')).not.toContainText('✨');
  expect(errors).toEqual([]);
});

test('a tap on her hand on the tray puts the brush down', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await goCare(page);
  await page.getByRole('button', { name: 'Brush' }).click();
  await expect(body).toHaveAttribute('data-held', 'brush');
  await page.getByRole('button', { name: 'Hand' }).click();
  await expect(body).toHaveAttribute('data-held', 'hand');
  await expect(page.getByRole('button', { name: 'Hand' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Brush' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  expect(errors).toEqual([]);
});
