import { expect, test, type Page } from '@playwright/test';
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
    () => (window as unknown as { lesson: () => { sum: Sum } | null }).lesson()?.sum as Sum,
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

/** A number button. */
const button = (page: Page, n: number) => page.locator(`#answers .answer[data-n="${String(n)}"]`);

test('a lesson plays from the schoolhouse door to the gold star, a wrong tap and all, and back out', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // Tap the schoolhouse: she walks to its door and goes in, through the fade, to her desk.
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  const [x, y] = ((await body.getAttribute('data-map-school')) ?? '').split(',').map(Number);
  await page.mouse.click(x ?? 0, y ?? 0);
  await expect(body).toHaveAttribute('data-goal', 'school');
  await expect(body).toHaveAttribute('data-lesson', 'in', { timeout: storyMs });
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
  // The gold star, saved; then the door pulses.
  await expect(body).toHaveAttribute('data-lesson', 'star', { timeout: storyMs });
  await expect(page.locator('#star')).toBeVisible();
  await expect(body).toHaveAttribute('data-stars', '1');
  await expect
    .poll(() => said(page))
    .toContainEqual(expect.stringMatching(/^owl-(gold-star|star-work)/));
  await expect(body).toHaveAttribute('data-lesson', 'done', { timeout: storyMs });
  await expect(page.locator('#leave')).toHaveClass(/done/);
  const saved = await page.evaluate((key) => {
    const written = JSON.parse(localStorage.getItem(key) ?? '{}') as {
      state?: { school?: { stars?: number } };
    };
    return written.state?.school?.stars;
  }, save.key);
  expect(saved).toBe(1);
  // The sticker book opens at her row, three stickers to pick from for her star (the sticker
  // book's own tests place them); shut, the door's there to go out.
  await expect(body).toHaveAttribute('data-book', 'pick');
  await expect(page.locator('#book [data-pick]')).toHaveCount(3);
  await page.getByRole('button', { name: 'Close the book' }).click();
  await expect(body).not.toHaveAttribute('data-book');
  // Out of the door, back on the ranch.
  // (It pulses, so it's never still: a tap lands anyway.)
  await page.getByRole('button', { name: 'Go out' }).click({ force: true });
  await expect(body).toHaveAttribute('data-lesson', 'out');
  await expect(body).not.toHaveAttribute('data-lesson', { timeout: storyMs });
  await expect(body).not.toHaveAttribute('data-school');
  await expect(body).toHaveAttribute('data-camera', 'follow');
  await expect(page.getByRole('button', { name: 'Map' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a take-away: her unicorn in class munches the apples away one at a time', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?new&test');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // On the take-away rung of the ladder.
  const take = school.maths.ladder.findIndex((rung) => rung.id === 'take-10');
  await call(page, 'setRung', take);
  await call(page, 'atSchool');
  await expect(body).toHaveAttribute('data-lesson', 'hungry', { timeout: storyMs });
  const now = await sum(page);
  expect(now.kind).toBe('take');
  await expect(body).toHaveAttribute('data-desk', String(now.have));
  await expect(body).toHaveAttribute('data-lesson', 'munch', { timeout: storyMs });
  await expect.poll(() => said(page)).toContain('munch');
  // Every count from all of them down to what's left, one at a time.
  const seen = new Set<number>();
  await expect
    .poll(
      async () => {
        seen.add(Number(await body.getAttribute('data-desk')));
        return seen.has(now.answer);
      },
      { timeout: storyMs, intervals: [50] },
    )
    .toBe(true);
  for (const n of seen) {
    expect(n).toBeGreaterThanOrEqual(now.answer);
    expect(n).toBeLessThanOrEqual(now.have);
  }
  await expect(body).toHaveAttribute('data-lesson', 'ask', { timeout: storyMs });
  await expect(body).toHaveAttribute('data-desk', String(now.answer));
  await button(page, now.answer).click();
  await expect(body).toHaveAttribute('data-lesson', 'right');
  expect(errors).toEqual([]);
});

test("in class, the phone's back pauses the lesson, and ▶ plays on", async ({ page }) => {
  const body = page.locator('body');
  await page.goto('/?new&test');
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
  await page.waitForTimeout(800);
  expect(await lessonS()).toBe(stopped);
  await expect(body).toHaveAttribute('data-lesson', 'have');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(body).not.toHaveAttribute('data-paused');
  await expect.poll(lessonS).toBeGreaterThan(stopped);
});
