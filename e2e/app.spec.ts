import { devices, expect, test, type Page } from '@playwright/test';
import { checkHits, nextFrames, type CheckPoint } from '@qcfailed/kit/hit-map';
import { ranch } from '../src/data/ranch';
import { scene } from '../src/data/scene';
import { hay, treats, walk } from '../src/data/walk';
import { expectSeen, tagSeen, watchTag } from './seen';

/** Collects console errors and uncaught exceptions (a shader that fails to compile logs one). */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test.describe("at the phone's own resolution", () => {
  // The rest draw at 1x to keep CI's software drawing quick; this one draws what a phone does.
  test.use({ deviceScaleFactor: devices['Pixel 7'].deviceScaleFactor });

  test('opens on the ranch and draws its first frame with no console errors', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?named&named&notitle');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await expect(page.locator('#app canvas')).toBeVisible();
    // She starts in her starting clothes, and her unicorn in the starting horn.
    await expect(body).toHaveAttribute('data-hair', 'pigtails');
    await expect(body).toHaveAttribute('data-shirt', 'rainbow');
    await expect(body).toHaveAttribute('data-horn', 'classic');
    await expect(body).toHaveAttribute('data-look', 'first');
    await expect(body).toHaveAttribute('data-frame', 'storybook');
    expect(errors).toEqual([]);
  });
});

