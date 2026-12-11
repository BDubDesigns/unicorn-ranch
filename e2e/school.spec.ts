import { expect, test, type Page } from '@playwright/test';
import { expectSeen, tagSeen, watchTag } from './seen';
import { school } from '../src/data/school';
import { save } from '../src/data/walk';

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

interface Sum {
  kind: 'add' | 'take';
  have: number;
  change: number;
  answer: number;
  choices: number[];
}

/** The sum the owl's telling now. */
async function sum(page: Page): Promise<Sum> {
  return page.evaluate(
    () => (window as unknown as { lesson: () => { task: Sum } | null }).lesson()?.task as Sum,
  );
}

/** Every voice line said so far, by id. */
async function said(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (window as unknown as { said: () => { id: string }[] }).said().map((s) => s.id),
  );
}

/** Calls a ?test hook. */
async function call(page: Page, name: string, ...args: number[]): Promise<void> {
  await page.evaluate(
    ([n, a]) => {
      (window as unknown as Record<string, (...x: number[]) => void>)[n]?.(...a);
    },
    [name, args] as const,
  );
}

/**
 * Game time runs slower than the clock when frames are slow (each frame's step is clamped), as on
 * a machine busy drawing 3D in software: a long wait for each part of the story, never a retry.
 */
const storyMs = 30_000;

/** How far the schoolhouse's door has swung in (radians), as drawn. */
async function schoolDoorAngle(page: Page): Promise<number> {
  return page.evaluate(() =>
    (window as unknown as { schoolDoorAngle: () => number }).schoolDoorAngle(),
  );
}

/** In class, the apple her unicorn's eating, and how far its muzzle is from it (m). */
interface Gap {
  apple: number;
  step: string;
  t: number;
  m: number;
}

/**
 * Her gold star, collected: a tap anywhere once it's ready, its swoop into the 📖, and the sticker
 * book open (its own tests place stickers); shut, the owl asks if she'd like another.
 */
async function collectStar(page: Page): Promise<void> {
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-star', 'ready', { timeout: storyMs });
  await page.mouse.click(40, 300);
  await expect(body).not.toHaveAttribute('data-star');
  await expect(body).toHaveAttribute('data-lesson', /swoop|book/);
  await expect(body).toHaveAttribute('data-lesson', 'book', { timeout: storyMs });
  await expect(body).toHaveAttribute('data-book', 'pick');
  await page.getByRole('button', { name: 'Close the book' }).click();
  await expect(body).not.toHaveAttribute('data-book');
}

/** A number button. */
const button = (page: Page, n: number) => page.locator(`#answers .answer[data-n="${String(n)}"]`);

