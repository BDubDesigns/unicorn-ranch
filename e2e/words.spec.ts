import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test';
import { expectSeen, watchTag } from './seen';
import { school } from '../src/data/school';

/** Collects console errors and uncaught exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/**
 * Game time runs slower than the clock when frames are slow (each frame's step is clamped), as on
 * a machine busy drawing 3D in software: a long wait for each part of a lesson, never a retry.
 */
const storyMs = 30_000;

/** Every voice line said so far: its id and words. */
async function said(page: Page): Promise<{ id: string; words: string }[]> {
  return page.evaluate(() =>
    (window as unknown as { said: () => { id: string; words: string }[] })
      .said()
      .map(({ id, words }) => ({ id, words })),
  );
}

/** Straight into class, the next lesson on this rung (by its id). */
async function lessonOn(page: Page, rung: string): Promise<void> {
  await page.evaluate((id) => {
    (window as unknown as { nextLesson: (id: string, go: boolean) => void }).nextLesson(id, true);
  }, rung);
}

/** The middle of an element on the screen. */
async function middle(locator: Locator): Promise<[number, number]> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Not showing');
  return [box.x + box.width / 2, box.y + box.height / 2];
}

/** A finger's touch drag from one screen point to another, a move every 30 ms (a finger's pace). */
async function drag(
  cdp: CDPSession,
  page: Page,
  from: [number, number],
  to: [number, number],
  moves = 10,
): Promise<void> {
  const point = (t: number): { x: number; y: number } => ({
    x: from[0] + (to[0] - from[0]) * t,
    y: from[1] + (to[1] - from[1]) * t,
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
  for (let i = 1; i <= moves; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [point(i / moves)],
    });
    await page.waitForTimeout(30);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/**
 * Drags tile `tile` into slot `slot` with a finger: the tile rides a little above her fingertip,
 * so the finger lets go that much below the slot.
 */
async function dragTile(cdp: CDPSession, page: Page, tile: number, slot: number): Promise<void> {
  const from = await middle(page.locator(`#words .tile[data-tile="${String(tile)}"]`));
  const [x, y] = await middle(page.locator(`#words [data-slot="${String(slot)}"]`));
  const above = await page.evaluate(
    (px) =>
      ((document.querySelector('#words .probe')?.getBoundingClientRect().width ?? 100) / 100) * px,
    school.words.look.aboveFingerPx,
  );
  await drag(cdp, page, from, [x, y + above]);
}

/** The tiles showing, each its letter, by its place in the row. */
async function tiles(page: Page): Promise<string[]> {
  return page
    .locator('#words .tile')
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset['letter'] ?? ''));
}

