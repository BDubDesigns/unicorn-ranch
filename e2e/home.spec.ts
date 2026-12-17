import { expect, test, type Page } from '@playwright/test';
import { tagSeen, watchTag } from './seen';
import { hero } from '../src/data/hero';
import { wardrobe } from '../src/data/wardrobe';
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

/** Where her mirror's glass is on the screen (CSS px), from its ?test hook. */
async function mirrorOnScreen(page: Page): Promise<[number, number]> {
  const at = await page.evaluate(() =>
    (window as unknown as { mirrorOnScreen: () => [number, number] | null }).mirrorOnScreen(),
  );
  if (!at) throw new Error('Her mirror is not on the screen');
  return at;
}

/** Straight into her room (from its ?test hook), and up to her mirror with a tap on its glass. */
async function atMirror(page: Page): Promise<void> {
  const body = page.locator('body');
  await page.evaluate(() => {
    (window as unknown as { atHome: () => void }).atHome();
  });
  await expect(body).toHaveAttribute('data-room', 'home');
  const [x, y] = await mirrorOnScreen(page);
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-room', 'homeMirror');
  await expect(body).toHaveAttribute('data-home', 'mirror');
}

/** What her mirror's buttons offer, in order. */
async function offered(page: Page): Promise<(string | undefined)[]> {
  return page
    .locator('#mirror-tools .wear')
    .evaluateAll((buttons) => buttons.map((b) => (b as HTMLElement).dataset['wear']));
}

test('a tap on her house walks her to her door and in; the door button brings her out', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await watchTag(page, 'house-door');
  await page.goto('/?named&new&test');
  await expectReady(body);
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  const [x, y] = ((await body.getAttribute('data-map-house')) ?? '').split(',').map(Number);
  await page.mouse.click(x ?? 0, y ?? 0);
  await expect(body).toHaveAttribute('data-goal', 'house');
  // She walks to her door; it swings open, and through a fade the camera's in her room. (The swing
  // is too quick to poll for on a slow machine, so the page records it.)
  await expect(body).toHaveAttribute('data-room', 'home', { timeout: 30_000 });
  expect((await tagSeen(page, 'house-door')).slice(0, 2)).toEqual(['opening', 'open']);
  await expect(body).toHaveAttribute('data-home', 'room');
  // No mirror buttons till she's at the mirror; the door button takes her out.
  await expect(page.locator('#mirror-tools')).toBeHidden();
  await page.getByRole('button', { name: 'Go out' }).click();
  await expect(body).not.toHaveAttribute('data-home');
  await expect(body).not.toHaveAttribute('data-house-door');
  await expect(body).not.toHaveAttribute('data-room');
  await expect(body).toHaveAttribute('data-camera', 'follow');
  expect(errors).toEqual([]);
});

test('her mirror offers her starters in a new game, and she can change into them', async ({
  page,
}) => {
  // (Brandon, Dec 13: "so she can actually change between outfits if she walks in the house at the
  // beginning of the game".)
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test');
  await expectReady(body);
  await atMirror(page);
  expect(await offered(page)).toEqual([
    ...wardrobe.starters.hair.map((h) => `hair:${h}`),
    ...wardrobe.starters.shirts.map((s) => `shirt:${s}`),
    ...wardrobe.starters.umbrellas.map((u) => `umbrella:${u}`),
  ]);
  await page.locator('[data-wear="shirt:name"]').click();
  await expect(body).toHaveAttribute('data-shirt', 'name');
  await page.locator('[data-wear="hair:ponytail"]').click();
  await expect(body).toHaveAttribute('data-hair', 'ponytail');
  await page.locator(`[data-wear="shirt:${hero.shirt}"]`).click();
  await expect(page.locator(`[data-wear="shirt:${hero.shirt}"]`)).toHaveAttribute('data-on', '');
  expect(errors).toEqual([]);
});

test(
  'at her mirror she puts on a shirt and hair she has earned, and wears them on the ranch',
  { tag: ['@wide', '@sideways'] },
  async ({ page }) => {
    const errors = watchErrors(page);
    const body = page.locator('body');
    // Two sticker-book prizes in her closet (the test link grants them).
    await page.goto('/?named&new&test&closet=loose,sunny');
    await expectReady(body);
    await expect(body).toHaveAttribute('data-shirt', hero.shirt);
    await atMirror(page);
    // Hair styles in one row, shirts in the next, then her umbrellas, in the order she got them.
    expect(await offered(page)).toEqual([
      ...wardrobe.starters.hair.map((h) => `hair:${h}`),
      'hair:loose',
      ...wardrobe.starters.shirts.map((s) => `shirt:${s}`),
      'shirt:sunny',
      ...wardrobe.starters.umbrellas.map((u) => `umbrella:${u}`),
    ]);
    // A tap puts it on her doll (and her reflection) at once, and the unicorn's picture of her.
    await page.locator('[data-wear="shirt:sunny"]').click();
    await expect(body).toHaveAttribute('data-shirt', 'sunny');
    await expect(page.locator('[data-wear="shirt:sunny"]')).toHaveAttribute('data-on', '');
    await page.locator('[data-wear="hair:loose"]').click();
    await expect(body).toHaveAttribute('data-hair', 'loose');
    await expect(body).toHaveAttribute('data-likeness', 'loose sunny');
    // ✓ back to her room, then out of her door.
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(body).toHaveAttribute('data-home', 'room');
    await page.getByRole('button', { name: 'Go out' }).click();
    await expect(body).not.toHaveAttribute('data-home');
    await expect(body).toHaveAttribute('data-camera', 'follow');
    // On the ranch in her new look, and still in it after a reload (it's saved).
    await expect(body).toHaveAttribute('data-shirt', 'sunny');
    await expect(body).toHaveAttribute('data-hair', 'loose');
    await page.goto('/?named&test');
    await expectReady(body);
    await expect(body).toHaveAttribute('data-shirt', 'sunny');
    await expect(body).toHaveAttribute('data-hair', 'loose');
    expect(errors).toEqual([]);
  },
);

test('a ?pose= link pins the dance pose she twirls in at her mirror', async ({ page }) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test&closet=sunny&pose=swirl');
  await expectReady(body);
  await atMirror(page);
  // Standing at her mirror, she isn't posing.
  await expect(body).not.toHaveAttribute('data-pose');
  // Each new thing she puts on, she twirls in the pinned pose, then her arms and legs come back.
  for (const shirt of ['sunny', hero.shirt]) {
    await page.locator(`[data-wear="shirt:${shirt}"]`).click();
    await expect(body).toHaveAttribute('data-pose', 'swirl');
    await expect(body).not.toHaveAttribute('data-pose', { timeout: 10_000 });
  }
  expect(errors).toEqual([]);
});
