import { expect, test, type Page } from '@playwright/test';
import { loadGameData } from '../src/data';
import { expectSeen, tagSeen, watchTag } from './seen';

/**
 * The opening, first game only (queue 31): she starts out on the lane at the ranch's left edge and
 * walks up to the gate; it opens, she walks in on her own and it shuts behind her (taps do nothing
 * till she's greeted). Her unicorn trots over and says hello (she turns, a "!" over her head), and
 * Dad says to tap it, the green cue on it; up close, to rub it
 * (no ✓ till it's full of love); then the naming card comes up, then one care job (it's thirsty:
 * the trough glows; done at a full trough), and Dad's praise. Every step waits for her and nudges her; the shut gate rattles at a tap and stays shut;
 * it never plays again (?opening replays it). One test at the real pace; the rest with ?quick.
 */
const data = loadGameData();
const { opening } = data;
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

/** A ?test hook's point on the screen (the gate, the trough, the unicorn, where to stroke). */
async function onScreen(page: Page, hook: string): Promise<[number, number]> {
  return page.evaluate(
    (name) => (window as unknown as Record<string, () => [number, number]>)[name]?.() ?? [0, 0],
    hook,
  );
}

/**
 * A hook's point once it holds still (the camera settled: two reads 250 ms apart within a pixel),
 * so a tap lands where the thing is now, not where it was as the camera eased in. Under load the
 * camera eases for longer, and a point read once goes stale.
 */
async function steadyOnScreen(page: Page, hook: string): Promise<[number, number]> {
  let at = await onScreen(page, hook);
  await expect
    .poll(async () => {
      await page.waitForTimeout(250);
      const now = await onScreen(page, hook);
      const still = Math.hypot(now[0] - at[0], now[1] - at[1]) <= 1;
      at = now;
      return still;
    })
    .toBe(true);
  return at;
}

/** Dad's opening lines said so far, in order (the ?test hook lists every line said). */
async function saidInOpening(page: Page): Promise<string[]> {
  const said = await page.evaluate(() =>
    (window as unknown as { said: () => { id: string; on: string }[] }).said(),
  );
  return said.filter((line) => line.on === 'opening').map((line) => line.id);
}

/**
 * Strokes the unicorn's neck at a finger's pace (a move every 30 ms, in small circles) until `done`
 * says so, or for `most` moves.
 */
async function strokeUntil(page: Page, done: () => Promise<boolean>, most = 600): Promise<void> {
  const [x, y] = await onScreen(page, 'strokeAt');
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 0; i < most; i++) {
    if (i % 5 === 0 && (await done())) break;
    const t = i / 6;
    await page.mouse.move(x + Math.sin(t) * 40, y - 20 + Math.cos(t * 0.5) * 20);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
}

/** Taps her unicorn (the cue on it) and pets it till it's full of love (no ✓ to leave by). */
async function petIt(page: Page): Promise<void> {
  const [x, y] = await onScreen(page, 'unicornOnScreen');
  await page.mouse.click(x, y);
  await expect(body(page)).toHaveAttribute('data-caring', '0', { timeout: 15_000 });
  await expect(body(page)).toHaveAttribute('data-care-ready', '');
  await expect(body(page)).not.toHaveAttribute('data-cue');
  await expect(page.locator('#done')).toBeHidden();
  // (Full of love, its moment of praise is short with ?quick: the step after it is checked.)
  await strokeUntil(page, async () => (await body(page).getAttribute('data-opening')) !== 'pet');
  await expect(body(page)).not.toHaveAttribute('data-opening', 'pet');
}

