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

/**
 * What her mirror's buttons offer, in order: the clothes (hair, shirts). Not the two kind buttons
 * at the top (shirts / umbrellas: she has three umbrellas from the start, so they're always there),
 * which have a test of their own, e2e/umbrella.spec.ts.
 */
async function offered(page: Page): Promise<(string | undefined)[]> {
  const wears = await page
    .locator('#mirror-tools .wear')
    .evaluateAll((buttons) => buttons.map((b) => (b as HTMLElement).dataset['wear']));
  return wears.filter((w) => !w?.startsWith('kind:'));
}

/** The shirts of a set among `names`, in order (a drawer's, from the data). */
function drawerShirts(set: string, names: readonly string[]): string[] {
  return names.filter(
    (name) => (wardrobe.shirts as Record<string, { set: string }>)[name]?.set === set,
  );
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
  // Her hair and her everyday shirts (all her starters), in the one drawer she has: no tabs to
  // tap while there's nothing else to open.
  expect(await offered(page)).toEqual([
    ...wardrobe.starters.hair.map((h) => `hair:${h}`),
    ...wardrobe.starters.shirts.map((s) => `shirt:${s}`),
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
    // Hair styles in one row, shirts in the next (the sticker prize an everyday one), in the order
    // she got them.
    expect(await offered(page)).toEqual([
      ...wardrobe.starters.hair.map((h) => `hair:${h}`),
      'hair:loose',
      ...wardrobe.starters.shirts.map((s) => `shirt:${s}`),
      'shirt:sunny',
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

/** A button's (or row's) box, in CSS px. */
const rect = (el: ReturnType<Page['locator']>): Promise<DOMRect> =>
  el.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect);

/** Whether two boxes are clear of each other. */
const apart = (a: DOMRect, b: DOMRect): boolean =>
  a.right <= b.left + 0.5 ||
  b.right <= a.left + 0.5 ||
  a.bottom <= b.top + 0.5 ||
  b.bottom <= a.top + 0.5;

/** Her mirror's rows: each whole on the screen and clear of each other and of the ✓. */
async function expectRowsClear(page: Page): Promise<void> {
  const screen = page.viewportSize();
  const rows = await page.locator('#mirror-tools .shelf').all();
  const boxes = await Promise.all(rows.map((row) => rect(row)));
  const done = await rect(page.getByRole('button', { name: 'Done' }));
  for (const [i, box] of boxes.entries()) {
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(screen?.width ?? 0);
    expect(box.bottom).toBeLessThanOrEqual(screen?.height ?? 0);
    expect(apart(box, done)).toBe(true);
    for (const other of boxes.slice(i + 1)) expect(apart(box, other)).toBe(true);
  }
}

/**
 * Taps a row's right arrow and waits for the (smooth) scroll it starts to come to rest; the arrow
 * may be on its way out as the row ends, so it's looked at again at rest, not before.
 */
async function scrollOn(row: ReturnType<Page['locator']>): Promise<void> {
  const rail = row.locator('.rail');
  const before = await rail.evaluate((node) => node.scrollLeft);
  await row.locator('.scroll-arrow[data-way="right"]').click();
  await expect.poll(() => rail.evaluate((node) => node.scrollLeft)).toBeGreaterThan(before);
  let last = -1;
  await expect
    .poll(
      async () => {
        const now = await rail.evaluate((node) => node.scrollLeft);
        const rest = now === last;
        last = now;
        return rest;
      },
      { intervals: [150] },
    )
    .toBe(true);
}

/** The shirts her open drawer shows, in order. */
async function shownShirts(page: Page): Promise<string[]> {
  return page
    .locator('#mirror-tools .shelf[data-row="shirt"] .wear')
    .evaluateAll((buttons) => buttons.map((b) => (b as HTMLElement).dataset['wear'] ?? ''));
}

test(
  'her shirts are in drawers: a tab for each set she has one of, a tap opens it, and what fits has no arrows',
  { tag: ['@wide', '@sideways'] },
  async ({ page }) => {
    // (Brandon, Dec 17: "all the Halloween under a pumpkin label that you tap to expand".)
    const errors = watchErrors(page);
    const body = page.locator('body');
    const christmas = Object.keys(wardrobe.shirts).filter((name) => name.startsWith('christmas-'));
    await page.goto(`/?named&new&test&closet=${christmas.join(',')}`);
    await expectReady(body);
    await atMirror(page);
    // Her everyday ones and Christmas's, and she wears an everyday one: that drawer is open.
    const tabs = page.locator('#mirror-tools [data-wear^="drawer:"]');
    await expect(tabs).toHaveCount(2);
    await expect(page.locator('[data-wear="drawer:everyday"]')).toHaveAttribute('data-on', '');
    await expect(page.locator('[data-wear="drawer:christmas"]')).not.toHaveAttribute('data-on');
    expect(await shownShirts(page)).toEqual(
      drawerShirts('everyday', wardrobe.starters.shirts).map((s) => `shirt:${s}`),
    );
    // A tap on the Christmas tab opens it: its five, and the arrows aren't there (they fit).
    await page.locator('[data-wear="drawer:christmas"]').click();
    await expect(page.locator('[data-wear="drawer:christmas"]')).toHaveAttribute('data-on', '');
    expect(await shownShirts(page)).toEqual(christmas.map((s) => `shirt:${s}`));
    expect(await shownShirts(page)).toHaveLength(5);
    await expect(page.locator('#mirror-tools [data-arrows]')).toHaveCount(0);
    await expect(page.locator('#mirror-tools .scroll-arrow:visible')).toHaveCount(0);
    await expectRowsClear(page);
    // She puts one on: it's on her, and the drawer stays open.
    await page.locator('[data-wear="shirt:christmas-3"]').click();
    await expect(body).toHaveAttribute('data-shirt', 'christmas-3');
    await expect(page.locator('[data-wear="shirt:christmas-3"]')).toHaveAttribute('data-on', '');
    await expect(page.locator('[data-wear="drawer:christmas"]')).toHaveAttribute('data-on', '');
    // Back from her door, the drawer holding what she wears is the open one.
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(body).toHaveAttribute('data-home', 'room');
    const [x, y] = await mirrorOnScreen(page);
    await page.mouse.click(x, y);
    await expect(body).toHaveAttribute('data-home', 'mirror');
    await expect(page.locator('[data-wear="drawer:christmas"]')).toHaveAttribute('data-on', '');
    expect(errors).toEqual([]);
  },
);

test(
  'a ?closet=all link opens every drawer, and a row too long for the screen scrolls with arrows',
  { tag: ['@wide', '@sideways'] },
  async ({ page }) => {
    // (Design Lab, Dec 17: 35 shirts in one row covered her; now each set is a drawer, and a row
    // with more than fits is one rail with the stable's arrows each side.)
    const errors = watchErrors(page);
    const body = page.locator('body');
    await page.goto('/?named&new&test&closet=all');
    await expectReady(body);
    await atMirror(page);
    const sets = wardrobe.sets.shirts.map((set) => set.id);
    const tabs = page.locator('#mirror-tools [data-wear^="drawer:"]');
    await expect(tabs).toHaveCount(sets.length);
    expect(
      await tabs.evaluateAll((buttons) => buttons.map((b) => (b as HTMLElement).dataset['wear'])),
    ).toEqual(sets.map((id) => `drawer:${id}`));
    // The tabs are more than fit in a row: arrows, the right one first. A tap scrolls the row on,
    // till the last tab is whole in view and only the left arrow's left.
    const tabRow = page.locator('#mirror-tools .shelf[data-row="drawers"]');
    await expect(tabRow).toHaveAttribute('data-arrows', 'right');
    const lastTab = page.locator(`[data-wear="drawer:${sets.at(-1) ?? ''}"]`);
    for (let i = 0; i < 12 && (await tabRow.getAttribute('data-arrows')) !== 'left'; i++) {
      await scrollOn(tabRow);
    }
    await expect(tabRow).toHaveAttribute('data-arrows', 'left');
    const [row, last] = [await rect(tabRow.locator('.rail')), await rect(lastTab)];
    expect(last.right).toBeLessThanOrEqual(row.right + 1);
    expect(last.left).toBeGreaterThanOrEqual(row.left - 1);
    // A tap on a tab (the last, scrolled to; and a middle one) opens that drawer with exactly its set's
    // shirts; a holiday's fit a row, so no arrows. (Every set's contents are a unit test: each
    // drawer's first look draws its pictures, slow in software GL on CI.)
    for (const id of [sets.at(-1) ?? '', sets[2] ?? '']) {
      await page.locator(`[data-wear="drawer:${id}"]`).click();
      await expect(page.locator(`[data-wear="drawer:${id}"]`)).toHaveAttribute('data-on', '');
      expect([...(await shownShirts(page))].sort()).toEqual(
        Object.entries(wardrobe.shirts)
          .filter(([, look]) => look.set === id)
          .map(([name]) => `shirt:${name}`)
          .sort(),
      );
      await expect(page.locator('#mirror-tools .shelf[data-row="shirt"]')).not.toHaveAttribute(
        'data-arrows',
      );
    }
    expect(errors).toEqual([]);
  },
);

// (Upright only: sideways the shirts' block is four columns wide, which holds more of them.)
test('a drawer with more shirts than fit scrolls along to its last, which she wears', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test&closet=all');
  await expectReady(body);
  await atMirror(page);
  await expectRowsClear(page);
  const shirts = drawerShirts('everyday', Object.keys(wardrobe.shirts));
  const last = shirts.at(-1) ?? '';
  const shelf = page.locator('#mirror-tools .shelf[data-row="shirt"]');
  await expect(shelf).toHaveAttribute('data-arrows', 'right');
  // The first is in view in the rail; the last is out of reach till she's scrolled on.
  const inRail = async (shirt: string): Promise<boolean> => {
    const [b, r] = [
      await rect(page.locator(`[data-wear="shirt:${shirt}"]`)),
      await rect(shelf.locator('.rail')),
    ];
    return (
      b.left >= r.left - 1 &&
      b.right <= r.right + 1 &&
      b.top >= r.top - 1 &&
      b.bottom <= r.bottom + 1
    );
  };
  expect(await inRail(shirts[0] ?? '')).toBe(true);
  expect(await inRail(last)).toBe(false);
  for (let i = 0; i < 6 && !(await inRail(last)); i++) await scrollOn(shelf);
  expect(await inRail(last)).toBe(true);
  // She wears it, and the row keeps its place when the buttons are rebuilt.
  await page.locator(`[data-wear="shirt:${last}"]`).click();
  await expect(body).toHaveAttribute('data-shirt', last);
  await expect(page.locator(`[data-wear="shirt:${last}"]`)).toHaveAttribute('data-on', '');
  expect(await inRail(last)).toBe(true);
  expect(errors).toEqual([]);
});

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
