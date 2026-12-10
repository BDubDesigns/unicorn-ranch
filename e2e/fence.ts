import { expect, type Page } from '@playwright/test';

// Helpers for the tests of wild unicorns at the fence (Midnight's, Cotton Candy's).

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** The ids of every voice line said so far (the ?test hook's log). */
export async function said(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (window as unknown as { said: () => { id: string }[] }).said().map((line) => line.id),
  );
}

/** Calls a ?test hook (callWild, befriend, atTree, ...), with any arguments it takes. */
export async function call(page: Page, name: string, ...args: (string | number)[]): Promise<void> {
  await page.evaluate(
    ([fn, rest]) => {
      (window as unknown as Record<string, (...a: (string | number)[]) => void>)[fn]?.(...rest);
    },
    [name, args] as const,
  );
}

/** A ?test hook's answer: where something is on the screen (CSS px). */
export async function onScreen(
  page: Page,
  name: string,
  ...args: number[]
): Promise<[number, number]> {
  const at = await page.evaluate(
    ([fn, rest]) =>
      (window as unknown as Record<string, (...a: number[]) => [number, number] | null>)[fn]?.(
        ...rest,
      ) ?? null,
    [name, args] as const,
  );
  if (!at) throw new Error(`${name} has nothing on the screen`);
  return at;
}

/**
 * Opens the map (the fence is at the front of the ranch, below where the camera follows her), taps
 * the wild one there, and waits for Lara to walk to the rail and the view to settle.
 */
export async function goFence(page: Page): Promise<void> {
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-wild', /\d/);
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  const [x, y] = await onScreen(page, 'wildOnScreen');
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-goal', 'wild');
  await expect(body).toHaveAttribute('data-befriending', '', { timeout: 20_000 });
  await expect(body).toHaveAttribute('data-camera', 'care');
  await expect(body).toHaveAttribute('data-care-ready', '');
}

/**
 * Drags at a finger's pace (a move every 30 ms) from where the mouse is to its mouth, asking where
 * that is afresh for the last few moves (its head moves a little as it leans to her).
 */
async function dragToMouth(page: Page, from: [number, number], moves = 10): Promise<void> {
  let [tx, ty] = await onScreen(page, 'mouthAt');
  for (let i = 1; i <= moves; i++) {
    if (i > moves - 3) [tx, ty] = await onScreen(page, 'mouthAt');
    const f = i / moves;
    await page.mouse.move(from[0] + (tx - from[0]) * f, from[1] + (ty - from[1]) * f);
    await page.waitForTimeout(30);
  }
}

/**
 * Carries an apple of this colour out of the basket's row up to its mouth (opening the row if it
 * isn't open), and lets go once the ring round its mouth glows.
 */
export async function feed(page: Page, apple: string): Promise<void> {
  const body = page.locator('body');
  const tray = page.locator('#tray');
  if ((await tray.getAttribute('data-row')) === null) {
    await page.getByRole('button', { name: 'Apples' }).click();
    await expect(tray).toHaveAttribute('data-row', '');
  }
  const chip = page.locator(`[data-apple="${apple}"]`);
  await chip.hover();
  const box = await chip.boundingBox();
  if (!box) throw new Error(`No ${apple} apple in the basket`);
  const from: [number, number] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.down();
  await expect(body).toHaveAttribute('data-held', apple);
  await dragToMouth(page, from);
  await expect(body).toHaveAttribute('data-carry', '');
  await expect(body).toHaveAttribute('data-glow', 'mouth');
  await page.mouse.up();
}