test('a lesson plays from the schoolhouse door to the gold star, a wrong tap and all, and back out', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await watchTag(page, 'school-door');
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // Tap the schoolhouse: she walks to its door and goes in, through the fade, to her desk.
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  const [x, y] = ((await body.getAttribute('data-map-school')) ?? '').split(',').map(Number);
  await page.mouse.click(x ?? 0, y ?? 0);
  await expect(body).toHaveAttribute('data-goal', 'school');
  // At the door it swings in (as the barn's do), she steps into the doorway, and through the fade
  // she's in class: no swoop of the camera across.
  await expect(body).toHaveAttribute('data-lesson', 'in', { timeout: storyMs });
  await expect(body).toHaveAttribute('data-school-door', /opening|open/, { timeout: storyMs });
  await expect.poll(() => schoolDoorAngle(page)).toBeGreaterThan(0.5);
  await expect(body).not.toHaveAttribute('data-school');
  await expect(body).toHaveAttribute('data-school', '', { timeout: storyMs });
  await expect(body).toHaveAttribute('data-camera', 'school');
  await expect(page.getByRole('button', { name: 'Map' })).toBeHidden();
  // The owl says hello.
  await expect(body).toHaveAttribute('data-lesson', 'hello', { timeout: storyMs });
  await expect.poll(() => said(page)).toContainEqual(expect.stringMatching(/^owl-hello/));
  for (let question = 0; question < school.questions; question++) {
    await expect(body).toHaveAttribute('data-question', String(question), { timeout: storyMs });
    const now = await sum(page);
    // The apples come in step with his lines: all hers on the desk as he tells the next part.
    await expect(body).toHaveAttribute('data-lesson', now.kind === 'add' ? 'more' : 'hungry', {
      timeout: storyMs,
    });
    await expect(body).toHaveAttribute('data-desk', String(now.have));
    // Then he asks, the apples on the desk the answer, and the buttons come up.
    await expect(body).toHaveAttribute('data-lesson', 'ask', { timeout: storyMs });
    await expect(body).toHaveAttribute('data-desk', String(now.answer));
    await expect(page.locator('#answers .answer')).toHaveCount(3);
    expect(now.choices).toContain(now.answer);
    if (question === 0) {
      // A wrong one: it wobbles, "Hoo, try again!", and he asks again.
      const wrong = now.choices.find((n) => n !== now.answer) ?? -1;
      await button(page, wrong).click();
      await expect(body).toHaveAttribute('data-wobble', '1');
      await expect(button(page, wrong)).toHaveClass(/wobble/);
      await expect.poll(() => said(page)).toContain('owl-try-again');
      await expect(body).toHaveAttribute('data-lesson', 'ask');
    }
    await button(page, now.answer).click();
    await expect(body).toHaveAttribute('data-lesson', 'right');
    await expect(button(page, now.answer)).toHaveClass(/right/);
  }
  // The gold star, saved; it waits for her tap, and goes into her sticker book.
  await expect(body).toHaveAttribute('data-lesson', 'star', { timeout: storyMs });
  await expect(page.locator('#star')).toBeVisible();
  await expect(body).toHaveAttribute('data-stars', '1');
  await expect
    .poll(() => said(page))
    .toContainEqual(expect.stringMatching(/^owl-(gold-star|star-work)/));
  await expect(page.getByRole('button', { name: 'Go out' })).toBeHidden();
  await collectStar(page);
  // The book shut, the owl asks if she'd like another, and two big picture buttons: another, or
  // out.
  await expect(body).toHaveAttribute('data-lesson', 'done');
  await expect(page.getByRole('button', { name: 'Another lesson' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Out the door' })).toBeVisible();
  await expect
    .poll(() => said(page))
    .toContainEqual(expect.stringMatching(/^owl-(another|one-more)/));
  const saved = await page.evaluate((key) => {
    const written = JSON.parse(localStorage.getItem(key) ?? '{}') as {
      state?: { school?: { stars?: number } };
    };
    return written.state?.school?.stars;
  }, save.key);
  expect(saved).toBe(1);
  // Out of the door, back on the ranch: the fade, her step out, and the door shuts behind her.
  // (It pulses, so it's never still: a tap lands anyway.)
  const doorBefore = (await tagSeen(page, 'school-door')).length;
  await page.getByRole('button', { name: 'Out the door' }).click({ force: true });
  await expect(body).toHaveAttribute('data-lesson', 'out');
  await expect(body).not.toHaveAttribute('data-school', { timeout: storyMs });
  await expect(body).toHaveAttribute('data-camera', 'follow');
  await expect(body).not.toHaveAttribute('data-lesson', { timeout: storyMs });
  await expect(body).not.toHaveAttribute('data-school-door', { timeout: storyMs });
  // The swing shut is too quick to poll for on a slow machine, so the page records it.
  expect((await tagSeen(page, 'school-door')).slice(doorBefore)).toContain('shutting');
  expect(await schoolDoorAngle(page)).toBe(0);
  await expect(page.getByRole('button', { name: 'Map' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a take-away: her unicorn in class eats the apples one at a time, its muzzle on each', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // Ten apples, and her unicorn eats seven: the whole of the row nearest it, and more.
  await call(page, 'atSchool');
  await call(page, 'takeSum', 10, 7);
  await expect(body).toHaveAttribute('data-lesson', 'hungry', { timeout: storyMs });
  const now = await sum(page);
  expect(now).toMatchObject({ kind: 'take', have: 10, change: 7, answer: 3 });
  await expect(body).toHaveAttribute('data-desk', '10');
  // Every frame from here, recorded in the page: the desk's count and where its muzzle is. A chew
  // is a few frames of game time, and a poll from here, waiting on another check first, missed the
  // first apple's on a busy software runner (Dec 10, PR #62's CI).
  await page.evaluate(() => {
    const w = window as unknown as {
      muzzleGap: () => Gap | null;
      munchLog: { desk: number; gap: Gap | null }[];
    };
    w.munchLog = [];
    const tick = (): void => {
      w.munchLog.push({ desk: Number(document.body.dataset['desk']), gap: w.muzzleGap() });
      if (document.body.dataset['lesson'] !== 'ask') requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // The munch is game time: each apple it eats is a reach, a chew and a gulp (the data's pace).
  // A busy software runner draws a frame or two a second, and each frame's step is capped
  // (`timing.maxStepS`), so the game's clock runs several times slower than the wall's there:
  // wait ten times its length.
  const { reachS, chewS, gulpS } = school.pace.munch;
  const munchMs = Math.max(storyMs, now.change * (reachS + chewS + gulpS) * 1000 * 10);
  await expect(body).toHaveAttribute('data-lesson', 'ask', { timeout: munchMs });
  expect(await said(page)).toContain('munch');
  // Every count from all of them down to what's left, one at a time; and for each apple it eats,
  // its muzzle gets to it (closer than an apple's width) while it munches it.
  const log = await page.evaluate(
    () => (window as unknown as { munchLog: { desk: number; gap: Gap | null }[] }).munchLog,
  );
  const seen = new Set(log.map((entry) => entry.desk));
  const closest = new Map<number, number>();
  for (const { gap } of log) {
    if (gap?.step === 'chew') {
      closest.set(gap.apple, Math.min(closest.get(gap.apple) ?? Infinity, gap.m));
    }
  }
  expect(seen.has(now.answer)).toBe(true);
  for (const n of seen) {
    expect(n).toBeGreaterThanOrEqual(now.answer);
    expect(n).toBeLessThanOrEqual(now.have);
  }
  // The last of hers first, then the one before it, down to those it leaves.
  expect([...closest.keys()]).toEqual([9, 8, 7, 6, 5, 4, 3]);
  for (const [apple, m] of closest) {
    expect(m, `its muzzle on apple ${String(apple)}`).toBeLessThan(school.room.apples.size);
  }
  await expect(body).toHaveAttribute('data-desk', String(now.answer));
  await button(page, now.answer).click();
  await expect(body).toHaveAttribute('data-lesson', 'right');
  expect(errors).toEqual([]);
});

test("the owl's beak goes while he's speaking, and is shut when he isn't", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  const beakOpen = (): Promise<number> =>
    page.evaluate(() => (window as unknown as { beakOpen: () => number }).beakOpen());
  // Every frame from here on: how far open his beak's drawn, while he's speaking and while not (a
  // line can be shorter than a poll, so each frame is looked at as it's drawn).
  await page.evaluate(() => {
    const seen = { talking: 0, widest: 0 };
    const hooks = window as unknown as { beakOpen: () => number; beakSeen: typeof seen };
    hooks.beakSeen = seen;
    const look = (): void => {
      const open = hooks.beakOpen();
      if (document.body.dataset['beak'] === 'talking') {
        seen.talking += 1;
        seen.widest = Math.max(seen.widest, open);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const seen = (): Promise<{ talking: number; widest: number }> =>
    page.evaluate(
      () => (window as unknown as { beakSeen: { talking: number; widest: number } }).beakSeen,
    );
  // Out on the ranch he says nothing, and it's shut.
  await expect(body).not.toHaveAttribute('data-beak');
  expect(await beakOpen()).toBe(0);
  // A key starts the sound (nothing's heard before her first tap or key), then into class.
  await page.keyboard.press('a');
  await call(page, 'atSchool');
  // By the time he asks, he's said hello and told the sum: his beak went as he spoke.
  await expect(body).toHaveAttribute('data-lesson', 'ask', { timeout: storyMs });
  await expect.poll(() => said(page)).toContainEqual(expect.stringMatching(/^owl-how-many/));
  await expect.poll(async () => (await seen()).talking).toBeGreaterThan(0);
  expect((await seen()).widest).toBeGreaterThan(school.owl.beak.gape * 0.2);
  // He waits for her answer, his line over: it shuts, and stays shut.
  await expect(body).not.toHaveAttribute('data-beak', { timeout: storyMs });
  await expect.poll(beakOpen).toBe(0);
  const before = (await seen()).talking;
  await page.waitForTimeout(500);
  await expect(body).not.toHaveAttribute('data-beak');
  expect(await beakOpen()).toBe(0);
  expect((await seen()).talking).toBe(before);
  expect(errors).toEqual([]);
});

test('after the gold star, another lesson starts in class, where she is on the ladder', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await watchTag(page, 'lesson');
  await page.goto('/?named&new&test&quick');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'atSchool');
  for (let question = 0; question < school.questions; question++) {
    await expect(body).toHaveAttribute('data-question', String(question), { timeout: storyMs });
    await expect(body).toHaveAttribute('data-lesson', 'ask', { timeout: storyMs });
    await button(page, (await sum(page)).answer).click();
  }
  await expect(body).toHaveAttribute('data-lesson', 'star', { timeout: storyMs });
  await collectStar(page);
  await expect(body).toHaveAttribute('data-lesson', 'done');
  // Three right: up a rung.
  await expect(body).toHaveAttribute('data-rung', '1');
  await expect(body).toHaveAttribute('data-stars', '1');
  await expect(page.getByRole('button', { name: 'Go out' })).toBeHidden();
  // Maths's turn again (words would be next: words.spec.ts tries that), so the next is sums.
  await page.evaluate(() => {
    (window as unknown as { turnOf: (subject: string) => void }).turnOf('maths');
  });
  const before = (await tagSeen(page, 'lesson')).length;
  await page.getByRole('button', { name: 'Another lesson' }).click();
  // A fresh lesson, there and then: no door, no fade, the first sum's apples coming. (?quick makes
  // that a moment, so the page records it.)
  await expect(body).toHaveAttribute('data-subject', 'maths');
  await expectSeen(page, 'lesson', 'have', { from: before });
  await expect(body).toHaveAttribute('data-question', '0');
  await expect(body).toHaveAttribute('data-school', '');
  await expect(page.locator('#star')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Another lesson' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Go out' })).toBeVisible();
  await expect(body).toHaveAttribute('data-rung', '1');
  // From her rung now (add within 10).
  const now = await sum(page);
  const rung = school.maths.ladder[1];
  expect(rung?.kinds).toContain(now.kind);
  expect(now.answer).toBeLessThanOrEqual(rung?.most ?? 0);
  // And on to another gold star.
  for (let question = 0; question < school.questions; question++) {
    await expect(body).toHaveAttribute('data-question', String(question), { timeout: storyMs });
    await expect(body).toHaveAttribute('data-lesson', 'ask', { timeout: storyMs });
    await button(page, (await sum(page)).answer).click();
  }
  await expect(body).toHaveAttribute('data-stars', '2', { timeout: storyMs });
  expect(errors).toEqual([]);
});

test("in class, the phone's back pauses the lesson, and ▶ plays on", async ({ page }) => {
  // The owl's hello and the first apples at their real pace, so allow for slow frames (software
  // 3D) as the other lesson tests do.
  test.setTimeout(90_000);
  const body = page.locator('body');
  // At the lesson's real pace (no ?quick): the back press has to land while she's being told the
  // apples she has, and a quarter of that moment slipped past it on CI.
  await page.goto('/?named&new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // Her first tap (it starts the sound, and arms the back guard): the schoolhouse, from the map.
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  await call(page, 'atSchool');
  await expect(body).toHaveAttribute('data-lesson', 'have', { timeout: storyMs });
  await page.goBack();
  await expect(body).toHaveAttribute('data-paused', '');
  const lessonS = () =>
    page.evaluate(() => (window as unknown as { lesson: () => { s: number } }).lesson().s);
  const stopped = await lessonS();
  // Paused, nothing moves on: the lesson's clock and its step are where the back press left them
  // (whichever step that was: on a slow machine the press can land a moment late).
  const step = await body.getAttribute('data-lesson');
  await page.waitForTimeout(800);
  expect(await lessonS()).toBe(stopped);
  expect(await body.getAttribute('data-lesson')).toBe(step);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(body).not.toHaveAttribute('data-paused');
  await expect.poll(lessonS).toBeGreaterThan(stopped);
});

test('the owl nudges her once about her untapped gold star, then leaves it to its pulse', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  const nudges = async (): Promise<number> =>
    (await said(page)).filter((id) => id === 'owl-tap-star').length;
  const elapsed = (): Promise<number> =>
    page.evaluate(() => (window as unknown as { elapsed: () => number }).elapsed());
  await watchTag(page, 'lesson');
  await page.goto('/?named&new&test&quick');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // A key starts the sound (nothing's said before her first tap or key), then into class and on
  // to the lesson's gold star, waiting for her tap.
  await page.keyboard.press('a');
  await call(page, 'atSchool');
  await expectSeen(page, 'lesson', 'hello', { timeout: storyMs });
  await call(page, 'toStar');
  await expect(body).toHaveAttribute('data-star', 'ready', { timeout: storyMs });
  // Just before it's waited long enough, then past it: the owl nudges her, once.
  const { nudgeAfterS } = school.star;
  await call(page, 'starWaited', nudgeAfterS - 0.3);
  await expect.poll(nudges, { timeout: storyMs }).toBe(1);
  // Waiting on, past where a repeating nudge would come again: no more (its pulse is the reminder).
  await call(page, 'starWaited', nudgeAfterS * 2 - 0.3);
  const from = await elapsed();
  await expect.poll(elapsed, { timeout: storyMs }).toBeGreaterThan(from + 1);
  expect(await nudges()).toBe(1);
  await expect(body).toHaveAttribute('data-lesson', 'star');
  await expect(page.locator('#star')).toHaveClass(/waiting/);
  expect(errors).toEqual([]);
});
