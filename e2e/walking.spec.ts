import { expect, test, type Page } from '@playwright/test';
import { aimFor, clearSpot, goToGround, type Point } from '../src/core/walk';
import { loadGameData } from '../src/data';
import { walk } from '../src/data/walk';
import { expectReady } from './ready';

const data = loadGameData();

/**
 * Walking about: the camera leads her the way she's going, and unicorns that hold her up she
 * walks through till she gets where she's going (Brandon's playtest notes, Dec 11). ?guests=1
 * gives her two unicorns out. Walks are timed in the game's own seconds (`elapsed`), so a slow
 * machine's frames don't count against her.
 */

type Hooks = {
  putHero: (x: number, z: number) => void;
  standUnicorn: (index: number, x: number, z: number, heading: number) => void;
  walkTo: (x: number, z: number) => void;
  heroAt: () => [number, number];
  heroOnScreen: () => [number, number] | null;
  unicornNamed: (look: string) => { at: [number, number] } | null;
  allWantHer: () => void;
  elapsed: () => number;
  unicornsOut: () => { look: string }[];
  lead: () => [number, number];
};

/** Calls a ?test hook. */
async function call<K extends keyof Hooks>(
  page: Page,
  name: K,
  ...args: Parameters<Hooks[K]>
): Promise<ReturnType<Hooks[K]>> {
  return page.evaluate(
    ([fn, a]) => {
      const hooks = window as unknown as Record<string, (...v: unknown[]) => unknown>;
      return hooks[fn]?.(...a);
    },
    [name, args] as const,
  ) as Promise<ReturnType<Hooks[K]>>;
}

async function start(page: Page, link = '/?named&new&test'): Promise<void> {
  await page.goto(link);
  await expectReady(page.locator('body'));
}

/** How much longer than `heldS` her unicorns may cost her on a walk (s of play). */
const late = 1.5;

/** How long a walk through these points takes with nothing in the way (s). */
function walkS(...points: [number, number][]): number {
  let length = 0;
  for (const [i, p] of points.entries()) {
    const before = points[i - 1];
    if (before) length += Math.hypot(p[0] - before[0], p[1] - before[1]);
  }
  return length / walk.hero.speed;
}

/**
 * Sends her to (x, z) and waits till she's there: how long it took, in the game's seconds (looked
 * at every frame, so it's to the frame).
 */
async function walkThere(page: Page, x: number, z: number, at?: Point): Promise<number> {
  const from = await call(page, 'elapsed');
  await call(page, 'walkTo', x, z);
  // (Where the tap sends her, if not the very spot: somewhere she fits.)
  [x, z] = at ?? [x, z];
  const there = await page.waitForFunction(
    ([tx, tz, near]) => {
      const hooks = window as unknown as Pick<Hooks, 'heroAt' | 'elapsed'>;
      const [hx, hz] = hooks.heroAt();
      return Math.hypot(hx - tx, hz - tz) <= near ? hooks.elapsed() : false;
    },
    [x, z, walk.arrive * 2] as const,
    { timeout: 40_000 },
  );
  return ((await there.jsonValue()) as number) - from;
}

test(
  'the camera leads her: walking left she sits right of the middle, and back',
  { tag: '@sideways' },
  async ({ page }) => {
    await start(page);
    // Her unicorn out of the way, her on open grass in the yard.
    await call(page, 'standUnicorn', 0, -1.8, -3.6, 0);
    await call(page, 'putHero', 4.3, 3.6);
    const width = await page.evaluate(() => innerWidth);
    await call(page, 'walkTo', -5.4, 3.6);
    // Well under way: the camera's ahead of her, to the left, so she's right of the middle.
    await expect.poll(async () => (await call(page, 'lead'))[0]).toBeLessThan(-0.8);
    await expect
      .poll(async () => (await call(page, 'heroOnScreen'))?.[0] ?? 0)
      .toBeGreaterThan(width * 0.55);
    // Turned round: it swings back through her and leads the other way.
    // (Far enough along that the walk back is long enough to swing it right over.)
    await expect.poll(async () => (await call(page, 'heroAt'))[0]).toBeLessThan(-1.5);
    await call(page, 'walkTo', 4.3, 3.6);
    await expect.poll(async () => (await call(page, 'lead'))[0]).toBeGreaterThan(0.8);
    await expect
      .poll(async () => (await call(page, 'heroOnScreen'))?.[0] ?? width)
      .toBeLessThan(width * 0.45);
  },
);

test('a unicorn across the lane: she walks through it, home from the orchard', async ({ page }) => {
  await start(page);
  const [first] = await call(page, 'unicornsOut');
  if (!first) throw new Error('no unicorn out');
  // Broadside across the lane, by the grove's gap: there's no way round (Brandon, Dec 11).
  await call(page, 'standUnicorn', 0, 12.6, 1.3, 0);
  await call(page, 'putHero', 18.2, 0.4);
  await call(page, 'walkTo', 2, 2);
  // Home on the ranch side of the grove, well within the walk's time (about nine seconds' walk).
  await expect
    .poll(async () => (await call(page, 'heroAt'))[0], { timeout: 20_000 })
    .toBeLessThan(5);
  // It stood its ground: she went through it, not it out of her way.
  const unicorn = await call(page, 'unicornNamed', first.look);
  expect(unicorn?.at[0]).toBeCloseTo(12.6, 1);
  expect(unicorn?.at[1]).toBeCloseTo(1.3, 1);
});

