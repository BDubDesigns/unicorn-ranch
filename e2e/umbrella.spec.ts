import { expect, test, type Page } from '@playwright/test';
import { pullRibbon } from './prize';
import { expectReady } from './ready';
import { expectSeen, tagSeen, watchTag } from './seen';

/**
 * Her umbrella (core/umbrella.ts, data/umbrella.ts): when it rains while she's out of doors she
 * opens the one she's chosen by herself, and shuts it as it clears; none indoors. And her
 * unicorns' reactions to the rain, and choosing a design at her mirror. In the tests there's no
 * weather unless asked for (?weather=rain). <body>'s data-umbrella is the design while it's up,
 * data-umbrella-phase "opening", "open" or "closing"; data-rain-react "shake" or "shiver" while
 * a unicorn's doing one.
 */
const body = (page: Page) => page.locator('body');
const rain = '/?named&new&test&weather=rain';

interface Hooks {
  weatherOn: (seconds: number) => void;
  atHome: () => void;
  atStable: () => void;
  mirrorOnScreen: () => [number, number] | null;
  outfit: () => { umbrella: string; closet: { shirts: string[]; umbrellas: string[] } };
}
/** Collects console errors and uncaught exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test(
  'at her mirror she holds the umbrella she picks, and it turns once about its stick; a shirt puts it away and then she twirls',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    await watchTag(page, 'pose');
    await watchTag(page, 'umbrella-phase');
    // Every frame's tags: did she ever twirl with the umbrella up?
    await page.addInitScript(() => {
      (window as unknown as { both: boolean }).both = false;
      new MutationObserver(() => {
        const tags = document.body.dataset;
        if (tags['pose'] !== undefined && tags['umbrella'] !== undefined) {
          (window as unknown as { both: boolean }).both = true;
        }
      }).observe(document, { attributes: true, subtree: true });
    });
    await page.goto(
      '/?named&new&test&closet=sunny&umbrellas=umbrella-christmas-1,umbrella-valentines-1',
    );
    await expectReady(body(page));
    await atMirror(page);
    // Nothing's picked yet: no umbrella, and her own twirl isn't going.
    await expect(body(page)).not.toHaveAttribute('data-umbrella');
    await page.locator('[data-wear="kind:umbrellas"]').click();
    // Switching the kind of drawers isn't a pick: still no umbrella.
    await page.waitForTimeout(300);
    await expect(body(page)).not.toHaveAttribute('data-umbrella');
    // Pick a design: she brings it up and opens it, then it turns (she does not).
    await page.locator('[data-wear="umbrella-drawer:christmas"]').click();
    await page.locator('[data-wear="umbrella:umbrella-christmas-1"]').click();
    await expect(body(page)).toHaveAttribute('data-umbrella', 'umbrella-christmas-1');
    await expectSeen(page, 'umbrella-phase', 'opening', { timeout: 5000 });
    await expect(body(page)).toHaveAttribute('data-umbrella-phase', 'open');
    expect((await tagSeen(page, 'pose')).filter((v) => v !== null)).toEqual([]);
    // It stays held (turned once, then still) while that's the last thing she picked.
    await page.waitForTimeout(2500);
    await expect(body(page)).not.toHaveAttribute('data-umbrella-turning');
    await expect(body(page)).toHaveAttribute('data-umbrella-phase', 'open');
    // Another design: still held, and the design changes, and it turns again.
    await page.locator('[data-wear="umbrella-drawer:valentines"]').click();
    await page.locator('[data-wear="umbrella:umbrella-valentines-1"]').click();
    await expect(body(page)).toHaveAttribute('data-umbrella', 'umbrella-valentines-1');
    await expect(body(page)).toHaveAttribute('data-umbrella-turning', '');
    await expect(body(page)).toHaveAttribute('data-umbrella-phase', 'open');
    await expect(body(page)).not.toHaveAttribute('data-umbrella-turning', { timeout: 10_000 });
    // A shirt: the umbrella's put away first, then she twirls (never with it up).
    await page.locator('[data-wear="kind:shirts"]').click();
    await expect(body(page)).toHaveAttribute('data-umbrella-phase', 'open');
    await page.locator('[data-wear="shirt:sunny"]').click();
    await expectSeen(page, 'umbrella-phase', 'closing', { timeout: 5000 });
    await expect(body(page)).not.toHaveAttribute('data-umbrella', { timeout: 5000 });
    await expect(body(page)).toHaveAttribute('data-pose', /.+/, { timeout: 5000 });
    // (The twirl waited: no frame had a pose and an umbrella both.)
    expect(await page.evaluate(() => (window as unknown as { both: boolean }).both)).toBe(false);
    await expect(body(page)).not.toHaveAttribute('data-pose', { timeout: 10_000 });
    expect(errors).toEqual([]);
  },
);

test('at her mirror an umbrella is put away as she leaves the mirror, and not held again when she is back', async ({
  page,
}) => {
  await page.goto('/?named&new&test&umbrellas=umbrella-christmas-1');
  await expectReady(body(page));
  await atMirror(page);
  await page.locator('[data-wear="kind:umbrellas"]').click();
  await page.locator('[data-wear="umbrella-drawer:christmas"]').click();
  await page.locator('[data-wear="umbrella:umbrella-christmas-1"]').click();
  await expect(body(page)).toHaveAttribute('data-umbrella-phase', 'open', { timeout: 5000 });
  // ✓ ("Done") back to her room puts it away; then out of her door.
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(body(page)).toHaveAttribute('data-home', 'room');
  await expect(body(page)).not.toHaveAttribute('data-umbrella', { timeout: 5000 });
  // Back at her mirror it isn't held again by itself (nothing's been picked).
  const at = await page.evaluate(() => (window as unknown as Hooks).mirrorOnScreen());
  if (!at) throw new Error('Her mirror is not on the screen');
  await page.mouse.click(at[0], at[1]);
  await expect(body(page)).toHaveAttribute('data-room', 'homeMirror');
  await page.waitForTimeout(800);
  await expect(body(page)).not.toHaveAttribute('data-umbrella');
});

test('rain at her mirror with a shirt as the last pick: the umbrella stays shut indoors', async ({
  page,
}) => {
  await page.goto('/?named&new&test&closet=sunny&weather=rain');
  await expectReady(body(page));
  await expect(body(page)).toHaveAttribute('data-rain', '100', { timeout: 20_000 });
  await atMirror(page);
  await page.locator('[data-wear="shirt:sunny"]').click();
  await page.waitForTimeout(1500);
  await expect(body(page)).not.toHaveAttribute('data-umbrella');
  await expect(body(page)).not.toHaveAttribute('data-umbrella-phase');
});

test('in the Christmas season rain wins over snow: the umbrella opens and the snow stops', async ({
  page,
}) => {
  const errors = watchErrors(page);
  // (The season's tests' own links: ?season=christmas, no greeting card to swallow a tap.)
  await page.goto('/?named&new&test&season=christmas&greeting=off&weather=rain');
  await expectReady(body(page));
  await expect(body(page)).toHaveAttribute('data-season', 'christmas');
  await expect(body(page)).toHaveAttribute('data-rain', '100', { timeout: 20_000 });
  await expect(body(page)).toHaveAttribute('data-umbrella-phase', 'open', { timeout: 10_000 });
  // The season's snow eases out as the rain comes in (core/seasons.ts `snowfall`): none now.
  await expect(body(page)).not.toHaveAttribute('data-snow');
  // The rain over (the shower's rest at once), the snow comes back and her umbrella goes.
  await page.evaluate(() => {
    (window as unknown as Hooks).weatherOn(600);
  });
  await expect(body(page)).not.toHaveAttribute('data-umbrella', { timeout: 10_000 });
  await expect(body(page)).toHaveAttribute('data-snow', /^\d+$/, { timeout: 10_000 });
  expect(errors).toEqual([]);
});

test(
  'it rains out of doors: she opens her umbrella by herself, and shuts it when it clears',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    await watchTag(page, 'umbrella-phase');
    await page.goto(rain);
    await expectReady(body(page));
    // Dry to begin with, the shower coming in: no umbrella till it's hard enough, then it opens
    // (her arm comes up, the canopy springs open) and stays open while it pours.
    await expectSeen(page, 'umbrella-phase', 'opening', { timeout: 20_000 });
    await expect(body(page)).toHaveAttribute('data-umbrella-phase', 'open', { timeout: 10_000 });
    await expect(body(page)).toHaveAttribute('data-umbrella', 'rainbow');
    // The rest of the shower at once: the rain's over, and she shuts it.
    await page.evaluate(() => {
      (window as unknown as Hooks).weatherOn(60);
    });
    await expect(body(page)).toHaveAttribute('data-weather', 'rainbow');
    await expectSeen(page, 'umbrella-phase', 'closing', { timeout: 10_000 });
    await expect(body(page)).not.toHaveAttribute('data-umbrella');
    await expect(body(page)).not.toHaveAttribute('data-umbrella-phase');
    // (It opened, then shut: nothing else in between.)
    expect((await tagSeen(page, 'umbrella-phase')).filter((v) => v !== null)).toEqual([
      'opening',
      'open',
      'closing',
    ]);
    expect(errors).toEqual([]);
  },
);

test('none indoors: it shuts as she goes in, and stays shut in the rain', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(rain);
  await expectReady(body(page));
  await expect(body(page)).toHaveAttribute('data-umbrella-phase', 'open', { timeout: 30_000 });
  // Into her house: shut (the rain's no more on her), and not opened again in it.
  await page.evaluate(() => {
    (window as unknown as Hooks).atHome();
  });
  await expect(body(page)).toHaveAttribute('data-room', 'home');
  await expect(body(page)).not.toHaveAttribute('data-umbrella');
  await page.waitForTimeout(1_500);
  await expect(body(page)).not.toHaveAttribute('data-umbrella');
  await expect(body(page)).toHaveAttribute('data-weather', 'rain');
  // And the barn, the same.
  await page.evaluate(() => {
    (window as unknown as Hooks).atStable();
  });
  await expect(body(page)).toHaveAttribute('data-room', 'stable');
  await page.waitForTimeout(1_000);
  await expect(body(page)).not.toHaveAttribute('data-umbrella');
  expect(errors).toEqual([]);
});

test('a game that starts in the rain indoors never opens one', async ({ page }) => {
  await page.goto(rain);
  await expectReady(body(page));
  await page.evaluate(() => {
    (window as unknown as Hooks).atHome();
  });
  await expect(body(page)).toHaveAttribute('data-room', 'home');
  await page.evaluate(() => {
    (window as unknown as Hooks).weatherOn(10);
  });
  await page.waitForTimeout(1_500);
  await expect(body(page)).toHaveAttribute('data-weather', 'rain');
  await expect(body(page)).not.toHaveAttribute('data-umbrella');
});

test('she opens the one she has chosen, a design from her closet (?umbrella=)', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto(`${rain}&umbrella=umbrella-halloween-1`);
  await expectReady(body(page));
  await expect(body(page)).toHaveAttribute('data-umbrella-phase', 'open', { timeout: 30_000 });
  await expect(body(page)).toHaveAttribute('data-umbrella', 'umbrella-halloween-1');
  const { umbrella, closet } = await page.evaluate(() => (window as unknown as Hooks).outfit());
  expect(umbrella).toBe('umbrella-halloween-1');
  expect(closet.umbrellas).toEqual([
    'rainbow',
    'umbrella-base-1',
    'umbrella-base-2',
    'umbrella-halloween-1',
  ]);
  expect(errors).toEqual([]);
});

test(
  'now and then, in a hard rain, a unicorn shakes its head or shivers',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    await watchTag(page, 'rain-react');
    await page.goto(rain);
    await expectReady(body(page));
    // The first is due 5 to 9 s into the hard rain; a second, 9 to 18 s on.
    await expect
      .poll(async () => (await tagSeen(page, 'rain-react')).filter((v) => v !== null).length, {
        timeout: 40_000,
      })
      .toBeGreaterThan(0);
    const seen = (await tagSeen(page, 'rain-react')).filter((v) => v !== null);
    expect(['shake', 'shiver']).toContain(seen[0]);
    // It's only a look: the unicorn is the same one, still where the rules left it.
    await expect(body(page)).not.toHaveAttribute('data-care-ready');
    expect(errors).toEqual([]);
  },
);

test('there are no reactions in dry weather', async ({ page }) => {
  await watchTag(page, 'rain-react');
  await page.goto('/?named&new&test');
  await expectReady(body(page));
  await page.waitForTimeout(3_000);
  expect(await tagSeen(page, 'rain-react')).toEqual([]);
});

/** In her house, up at her mirror. */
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

