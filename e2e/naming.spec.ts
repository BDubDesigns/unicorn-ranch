import { expect, test, type Page } from '@playwright/test';
import { nextFrames } from '@qcfailed/kit/hit-map';
import { naming } from '../src/data/naming';

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** One line said, as the ?test hook lists it. */
interface Said {
  id: string;
  on: string;
  words: string;
  sound: string;
}

/** Every line said so far. */
async function said(page: Page): Promise<Said[]> {
  return page.evaluate(() => (window as unknown as { said: () => Said[] }).said());
}

/** Her first tap: on the grass just below her. */
async function firstTap(page: Page): Promise<void> {
  const box = await page.locator('#app canvas').boundingBox();
  await page.mouse.click((box?.width ?? 0) / 2, (box?.height ?? 0) * 0.72);
}

const [first, second] = naming.names;
if (!first || !second) throw new Error('At least two names');

test('a new game: her first tap brings up the naming card; she taps two names, hears each, and ✓ keeps the last for good', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?new&test&opened');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).not.toHaveAttribute('data-naming');
  // Her first tap turns the sound on and brings the card up (and sends her nowhere).
  await firstTap(page);
  await expect(body).toHaveAttribute('data-naming', '0');
  await expect(body).toHaveAttribute('data-said', naming.ask);
  await expect(body).not.toHaveAttribute('data-goal');
  const keep = page.getByRole('button', { name: 'Keep this name' });
  await expect(keep).toBeDisabled();
  // Each name she taps, Dad says, and it shows chosen.
  for (const choice of [first, second]) {
    await page.getByRole('button', { name: choice.name, exact: true }).click();
    await expect(body).toHaveAttribute('data-name-picked', choice.id);
    await expect(body).toHaveAttribute('data-said', choice.line);
    await expect(page.locator('#naming .chosen')).toHaveText(choice.name);
  }
  await expect(page.getByRole('button', { name: first.name, exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.getByRole('button', { name: second.name, exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const lines = (await said(page)).filter((line) => line.on === 'name');
  expect(lines.map((line) => [line.id, line.words])).toEqual([
    [first.line, `${first.name}!`],
    [second.line, `${second.name}!`],
  ]);
  for (const line of lines) expect(['speech', 'placeholder']).toContain(line.sound);
  // ✓ keeps the last one: the card goes, and the name's on its tab and its card.
  await expect(keep).toBeEnabled();
  await keep.click();
  await expect(body).not.toHaveAttribute('data-naming');
  await expect(page.locator('#naming')).toBeHidden();
  const tab = page.getByRole('button', { name: `Your unicorn, ${second.name}` });
  await expect(tab.locator('.plate')).toHaveText(second.name);
  await tab.click();
  await expect(page.locator('#name')).toHaveText(second.name);
  // Back again later: it's still named, and the card never comes up.
  await page.goto('/?test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(page.locator('.tab .plate').first()).toHaveText(second.name);
  await firstTap(page);
  await expect(body).toHaveAttribute('data-goal', 'ground');
  await nextFrames(page, 10);
  await expect(body).not.toHaveAttribute('data-naming');
  await expect(page.locator('#naming')).toBeHidden();
  expect(errors).toEqual([]);
});

test("the phone's back pauses over the naming card, and ▶ plays on with it still up", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?new&test&opened');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  const game = page.url();
  await firstTap(page);
  await expect(body).toHaveAttribute('data-naming', '0');
  await page.getByRole('button', { name: first.name, exact: true }).click();
  await expect(body).toHaveAttribute('data-name-picked', first.id);
  await page.goBack();
  expect(page.url()).toBe(game);
  await expect(body).toHaveAttribute('data-paused', '');
  const play = page.getByRole('button', { name: 'Play' });
  await play.click();
  await expect(body).not.toHaveAttribute('data-paused');
  // Where she was: the card up, her name still chosen, ✓ ready.
  await expect(body).toHaveAttribute('data-naming', '0');
  await expect(body).toHaveAttribute('data-name-picked', first.id);
  await page.getByRole('button', { name: 'Keep this name' }).click();
  await expect(body).not.toHaveAttribute('data-naming');
  expect(errors).toEqual([]);
});

test(
  'the card shows Brandon’s twelve names in his order, each name whole on its button',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?new&test&opened');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await firstTap(page);
    await expect(body).toHaveAttribute('data-naming', '0');
    // Brandon, Dec 12: his list, in his order (written out here, so a change to the data shows).
    const labels = page.locator('#naming .name .label');
    await expect(labels).toHaveText([
      'Moontwinkle',
      'Sprinkles',
      'Marshmallow',
      'Sugarplum',
      'Glitterbean',
      'Snowdrop',
      'Buttercup',
      'Bubblegum',
      'Snickerdoodle',
      'Jellybean',
      'Dewdrop',
      'Peppermint',
    ]);
    await expect(page.locator('#naming .name .icon')).toHaveText(
      naming.names.map((choice) => choice.icon),
    );
    // None cut off: every label fits inside its button.
    const clipped = await labels.evaluateAll((all) =>
      all.filter((label) => label.scrollWidth > label.clientWidth + 0.5).map((l) => l.textContent),
    );
    expect(clipped).toEqual([]);
    expect(errors).toEqual([]);
  },
);

test(
  'the longest name sits whole on her tab’s plate, not cut off',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?named=snickerdoodle&test');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-view', 'ready');
    const plate = page.locator('.tab .plate').first();
    await expect(plate).toHaveText('Snickerdoodle');
    const cut = await plate.evaluate((el) => el.scrollWidth > el.clientWidth + 0.5);
    expect(cut).toBe(false);
    expect(errors).toEqual([]);
  },
);