test('her unicorns waiting where the lane comes home: she gets there through them in good time', async ({
  page,
}) => {
  await start(page, '/?named&test&guests=1');
  const out = await call(page, 'unicornsOut');
  expect(out).toHaveLength(2);
  // She's in the orchard; both want her, so they go and wait by the grove, where the lane brings
  // her home (and come up it to meet her once she's on it): how it plays (Brandon, Dec 11: the
  // first fix passed a test with one unicorn parked across the lane, and still left her stuck).
  await call(page, 'putHero', 18.2, 0.4);
  await call(page, 'allWantHer');
  const home = walk.lane.points[0];
  if (!home) throw new Error('no lane');
  const [hx, hz] = home;
  await expect
    .poll(
      async () => {
        const at = await Promise.all(out.map(({ look }) => call(page, 'unicornNamed', look)));
        return Math.max(...at.map((u) => Math.hypot((u?.at[0] ?? 99) - hx, (u?.at[1] ?? 99) - hz)));
      },
      { timeout: 30_000 },
    )
    .toBeLessThan(3);
  const lane = [...walk.lane.points].reverse();
  const took = await walkThere(page, hx, hz);
  expect(took).toBeLessThan(walkS([18.2, 0.4], ...lane) + walk.ghost.heldS + late);
});

test('unicorns standing in her way on the ranch, one right where she is going: she gets there in good time', async ({
  page,
}) => {
  await start(page, '/?named&test&guests=1');
  const out = await call(page, 'unicornsOut');
  expect(out).toHaveLength(2);
  // One broadside square across her way over the yard, the other standing on the very spot.
  await call(page, 'standUnicorn', 0, 0, 3.2, 0);
  await call(page, 'standUnicorn', 1, 4.3, 3.3, Math.PI / 2);
  await call(page, 'putHero', -5.4, 3.4);
  const took = await walkThere(page, 4.3, 3.3);
  expect(took).toBeLessThan(walkS([-5.4, 3.4], [4.3, 3.3]) + walk.ghost.heldS + late);
  // They stood their ground: she went through them.
  const [first, second] = await Promise.all(
    out.map(({ look }) => call(page, 'unicornNamed', look)),
  );
  expect(first?.at[0]).toBeCloseTo(0, 1);
  expect(second?.at[0]).toBeCloseTo(4.3, 1);
  // Sent on, she walks out of the one she's standing in (not popped out of it), and they're solid
  // again: she gets there all the same.
  const back = await walkThere(page, -2.4, 4.9);
  expect(back).toBeLessThan(walkS([4.3, 3.3], [-2.4, 4.9]) + walk.ghost.heldS + late);
});

/** How long the shortest way round the scenery takes her, from `from` to `to` (s). */
function roundS(from: Point, to: Point): number {
  let at = from;
  let length = 0;
  for (let i = 0; i < 50 && Math.hypot(to[0] - at[0], to[1] - at[1]) > 1e-9; i++) {
    const next = aimFor(at, to, walk.hero.radius, data);
    length += Math.hypot(next[0] - at[0], next[1] - at[1]);
    at = next;
  }
  return length / walk.hero.speed;
}

/** Where a tap at `tap` sends her from `from` (a place she fits, nearest it). */
function tapSends(from: Point, tap: Point): Point {
  const goal = goToGround(tap, walk.hero.radius, data, from);
  if (!goal) throw new Error(`a tap at ${tap.join(', ')} goes nowhere`);
  return goal.at;
}

/** She's put at `from`, taps `tap`, and gets there by the shortest way round, give or take a second. */
async function getsThere(page: Page, from: Point, tap: Point): Promise<void> {
  await call(page, 'putHero', ...from);
  const at = tapSends(from, tap);
  const took = await walkThere(page, tap[0], tap[1], at);
  expect(took, `${from.join(', ')} to ${tap.join(', ')}`).toBeLessThan(roundS(from, at) + 1);
}

// The school and the manger's hay pile stand closer than she's wide: sliding along one into the
// other and back, she shook in the notch between them and never got out (Dec 11).
test('the notch between the school and the hay pile: tapped into, she gets there, and out again', async ({
  page,
}) => {
  await start(page);
  // Her unicorn resting off to the side, out of these walks.
  await call(page, 'standUnicorn', 0, -1.8, -3.6, 0);
  const notch: Point = [3.6, -3.3];
  await getsThere(page, [0, 0], notch);
  await getsThere(page, tapSends([0, 0], notch), [-1.6, 0.8]);
  await getsThere(page, [6.5, -4.5], notch);
});

// The big stone by the field fence (and its twin across the yard) stood close enough to the fence
// to wedge her in the corner between them (Brandon, Dec 11: at about -7.2, 5.4).
test('the stones by the field fence: she never wedges in the corner beside one', async ({
  page,
}) => {
  await start(page);
  await call(page, 'standUnicorn', 0, -1.8, -3.6, 0);
  const corner = clearSpot([-7.88, 5.9], walk.hero.radius, data);
  await getsThere(page, corner, [-3, 5.4]);
  await getsThere(page, [-9.2, 5.82], [5.43, 3.03]);
  await getsThere(page, clearSpot([7.87, 5.9], walk.hero.radius, data), [-1.8, 3.31]);
});
