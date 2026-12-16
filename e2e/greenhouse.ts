import { expect, type CDPSession, type Page } from '@playwright/test';
import { call } from './fence';
import { expectReady } from './ready';

// The greenhouse's fingers and places for its tests (queue 34, shared with the strawberries' in
// queue 35): where things are on the screen, a finger's touch at a finger's pace, straight inside,
// and the can held pouring over a spot.

/**
 * Where a greenhouse thing is on the screen (the ?test hook: seeds, can, spot, leaves, berry, sow,
 * pour), in a bed's spot (a bush's `index`th berry still on it).
 */
export async function room(
  page: Page,
  what: string,
  bed = 0,
  spot = 0,
  index = 0,
): Promise<[number, number]> {
  const at = await page.evaluate(
    ([w, b, s, i]) =>
      (
        window as unknown as {
          greenhouseOnScreen: (
            w: string,
            b: number,
            s: number,
            i: number,
          ) => [number, number] | null;
        }
      ).greenhouseOnScreen(w, b, s, i),
    [what, bed, spot, index] as const,
  );
  if (!at) throw new Error(`No ${what} on the screen`);
  return at;
}

/** A finger: down at `from`, moving toward `to` a step every 30 ms, and (unless `hold`) up. */
export async function touch(
  cdp: CDPSession,
  page: Page,
  from: [number, number],
  to: [number, number],
  { moves = 12, hold = false }: { moves?: number; hold?: boolean } = {},
): Promise<void> {
  const point = (t: number): { x: number; y: number } => ({
    x: from[0] + (to[0] - from[0]) * t,
    y: from[1] + (to[1] - from[1]) * t,
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
  for (let i = 1; i <= moves; i++) {
    await page.waitForTimeout(30);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [point(i / moves)],
    });
  }
  if (!hold) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** Lifts a finger held down by `touch(..., { hold: true })`. */
export async function lift(cdp: CDPSession): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** Straight into the greenhouse (the ?test hook), once the page is ready. */
export async function inside(page: Page, at: string): Promise<void> {
  const body = page.locator('body');
  await page.goto(at);
  await expectReady(body);
  await call(page, 'atGreenhouse');
  await expect(body).toHaveAttribute('data-room', 'greenhouse', { timeout: 20_000 });
}

/**
 * The can picked up off the bench and held pouring over a spot till its crop's watered (its first
 * drop waters it all the way: its letter in `data-beds` goes lower case, no longer thirsty).
 */
export async function water(cdp: CDPSession, page: Page, spot: number, bed = 0): Promise<void> {
  const body = page.locator('body');
  await touch(cdp, page, await room(page, 'can'), await room(page, 'pour', bed, spot), {
    hold: true,
  });
  await expect(body).toHaveAttribute('data-pouring', '');
  await expect
    .poll(async () => {
      const letter = (await body.getAttribute('data-beds'))?.split(',')[bed]?.[spot] ?? '';
      return letter !== '' && letter === letter.toLowerCase();
    })
    .toBe(true);
  // The spot it's watering glows full while the can pours on it (spot glows run on, bed by bed).
  const at = (await bedSizes(page)).slice(0, bed).reduce((n, size) => n + size, 0) + spot;
  await expect.poll(async () => (await body.getAttribute('data-spot-glow'))?.[at]).toBe('O');
  await lift(cdp);
  await expect(body).not.toHaveAttribute('data-holding');
}

/** How many spots each bed has (from `data-beds`). */
async function bedSizes(page: Page): Promise<number[]> {
  const beds = (await page.locator('body').getAttribute('data-beds')) ?? '';
  return beds.split(',').map((b) => b.length);
}
