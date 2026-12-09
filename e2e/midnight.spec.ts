import { expect, test, type Page } from '@playwright/test';
import { wild } from '../src/data/wild';

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Calls a ?test hook that takes no arguments (callWild, befriend, atTree, ...). */
async function call(page: Page, name: string): Promise<void> {
  await page.evaluate((fn) => {
    (window as unknown as Record<string, () => void>)[fn]?.();
  }, name);
}

/** A ?test hook's answer: where something is on the screen (CSS px). */
async function onScreen(page: Page, name: string, ...args: number[]): Promise<[number, number]> {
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
async function goFence(page: Page): Promise<void> {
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
async function feed(page: Page, apple: string): Promise<void> {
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

test(
  'after her first pick Midnight arrives, introduced, once Lara is home, and shows the apple she loves',
  { tag: '@wide' },
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?test&new');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await expect(body).not.toHaveAttribute('data-wild');
    await call(page, 'atTree');
    await expect(body).toHaveAttribute('data-tree-ready', '');
    const [x, y] = await onScreen(page, 'appleAt', 0);
    await page.mouse.click(x, y);
    await expect(body).toHaveAttribute('data-basket', '1');
    // Picked in the orchard: she comes the next time Lara's on the ranch, not before.
    await page.waitForTimeout(500);
    await expect(body).not.toHaveAttribute('data-wild');
    await page.getByRole('button', { name: 'Done' }).click();
    await call(page, 'goHome');
    // Her introduction, checked while it plays: the camera in on her, her card's bands in place
    // behind her, her name and its line over them, the corner buttons out of its way, and a tap
    // meanwhile does nothing.
    await expect(body).toHaveAttribute('data-intro', 'midnight');
    await expect(body).toHaveAttribute('data-camera', 'intro');
    await expect(page.locator('#intro')).toBeVisible();
    await expect(page.locator('#intro-name')).toHaveText('Midnight');
    await expect(page.locator('#intro-line')).toHaveText(wild.intro.card.line);
    await expect(body).toHaveAttribute('data-intro-ready', '');
    await expect(body).toHaveAttribute('data-intro-card', '');
    await expect(page.getByRole('button', { name: 'Map' })).toBeHidden();
    await expect(body).toHaveAttribute('data-intro', 'midnight');
    await page.mouse.click(180, 200);
    await expect(body).not.toHaveAttribute('data-goal');
    const said = await page.evaluate(() =>
      (window as unknown as { said: () => { id: string }[] }).said().map((line) => line.id),
    );
    expect(said).toContain('midnight-arrives');
    // Then back to Lara; she waits at the fence, none eaten, thinking of the apple she loves.
    await expect(body).not.toHaveAttribute('data-intro', { timeout: 20_000 });
    await expect(page.locator('#intro')).toBeHidden();
    await expect(body).not.toHaveAttribute('data-intro-card');
    await expect(page.getByRole('button', { name: 'Map' })).toBeVisible();
    await expect(body).toHaveAttribute('data-camera', 'follow');
    await expect(body).toHaveAttribute('data-wild', '0');
    await expect(body).toHaveAttribute('data-wild-thought', 'apple');
    // Not one of hers yet: no tab of her own.
    await expect(body).toHaveAttribute('data-tabs', '1');
    expect(errors).toEqual([]);
  },
);

test('at the fence, an apple she does not love gets a sniff and a head turn, and stays in her hand', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?test&new&basket=red:3,green:1');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'callWild');
  await goFence(page);
  // A wild one isn't for petting: no hand on the tray, only the basket, its row open.
  await expect(page.getByRole('button', { name: 'Hand' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Apples' })).toBeVisible();
  await expect(page.locator('#tray')).toHaveAttribute('data-row', '');
  // A touch on her does nothing (only apples count): no hand, no hearts.
  const [mx, my] = await onScreen(page, 'mouthAt');
  await page.mouse.move(mx, my - 80);
  await page.mouse.down();
  for (let i = 0; i < 10; i++) {
    await page.mouse.move(mx + (i % 2) * 30, my - 80);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
  await expect(body).toHaveAttribute('data-hearts', '0');
  await feed(page, 'green');
  // The sniff and head turn (the same polite decline as a unicorn that's just had a treat),
  // checked while it happens (it lasts a second and a half).
  await expect(body).toHaveAttribute('data-decline', '');
  await expect(body).toHaveAttribute('data-held', 'green');
  await expect(body).not.toHaveAttribute('data-decline');
  // Still in her hand, still in her basket, and none eaten.
  await expect(body).toHaveAttribute('data-held', 'green');
  await expect(page.locator('[data-apple="green"]')).toHaveAttribute('data-count', '1');
  await expect(body).toHaveAttribute('data-wild', '0');
  await expect(body).toHaveAttribute('data-hearts', '0');
  expect(errors).toEqual([]);
});

test(
  'a red apple brings Midnight a step nearer befriended, and that is saved for her next visit',
  { tag: '@wide' },
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?test&new&basket=red:1');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await call(page, 'callWild');
    await goFence(page);
    await feed(page, 'red');
    // Her favourite: eaten, with a happy wiggle (checked while it happens), one nearer befriended.
    await expect(body).toHaveAttribute('data-wiggle', '');
    await expect(body).toHaveAttribute('data-wild', '1');
    await expect(body).toHaveAttribute('data-held', 'hand');
    await expect(body).toHaveAttribute('data-basket', '0');
    await expect(body).toHaveAttribute('data-hearts', '3');
    // Saved: after a reload she's still at the fence, one apple nearer befriended.
    await page.waitForTimeout(300);
    // (Not ?new, which starts over; not ?basket=, which would fill it again.)
    await page.goto('/?test');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await expect(body).toHaveAttribute('data-wild', '1');
    await expect(body).toHaveAttribute('data-hearts', '3');
    expect(errors).toEqual([]);
  },
);

test('with the last red apple Midnight hops the fence and joins, with a tab of her own, saved', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?test&new&basket=red:1');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'callWild');
  await page.evaluate((fed) => {
    (window as unknown as { wildFed: (n: number) => void }).wildFed(fed);
  }, wild.befriend - 1);
  await expect(body).toHaveAttribute('data-wild', String(wild.befriend - 1));
  await goFence(page);
  await feed(page, 'red');
  // She eats it, Lara's back on the ranch to watch, and she hops the fence (checked while she's in
  // the air: a few seconds of play, longer drawing in software), lands and joins.
  await expect(body).not.toHaveAttribute('data-befriending', { timeout: 20_000 });
  await expect(body).toHaveAttribute('data-camera', 'follow');
  await expect(body).toHaveAttribute('data-hop', '', { timeout: 20_000 });
  await expect(body).toHaveAttribute('data-unicorns', '2', { timeout: 20_000 });
  await expect(body).not.toHaveAttribute('data-hop');
  await expect(body).not.toHaveAttribute('data-wild');
  await expect(body).toHaveAttribute('data-tabs', '2');
  await expect(page.getByRole('button', { name: 'Midnight' })).toBeVisible();
  // The line for a new friend.
  const said = await page.evaluate(() =>
    (window as unknown as { said: () => { id: string }[] }).said().map((line) => line.id),
  );
  expect(said).toContain('new-friend');
  // Saved: she's still one of hers after a reload.
  await page.waitForTimeout(300);
  // (Not ?new, which starts over; not ?basket=, which would fill it again.)
  await page.goto('/?test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-unicorns', '2');
  await expect(body).toHaveAttribute('data-tabs', '2');
  expect(errors).toEqual([]);
});

test('two unicorns drink side by side; each has its own tab, card and care view', async ({
  page,
}) => {
  // Drawn in software (CI), the walk to the trough and then Lara's walk to Midnight take 20 to 30 s
  // of the clock between them (game time runs slow when frames are), so the default 30 s ran out
  // on CI, twice in one run and once before on this branch. Measured locally in software: the
  // unicorns reach the trough in 10 to 17 s, and Lara can stand up to 3 s beside the trough while
  // Midnight, stepping out to meet her, is held up by the other unicorn and gives up (walking's
  // `stuckS`). Room for all of it, with slack.
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await page.goto('/?test&new');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'befriend');
  await expect(body).toHaveAttribute('data-tabs', '2');
  // Midnight's card: her name, and how she feels.
  const card = page.getByRole('dialog', { name: 'How your unicorn feels' });
  await page.getByRole('button', { name: 'Midnight' }).click();
  await expect(body).toHaveAttribute('data-card', '1');
  await expect(page.locator('#name')).toHaveText('Midnight');
  await expect(card).toHaveAttribute('data-mood', /\w+/);
  // Her first's tab switches the card to hers.
  await page.getByRole('button', { name: 'Your unicorn' }).click();
  await expect(body).toHaveAttribute('data-card', '0');
  await page.getByRole('button', { name: 'Your unicorn' }).click();
  await expect(card).toBeHidden();
  // Both thirsty, and a full trough: they drink side by side.
  await page.evaluate(() => {
    const hooks = window as unknown as {
      setNeeds: (i: number, n: { thirst: number; hunger: number; loneliness: number }) => void;
      fillTrough: () => void;
    };
    hooks.setNeeds(0, { thirst: 1, hunger: 0, loneliness: 0 });
    hooks.setNeeds(1, { thirst: 1, hunger: 0, loneliness: 0 });
    hooks.fillTrough();
  });
  await expect(body).toHaveAttribute('data-drinkers', '2', { timeout: 30_000 });
  // A tap on Midnight (on the map: at the trough she's at the edge of Lara's view) takes Lara up
  // close to her, not the other.
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  const [x, y] = await onScreen(page, 'unicornOnScreen', 1);
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-caring', '1', { timeout: 20_000 });
  await expect(body).toHaveAttribute('data-care-ready', '');
  expect(errors).toEqual([]);
});
