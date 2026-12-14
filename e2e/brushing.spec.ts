import { expect, test, type Page } from '@playwright/test';
import { nextFrames } from '@qcfailed/kit/hit-map';
import { herd } from '../src/data/herd';
import { hero } from '../src/data/hero';
import { brush, care } from '../src/data/walk';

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

/**
 * How long (s) brushing takes to smooth `percent` of tangles: petting's timer (Brandon, Dec 13: "It
 * should use whatever petting uses"), from when it asks to smooth in `fill` beats of `everyS`.
 */
function brushingS(percent: number): number {
  return ((percent / 100) * care.pet.fill * care.pet.everyS) / brush.tangles.messy;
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

/**
 * The spot deepest inside its coat and the one deepest inside its mane, to put a finger on, and
 * how far each is from anything else (px) (the ?test hook). It never holds still up close (it
 * breathes and leans its head to her), so a spot near its edge can be on its mane a moment later.
 */
interface Spots {
  coat: [number, number] | null;
  mane: [number, number] | null;
  clearPx: { coat: number; mane: number };
}
async function spotsAt(page: Page): Promise<Spots> {
  return page.evaluate(() => (window as unknown as { brushSpotsAt: () => Spots }).brushSpotsAt());
}

/**
 * Brushes it in one spot, round and round in circles at a finger's pace (a move every 30 ms, 40 px
 * out, each waiting for a frame), till the ✓ pulses or `most` moves are up. Returns how many moves
 * and how long (s) it took. Each move gets a frame of its own, so each frame sees her finger move.
 */
async function brushAll(
  page: Page,
  [x, y]: [number, number],
  most = 400,
): Promise<{ moves: number; seconds: number }> {
  const body = page.locator('body');
  const started = Date.now();
  let moves = 0;
  await page.mouse.move(x, y);
  await page.mouse.down();
  while (moves < most && (await body.getAttribute('data-done')) === null) {
    const turn = (moves * Math.PI * 2) / 8;
    await page.mouse.move(x + Math.cos(turn) * 40, y + Math.sin(turn) * 40);
    await page.waitForTimeout(30);
    await nextFrames(page, 1);
    moves++;
  }
  await page.mouse.up();
  return { moves, seconds: (Date.now() - started) / 1000 };
}

test('a tangled unicorn shows the brush in its bubble and on its card, and asks for it', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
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
 * Brushes in small circles at `at` (a quarter of the way to anything else, `clearPx`, so it stays
 * on that part as the unicorn moves) till a burst of wisps of hair flies off `part` there (they
 * come every `tufts.everyS` of frames her finger moved in, and a test's finger moves only every few
 * frames), and returns their colour. The unicorn never holds still up close (it breathes and leans
 * its head to her), so now and then a burst comes off the part beside it: the colour is whatever
 * was under the brush as it flew, so a burst off the other part isn't the one to check.
 */
async function tuftsAt(
  page: Page,
  at: [number, number],
  clearPx: number,
  part: 'coat' | 'mane',
): Promise<string | null> {
  const body = page.locator('body');
  // Wisps fly only while it's tangled, and brushing anywhere smooths it in petting's few seconds:
  // as tangled as can be for each part, so it can't go smooth before that part's burst.
  await setNeeds(page, { tangles: 1 });
  const before = Number(await body.getAttribute('data-brush-tufts'));
  const flown = async (): Promise<boolean> =>
    Number(await body.getAttribute('data-brush-tufts')) > before &&
    (await body.getAttribute('data-tuft-part')) === part;
  await brushAt(page, at, 240, Math.min(15, clearPx / 4), flown);
  expect(await flown()).toBe(true);
  return body.getAttribute('data-tuft-colour');
}

/**
 * Up close with the brush from the tray in her hand (the unicorn as tangled as `needs` says, wanting
 * nothing else), and where to put a finger on its coat and its mane.
 */
async function brushUp(page: Page, needs: Record<string, number>): Promise<Spots> {
  // ?tangled: as tangled as when it first asks (25% left).
  await page.goto('/?named&test&tangled');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await setNeeds(page, { thirst: 0, hunger: 0, loneliness: 0 });
  await goCare(page);
  // Set once she's with it: tangles don't build while she is (they do while she walks over).
  await setNeeds(page, needs);
  // The brush on the tray: tapped, it's in her hand.
  const brushButton = page.getByRole('button', { name: 'Brush' });
  await brushButton.click();
  await expect(body).toHaveAttribute('data-held', 'brush');
  await expect(brushButton).toHaveAttribute('aria-pressed', 'true');
  const spots = await spotsAt(page);
  // Deep enough inside each that the circles brushing it stay on it as it moves.
  expect(spots.clearPx.coat).toBeGreaterThan(40);
  expect(spots.clearPx.mane).toBeGreaterThan(20);
  return spots;
}

test('its wisps of hair are the colour of what she brushes: its coat, or a band of its mane', async ({
  page,
}) => {
  test.slow(!!process.env['CI'] || !!process.env['PW_SOFTWARE'], 'drawn in software');
  const errors = watchErrors(page);
  const { coat, mane, clearPx } = await brushUp(page, {});
  if (!coat || !mane) throw new Error('No coat or mane to brush');
  expect(await tuftsAt(page, coat, clearPx.coat, 'coat')).toBe(herd.first.coat);
  expect(herd.first.mane).toContain(await tuftsAt(page, mane, clearPx.mane, 'mane'));
  expect(errors).toEqual([]);
});

test('brushing only the side of its body brushes it to full: wisps, 3 hearts, a shimmer and ✓', async ({
  page,
}) => {
  // Brushing it to full takes dozens of moves of her finger, and drawn in software (CI, or
  // PW_SOFTWARE=1) each takes a third of a second or more.
  test.slow(!!process.env['CI'] || !!process.env['PW_SOFTWARE'], 'drawn in software');
  const errors = watchErrors(page);
  const { coat } = await brushUp(page, {});
  if (!coat) throw new Error('No coat to brush');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-brush-sparkles', '0');
  await expect(body).toHaveAttribute('data-brush-tufts', '0');
  await expect(body).toHaveAttribute('data-shimmers', '0');
  await expect(body).toHaveAttribute('data-hearts', '0');
  // One bar, wherever she brushes.
  const before = Number(await body.getAttribute('data-tangles'));
  expect(before).toBeGreaterThan(0);
  const { seconds } = await brushAll(page, coat);
  await expect(body).toHaveAttribute('data-done', '');
  await expect(body).toHaveAttribute('data-tangles', '0');
  // Petting's timer: never sooner than that much brushing (3 s from when it asks).
  expect(seconds).toBeGreaterThanOrEqual(brushingS(before) - 0.05);
  test.info().annotations.push({
    type: 'brushing time',
    description: `${seconds.toFixed(1)} s from ${String(before)}% tangled (${brushingS(before).toFixed(1)} s of brushing)`,
  });
  // A heart a beat, as petting gives: from when it asks to full, three.
  const hearts = String(care.pet.fill * care.pet.hearts);
  expect(hearts).toBe('3');
  await expect(body).toHaveAttribute('data-hearts', hearts);
  // Wisps of hair flew off as she brushed out its tangles. (Few: they come every `tufts.everyS`
  // of frames her finger moved in, and here it moves only every few frames.)
  expect(Number(await body.getAttribute('data-brush-tufts'))).toBeGreaterThan(0);
  // A shimmer swept through it.
  await expect(body).toHaveAttribute('data-shimmers', '1');
  expect(errors).toEqual([]);
});

test('a hand leaping between its coat and mane brushes it no faster than petting fills it', async ({
  page,
}) => {
  // Brandon, Dec 13: "it only lets you brush for half a second and then it sparkles no matter how
  // low I get it". Brushing counted how far the brush went, so her finger's point leaping across
  // the coat (as a quick rub's can) smoothed it in about half a second. It's petting's time now.
  test.slow(!!process.env['CI'] || !!process.env['PW_SOFTWARE'], 'drawn in software');
  const errors = watchErrors(page);
  const { coat, mane } = await brushUp(page, {});
  if (!coat || !mane) throw new Error('No coat or mane to brush');
  const body = page.locator('body');
  const before = Number(await body.getAttribute('data-tangles'));
  expect(before).toBeGreaterThan(0);
  const started = Date.now();
  await page.mouse.move(...coat);
  await page.mouse.down();
  let moves = 0;
  while (moves < 600 && (await body.getAttribute('data-done')) === null) {
    const [x, y] = moves % 2 === 0 ? mane : coat;
    await page.mouse.move(x, y);
    await page.waitForTimeout(30);
    await nextFrames(page, 1);
    moves++;
  }
  await page.mouse.up();
  const seconds = (Date.now() - started) / 1000;
  await expect(body).toHaveAttribute('data-done', '');
  await expect(body).toHaveAttribute('data-tangles', '0');
  expect(seconds).toBeGreaterThanOrEqual(brushingS(before) - 0.05);
  await expect(body).toHaveAttribute('data-hearts', String(care.pet.fill * care.pet.hearts));
  expect(errors).toEqual([]);
});

test('brushing a smooth unicorn: the ✓ pulses, its sparkles fly, and no wisps or hearts', async ({
  page,
}) => {
  test.slow(!!process.env['CI'] || !!process.env['PW_SOFTWARE'], 'drawn in software');
  const errors = watchErrors(page);
  const { coat } = await brushUp(page, { tangles: 0 });
  if (!coat) throw new Error('No coat to brush');
  const body = page.locator('body');
  // Nothing to brush: the job's done as she picks up the brush.
  await expect(body).toHaveAttribute('data-done', '');
  await brushAt(page, coat, 32);
  expect(Number(await body.getAttribute('data-brush-sparkles'))).toBeGreaterThan(0);
  await expect(body).toHaveAttribute('data-brush-tufts', '0');
  await expect(body).toHaveAttribute('data-hearts', '0');
  // (Not its shimmer: made smooth by the test hook while she's with it, it shimmers as if she'd
  // just brushed it smooth. The full brush's test sees the one shimmer.)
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
  await page.goto('/?named&test');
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