test('at the real pace: the gate opens, she walks in, it shuts behind her, and her unicorn greets her', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await watchTag(page, 'gate');
  await watchTag(page, 'opening');
  await watchTag(page, 'exclaim');
  await page.goto('/?new&test');
  await expect(body(page)).toHaveAttribute('data-view', 'ready');
  // (Each of these steps lasts a second or two: on a slow machine one can be over before a poll
  // sees it, so they're checked in the tag's history. That the gate stays shut till she's at it is
  // the unit tests'.)
  await expectSeen(page, 'opening', 'arrive');
  // Walking in, a tap does nothing (she isn't sent anywhere): it lands while she's still only
  // watching.
  const box = await page.locator('#app canvas').boundingBox();
  await page.mouse.click((box?.width ?? 0) / 2, (box?.height ?? 0) * 0.75);
  expect(['arrive', 'gate', 'walk', 'look', 'trot', 'greet']).toContain(
    await body(page).getAttribute('data-opening'),
  );
  // Up to the gate, it opens, and she walks in.
  await expectSeen(page, 'opening', 'gate', { timeout: 10_000 });
  await expectSeen(page, 'opening', 'walk', { timeout: 10_000 });
  // Greeted, then asked for a pet, the green cue on her unicorn.
  await expect(body(page)).toHaveAttribute('data-cue', 'unicorn', { timeout: 20_000 });
  await expect(body(page)).toHaveAttribute('data-cue-strength', String(opening.cue.strength));
  await expect(body(page)).not.toHaveAttribute('data-goal');
  expect(await tagSeen(page, 'opening')).toEqual([
    'arrive',
    'gate',
    'walk',
    'look',
    'trot',
    'greet',
    'pet',
  ]);
  // Her surprise as it said hello: the "!" showed, and it's gone.
  expect(await tagSeen(page, 'exclaim')).toEqual(['', null]);
  // Shut, open, swinging shut behind her, shut for good.
  const gate = await tagSeen(page, 'gate');
  expect(gate[0]).toBe('shut');
  expect(gate).toContain('open');
  expect(gate.lastIndexOf('open')).toBeLessThan(gate.lastIndexOf('shut'));
  await expect(body(page)).toHaveAttribute('data-gate', 'shut');
  expect(await saidInOpening(page)).toEqual([
    opening.lines.hello,
    opening.lines.ranch,
    opening.lines.tap,
  ]);
  // No naming card yet: it waits for her first pet.
  await expect(body(page)).not.toHaveAttribute('data-naming');
  expect(errors).toEqual([]);
});

test('the whole opening: a pet, her unicorn named, one care job, praise; then never again', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await watchTag(page, 'opening');
  await page.goto('/?new&test&quick');
  await expect(body(page)).toHaveAttribute('data-cue', 'unicorn', { timeout: 20_000 });
  await petIt(page);
  // Back on the ranch, the naming card.
  await expect(body(page)).toHaveAttribute('data-naming', '0', { timeout: 10_000 });
  await expect(body(page)).not.toHaveAttribute('data-caring');
  const first = data.naming.names[0];
  if (!first) throw new Error('A name');
  await page.getByRole('button', { name: first.name, exact: true }).click();
  await page.getByRole('button', { name: 'Keep this name' }).click();
  await expect(body(page)).not.toHaveAttribute('data-naming');
  // The care job: it's thirsty, she walks along with it till the trough's on the screen, and once
  // Dad's said so, the trough glows.
  await expect(body(page)).toHaveAttribute('data-opening', 'care');
  await expect(body(page)).toHaveAttribute('data-cue', 'trough', { timeout: 10_000 });
  const width = page.viewportSize()?.width ?? 0;
  await expect
    .poll(async () => {
      const [tx] = await onScreen(page, 'troughOnScreen');
      return tx > 30 && tx < width - 30;
    })
    .toBe(true);
  // (Settled, the camera following her eases to a stop.)
  await page.waitForTimeout(800);
  const [x, y] = await onScreen(page, 'troughOnScreen');
  await page.mouse.click(x, y);
  await expect(body(page)).toHaveAttribute('data-goal', 'trough');
  await expect(body(page)).toHaveAttribute('data-water-ready', '', { timeout: 15_000 });
  await expect(body(page)).not.toHaveAttribute('data-cue');
  await page.evaluate(() => {
    (window as unknown as { fillTrough: () => void }).fillTrough();
  });
  // It drinks: Dad's praise, and it's over.
  await expect(body(page)).not.toHaveAttribute('data-opening', /./, { timeout: 20_000 });
  expect(await tagSeen(page, 'opening')).toEqual([
    'arrive',
    'gate',
    'walk',
    'look',
    'trot',
    'greet',
    'pet',
    'loved',
    'name',
    'care',
    'praise',
    null,
  ]);
  // (Less any nudges: with ?quick they come after a second and a half, and this test's taps take
  // longer. The trough filled at once, it hasn't drunk its fill first: no "keep going".)
  const { lines } = opening;
  const nudges: string[] = [lines.tapNudge, lines.petNudge, lines.careNudge];
  expect((await saidInOpening(page)).filter((id) => !nudges.includes(id))).toEqual([
    lines.hello,
    lines.ranch,
    lines.tap,
    lines.pet,
    lines.keep,
    lines.care,
    lines.wheel,
    lines.praise,
  ]);
  // Saved as played: back again, no opening, the gate shut.
  const key = data.save.key;
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k) ?? '', key), { timeout: 15_000 })
    .toContain('"opened":true');
  await page.goto('/?test');
  await expect(body(page)).toHaveAttribute('data-view', 'ready');
  await expect(body(page)).not.toHaveAttribute('data-opening');
  await expect(body(page)).toHaveAttribute('data-gate', 'shut');
  expect(errors).toEqual([]);
});