test(
  '@wide a reading lesson: the word big on her desk, a wrong picture wobbles, and on to the gold star',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watchErrors(page);
    const body = page.locator('body');
    await watchTag(page, 'lesson');
    await page.goto('/?named&new&test&quick');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await lessonOn(page, 'reading');
    await expect(body).toHaveAttribute('data-subject', 'words', { timeout: storyMs });
    await expectSeen(page, 'lesson', 'hello', { timeout: storyMs });
    await expect
      .poll(() => said(page))
      .toContainEqual(expect.objectContaining({ id: 'owl-hello' }));
    // The first question: the word shows as the owl asks, then three pictures come up.
    await expect(body).toHaveAttribute('data-words', 'read', { timeout: storyMs });
    const word = (await body.getAttribute('data-word')) ?? '';
    const sayingIt = new RegExp(`\\b${word}\\b`, 'i');
    await expect(page.locator('#words .card .word')).toHaveText(word);
    // He never says the word before she's read it.
    for (const line of await said(page)) expect(line.words).not.toMatch(sayingIt);
    await expect(body).toHaveAttribute('data-lesson', 'ask', { timeout: storyMs });
    const pictures = page.locator('#words .choice');
    await expect(pictures).toHaveCount(school.words.choices);
    // A wrong one wobbles, "Hoo, try again!", and he's still asking.
    const wrong = page.locator(`#words .choice:not([data-word="${word}"])`).first();
    await wrong.click();
    await expect(body).toHaveAttribute('data-wobble', '1');
    await expect(wrong).toHaveClass(/wobble/);
    await expect
      .poll(() => said(page))
      .toContainEqual(expect.objectContaining({ id: 'owl-try-again' }));
    await expect(body).toHaveAttribute('data-lesson', 'ask');
    // A miss steps her down to first sounds.
    await expect(body).toHaveAttribute('data-word-rung', '0');
    // The right one glows, and he says the word.
    await page.locator(`#words .choice[data-word="${word}"]`).click();
    await expect(body).toHaveAttribute('data-lesson', 'right');
    await expect(page.locator(`#words .choice[data-word="${word}"]`)).toHaveClass(/right/);
    await expect
      .poll(async () => (await said(page)).some((l) => sayingIt.test(l.words)))
      .toBe(true);
    // The next two from the ladder (first sounds now, after the miss): picture questions too.
    for (let question = 1; question < school.questions; question++) {
      await expect(body).toHaveAttribute('data-question', String(question), { timeout: storyMs });
      await expect(body).toHaveAttribute('data-lesson', 'ask', { timeout: storyMs });
      await expect(body).toHaveAttribute('data-words', /sound|read/);
      const next = (await body.getAttribute('data-word')) ?? '';
      if ((await body.getAttribute('data-words')) === 'sound') {
        await expect(page.locator('#words .card .letter')).toHaveText(next[0] ?? '');
      }
      await page.locator(`#words .choice[data-word="${next}"]`).click();
      await expect(body).toHaveAttribute('data-lesson', 'right');
    }
    // The gold star, as after sums; the words card's gone.
    await expect(body).toHaveAttribute('data-star', 'ready', { timeout: storyMs });
    await expect(page.locator('#words')).toBeHidden();
    await expect(body).toHaveAttribute('data-stars', '1');
    // Maths's turn next.
    await expect(body).toHaveAttribute('data-turn', '0');
    expect(errors).toEqual([]);
  },
);

test('a spelling question: a tile says its sound, a wrong one slides back, the right ones drop in', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  const body = page.locator('body');
  await page.goto('/?named&new&test&quick');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await lessonOn(page, 'spelling');
  await expect(body).toHaveAttribute('data-words', 'spell', { timeout: storyMs });
  await expect(body).toHaveAttribute('data-lesson', 'ask', { timeout: storyMs });
  const word = (await body.getAttribute('data-word')) ?? '';
  // He asks for it by name.
  await expect
    .poll(async () => (await said(page)).some((l) => l.id.startsWith('owl-spell')))
    .toBe(true);
  const letters = await tiles(page);
  expect(letters).toHaveLength(word.length + school.words.spares);
  await expect(page.locator('#words [data-slot]')).toHaveCount(word.length);
  const cdp = await page.context().newCDPSession(page);
  // A spare letter dragged to the first slot: it says its sound, wobbles, and slides back.
  const spare = letters.findIndex((l) => !word.includes(l));
  const spareLetter = letters[spare] ?? '';
  await dragTile(cdp, page, spare, 0);
  await expect.poll(async () => (await said(page)).at(-1)?.id).toBe('owl-try-again');
  const sounds = (await said(page)).filter((l) => l.id === 'letter-sound');
  expect(sounds.at(-1)?.words).toBe(school.words.sounds[spareLetter as 'a']);
  await expect(body).toHaveAttribute('data-wobble', '1');
  await expect(body).toHaveAttribute('data-filled', '0');
  await expect(page.locator('#words .held')).toHaveCount(0, { timeout: 5_000 });
  await expect(page.locator(`#words .tile[data-tile="${String(spare)}"]`)).not.toHaveClass(
    /lifted/,
  );
  // Let go away from the slots: it slides back, nothing counted.
  const first = letters.indexOf(word[0] ?? '');
  await drag(
    cdp,
    page,
    await middle(page.locator(`#words .tile[data-tile="${String(first)}"]`)),
    [30, 120],
  );
  await expect(page.locator('#words .held')).toHaveCount(0, { timeout: 5_000 });
  await expect(body).toHaveAttribute('data-filled', '0');
  await expect(body).toHaveAttribute('data-wobble', '1');
  // The word's letters, each into its slot: they stay, and the last spells it.
  const used: number[] = [];
  for (const [slot, letter] of Array.from(word).entries()) {
    const tile = letters.findIndex((l, i) => l === letter && !used.includes(i));
    used.push(tile);
    await dragTile(cdp, page, tile, slot);
    await expect(page.locator(`#words [data-slot="${String(slot)}"]`)).toHaveText(letter);
    if (slot < word.length - 1) await expect(body).toHaveAttribute('data-filled', String(slot + 1));
  }
  await expect(body).toHaveAttribute('data-lesson', 'right');
  await expect(page.locator('#words')).toHaveClass(/right/);
  await expect.poll(async () => (await said(page)).some((l) => l.words.includes(word))).toBe(true);
  expect(errors).toEqual([]);
});

