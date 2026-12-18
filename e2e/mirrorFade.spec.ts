import { expect, test, type Page } from '@playwright/test';
import { rawGameData } from '../src/data';
import { expectReady } from './ready';
import { expectSeen, tagSeen, watchTag } from './seen';

/**
 * Her mirror's rows fade while she shows off what she picked (core/mirrorFade.ts, data's
 * home.fade; Brandon, Dec 17): <body>'s data-mirror-fade is "out" while the rows dim, "faded"
 * while they stay dim through her twirl (or her umbrella's turn), "in" while they come back, and
 * none when solid. A tap on a dim button works at once.
 */
const body = (page: Page) => page.locator('body');
const { opacity } = rawGameData.home.fade;

interface Hooks {
  atHome: () => void;
  mirrorOnScreen: () => [number, number] | null;
}

async function atMirror(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as Hooks).atHome();
  });
  await expect(body(page)).toHaveAttribute('data-room', 'home');
  const at = await page.evaluate(() => (window as unknown as Hooks).mirrorOnScreen());
  if (!at) throw new Error('Her mirror is not on the screen');
  await page.mouse.click(at[0], at[1]);
  await expect(body(page)).toHaveAttribute('data-room', 'homeMirror');
}

/** How see-through a button's row is (1 solid), as the page draws it. */
async function opacityOf(page: Page, selector: string): Promise<number> {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const shelf = el.closest('.shelf') ?? el;
      return Number(getComputedStyle(shelf).opacity);
    });
}

/**
 * Notes, every frame it changes, whether the page ever showed a twirl or an umbrella's turn with
 * the rows not dim (it must not).
 */
async function watchNeverSolidWhileShowingOff(page: Page): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { solidWhileTurning: boolean }).solidWhileTurning = false;
    new MutationObserver(() => {
      const tags = document.body.dataset;
      const showing = tags['pose'] !== undefined || tags['umbrellaTurning'] !== undefined;
      const dim = tags['mirrorFade'] === 'out' || tags['mirrorFade'] === 'faded';
      if (showing && !dim)
        (window as unknown as { solidWhileTurning: boolean }).solidWhileTurning = true;
    }).observe(document, { attributes: true, subtree: true });
  });
}

test(
  'a shirt she picks dims her mirror’s rows through her twirl, a dim tab still works, then they come back solid',
  { tag: '@sideways' },
  async ({ page }) => {
    await watchTag(page, 'mirror-fade');
    await watchNeverSolidWhileShowingOff(page);
    await page.goto('/?named&new&test&closet=all');
    await expectReady(body(page));
    await atMirror(page);
    // Looking in the mirror starts solid: nothing's been picked.
    await page.waitForTimeout(500);
    await expect(body(page)).not.toHaveAttribute('data-mirror-fade');
    expect(await opacityOf(page, '[data-wear^="drawer:"]')).toBe(1);
    // She picks a shirt: the rows dim and stay dim.
    await page.locator('[data-wear^="shirt:"]:not([data-on])').first().click();
    await expectSeen(page, 'mirror-fade', 'faded', { timeout: 10_000 });
    expect(await opacityOf(page, '[data-wear^="drawer:"]')).toBeCloseTo(opacity, 1);
    expect(await opacityOf(page, '[data-wear^="shirt:"]')).toBeCloseTo(opacity, 1);
    expect(await opacityOf(page, '[data-wear^="hair:"]')).toBeCloseTo(opacity, 1);
    // The ✓ stays solid.
    await expect(page.getByRole('button', { name: 'Done' })).toHaveCSS('opacity', '1');
    // A tap on a dim tab opens its drawer at once.
    const other = page.locator('[data-wear^="drawer:"]:not([data-on])').first();
    const name = await other.getAttribute('data-wear');
    await other.click({ timeout: 2000 });
    await expect(page.locator(`[data-wear="${name ?? ''}"]`)).toHaveAttribute('data-on', '');
    // The rows come back slowly, and end solid.
    await expectSeen(page, 'mirror-fade', 'in', { timeout: 10_000 });
    await expect(body(page)).not.toHaveAttribute('data-mirror-fade', { timeout: 15_000 });
    expect(await opacityOf(page, '[data-wear^="drawer:"]')).toBe(1);
    // Never was a twirl drawn with the rows solid.
    expect(
      await page.evaluate(
        () => (window as unknown as { solidWhileTurning: boolean }).solidWhileTurning,
      ),
    ).toBe(false);
  },
);

test('picking again while the rows are coming back dims them again', async ({ page }) => {
  await watchTag(page, 'mirror-fade');
  await page.goto('/?named&new&test&closet=all');
  await expectReady(body(page));
  await atMirror(page);
  await page.locator('[data-wear^="shirt:"]:not([data-on])').first().click();
  await expectSeen(page, 'mirror-fade', 'in', { timeout: 10_000 });
  const from = (await tagSeen(page, 'mirror-fade')).length;
  await page.locator('[data-wear^="shirt:"]:not([data-on])').first().click();
  await expect.poll(async () => (await tagSeen(page, 'mirror-fade')).slice(from)).toContain('out');
  await expectSeen(page, 'mirror-fade', 'faded', { from, timeout: 10_000 });
});

test('a tap on the shirt she is already wearing changes nothing, so the rows stay solid', async ({
  page,
}) => {
  await page.goto('/?named&new&test&closet=all');
  await expectReady(body(page));
  await atMirror(page);
  await page.locator('[data-wear^="shirt:"][data-on]').first().click();
  await page.waitForTimeout(700);
  await expect(body(page)).not.toHaveAttribute('data-mirror-fade');
});

test('an umbrella she picks dims the rows through its turn, and they come back after', async ({
  page,
}) => {
  await watchTag(page, 'mirror-fade');
  await watchNeverSolidWhileShowingOff(page);
  await page.goto(
    '/?named&new&test&closet=sunny&umbrellas=umbrella-christmas-1,umbrella-valentines-1',
  );
  await expectReady(body(page));
  await atMirror(page);
  await page.locator('[data-wear="kind:umbrellas"]').click();
  await page.waitForTimeout(400);
  await expect(body(page)).not.toHaveAttribute('data-mirror-fade');
  await page.locator('[data-wear="umbrella-drawer:christmas"]').click();
  await page.locator('[data-wear="umbrella:umbrella-christmas-1"]').click();
  await expectSeen(page, 'mirror-fade', 'faded', { timeout: 10_000 });
  // The switch between shirts and umbrellas stays solid.
  expect(await opacityOf(page, '[data-wear="kind:umbrellas"]')).toBe(1);
  await expectSeen(page, 'mirror-fade', 'in', { timeout: 15_000 });
  await expect(body(page)).not.toHaveAttribute('data-mirror-fade', { timeout: 15_000 });
  expect(
    await page.evaluate(
      () => (window as unknown as { solidWhileTurning: boolean }).solidWhileTurning,
    ),
  ).toBe(false);
});
