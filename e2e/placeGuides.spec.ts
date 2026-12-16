import { expect, test, type Page } from '@playwright/test';
import { standPoint } from '../src/core/walk';
import { loadGameData } from '../src/data';
import { inside, room, touch } from './greenhouse';
import { unwrap } from './prize';
import { expectReady } from './ready';

/**
 * First-time guides for the places (queue 40): the first time she's in the orchard, her house,
 * the greenhouse or the sticker book (or her first seed, her first full row), Dad walks her
 * through it, what to tap glowing. `?guide=` leaves just that one untaught.
 */
const data = loadGameData();
const { places } = data.guides;
const body = (page: Page) => page.locator('body');

/** Collects console errors and uncaught exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Calls a ?test hook. */
async function call(page: Page, hook: string, ...args: unknown[]): Promise<unknown> {
  return page.evaluate(
    ([name, a]) =>
      (window as unknown as Record<string, (...x: unknown[]) => unknown>)[name]?.(...a),
    [hook, args] as const,
  );
}

/** A ?test hook's point on the screen. */
async function onScreen(page: Page, hook: string, ...args: unknown[]): Promise<[number, number]> {
  return ((await call(page, hook, ...args)) as [number, number] | undefined) ?? [0, 0];
}

/**
 * A hook's point once the camera's settled on it (two reads 250 ms apart within a pixel): she's
 * just been set down in the orchard, and the camera eases over to her.
 */
async function steadyOnScreen(
  page: Page,
  hook: string,
  ...args: unknown[]
): Promise<[number, number]> {
  let at = await onScreen(page, hook, ...args);
  await expect
    .poll(async () => {
      await page.waitForTimeout(250);
      const now = await onScreen(page, hook, ...args);
      const still = Math.hypot(now[0] - at[0], now[1] - at[1]) <= 1;
      at = now;
      return still;
    })
    .toBe(true);
  return at;
}

/** Dad's lines said so far, in order. */
async function said(page: Page): Promise<string[]> {
  const lines = (await call(page, 'said')) as { id: string }[];
  return lines.map((l) => l.id);
}

/** A first game with only this place's guide untaught; the map tapped once (sound on). */
async function openWith(page: Page, guide: string, extra = ''): Promise<void> {
  await page.goto(`/?named&new&test&guide=${guide}${extra}`);
  await expectReady(body(page));
}

/** Her taught list, as saved. */
async function savedTaught(page: Page): Promise<string> {
  return page.evaluate((k) => localStorage.getItem(k) ?? '', data.save.key);
}

test("the orchard: she walks in, the tree glows (Dad's line, not the plain one); tap it, the apples; one picked", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await openWith(page, 'orchard');
  await call(page, 'putHero', ...standPoint('tap', data));
  await expect(body(page)).toHaveAttribute('data-guide', 'orchard:on:tree');
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'tree', { timeout: 10_000 });
  expect(await said(page)).toContain(places.orchard.lines.tree.say);
  expect(await said(page)).not.toContain('orchard');
  const [tx, ty] = await steadyOnScreen(page, 'treeAt');
  await page.mouse.click(tx, ty);
  await expect(body(page)).toHaveAttribute('data-guide', 'orchard:on:apples', { timeout: 15_000 });
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'apples', { timeout: 10_000 });
  await expect.poll(() => said(page)).toContain(places.orchard.lines.apples.say);
  // An apple tapped: into her basket, Dad's praise, and it's over for good.
  await expect
    .poll(
      async () => {
        const [ax, ay] = await onScreen(page, 'appleAt', 0);
        await page.mouse.click(ax, ay);
        return body(page).getAttribute('data-guide');
      },
      { timeout: 15_000 },
    )
    .not.toBe('orchard:on:apples');
  await expect.poll(() => said(page)).toContain(places.orchard.praise);
  await expect(body(page)).not.toHaveAttribute('data-guide', /./, { timeout: 15_000 });
  await expect.poll(() => savedTaught(page), { timeout: 15_000 }).toContain('"orchard"');
  expect(errors).toEqual([]);
});

test('her house: the mirror glows; at it, her choices; tried on and back, the door glows', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await openWith(page, 'house', '&closet=loose');
  await call(page, 'atHome');
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'mirror', { timeout: 10_000 });
  expect(await said(page)).toContain(places.house.lines.mirror.say);
  const [mx, my] = await onScreen(page, 'mirrorOnScreen');
  await page.mouse.click(mx, my);
  await expect(body(page)).toHaveAttribute('data-guide', 'house:on:wear', { timeout: 10_000 });
  const choices = page.locator('#mirror-tools .wear');
  await expect(choices.first()).toHaveClass(/cued/);
  await page.locator('#mirror-tools .wear[data-wear="hair:loose"]').click();
  await expect(body(page)).toHaveAttribute('data-guide', 'house:on:tried');
  await expect(choices.first()).not.toHaveClass(/cued/);
  // Back from the mirror: the door out glows while Dad says so.
  await page.locator('#done').click();
  await expect(page.locator('#done')).toHaveClass(/cued/);
  await expect(page.locator('#done')).toHaveText('🚪');
  await expect.poll(() => said(page)).toContain(places.house.praise);
  await expect(body(page)).not.toHaveAttribute('data-guide', /./, { timeout: 15_000 });
  await expect(page.locator('#done')).not.toHaveClass(/cued/);
  expect(errors).toEqual([]);
});