/** What the mirror offers now, by data-wear. */
const wearing = (page: Page) =>
  page
    .locator('#mirror-tools .wear')
    .evaluateAll((buttons) => buttons.map((b) => (b as HTMLElement).dataset['wear']));

test('a new game has three umbrellas (her own and two everyday ones): the kind buttons are there, the shirts out', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&new&test');
  await expectReady(body(page));
  await atMirror(page);
  const wears = await wearing(page);
  expect(wears.filter((w) => w?.startsWith('kind:'))).toEqual(['kind:shirts', 'kind:umbrellas']);
  await expect(page.locator('[data-wear="kind:shirts"]')).toHaveAttribute('data-on', '');
  expect(wears.some((w) => w?.includes('umbrella:') || w?.startsWith('umbrella-drawer:'))).toBe(
    false,
  );
  await page.locator('[data-wear="kind:umbrellas"]').click();
  expect((await wearing(page)).filter((w) => w?.startsWith('umbrella:'))).toEqual([
    'umbrella:rainbow',
    'umbrella:umbrella-base-1',
    'umbrella:umbrella-base-2',
  ]);
  expect(errors).toEqual([]);
});

test(
  'her umbrellas are in drawers at her mirror, one kind out at a time: a button for shirts and one for umbrellas picks which',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?named&new&test&umbrellas=umbrella-christmas-1,umbrella-valentines-1');
    await expectReady(body(page));
    await atMirror(page);
    // Her shirts are out to begin with (the day-one mirror), and the two kind buttons say so.
    let wears = await wearing(page);
    expect(wears.filter((w) => w?.startsWith('kind:'))).toEqual(['kind:shirts', 'kind:umbrellas']);
    await expect(page.locator('[data-wear="kind:shirts"]')).toHaveAttribute('data-on', '');
    expect(wears.some((w) => w?.includes('umbrella:') || w?.startsWith('umbrella-drawer:'))).toBe(
      false,
    );
    expect(wears.some((w) => w?.startsWith('shirt:'))).toBe(true);
    // Hers (the umbrellas'): a tab for each set she has one of, the one she carries (everyday) open.
    await page.locator('[data-wear="kind:umbrellas"]').click();
    await expect(page.locator('[data-wear="kind:umbrellas"]')).toHaveAttribute('data-on', '');
    wears = await wearing(page);
    expect(wears.filter((w) => w?.startsWith('umbrella-drawer:'))).toEqual([
      'umbrella-drawer:everyday',
      'umbrella-drawer:christmas',
      'umbrella-drawer:valentines',
    ]);
    expect(wears.filter((w) => w?.startsWith('umbrella:'))).toEqual([
      'umbrella:rainbow',
      'umbrella:umbrella-base-1',
      'umbrella:umbrella-base-2',
    ]);
    // Her shirts are away while the umbrellas are out; her hair stays.
    expect(wears.some((w) => w?.startsWith('shirt:'))).toBe(false);
    expect(wears.some((w) => w?.startsWith('hair:'))).toBe(true);
    await expect(page.locator('[data-wear="umbrella:rainbow"]')).toHaveAttribute('data-on', '');
    await expect(page.locator('[data-wear="umbrella-drawer:everyday"]')).toHaveAttribute(
      'data-on',
      '',
    );
    // Open the Valentine's drawer: its umbrella is there, and it's the one she then carries.
    await page.locator('[data-wear="umbrella-drawer:valentines"]').click();
    const hearts = page.locator('[data-wear="umbrella:umbrella-valentines-1"]');
    await expect(hearts).toBeVisible();
    await expect(hearts).not.toHaveAttribute('data-on');
    wears = await wearing(page);
    expect(wears.filter((w) => w?.startsWith('umbrella:'))).toEqual([
      'umbrella:umbrella-valentines-1',
    ]);
    await hearts.click();
    await expect(hearts).toHaveAttribute('data-on', '');
    const { umbrella } = await page.evaluate(() => (window as unknown as Hooks).outfit());
    expect(umbrella).toBe('umbrella-valentines-1');
    // Back to the shirts: hers are as they were, and her hair and shirt unchanged.
    await page.locator('[data-wear="kind:shirts"]').click();
    await expect(page.locator('[data-wear="hair:pigtails"]')).toHaveAttribute('data-on', '');
    await expect(page.locator('[data-wear="shirt:rainbow"]')).toHaveAttribute('data-on', '');
    expect(errors).toEqual([]);
  },
);