// Everything in the wardrobe and the herd draws (try-on links start in it).
const tryOns = [
  ['look', 'midnight'],
  ['horn', 'gold'],
  ['horn', 'rainbow'],
  ['hair', 'loose'],
  ['shirt', 'sunny'],
  ['shirt', 'hearts'],
  ['hair', 'buns'],
  ['shirt', 'stars'],
  ['hair', 'braid'],
  ['shirt', 'snowflake'],
] as const;
for (const [kind, name] of tryOns) {
  test(`puts on the ${name} ${kind} from a try-on link`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/?named&notitle&${kind}=${name}`);
    await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
    await expect(page.locator('body')).toHaveAttribute(`data-${kind}`, name);
    expect(errors).toEqual([]);
  });
}

test('leaves out a try-on that is not in the wardrobe', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?named&notitle&hair=mohawk');
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
  await expect(page.locator('body')).toHaveAttribute('data-hair', 'pigtails');
  expect(errors).toEqual([]);
});

test('shows the frame-rate readout with ?hud', async ({ page }) => {
  await page.goto('/?named&notitle&hud');
  await expect(page.locator('#hud')).toContainText('Lara');
  await expect(page.locator('#hud')).toContainText('fps');
});

test(
  'opens the map, and a tap on the trough there sends Lara to it, to water',
  { tag: ['@wide', '@sideways'] },
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?named&named&notitle');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-camera', 'follow');
    await page.getByRole('button', { name: 'Map' }).click();
    await expect(body).toHaveAttribute('data-camera', 'map');
    await expect(body).toHaveAttribute('data-map-ready', '');
    const [x, y] = ((await body.getAttribute('data-map-trough')) ?? '').split(',').map(Number);
    await page.mouse.click(x ?? 0, y ?? 0);
    await expect(body).toHaveAttribute('data-goal', 'trough');
    await expect(body).toHaveAttribute('data-camera', 'follow');
    await expect(body).toHaveAttribute('data-arrived', 'trough', { timeout: 15_000 });
    await expect(body).toHaveAttribute('data-watering', '');
    await expect(body).toHaveAttribute('data-camera', 'water');
    expect(errors).toEqual([]);
  },
);

test('the map button comes back to following Lara', async ({ page }) => {
  await page.goto('/?named&named&notitle');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-camera', 'map');
  await page.getByRole('button', { name: 'Back to Lara' }).click();
  await expect(body).toHaveAttribute('data-camera', 'follow');
});

test('a tap on the grass up close walks Lara there', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?named&named&notitle');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // Just below her, toward the camera: the yard's grass.
  const box = await page.locator('#app canvas').boundingBox();
  await page.mouse.click((box?.width ?? 0) / 2, (box?.height ?? 0) * 0.72);
  await expect(body).toHaveAttribute('data-goal', 'ground');
  await expect(body).toHaveAttribute('data-arrived', 'ground', { timeout: 15_000 });
  expect(errors).toEqual([]);
});

/** Where the unicorn is on the screen now (the ?test hook). */
async function unicornOnScreen(page: Page): Promise<[number, number]> {
  const at = await page.evaluate(() =>
    (window as unknown as { unicornOnScreen: () => [number, number] }).unicornOnScreen(),
  );
  return at;
}

/** Where to put a finger to stroke the unicorn's neck in the care view (the ?test hook). */
async function strokeAt(page: Page): Promise<[number, number]> {
  return page.evaluate(() =>
    (window as unknown as { strokeAt: () => [number, number] }).strokeAt(),
  );
}

/** Taps the unicorn and waits for Lara to walk over and the care view to settle. */
async function goCare(page: Page): Promise<void> {
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  const [x, y] = await unicornOnScreen(page);
  await page.mouse.click(x, y);
  await expect(body).toHaveAttribute('data-goal', 'unicorn');
  await expect(body).toHaveAttribute('data-caring', '0', { timeout: 15_000 });
  await expect(body).toHaveAttribute('data-camera', 'care');
  await expect(body).toHaveAttribute('data-care-ready', '');
}

test(
  'a tap on the unicorn takes Lara up close to care for it, and ✓ brings her back',
  { tag: ['@wide', '@sideways'] },
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?named&test');
    const body = page.locator('body');
    await goCare(page);
    // The ✓ in place of the map button; a tap alone gives no hearts.
    await expect(page.getByRole('button', { name: 'Map' })).toBeHidden();
    const [x, y] = await strokeAt(page);
    await page.mouse.click(x, y);
    await expect(body).toHaveAttribute('data-hearts', '0');
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(body).not.toHaveAttribute('data-caring');
    await expect(body).toHaveAttribute('data-camera', 'follow');
    await expect(page.getByRole('button', { name: 'Map' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Done' })).toBeHidden();
    expect(errors).toEqual([]);
  },
);

/**
 * Strokes the unicorn's neck at a finger's pace (a move every 30 ms, in small circles) until `done`
 * says so (asked every few moves: asking takes a round trip, and a finger that pauses longer than
 * `care.pet.gapS` isn't stroking), or for `most` moves.
 */
async function strokeUntil(page: Page, done: () => Promise<boolean>, most = 600): Promise<void> {
  const [x, y] = await strokeAt(page);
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

test('stroking the unicorn up close gives a heart, and it is saved', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-hearts', '0');
  await goCare(page);
  await strokeUntil(page, async () => (await body.getAttribute('data-hearts')) !== '0');
  await expect(body).toHaveAttribute('data-hearts', '1');
  await expect(page.locator('#hearts')).toHaveText('❤️ 1');
  // Back after closing: the heart is still there, on the ranch. ?new starts over.
  await page.reload();
  await expect(body).toHaveAttribute('data-hearts', '1');
  await expect(body).toHaveAttribute('data-camera', 'follow');
  await page.goto('/?named&test&new');
  await expect(body).toHaveAttribute('data-hearts', '0');
  expect(errors).toEqual([]);
});

test('after three hearts the unicorn is full of love, and ✓ pulses', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
  const body = page.locator('body');
  await goCare(page);
  await strokeUntil(page, async () => (await body.getAttribute('data-full')) !== null);
  await expect(body).toHaveAttribute('data-full', '');
  await expect(body).toHaveAttribute('data-hearts', '3');
  await expect(page.getByRole('button', { name: 'Done' })).toHaveClass(/done/);
  // (That stroking on gives no more hearts is the rules' to test: tests/care.test.ts.)
  // The ✓ pulses (so it never holds still for a click check).
  await page.getByRole('button', { name: 'Done' }).click({ force: true });
  await expect(body).not.toHaveAttribute('data-caring');
  expect(errors).toEqual([]);
});

test('petting the unicorn says its lines: a happy sound for a heart, then that it loves her', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
  const body = page.locator('body');
  // Wanting nothing, so it doesn't ask for anything (tests/voice.test.ts and talking.spec.ts).
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.evaluate(() => {
    (window as unknown as { setLoneliness: (level: number) => void }).setLoneliness(0);
  });
  await goCare(page);
  await expect(body).not.toHaveAttribute('data-said');
  await strokeUntil(page, async () => (await body.getAttribute('data-said')) !== null);
  await expect(body).toHaveAttribute('data-said', 'pet-heart');
  await strokeUntil(page, async () => (await body.getAttribute('data-full')) !== null);
  await expect(body).toHaveAttribute('data-said', 'full-of-love');
  // Said once each (petting doesn't chatter), as stand-ins: no recordings yet, and the tap on the
  // unicorn started the sound. Text-to-speech where the browser has voices (headless Chromium may
  // have none), the placeholder chimes where it hasn't.
  const said = await page.evaluate(() =>
    (window as unknown as { said: () => { id: string; sound: string }[] }).said(),
  );
  expect(said.map((line) => line.id)).toEqual(['pet-heart', 'full-of-love']);
  for (const line of said) expect(['speech', 'placeholder']).toContain(line.sound);
  expect(errors).toEqual([]);
});

/**
 * Turns the valve wheel round with a finger: clockwise on the screen (`way` 1) or anticlockwise
 * (-1), a quarter of a turn a move (each move waits a frame, slow on CI's software drawing: at an
 * eighth a move, two turns to open it ran the valve test out of time; the game counts turning the
 * short way round, so a quarter is safe), for `moves` moves or till `done` says so.
 */
async function turnWheel(
  page: Page,
  way: 1 | -1,
  moves: number,
  done: () => Promise<boolean> = () => Promise.resolve(false),
): Promise<void> {
  const [wx, wy] = await hook(page, 'wheelAt');
  await page.mouse.move(wx - 30, wy);
  await page.mouse.down();
  for (let i = 1; i <= moves; i++) {
    if (i % 2 === 0 && (await done())) break;
    const a = Math.PI + way * (i / 2) * Math.PI;
    await page.mouse.move(wx + Math.cos(a) * 30, wy + Math.sin(a) * 30);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
}

/** A ?test hook's screen point (CSS px). */
async function hook(
  page: Page,
  name: 'wheelAt' | 'troughAt' | 'rootsAt' | 'treeAt',
): Promise<[number, number]> {
  return page.evaluate(
    (fn) => (window as unknown as Record<string, () => [number, number]>)[fn]?.() ?? [0, 0],
    name,
  );
}

/** Straight to the trough, in the water view (walking there is the map test's). */
async function goWater(page: Page): Promise<void> {
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.evaluate(() => {
    (window as unknown as { atTrough: () => void }).atTrough();
  });
  await expect(body).toHaveAttribute('data-water-ready', '');
  await expect(body).toHaveAttribute('data-valve', '0');
}

test('the valve opens anticlockwise, not clockwise from shut, and ✓ closes it', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await goWater(page);
  const body = page.locator('body');
  // Clockwise when it's shut does nothing (it's at its stop).
  await turnWheel(page, 1, 4);
  await expect(body).toHaveAttribute('data-valve', '0');
  // Anticlockwise, at a finger's pace, opens it.
  await turnWheel(page, -1, 60, async () => (await body.getAttribute('data-valve')) === '100');
  await expect(body).toHaveAttribute('data-valve', '100');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(body).not.toHaveAttribute('data-watering');
  await expect(body).toHaveAttribute('data-valve', '0');
  await expect(body).toHaveAttribute('data-camera', 'follow');
  expect(errors).toEqual([]);
});

test('the hose lies on the grass; held and aimed into the trough it fills it, and let go it stops', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await goWater(page);
  // Not thirsty: a unicorn drinking keeps a full trough from staying full, so the hose fills it
  // again and its rim glows on (it flaked that way in software, where the test runs long enough
  // for the unicorn to get thirsty and come to drink).
  await page.evaluate(() => {
    (window as unknown as { setNeeds: (i: number, n: { thirst: number }) => void }).setNeeds(0, {
      thirst: 0,
    });
  });
  const body = page.locator('body');
  const level = async (): Promise<number> => Number(await body.getAttribute('data-trough'));
  const inTrough = (): Promise<boolean> => landsInTrough.probe(page);
  // Put down, it lies on the grass; opened, it runs there, not into the trough.
  await expect(body).toHaveAttribute('data-hose', 'grass');
  await turnWheel(page, -1, 60, async () => (await body.getAttribute('data-valve')) === '100');
  expect(await inTrough()).toBe(false);
  // Pick it up, aim into the trough and hold it there: it fills (faster than a unicorn can drink).
  const before = await level();
  const [ax, ay] = await hook(page, 'troughAt');
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move(ax + 4, ay);
  await expect(body).toHaveAttribute('data-hose', 'hand');
  await expect.poll(level, { timeout: 15_000 }).toBeGreaterThan(before + 10);
  // Filling: the trough's rim glows. Full, it stops.
  await expect(body).toHaveAttribute('data-glow', 'trough');
  await page.evaluate(() => {
    (window as unknown as { setTrough: (level: number) => void }).setTrough(1);
  });
  await expect(body).not.toHaveAttribute('data-glow');
  // Let go: she puts it down on the grass, still running, and the trough stops filling (a unicorn
  // drinking may lower it, never raise it).
  await page.mouse.up();
  await expect(body).toHaveAttribute('data-hose', 'grass');
  const after = await level();
  await nextFrames(page, 30);
  expect(await level()).toBeLessThanOrEqual(after);
  expect(await inTrough()).toBe(false);
  expect(errors).toEqual([]);
});

/**
 * Where to put a finger to aim the hose at a point in the trough's own frame (m), named for
 * hit-map's failure messages.
 */
async function aimAt(
  page: Page,
  label: string,
  [x, y, z]: readonly [number, number, number],
): Promise<CheckPoint> {
  const [fx, fy] = await page.evaluate(
    ([px, py, pz]) =>
      (window as unknown as { aimAt: (x: number, y: number, z: number) => [number, number] }).aimAt(
        px,
        py,
        pz,
      ),
    [x, y, z] as const,
  );
  return { x: fx, y: fy, label };
}

/** Asks the game whether the hose's water lands in the trough (where it fills). */
const landsInTrough = {
  probe: (page: Page): Promise<boolean> =>
    page.evaluate(
      () => (window as unknown as { landing: () => { inTrough: boolean } }).landing().inTrough,
    ),
};

test(
  'the water lands where she aims: anywhere in the opening, not on the walls or under it',
  { tag: ['@wide', '@sideways'] },
  async ({ page }) => {
    const errors = watchErrors(page);
    await goWater(page);
    const [length, height, width] = ranch.spots.trough.size;
    const rim = 0.1 + height;
    await checkHits(
      page,
      {
        hit: [
          await aimAt(page, 'the back of the opening', [0, rim - 0.05, -width / 2 + 0.06]),
          await aimAt(page, 'the opening, to the left', [-length / 3, rim - 0.1, 0]),
          // What Brandon's playtest hit: from her eye, what shows through the opening is the inside
          // of the back wall, and the line to its top crossed the water's top height behind the
          // trough, so the old aim counted the grass back there.
          await aimAt(page, 'the back wall, under the rim', [0.2, rim - 0.02, -width / 2 + 0.045]),
        ],
        miss: [
          await aimAt(page, 'the front of its wall', [0, rim - 0.2, width / 2 + 0.05]),
          await aimAt(page, 'the gap under it, by its feet', [0, 0.05, width / 2]),
        ],
      },
      landsInTrough,
    );
    expect(errors).toEqual([]);
  },
);

test('the thirsty unicorn walks to the trough by itself and drinks, its muzzle in the water', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-trough', '0');
  // Filled straight away (filling it is the valve test's): the unicorn comes and drinks.
  await page.evaluate(() => {
    (window as unknown as { fillTrough: () => void }).fillTrough();
  });
  await expect(body).toHaveAttribute('data-trough', '100');
  await expect
    .poll(async () => Number(await body.getAttribute('data-trough')), { timeout: 25_000 })
    .toBeLessThan(100);
  // What you see is what counts: while it drinks, its muzzle is under the water, inside the walls.
  const [length, , width] = ranch.spots.trough.size;
  await expect
    .poll(
      async () => {
        const nose = await page.evaluate(() =>
          (
            window as unknown as {
              noseInTrough: () => { at: [number, number, number]; under: number };
            }
          ).noseInTrough(),
        );
        const [x, , z] = nose.at;
        return nose.under > 0 && Math.abs(x) < length / 2 && Math.abs(z) < width / 2;
      },
      { timeout: 10_000 },
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test(
  "the unicorn's tab opens its card (thirsty at first), and a tap outside closes it",
  { tag: ['@wide', '@sideways'] },
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?named&test');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-view', 'ready');
    const tab = page.getByRole('button', { name: 'Your unicorn' });
    const card = page.getByRole('dialog', { name: 'How your unicorn feels' });
    await expect(card).toBeHidden();
    await tab.click();
    await expect(card).toBeVisible();
    await expect(body).toHaveAttribute('data-card', '0');
    await expect(card).toHaveAttribute('data-mood', 'thirsty');
    await expect(card).toHaveAttribute('data-water', /\d+/);
    // No words (she's only starting to read): thirsty shows as the water bar going red, its drop
    // pulsing.
    await expect(page.locator('#water-need')).toHaveClass(/\blow\b/);
    // The tab again closes it; open again, and a tap on the grass closes it without walking Lara.
    await tab.click();
    await expect(card).toBeHidden();
    await tab.click();
    await expect(card).toBeVisible();
    const box = await page.locator('#app canvas').boundingBox();
    await page.mouse.click((box?.width ?? 0) / 2, (box?.height ?? 0) * 0.72);
    await expect(card).toBeHidden();
    await expect(body).not.toHaveAttribute('data-card');
    await expect(body).not.toHaveAttribute('data-goal');
    expect(errors).toEqual([]);
  },
);

test('a thirsty unicorn thinks of water now and then, and stops once it is drinking', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  // A new game starts thirsty: the bubble shows straight away, then goes, then comes back.
  await expect(body).toHaveAttribute('data-thought', 'water');
  await expect(body).not.toHaveAttribute('data-thought', { timeout: 10_000 });
  await expect(body).toHaveAttribute('data-thought', 'water', { timeout: 20_000 });
  // With water in the trough it walks over and drinks: no more bubble while it does.
  await page.evaluate(() => {
    (window as unknown as { fillTrough: () => void }).fillTrough();
  });
  await expect
    .poll(async () => Number(await body.getAttribute('data-trough')), { timeout: 25_000 })
    .toBeLessThan(100);
  await expect(body).not.toHaveAttribute('data-thought');
  expect(errors).toEqual([]);
});

/** Straight to the manger, in the hay view, the fork standing in the pile. */
async function goHay(page: Page): Promise<void> {
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.evaluate(() => {
    (window as unknown as { atManger: () => void }).atManger();
  });
  await expect(body).toHaveAttribute('data-hay-ready', '');
  await expect(body).toHaveAttribute('data-fork', 'pile');
}

/** Where to put a finger to hold the fork's tines over a point in the manger's own frame (m). */
function forkAt(page: Page, x: number, z: number): Promise<[number, number]> {
  return page.evaluate(
    ([px, pz]) =>
      (window as unknown as { forkAt: (x: number, z: number) => [number, number] }).forkAt(px, pz),
    [x, z] as const,
  );
}

/**
 * Forks hay: a finger down on the pile (it scoops a forkful), carried at a finger's pace to `to`,
 * and let go there.
 */
async function forkful(page: Page, to: [number, number], glows = false): Promise<void> {
  const body = page.locator('body');
  const pile = await forkAt(page, ranch.spots.feed.pile.at, 0);
  await page.mouse.move(pile[0], pile[1]);
  await page.mouse.down();
  await page.mouse.move(pile[0] + 2, pile[1]);
  await expect(body).toHaveAttribute('data-load', '');
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(
      pile[0] + ((to[0] - pile[0]) * i) / 8,
      pile[1] + ((to[1] - pile[1]) * i) / 8,
    );
    await page.waitForTimeout(30);
  }
  // Over the manger with room, its rim glows; anywhere else, it doesn't.
  if (glows) await expect(body).toHaveAttribute('data-glow', 'manger');
  else await expect(body).not.toHaveAttribute('data-glow');
  await page.mouse.up();
  await expect(body).not.toHaveAttribute('data-load');
}

test('a forkful from the pile into the manger fills it; dropped on the grass, it does not', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await goHay(page);
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-manger', '0');
  // Onto the grass in front of the manger: it lands there, and the manger stays empty.
  await forkful(page, await forkAt(page, 0, 1.2));
  await expect(body).toHaveAttribute('data-fork', 'pile');
  await page.waitForTimeout(800);
  await expect(body).toHaveAttribute('data-manger', '0');
  // Into the manger: a forkful's worth, once it lands.
  await forkful(page, await forkAt(page, 0, 0), true);
  await expect(body).toHaveAttribute('data-manger', String(Math.round(hay.forkful * 100)));
  // Full, it doesn't glow: there's no room.
  await page.evaluate(() => {
    (window as unknown as { setManger: (level: number) => void }).setManger(1);
  });
  await forkful(page, await forkAt(page, 0, 0));
  expect(errors).toEqual([]);
});

test(
  'a forkful let go with its middle in front of the front wall, some of it over the rim, goes in',
  { tag: ['@wide', '@sideways'] },
  async ({ page }) => {
    const errors = watchErrors(page);
    await goHay(page);
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-manger', '0');
    // Brandon's playtest: its shadow half under the front wall missed. With twice as much of it over
    // the rim as counts, its middle still over the grass in front, the rim glows while she aims and
    // it lands in the hay.
    const [, , width] = ranch.spots.feed.size;
    const z = width / 2 + scene.hay.forkful.size * (0.5 - 2 * hay.catch);
    await forkful(page, await forkAt(page, 0, z), true);
    await expect(body).toHaveAttribute('data-manger', String(Math.round(hay.forkful * 100)));
    expect(errors).toEqual([]);
  },
);

test('a hungry unicorn walks to the manger and eats', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.evaluate(() => {
    const hooks = window as unknown as { setManger: (level: number) => void; hungry: () => void };
    hooks.setManger(1);
    hooks.hungry();
  });
  await expect(body).toHaveAttribute('data-eating', '', { timeout: 30_000 });
  expect(errors).toEqual([]);
});

test(
  'at the apple tree, a tap on each apple picks it into the basket, and ✓ pulses when bare',
  { tag: ['@wide', '@sideways'] },
  async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?named&test');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-view', 'ready');
    await page.evaluate(() => {
      (window as unknown as { atTree: () => void }).atTree();
    });
    await expect(body).toHaveAttribute('data-tree-ready', '');
    const apples = Number(await body.getAttribute('data-apples'));
    expect(apples).toBeGreaterThan(0);
    const appleAt = (i: number): Promise<[number, number]> =>
      page.evaluate(
        (index) =>
          (window as unknown as { appleAt: (i: number) => [number, number] }).appleAt(index),
        i,
      );
    for (let i = 0; i < apples; i++) {
      const [x, y] = await appleAt(i);
      // A small finger lands near, not on, the apple: still a pick.
      await page.mouse.click(x + (i === 0 ? 20 : 0), y);
      await expect(body).toHaveAttribute('data-basket', String(i + 1));
    }
    await expect(body).toHaveAttribute('data-apples', '0');
    await expect(page.getByRole('button', { name: 'Done' })).toHaveClass(/done/);
    expect(errors).toEqual([]);
  },
);

/** Calls a ?test hook that takes no arguments (atTree, atTap, ...). */
async function call(page: Page, name: string): Promise<void> {
  await page.evaluate((fn) => {
    (window as unknown as Record<string, () => void>)[fn]?.();
  }, name);
}

/** The apple tree as the test needs it: its roots watered this much, these apples on it. */
async function setTree(page: Page, water: number, apples: number): Promise<void> {
  await page.evaluate(
    ([w, a]) => {
      (window as unknown as { setTree: (w: number, a: number) => void }).setTree(w, a);
    },
    [water, apples] as const,
  );
}

/** Opens the map (the area she's in) and taps a spot on it. */
async function tapOnMap(page: Page, spot: string): Promise<void> {
  const body = page.locator('body');
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  const [x, y] = ((await body.getAttribute(`data-map-${spot}`)) ?? '').split(',').map(Number);
  await page.mouse.click(x ?? 0, y ?? 0);
  await expect(body).toHaveAttribute('data-goal', spot);
}

/** In the orchard, walking round (at the apple tree, and ✓ back from its view). */
async function goOrchard(page: Page): Promise<void> {
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'atTree');
  await expect(body).toHaveAttribute('data-picking', '');
  await page.getByRole('button', { name: 'Done' }).click({ force: true });
  await expect(body).toHaveAttribute('data-camera', 'follow');
  await expect(body).toHaveAttribute('data-area', 'orchard');
}

test('a tap on the grove on the map walks Lara out to the orchard', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await expect(body).toHaveAttribute('data-area', 'ranch');
  await tapOnMap(page, 'grove');
  await expect(body).toHaveAttribute('data-camera', 'follow');
  await expect(body).toHaveAttribute('data-arrived', 'grove', { timeout: 25_000 });
  await expect(body).toHaveAttribute('data-area', 'orchard');
  // Its map is the orchard's: the tap, the tree and the sign on it, not the ranch's spots.
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(body).toHaveAttribute('data-map-ready', '');
  await expect(body).toHaveAttribute('data-map-sign', /\d+,\d+/);
  await expect(body).not.toHaveAttribute('data-map-trough');
  expect(errors).toEqual([]);
});

test('taps while Lara walks along the lane to the orchard do not stop her', async ({ page }) => {
  const errors = watchErrors(page);
  await watchTag(page, 'goal');
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  const goalsBefore = (await tagSeen(page, 'goal')).length;
  await tapOnMap(page, 'grove');
  await expect(body).toHaveAttribute('data-crossing', '');
  // Out past the grove, on the lane (Brandon's playtest: a tap here left her standing on it).
  const heroX = (): Promise<number> =>
    page.evaluate(() => (window as unknown as { heroAt: () => [number, number] }).heroAt()[0]);
  await expect.poll(heroX, { timeout: 15_000 }).toBeGreaterThan(walk.lane.points[1]?.[0] ?? 9);
  const box = await page.locator('#app canvas').boundingBox();
  const [w, h] = [box?.width ?? 400, box?.height ?? 800];
  for (const [x, y] of [
    [w / 2, h / 2],
    [w * 0.3, h * 0.7],
    [w * 0.7, h * 0.4],
  ] as const) {
    await page.mouse.click(x, y);
    await page.waitForTimeout(200);
  }
  // No tap took over: every goal she was given from the grove tap on is the grove. (Checking she's
  // still crossing here raced: on a slow CI machine she can reach the orchard during the taps.)
  expect((await tagSeen(page, 'goal')).slice(goalsBefore)).toEqual(['grove']);
  await expect(body).toHaveAttribute('data-arrived', 'grove', { timeout: 25_000 });
  expect((await tagSeen(page, 'goal')).slice(goalsBefore)).toEqual(['grove']);
  await expect(body).toHaveAttribute('data-area', 'orchard');
  await expect(body).not.toHaveAttribute('data-crossing');
  expect(errors).toEqual([]);
});

test('in the orchard, a tap on the sign walks Lara home to the ranch', async ({ page }) => {
  const errors = watchErrors(page);
  await goOrchard(page);
  const body = page.locator('body');
  await tapOnMap(page, 'sign');
  await expect(body).toHaveAttribute('data-arrived', 'sign', { timeout: 25_000 });
  await expect(body).toHaveAttribute('data-area', 'ranch');
  expect(errors).toEqual([]);
});

test("a tap on the orchard's tap takes Lara to its hose view; with no tree thirsty, ✓ pulses", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await goOrchard(page);
  const body = page.locator('body');
  await tapOnMap(page, 'tap');
  await expect(body).toHaveAttribute('data-hosing', '', { timeout: 15_000 });
  await expect(body).toHaveAttribute('data-camera', 'hose');
  // The tree has apples on it: it needs no water, so there's nothing to do here.
  await expect(body).toHaveAttribute('data-done', '');
  await page.getByRole('button', { name: 'Done' }).click({ force: true });
  await expect(body).not.toHaveAttribute('data-hosing');
  expect(errors).toEqual([]);
});

test("the orchard's hose waters a thirsty tree's roots, the soil glows, and ✓ pulses once watered", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await setTree(page, 0, 0);
  await call(page, 'atTap');
  await expect(body).toHaveAttribute('data-hose-ready', '');
  await expect(body).not.toHaveAttribute('data-done');
  await turnWheel(page, -1, 60, async () => (await body.getAttribute('data-valve')) === '100');
  const [x, y] = await hook(page, 'rootsAt');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 2, y);
  await expect(body).toHaveAttribute('data-hose', 'hand');
  await expect(body).toHaveAttribute('data-glow', 'tree');
  // Watered all the way: no tree needs water, the glow stops and the ✓ pulses.
  await expect(body).toHaveAttribute('data-tree-water', '100', { timeout: 15_000 });
  await expect(body).not.toHaveAttribute('data-glow');
  await expect(body).toHaveAttribute('data-done', '');
  await page.mouse.up();
  expect(errors).toEqual([]);
});

test('shaking the apple tree sways it, and each good shake drops an apple into the basket', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await call(page, 'atTree');
  await expect(body).toHaveAttribute('data-tree-ready', '');
  await expect(body).toHaveAttribute('data-apples', '3');
  // Back and forth across its trunk (clear of the apples, so no tap picks one), at a finger's
  // pace: two fifths of the screen each way, two moves a stroke. (Drawing in software, each move
  // lands a frame later, about 0.3 s with two browsers at once: two moves a stroke stays quick
  // enough to be a shake, not a drag.)
  const [tx, ty] = await hook(page, 'treeAt');
  const box = await page.locator('#app canvas').boundingBox();
  const width = box?.width ?? 400;
  const y = ty + (box?.height ?? 800) * 0.17;
  const step = (width * 0.4) / 2;
  let x = tx - width * 0.2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  // It sways while she shakes it, so that's when to look: it springs back even with her finger
  // held still, and by the time the last apple's down it may have settled (on CI it had, 0.9 s
  // after the last good shake).
  let swayed = false;
  for (let i = 0; i < 40; i++) {
    if (i % 2 === 0) {
      swayed ||= (await body.getAttribute('data-sway')) !== null;
      if ((await body.getAttribute('data-apples')) === '0') break;
    }
    x += (Math.floor(i / 2) % 2 === 0 ? 1 : -1) * step;
    await page.mouse.move(x, y);
    await page.waitForTimeout(30);
  }
  expect(swayed).toBe(true);
  await page.mouse.up();
  await expect(body).toHaveAttribute('data-apples', '0');
  await expect(body).toHaveAttribute('data-basket', '3');
  await expect(page.getByRole('button', { name: 'Done' })).toHaveClass(/done/);
  // Let go, it springs back and settles.
  await expect(body).not.toHaveAttribute('data-sway');
  expect(errors).toEqual([]);
});

test('a lonely unicorn thinks of Lara, and petting it full of love fills its love bar', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
  const body = page.locator('body');
  await expect(body).toHaveAttribute('data-view', 'ready');
  await page.evaluate(() => {
    (window as unknown as { setLoneliness: (level: number) => void }).setLoneliness(1);
  });
  // Her picture in its bubble (the next time it shows), and on its card the love bar red.
  await expect(body).toHaveAttribute('data-thought', 'attention', { timeout: 15_000 });
  const tab = page.getByRole('button', { name: 'Your unicorn' });
  const card = page.getByRole('dialog', { name: 'How your unicorn feels' });
  await tab.click();
  await expect(card).toHaveAttribute('data-mood', 'lonely');
  await expect(card).toHaveAttribute('data-love', '0');
  await expect(page.locator('#love-need')).toHaveClass(/\blow\b/);
  await tab.click();
  await expect(card).toBeHidden();
  // Petted till it's full of love: no longer lonely, its bar full, and the bubble gone.
  await goCare(page);
  await strokeUntil(page, async () => (await body.getAttribute('data-full')) !== null);
  await expect(body).toHaveAttribute('data-full', '');
  await expect(body).not.toHaveAttribute('data-thought');
  await tab.click();
  await expect(card).toHaveAttribute('data-love', '100');
  await expect(page.locator('#love-need')).not.toHaveClass(/\blow\b/);
  expect(errors).toEqual([]);
});

/** Where to put a finger to hold an apple at the unicorn's mouth (the ?test hook). */
async function mouthAt(page: Page): Promise<[number, number]> {
  return page.evaluate(() => (window as unknown as { mouthAt: () => [number, number] }).mouthAt());
}

/**
 * Drags at a finger's pace (a move every 30 ms) from where the mouse is to a point, which `to`
 * gives afresh for the last few moves (the unicorn's head moves a little as it leans to her).
 */
async function dragTo(
  page: Page,
  from: [number, number],
  to: () => Promise<[number, number]>,
  moves = 10,
): Promise<void> {
  let [tx, ty] = await to();
  for (let i = 1; i <= moves; i++) {
    if (i > moves - 3) [tx, ty] = await to();
    const f = i / moves;
    await page.mouse.move(from[0] + (tx - from[0]) * f, from[1] + (ty - from[1]) * f);
    await page.waitForTimeout(30);
  }
}

/**
 * The middle of an element on the screen, once it's settled (an apple fanning out of the basket
 * moves there over a moment), with the mouse over it.
 */
async function middleOf(page: Page, selector: string): Promise<[number, number]> {
  await page.locator(selector).hover();
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} isn't showing`);
  return [box.x + box.width / 2, box.y + box.height / 2];
}