test('waiting for her tap, Dad nudges her and the cue glows stronger', async ({ page }) => {
  await page.goto('/?new&test&quick');
  await expect(body(page)).toHaveAttribute('data-cue', 'unicorn', { timeout: 20_000 });
  await expect(body(page)).toHaveAttribute('data-cue-strength', String(opening.cue.nudged), {
    timeout: 10_000,
  });
  await expect.poll(() => saidInOpening(page)).toContain(opening.lines.tapNudge);
  await expect(body(page)).toHaveAttribute('data-opening', 'pet');
});

test('the gate behind her rattles at a tap, stays shut, and sends her nowhere', async ({
  page,
}) => {
  await watchTag(page, 'gate');
  await page.goto('/?new&test&quick');
  await expect(body(page)).toHaveAttribute('data-cue', 'unicorn', { timeout: 20_000 });
  const from = (await tagSeen(page, 'gate')).length;
  // (Each tap aimed where the gate is now, once the camera's settled.)
  const [x, y] = await steadyOnScreen(page, 'gateOnScreen');
  await page.mouse.click(x, y);
  await expect(body(page)).toHaveAttribute('data-rattles', '1');
  const [x2, y2] = await steadyOnScreen(page, 'gateOnScreen');
  await page.mouse.click(x2, y2);
  await expect(body(page)).toHaveAttribute('data-rattles', '2');
  await expect(body(page)).not.toHaveAttribute('data-goal');
  await expect(body(page)).toHaveAttribute('data-gate', 'shut');
  expect((await tagSeen(page, 'gate')).slice(from)).toEqual([]);
  await expect(body(page)).toHaveAttribute('data-opening', 'pet');
});

test('?opening plays it again on a save with her unicorn named, with no naming card', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await watchTag(page, 'opening');
  await page.goto('/?named&new&test');
  await expect(body(page)).toHaveAttribute('data-view', 'ready');
  await expect(body(page)).not.toHaveAttribute('data-opening');
  await page.goto('/?test&opening&quick');
  await expectSeen(page, 'opening', 'arrive');
  await expect(body(page)).toHaveAttribute('data-cue', 'unicorn', { timeout: 20_000 });
  await petIt(page);
  await expectSeen(page, 'opening', 'care', { timeout: 10_000 });
  expect(await tagSeen(page, 'opening')).not.toContain('name');
  await expect(body(page)).not.toHaveAttribute('data-naming');
});