test('the greenhouse: inside, the seeds glow; one planted, the can; out part way, it drops', async ({
  page,
}) => {
  await openWith(page, 'greenhouse', '&cropseeds=carrot');
  await call(page, 'atGreenhouse');
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'seeds', { timeout: 10_000 });
  await call(page, 'plantAt', 0, 0);
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'can');
  expect(await said(page)).toEqual(
    expect.arrayContaining([places.greenhouse.lines.seeds.say, places.greenhouse.lines.can.say]),
  );
  await page.locator('#done').click();
  await expect(body(page)).not.toHaveAttribute('data-guide', /./, { timeout: 15_000 });
  expect(await savedTaught(page)).not.toContain('"greenhouse"');
});

test("her first ripe strawberries: the jars glow, Dad's line; one tapped off, it's over", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await inside(page, '/?named&new&test&strawberries&guide=strawberry');
  await expect(body(page)).toHaveAttribute('data-guide', 'strawberry:on:berry', {
    timeout: 10_000,
  });
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'berry', { timeout: 10_000 });
  await expect(body(page)).toHaveAttribute('data-spot-glow', '------OO');
  expect(await said(page)).toContain(places.strawberry.lines.berry.say);
  const jar = data.greenhouse.beds.findIndex((bed) => bed.crop === places.strawberry.crop);
  const cdp = await page.context().newCDPSession(page);
  const at = await room(page, 'berry', jar, 1, 0);
  await touch(cdp, page, at, at, { moves: 1 });
  await expect(body(page)).toHaveAttribute('data-treats', 'strawberry:1');
  await expect(body(page)).not.toHaveAttribute('data-guide', /./, { timeout: 15_000 });
  await expect.poll(() => savedTaught(page), { timeout: 15_000 }).toContain('"strawberry"');
  expect(errors).toEqual([]);
});

test('her first seed: a plot glows; at it, the shovel in the tray', async ({ page }) => {
  await openWith(page, 'plant', '&seed=green');
  // In the orchard by the red tree, ✓ back to walking round (as planting.spec does).
  await call(page, 'atTree');
  await expect(body(page)).toHaveAttribute('data-picking', '');
  await page.getByRole('button', { name: 'Done' }).click({ force: true });
  await expect(body(page)).toHaveAttribute('data-camera', 'follow');
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'plot', { timeout: 10_000 });
  const [px, py] = await steadyOnScreen(page, 'plotAt', 0);
  await page.mouse.click(px, py);
  await expect(body(page)).toHaveAttribute('data-guide', 'plant:on:dig', { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Shovel' })).toHaveClass(/cued/);
  expect(await said(page)).toEqual(
    expect.arrayContaining([places.plant.lines.plot.say, places.plant.lines.dig.say]),
  );
});

test("the sticker book: the picks glow; one stuck, Dad's row line; a full row, the prize's ✓", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  // (And the prize's, untaught too.)
  await openWith(page, 'book,prize');
  await page.getByRole('button', { name: 'Map' }).click();
  await call(page, 'giveStars', data.stickers.perRow);
  await call(page, 'atSchool');
  await expect(body(page)).toHaveAttribute('data-lesson', 'hello', { timeout: 15_000 });
  await page.getByRole('button', { name: 'Sticker book' }).click();
  await expect(body(page)).toHaveAttribute('data-guide', 'book:on:pick', { timeout: 10_000 });
  await expect(page.locator('#book .picks')).toHaveClass(/cued/, { timeout: 10_000 });
  await call(page, 'stickFirst');
  await expect.poll(() => said(page)).toContain(places.book.praise);
  await expect(page.locator('#book .picks')).not.toHaveClass(/cued/);
  // The rest of the row (as if dragged): its prize box comes tied (queue 42), Dad says to pull the
  // ribbon and its tail glows; pulled loose, the box falls open, and once its ✓ is in, it glows.
  for (let i = 1; i < data.stickers.perRow; i++) await call(page, 'stickFirst');
  await expect(body(page)).toHaveAttribute('data-guide', /^prize:/, { timeout: 15_000 });
  await expect(page.locator('#book .prize .tail')).toHaveClass(/cued/, { timeout: 10_000 });
  expect(await said(page)).toContain(places.prize.lines.ribbon.say);
  await unwrap(page);
  await expect(page.locator('#book .take')).toHaveClass(/cued/, { timeout: 10_000 });
  await page.locator('#book .take').click();
  await expect(body(page)).not.toHaveAttribute('data-guide', /./, { timeout: 15_000 });
  expect(errors).toEqual([]);
});

test("a building she hasn't been in glows and Dad calls her over; tapped, she goes, it stops", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await openWith(page, 'schoolVisit');
  // Not on the screen from where she starts: it waits. Over by the yard, it comes.
  await page.waitForTimeout((data.guides.invites.afterS + 1) * 1000);
  await expect(body(page)).not.toHaveAttribute('data-invite', /./);
  await call(page, 'putHero', 3.2, 0.6);
  await expect(body(page)).toHaveAttribute('data-invite', 'school', { timeout: 10_000 });
  expect(await said(page)).toContain(data.guides.invites.lines.school.say);
  const [x, y] = await steadyOnScreen(page, 'buildingOnScreen', 'school');
  await page.mouse.click(x, y);
  await expect(body(page)).not.toHaveAttribute('data-invite', /./, { timeout: 10_000 });
  await expect(body(page)).toHaveAttribute('data-lesson', /./, { timeout: 20_000 });
  await expect.poll(() => savedTaught(page), { timeout: 15_000 }).toContain('"schoolVisit"');
  expect(errors).toEqual([]);
});