/** The game's own clock (s), a test hook. */
async function elapsed(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { elapsed: () => number }).elapsed());
}

/** The food bar on the unicorn's card (in hundredths), opening the card and closing it again. */
async function food(page: Page): Promise<number> {
  const tab = page.getByRole('button', { name: 'Your unicorn' });
  const card = page.getByRole('dialog', { name: 'How your unicorn feels' });
  await tab.click();
  await expect(card).toHaveAttribute('data-food', /\d+/);
  const value = Number(await card.getAttribute('data-food'));
  await tab.click();
  await expect(card).toBeHidden();
  return value;
}

test('up close, the tray holds her hand, and no basket before her first apple', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test');
  await goCare(page);
  await expect(page.getByRole('button', { name: 'Hand' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Apples' })).toBeHidden();
  await expect(page.locator('body')).toHaveAttribute('data-held', 'hand');
  // Back on the ranch, no tray.
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('#tray')).toBeHidden();
  expect(errors).toEqual([]);
});

/** Opens the basket's row of apples on the tray (her hand slides away). */
async function openRow(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Apples' }).click();
  await expect(page.locator('#tray')).toHaveAttribute('data-row', '');
  await expect(page.getByRole('button', { name: 'Hand' })).toBeHidden();
}

/**
 * Presses an apple in the row and drags it up to the unicorn's mouth at a finger's pace, still
 * pressed (the caller lets go, after checking what shows while it's held there).
 */
async function carryToMouth(page: Page, apple: string): Promise<void> {
  const from = await middleOf(page, `[data-apple="${apple}"]`);
  await page.mouse.down();
  await expect(page.locator('body')).toHaveAttribute('data-held', apple);
  await dragTo(page, from, () => mouthAt(page));
  await expect(page.locator('body')).toHaveAttribute('data-carry', '');
}

test('its favourite apple dragged from the row to its mouth is eaten: 3 hearts, a wiggle, and a little of its belly filled', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test&basket=red:2');
  const body = page.locator('body');
  await goCare(page);
  await expect(page.getByRole('button', { name: 'Apples' })).toBeVisible();
  const startS = await elapsed(page);
  const before = await food(page);
  await openRow(page);
  await expect(page.locator('[data-apple="red"]')).toHaveAttribute('data-count', '2');
  await carryToMouth(page, 'red');
  // Over its mouth, the ring round it glows (checked while it does): let go and it's eaten.
  await expect(body).toHaveAttribute('data-glow', 'mouth');
  await page.mouse.up();
  // The wiggle checked while it's happening (it lasts a second or so), before anything else.
  await expect(body).toHaveAttribute('data-wiggle', '');
  await expect(body).toHaveAttribute('data-hearts', '3');
  await expect(body).toHaveAttribute('data-held', 'hand');
  await expect(body).not.toHaveAttribute('data-carry');
  await expect(body).toHaveAttribute('data-basket', '1');
  await expect(page.locator('[data-apple="red"]')).toHaveAttribute('data-count', '1');
  // A little of its belly filled: the apple's share, less the hunger that built meanwhile (as
  // much as the game time that passed: a slow machine's drag takes longer), less a point for the
  // card's rounding of each reading.
  const after = await food(page);
  const hungerS = (await elapsed(page)) - startS;
  const filled = 100 * (treats.food - hay.hunger.perS * hungerS);
  expect(filled).toBeGreaterThan(0);
  expect(after).toBeGreaterThanOrEqual(before + Math.floor(filled) - 1);
  expect(errors).toEqual([]);
});