test(
  'a holiday umbrella comes in its holiday’s box: the same ribbon, the umbrella in it, no voice line',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await page.goto(
      '/?named&new&test&since=2026-12-17&today=2027-11-26&holidayshirts=-&holidayumbrellas=thanksgiving:umbrella-thanksgiving-1',
    );
    await expectReady(body(page));
    await expect(body(page)).toHaveAttribute('data-book', 'prize', { timeout: 15_000 });
    await expect(body(page)).toHaveAttribute('data-prize', 'umbrella:umbrella-thanksgiving-1');
    // Its holiday's one box, with the umbrella its only item (the holiday's shirts are none here).
    await expect(body(page)).toHaveAttribute('data-gift', 'thanksgiving:umbrella-thanksgiving-1');
    await expect(page.locator('#book .spread')).toBeHidden();
    await pullRibbon(page);
    await expect(page.locator('#book .prize .picture.umbrella svg')).toBeVisible();
    await expect(body(page)).toHaveAttribute('data-unbox', 'shown', { timeout: 10_000 });
    // Dad has nothing new to say about it: none of his prize lines is said.
    const said = await page.evaluate(() =>
      (window as unknown as { said: () => { id: string }[] }).said().map((l) => l.id),
    );
    expect(said.filter((id) => id.startsWith('prize-'))).toEqual([]);
    await page.getByRole('button', { name: 'Yours!' }).click();
    await expect(body(page)).not.toHaveAttribute('data-book', /.*/);
    const { closet } = await page.evaluate(() => (window as unknown as Hooks).outfit());
    expect(closet.umbrellas).toContain('umbrella-thanksgiving-1');
    expect(errors).toEqual([]);
  },
);

