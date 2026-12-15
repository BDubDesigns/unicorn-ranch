import { expect, test, type Page } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { loadGameData } from '../src/data';
import { watchErrors } from './fence';

/**
 * The ⚙️ card's volumes and its grown-ups' part (queue 44): 🎵 🔔 🗣️ kept with the aim; behind a
 * press held 3 s, Start over (asked first) and Back up / Restore (the save as a file; one that
 * doesn't fit is refused, nothing changed).
 */
const { settings } = loadGameData();
const holdMs = settings.grownUps.holdS * 1000;

async function hook<T>(page: Page, name: string): Promise<T> {
  return page.evaluate((n) => (window as unknown as Record<string, () => T>)[n]?.() as T, name);
}

/** Paused from ⏸, then the ⚙️ card. */
async function openSettings(page: Page): Promise<void> {
  const body = page.locator('body');
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(body).toHaveAttribute('data-paused', '');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(body).toHaveAttribute('data-settings', 'kid');
}

/** A finger on the grown-ups' 🔒 for `ms`, then let go. */
async function holdGate(page: Page, ms: number): Promise<void> {
  const box = await page
    .getByRole('button', { name: 'For grown-ups: press and hold' })
    .boundingBox();
  if (!box) throw new Error('No 🔒');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

/** What a restored game must have back, from a save's text (not its clock, nor where anyone is). */
function kept(text: string): unknown {
  const { state } = JSON.parse(text) as {
    state: {
      basket: unknown;
      seeds: unknown;
      stickers: unknown;
      closet: unknown;
      school: unknown;
      taught: unknown;
      hero: { hair: string; shirt: string };
      unicorns: { look: string; name: string | null; hearts: number; level: number }[];
    };
  };
  return {
    basket: state.basket,
    seeds: state.seeds,
    stickers: state.stickers,
    closet: state.closet,
    school: state.school,
    taught: state.taught,
    hero: [state.hero.hair, state.hero.shirt],
    unicorns: state.unicorns.map((u) => [u.look, u.name, u.hearts, u.level]),
  };
}

test('the volumes are kept with the aim, through a reload', async ({ page }) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await openSettings(page);
  await page.getByRole('slider', { name: 'Music' }).fill('0.25');
  await page.getByRole('slider', { name: 'Sounds' }).fill('0');
  await page.getByRole('slider', { name: 'Voices' }).fill('0.75');
  const want = { aim: 1, music: 0.25, sounds: 0, voices: 0.75 };
  expect(await hook(page, 'settingsNow')).toEqual(want);
  await page.reload();
  await expect(body).toHaveAttribute('data-view', 'ready');
  expect(await hook(page, 'settingsNow')).toEqual(want);
  await openSettings(page);
  await expect(page.getByRole('slider', { name: 'Music' })).toHaveValue('0.25');
  // ↺: all back to normal.
  await page.getByRole('button', { name: 'Back to normal' }).click();
  expect(await hook(page, 'settingsNow')).toEqual({ aim: 1, music: 1, sounds: 1, voices: 1 });
  expect(errors).toEqual([]);
});

test('the grown-ups’ part needs the full hold, and Start over asks first', async ({ page }) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test&hearts=12');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-hearts', '12');
  await openSettings(page);
  // Let go a second early: still hers.
  await holdGate(page, holdMs - 1000);
  await page.waitForTimeout(300);
  await expect(body).toHaveAttribute('data-settings', 'kid');
  // The full hold: the grown-ups' page.
  await holdGate(page, holdMs + 300);
  await expect(body).toHaveAttribute('data-settings', 'grown');
  // Start over asks first; "Keep playing" keeps it.
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(body).toHaveAttribute('data-settings', 'confirm');
  await page.getByRole('button', { name: 'Keep playing' }).click();
  await expect(body).toHaveAttribute('data-settings', 'grown');
  // Yes: a fresh game, her settings still hers.
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.locator('#settings .yes').click();
  await page.waitForURL((url) => !url.search.includes('hearts'));
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-hearts', '0');
  expect(errors).toEqual([]);
});

test('a backup restores to the same ranch; a file that does not fit is refused, nothing changed', async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  const body = page.locator('body');
  // A ranch with things in it: hearts, a basket of apples, a seed.
  await page.goto('/?named&new&test&hearts=20&basket=red:3,green:2&seed=green');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await openSettings(page);
  await holdGate(page, holdMs + 300);
  await expect(body).toHaveAttribute('data-settings', 'grown');
  const before = await hook<string>(page, 'saveText');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Back up' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^unicorn-ranch-\d{4}-\d{2}-\d{2}\.json$/);
  const file = info.outputPath(download.suggestedFilename());
  await download.saveAs(file);
  expect(kept(await readFile(file, 'utf8'))).toEqual(kept(before));

  // A fresh game somewhere else (no hearts, nothing in the basket).
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-hearts', '0');
  const fresh = await hook<string>(page, 'saveText');
  await openSettings(page);
  await holdGate(page, holdMs + 300);

  // A file that doesn't fit (another version's): refused with a message, the game as it was.
  const wrong = info.outputPath('wrong.json');
  const text = JSON.parse(await readFile(file, 'utf8')) as { version: number };
  await writeFile(wrong, JSON.stringify({ ...text, version: text.version - 1 }));
  let choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Restore' }).click();
  await (await choosing).setFiles(wrong);
  await expect(page.locator('#settings .note')).toHaveAttribute('data-refused', '');
  await expect(body).toHaveAttribute('data-settings', 'grown');
  expect(kept(await hook<string>(page, 'saveText'))).toEqual(kept(fresh));

  // The backup: asked first, then the ranch it holds, as it was.
  choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Restore' }).click();
  await (await choosing).setFiles(file);
  await expect(body).toHaveAttribute('data-settings', 'confirm');
  await page.getByRole('button', { name: 'Load it' }).click();
  await page.waitForURL((url) => url.search === '?test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-hearts', '20');
  expect(kept(await hook<string>(page, 'saveText'))).toEqual(kept(before));
  expect(errors).toEqual([]);
});