test('a tap on an apple only lifts it: a tap at its mouth then never feeds it', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test&basket=red:1');
  const body = page.locator('body');
  await goCare(page);
  await openRow(page);
  const red = page.locator('[data-apple="red"]');
  await red.click();
  await expect(red).toHaveAttribute('data-lifted', '');
  await expect(body).toHaveAttribute('data-held', 'red');
  await expect(body).not.toHaveAttribute('data-carry');
  // Brandon's playtest: a tap, then a tap just under its mouth, fed it. Not any more.
  for (const [x, y] of [await mouthAt(page), await strokeAt(page)]) {
    await page.mouse.click(x, y);
    await page.waitForTimeout(200);
    await expect(body).toHaveAttribute('data-hearts', '0');
    await expect(body).toHaveAttribute('data-basket', '1');
  }
  expect(errors).toEqual([]);
});

test('any other apple dragged to its mouth gives 1 heart and no wiggle; the basket goes once it is empty', async ({
  page,
}) => {
  const errors = watchErrors(page);
  // No tree grows green yet: the ?basket= link brings one.
  await page.goto('/?named&test&basket=green:1');
  const body = page.locator('body');
  await goCare(page);
  await openRow(page);
  await carryToMouth(page, 'green');
  await page.mouse.up();
  await expect(body).toHaveAttribute('data-hearts', '1');
  await expect(body).not.toHaveAttribute('data-wiggle');
  await expect(body).toHaveAttribute('data-held', 'hand');
  // Every apple fed: the basket's gone, the row with it, and her hand is back.
  await expect(page.getByRole('button', { name: 'Apples' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Hand' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('an apple let go away from its mouth stays in her hand, and her basket keeps it', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/?named&test&basket=red:2');
  const body = page.locator('body');
  await goCare(page);
  await openRow(page);
  const red = await middleOf(page, '[data-apple="red"]');
  await page.mouse.down();
  // Up the screen, well left of its mouth (over its neck): nothing glows, and letting go there
  // keeps it in her hand.
  await dragTo(page, red, async () => {
    const [mx, my] = await mouthAt(page);
    return [mx - 150, my - 120];
  });
  await expect(body).toHaveAttribute('data-carry', '');
  await expect(body).not.toHaveAttribute('data-glow');
  await page.mouse.up();
  await expect(body).not.toHaveAttribute('data-carry');
  await expect(body).toHaveAttribute('data-held', 'red');
  await expect(page.locator('[data-apple="red"]')).toHaveAttribute('data-lifted', '');
  await expect(body).toHaveAttribute('data-hearts', '0');
  await expect(body).toHaveAttribute('data-basket', '2');
  // The basket again: the row closes, her hand's back, and the apple's back in the basket.
  await page.getByRole('button', { name: 'Apples' }).click();
  await expect(page.getByRole('button', { name: 'Hand' })).toBeVisible();
  await expect(body).toHaveAttribute('data-held', 'hand');
  await expect(body).toHaveAttribute('data-basket', '2');
  expect(errors).toEqual([]);
});

test('one treat at a time: a second apple straight after is politely declined, and not used up', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await watchTag(page, 'decline');
  await page.goto('/?named&test&basket=red:2');
  const body = page.locator('body');
  await goCare(page);
  await openRow(page);
  await carryToMouth(page, 'red');
  await page.mouse.up();
  await expect(body).toHaveAttribute('data-hearts', '3');
  await expect(body).toHaveAttribute('data-basket', '1');
  // The second: a shake of its head (recorded as it goes: it's over in about a second), no hearts,
  // and it stays in her hand, still in the basket.
  await carryToMouth(page, 'red');
  await page.mouse.up();
  await expectSeen(page, 'decline', '');
  await expect(body).toHaveAttribute('data-held', 'red');
  await expect(body).toHaveAttribute('data-basket', '1');
  await expect(body).toHaveAttribute('data-hearts', '3');
  await expect(page.locator('[data-apple="red"]')).toHaveAttribute('data-count', '1');
  expect(errors).toEqual([]);
});
