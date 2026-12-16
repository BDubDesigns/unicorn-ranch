import { expect, test, type Page } from '@playwright/test';
import { loadGameData } from '../src/data';
import { expectReady } from './ready';

/**
 * First-time guides (queue 39): the first time her unicorn's hungry, Dad walks her through hay
 * (the manger glows, then the pile, then the rim), and the first time it's tangled, brushing (it
 * glows, then the brush in the tray). One test at the real pace; the rest with ?quick. `?guide=`
 * makes that need's turn come at once (the others taught).
 */
const data = loadGameData();
const { guides, ranch } = data;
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

/** A ?test hook's point on the screen. */
async function onScreen(page: Page, hook: string, ...args: number[]): Promise<[number, number]> {
  return page.evaluate(
    ([name, a]) =>
      (window as unknown as Record<string, (...x: number[]) => [number, number]>)[name]?.(...a) ?? [
        0, 0,
      ],
    [hook, args] as const,
  );
}

/** Dad's guide lines said so far, in order. */
async function saidInGuides(page: Page): Promise<string[]> {
  const said = await page.evaluate(() =>
    (window as unknown as { said: () => { id: string; on: string }[] }).said(),
  );
  return said
    .filter((line) => line.on === 'guide' || line.id === guides.lines.brush.askNudge)
    .map((l) => l.id);
}

/** Opens a game with that need's guide next, its unicorn wanting nothing else (not thirsty). */
async function openWith(page: Page, guide: 'hay' | 'brush', quick = true): Promise<void> {
  await page.goto(`/?named&new&test&guide=${guide}${quick ? '&quick' : ''}`);
  await expectReady(body(page));
  await page.evaluate(() => {
    (window as unknown as { setNeeds: (i: number, n: object) => void }).setNeeds(0, { thirst: 0 });
  });
}

/** A forkful from the pile, carried at a finger's pace into the manger's middle, let go there. */
async function forkful(page: Page): Promise<void> {
  const pile = await onScreen(page, 'forkAt', ranch.spots.feed.pile.at, 0);
  const to = await onScreen(page, 'forkAt', 0, 0);
  await page.mouse.move(pile[0], pile[1]);
  await page.mouse.down();
  await page.mouse.move(pile[0] + 2, pile[1]);
  await expect(body(page)).toHaveAttribute('data-load', '');
  // A forkful on her fork: the manger's rim glows for her to drop it in.
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'manger');
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(
      pile[0] + ((to[0] - pile[0]) * i) / 8,
      pile[1] + ((to[1] - pile[1]) * i) / 8,
    );
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
  await expect(body(page)).not.toHaveAttribute('data-load');
}

test('at the real pace: its hunger comes, the manger glows and Dad says to give it hay', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await openWith(page, 'hay', false);
  await expect(body(page)).toHaveAttribute('data-guide', 'hay:on:ask', { timeout: 15_000 });
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'manger', { timeout: 10_000 });
  await expect(body(page)).toHaveAttribute('data-guide-cue-strength', String(guides.cue.strength));
  expect(await saidInGuides(page)).toEqual([guides.lines.hay.ask]);
  expect(errors).toEqual([]);
});

test('hay, the whole guide: the manger, the pile, the rim, more, praise; taught for good', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await openWith(page, 'hay');
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'manger', { timeout: 15_000 });
  const [x, y] = await onScreen(page, 'mangerOnScreen');
  await page.mouse.click(x, y);
  await expect(body(page)).toHaveAttribute('data-hay-ready', '', { timeout: 15_000 });
  await expect(body(page)).toHaveAttribute('data-guide', 'hay:on:scoop');
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'pile');
  await forkful(page);
  await expect(body(page)).toHaveAttribute(
    'data-manger',
    String(Math.round(data.hay.forkful * 100)),
  );
  // On to full (the rest as quick as a test can): Dad's praise, and it's over.
  await page.evaluate(() => {
    (window as unknown as { setManger: (level: number) => void }).setManger(1);
  });
  await expect(body(page)).not.toHaveAttribute('data-guide', /./, { timeout: 15_000 });
  const nudges: string[] = [
    guides.lines.hay.askNudge,
    guides.lines.hay.scoopNudge,
    guides.lines.hay.dropNudge,
  ];
  expect((await saidInGuides(page)).filter((id) => !nudges.includes(id))).toEqual([
    guides.lines.hay.ask,
    guides.lines.hay.scoop,
    guides.lines.hay.drop,
    guides.lines.hay.more,
    guides.lines.hay.praise,
  ]);
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k) ?? '', data.save.key), {
      timeout: 15_000,
    })
    .toMatch(/"taught":\[[^\]]*"hay"/);
  expect(errors).toEqual([]);
});

test('waiting at the hay guide, Dad nudges her and the manger glows stronger', async ({ page }) => {
  await openWith(page, 'hay');
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'manger', { timeout: 15_000 });
  await expect(body(page)).toHaveAttribute('data-guide-cue-strength', String(guides.cue.nudged), {
    timeout: 10_000,
  });
  await expect.poll(() => saidInGuides(page)).toContain(guides.lines.hay.askNudge);
});

test('brushing, the whole guide: her unicorn glows, the brush glows, brushed smooth, praise', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await openWith(page, 'brush');
  await expect(body(page)).toHaveAttribute('data-guide-cue', 'unicorn', { timeout: 15_000 });
  const [x, y] = await onScreen(page, 'unicornOnScreen');
  await page.mouse.click(x, y);
  await expect(body(page)).toHaveAttribute('data-care-ready', '', { timeout: 15_000 });
  await expect(body(page)).toHaveAttribute('data-guide', 'brush:on:pick');
  const brushButton = page.getByRole('button', { name: 'Brush' });
  await expect(brushButton).toHaveClass(/cued/);
  await brushButton.click();
  await expect(body(page)).toHaveAttribute('data-guide', 'brush:on:rub');
  await expect(brushButton).not.toHaveClass(/cued/);
  // Brush it in circles, a move every 30 ms, till it's smooth and Dad's praised her.
  const [bx, by] = await onScreen(page, 'strokeAt');
  await page.mouse.move(bx, by);
  await page.mouse.down();
  for (let i = 0; i < 900; i++) {
    if (i % 10 === 0 && (await body(page).getAttribute('data-guide')) !== 'brush:on:rub') break;
    const turn = (i * Math.PI * 2) / 8;
    await page.mouse.move(bx + Math.cos(turn) * 40, by + Math.sin(turn) * 40);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
  await expect(body(page)).not.toHaveAttribute('data-guide', /./, { timeout: 15_000 });
  const nudges: string[] = [
    guides.lines.brush.askNudge,
    guides.lines.brush.pickNudge,
    guides.lines.brush.rubNudge,
  ];
  expect((await saidInGuides(page)).filter((id) => !nudges.includes(id))).toEqual([
    guides.lines.brush.ask,
    guides.lines.brush.pick,
    guides.lines.brush.rub,
    guides.lines.brush.praise,
  ]);
  expect(errors).toEqual([]);
});