test(
  'a holiday’s shirt and umbrella share its one box: the shirt first, one ✓ takes both',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await page.goto(
      '/?named&new&test&since=2026-12-17&today=2027-11-26&holidayshirts=thanksgiving:sunny&holidayumbrellas=thanksgiving:umbrella-thanksgiving-1',
    );
    await expectReady(body(page));
    await expect(body(page)).toHaveAttribute(
      'data-gift',
      'thanksgiving:sunny,umbrella-thanksgiving-1',
      { timeout: 15_000 },
    );
    await pullRibbon(page);
    await expect(page.locator('#book .prize .item .picture.umbrella svg')).toBeVisible();
    await expect(page.locator('#book .prize .item .picture.shirt svg')).toBeVisible();
    await expect(body(page)).toHaveAttribute('data-unbox', 'shown', { timeout: 10_000 });
    await page.getByRole('button', { name: 'Yours!' }).click();
    await expect(body(page)).not.toHaveAttribute('data-book', /.*/);
    const { closet } = await page.evaluate(() => (window as unknown as Hooks).outfit());
    expect(closet.umbrellas).toContain('umbrella-thanksgiving-1');
    expect(closet.shirts).toContain('sunny');
    expect(errors).toEqual([]);
  },
);

test('Dad’s “new shirt” line is kept for a shirt: silent over an umbrella-only box, said over the next box’s shirt', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const said = () =>
    page.evaluate(() =>
      (window as unknown as { said: () => { id: string }[] }).said().map((l) => l.id),
    );
  // Halloween (Oct 31) gives only an umbrella; Thanksgiving (Nov 25) a shirt.
  await page.goto(
    '/?named&new&test&since=2026-12-17&today=2027-11-26&holidayshirts=thanksgiving:sunny&holidayumbrellas=halloween:umbrella-halloween-1',
  );
  await expectReady(body(page));
  await expect(body(page)).toHaveAttribute('data-gift', 'halloween:umbrella-halloween-1', {
    timeout: 15_000,
  });
  await pullRibbon(page);
  await expect(body(page)).toHaveAttribute('data-unbox', 'shown', { timeout: 10_000 });
  expect((await said()).filter((id) => id.startsWith('prize-'))).toEqual([]);
  await page.getByRole('button', { name: 'Yours!' }).click();
  await expect(body(page)).toHaveAttribute('data-gift', 'thanksgiving:sunny', {
    timeout: 15_000,
  });
  await pullRibbon(page);
  await expect(body(page)).toHaveAttribute('data-unbox', 'shown', { timeout: 10_000 });
  await expect
    .poll(async () => (await said()).filter((id) => id === 'prize-shirt'))
    .toHaveLength(1);
  await page.getByRole('button', { name: 'Yours!' }).click();
  expect(errors).toEqual([]);
});

test('?umbrellacycle shows every design in turn in the rain, naming each', async ({ page }) => {
  const errors = watchErrors(page);
  await watchTag(page, 'umbrella');
  await page.goto(`${rain}&umbrellacycle=1`);
  await expectReady(body(page));
  await expect(body(page)).toHaveAttribute('data-umbrella-phase', 'open', { timeout: 30_000 });
  // The umbrella she carries changes to the next design, and the label at the top names it.
  await expectSeen(page, 'umbrella', 'umbrella-base-1', { timeout: 15_000 });
  await expectSeen(page, 'umbrella', 'umbrella-christmas-1', { timeout: 15_000 });
  await expect(page.locator('body > div').filter({ hasText: /^umbrella-|^rainbow$/ })).toHaveCount(
    1,
  );
  expect(errors).toEqual([]);
});