test('first sounds: the letter big on her desk, its sound asked for, three pictures', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const body = page.locator('body');
  await page.goto('/?named&new&test&quick&lesson=first-sounds');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // The ?lesson link sets the next lesson; she walks in as ever.
  await page.evaluate(() => {
    (window as unknown as { atSchool: () => void }).atSchool();
  });
  await expect(body).toHaveAttribute('data-words', 'sound', { timeout: storyMs });
  const word = (await body.getAttribute('data-word')) ?? '';
  await expect(page.locator('#words .card .letter')).toHaveText(word[0] ?? '');
  const sound = school.words.sounds[(word[0] ?? 'a') as 'a'];
  await expect
    .poll(async () => (await said(page)).find((l) => l.id.startsWith('owl-'))?.words ?? '', {
      timeout: storyMs,
    })
    .toMatch(/./);
  await expect
    .poll(async () => (await said(page)).some((l) => l.words.endsWith(`${sound}?`)), {
      timeout: storyMs,
    })
    .toBe(true);
  await expect(body).toHaveAttribute('data-lesson', 'ask', { timeout: storyMs });
  const starts = await page
    .locator('#words .choice')
    .evaluateAll((els) => els.map((el) => ((el as HTMLElement).dataset['word'] ?? '')[0]));
  // Only one starts with the sound.
  expect(starts.filter((l) => l === word[0])).toHaveLength(1);
  await page.locator(`#words .choice[data-word="${word}"]`).click();
  await expect(body).toHaveAttribute('data-lesson', 'right');
});

test('words take their turn after sums: 🔁 after a maths star is a words lesson, there and then', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const body = page.locator('body');
  await watchTag(page, 'lesson');
  await page.goto('/?named&new&test&quick');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.evaluate(() => {
    (window as unknown as { atSchool: () => void }).atSchool();
  });
  await expect(body).toHaveAttribute('data-subject', 'maths', { timeout: storyMs });
  await expectSeen(page, 'lesson', 'have', { timeout: storyMs });
  // Words' turn next, and it's saved.
  await expect(body).toHaveAttribute('data-turn', '1');
  // (Straight to the sums' star: the sums have their own tests.)
  await page.evaluate(() => {
    (window as unknown as { toStar: () => void }).toStar();
  });
  await expect(body).toHaveAttribute('data-star', 'ready', { timeout: storyMs });
  await page.mouse.click(40, 300);
  await expect(body).toHaveAttribute('data-book', 'pick', { timeout: storyMs });
  await page.getByRole('button', { name: 'Close the book' }).click();
  await page.getByRole('button', { name: 'Another lesson' }).click();
  // A words lesson in place: no door, no hello, its first card, and on her starting rung.
  await expect(body).toHaveAttribute('data-subject', 'words');
  await expect(body).toHaveAttribute('data-words', 'read');
  await expect(body).toHaveAttribute('data-question', '0');
  await expect(body).toHaveAttribute('data-school', '');
  await expect(page.locator('#answers')).toBeHidden();
  await expect(body).toHaveAttribute('data-lesson', 'ask', { timeout: storyMs });
  await expect(page.locator('#words .choice')).toHaveCount(school.words.choices);
  await expect(body).toHaveAttribute('data-turn', '0');
});
