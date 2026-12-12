import { expect, test, type Page } from '@playwright/test';
import { expectSeen, tagSeen, watchTag } from './seen';

/**
 * The family photo (Brandon, Dec 11): snapped at the end of a wedding, hung on her room's wall,
 * opened big with a tap (the names said under it), and married ones shown in the arch's picker.
 * ?photos=2 starts with two married families already photographed (stand-ins; it never saves).
 */

/** Collects console errors and uncaught exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Calls a ?test hook in the page. */
async function call<T>(page: Page, name: string, ...args: unknown[]): Promise<T> {
  return page.evaluate(
    ([n, a]) => (window as unknown as Record<string, (...x: unknown[]) => T>)[n]?.(...a) as T,
    [name, args] as const,
  );
}

/** Taps where a ?test hook says something is on the screen. */
async function tapAt(page: Page, name: string, ...args: unknown[]): Promise<void> {
  const at = await call<[number, number] | null>(page, name, ...args);
  if (!at) throw new Error(`${name} has nothing on the screen`);
  await page.mouse.click(at[0], at[1]);
}

test(
  'her photo wall: a tap opens a photo big, its names said in turn, and another puts it back',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'said');
    await page.goto('/?named&test&photos=2');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'atHome');
    await expect(body).toHaveAttribute('data-room', 'home');
    // Both families' photos drawn on her wall.
    await expect(body).toHaveAttribute('data-photos-drawn', '2', { timeout: 20_000 });
    const before = (await tagSeen(page, 'said')).length;
    await tapAt(page, 'photoOnScreen', 0);
    await expect(body).toHaveAttribute('data-photo', '0');
    const names = page.locator('#photo .name');
    await expect(names).toHaveText(['Moontwinkle', 'Midnight', 'Sprinkles']);
    // Each name said, one after another.
    await expectSeen(page, 'said', 'name-moontwinkle', { from: before });
    await expectSeen(page, 'said', 'name-midnight', { from: before });
    await expectSeen(page, 'said', 'name-sprinkles', { from: before });
    const said = (await tagSeen(page, 'said')).slice(before);
    expect(said.indexOf('name-moontwinkle')).toBeLessThan(said.indexOf('name-midnight'));
    expect(said.indexOf('name-midnight')).toBeLessThan(said.indexOf('name-sprinkles'));
    // A tap on a name says it again; the photo stays open.
    const again = (await tagSeen(page, 'said')).length;
    await names.filter({ hasText: 'Midnight' }).click();
    await expectSeen(page, 'said', 'name-midnight', { from: again });
    await expect(body).toHaveAttribute('data-photo', '0');
    // A tap anywhere else puts it back on the wall.
    await page.mouse.click(20, 20);
    await expect(body).not.toHaveAttribute('data-photo');
    await expect(body).toHaveAttribute('data-room', 'home');
    // The second family's photo, their names those they came with.
    await tapAt(page, 'photoOnScreen', 1);
    await expect(body).toHaveAttribute('data-photo', '1');
    await expect(names).toHaveText(['Clover', 'Biscuit', 'Daisy']);
    expect(errors).toEqual([]);
  },
);

test(
  'the picker shows married ones, greyed with a ring; a tap shows the partner and the owl says so',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'said');
    // (At the real pace: the partner shows a few seconds, time to look at it.)
    await page.goto('/?named&test&photos=2');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'atArch');
    await expect(body).toHaveAttribute('data-wedding-card', 'pick');
    // Everyone married but the second family's grown foal: never a blank picker.
    const card = page.locator('#wedding');
    await expect(card.locator('[data-bride]')).toHaveCount(5);
    await expect(card.locator('[data-bride][data-married]')).toHaveCount(4);
    await expect(card.locator('[data-bride="guest3"]')).not.toHaveAttribute('data-married');
    await expect(card.locator('[data-married] .ring')).toHaveCount(4);
    // A married one: just it and its partner, a heart between them, and the owl says so.
    const before = (await tagSeen(page, 'said')).length;
    await card.locator('[data-bride="first"]').click();
    await expect(body).toHaveAttribute('data-wedding-married', 'first');
    await expect(card.locator('[data-bride]')).toHaveCount(2);
    await expect(card.locator('[data-bride="midnight"]')).toHaveCount(1);
    await expect(card.locator('.heart')).toHaveCount(1);
    await expectSeen(page, 'said', 'owl-wed-married', { from: before });
    // Nobody marries; then the picker's as it was.
    await expect(body).not.toHaveAttribute('data-wedding-married', { timeout: 10_000 });
    await expect(body).toHaveAttribute('data-wedding-card', 'pick');
    await expect(card.locator('[data-bride]')).toHaveCount(5);
    expect(await call<number>(page, 'photos')).toBe(2);
    expect(errors).toEqual([]);
  },
);

test(
  'a wedding ends with the family photo: a flash, it slides off, and it hangs on her wall',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'snap');
    await watchTag(page, 'said');
    await page.goto('/?named&test&guests=1&quick');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'atArch');
    await expect(body).toHaveAttribute('data-wedding-card', 'pick');
    await page.locator('#wedding [data-bride="first"]').click();
    await page.locator('#wedding [data-bride="midnight"]').click();
    await expect(body).toHaveAttribute('data-wedding', 'garland', { timeout: 40_000 });
    await tapAt(page, 'garlandAt');
    await expect(body).toHaveAttribute('data-wedding', 'naming', { timeout: 30_000 });
    await page.locator('#naming').getByRole('button', { name: 'Jellybean' }).click();
    await page.locator('#naming').getByRole('button', { name: 'Keep this name' }).click();
    // The owl calls them together; the flash; the photo; it slides off; they go home.
    await expectSeen(page, 'said', 'owl-wed-snap');
    await expectSeen(page, 'snap', 'flash');
    await expectSeen(page, 'snap', 'show');
    await expectSeen(page, 'snap', 'slide');
    await expect(body).not.toHaveAttribute('data-wedding', { timeout: 20_000 });
    expect(await call<number>(page, 'photos')).toBe(1);
    // On her wall at home, drawn from what was saved.
    await call(page, 'atHome');
    await expect(body).toHaveAttribute('data-room', 'home');
    await expect(body).toHaveAttribute('data-photos-drawn', '1', { timeout: 20_000 });
    await tapAt(page, 'photoOnScreen', 0);
    await expect(page.locator('#photo .name')).toHaveText(['Moontwinkle', 'Midnight', 'Jellybean']);
    expect(errors).toEqual([]);
  },
);
