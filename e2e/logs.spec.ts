import { expect, test, type Page, type Route } from '@playwright/test';
import { loadGameData } from '../src/data';

/**
 * The playtest log (qc-kit's logs and debug-menu, Brandon Dec 11): the grown-ups' menu opens on a
 * pattern of corner taps (never a button, so it stays on her own link), Send logs posts the log to
 * /api/logs and shows its code, and ?perf tours every screen, then sends the frame rates from its
 * summary card. Every test mocks /api/logs: a test never uploads. Each runs upright and sideways.
 */
const { logs, save } = loadGameData();

interface Posted {
  exportedAt: string;
  build: string;
  events: { type: string; session: string; data?: Record<string, unknown> }[];
}

/** Answers /api/logs as the endpoint would (or with an error), keeping what was posted. */
async function mockLogs(
  page: Page,
  answer: { status: number; json: Record<string, unknown> } = {
    status: 200,
    json: { code: 'K7QX', key: '20261211-134205-main-K7QX' },
  },
): Promise<Posted[]> {
  const posted: Posted[] = [];
  await page.unroute('**/api/logs');
  await page.route('**/api/logs', async (route: Route) => {
    expect(route.request().method()).toBe('POST');
    posted.push(route.request().postDataJSON() as Posted);
    await route.fulfill(answer);
  });
  return posted;
}

/** Collects console errors and uncaught exceptions. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** A finger's tap in a corner of the screen, a little in from its edges. */
async function tapCorner(page: Page, corner: string): Promise<void> {
  const { width, height } = page.viewportSize() ?? { width: 360, height: 640 };
  const x = corner.endsWith('left') ? 12 : width - 12;
  const y = corner.startsWith('top') ? 12 : height - 12;
  await page.touchscreen.tap(x, y);
}

/** The secret pattern, tapped at a quick finger's pace. */
async function tapPattern(page: Page): Promise<void> {
  for (const corner of logs.gesture.pattern) {
    await tapCorner(page, corner);
    await page.waitForTimeout(120);
  }
}

const menu = (page: Page) => page.getByRole('dialog', { name: 'Debug menu' });

test(
  'the grown-ups’ menu opens on the corner pattern, sends the log and shows its code',
  { tag: '@sideways' },
  async ({ page }) => {
    const errors = watchErrors(page);
    const posted = await mockLogs(page);
    await page.goto('/?named&new&test');
    await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
    await expect(menu(page)).toBeHidden();

    await tapPattern(page);
    await expect(menu(page)).toBeVisible();
    // It pauses the game behind it.
    await expect(page.locator('body')).toHaveAttribute('data-paused', '');
    await expect(menu(page)).toContainText(/\d+ events? from 1 session/);

    await menu(page).getByRole('button', { name: 'Send logs' }).tap();
    await expect(menu(page)).toHaveAttribute('data-sent', 'K7QX');
    await expect(menu(page).getByLabel('Log code')).toHaveText('K7QX');
    expect(posted).toHaveLength(1);
    const sent = posted[0];
    if (!sent) throw new Error('Nothing posted');
    expect(Number.isNaN(Date.parse(sent.exportedAt))).toBe(false);
    expect(sent.build).toMatch(/ @ [0-9a-f]{7}$|^dev$|^[^@]+$/);
    const types = sent.events.map((event) => event.type);
    expect(types).toEqual(
      expect.arrayContaining(['session.start', 'save.cleared', 'save.new', 'debug.open']),
    );
    const start = sent.events.find((event) => event.type === 'session.start');
    expect(start?.data).toMatchObject({ build: sent.build, link: '?named&new&test' });

    await menu(page).getByRole('button', { name: 'Close' }).tap();
    await expect(menu(page)).toBeHidden();
    expect(errors).toEqual([]);
  },
);

test(
  'when the log can’t be sent, the menu says why and Save logs to a file is still there',
  { tag: '@sideways' },
  async ({ page }) => {
    await mockLogs(page, { status: 500, json: { error: 'No LOGS KV binding' } });
    await page.goto('/?named&new&test');
    await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
    await tapPattern(page);
    await menu(page).getByRole('button', { name: 'Send logs' }).tap();
    await expect(menu(page)).toHaveAttribute('data-sent', 'failed');
    await expect(menu(page).getByRole('status')).toContainText(
      "Couldn't send: the server said 500: No LOGS KV binding",
    );
    await expect(menu(page).getByRole('button', { name: 'Save logs to a file' })).toBeVisible();
    await expect(menu(page).getByLabel('Log code')).toBeHidden();
  },
);

test('one corner tapped over and over never opens the menu', async ({ page }) => {
  await page.goto('/?named&new&test');
  await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
  for (let i = 0; i < 12; i++) {
    await tapCorner(page, 'top-left');
    await page.waitForTimeout(60);
  }
  await expect(menu(page)).toBeHidden();
});

test(
  '?perf tours every screen twice, sums up each pass and sends it, and never saves',
  { tag: '@sideways' },
  async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    const posted = await mockLogs(page);
    await page.goto('/?named&perf&quick&test');
    await expect(page.locator('body')).toHaveAttribute('data-view', 'ready');
    await expect(page.locator('body')).toHaveAttribute('data-perf', 'touring');
    const card = page.getByRole('dialog', { name: 'Frame-rate summary' });
    await expect(page.locator('body')).toHaveAttribute('data-perf', 'done', { timeout: 60_000 });
    await expect(card).toBeVisible();
    for (const pass of logs.perf.passes) await expect(card).toContainText(pass.id);

    await card.getByRole('button', { name: 'Send' }).tap();
    await expect(card).toHaveAttribute('data-sent', 'K7QX');
    await expect(card.getByLabel('Log code')).toHaveText('K7QX');
    const sent = posted[0];
    if (!sent) throw new Error('Nothing posted');
    const steps = sent.events.filter((event) => event.type === 'perf.step');
    expect(
      steps.map((event) => `${String(event.data?.['pass'])}:${String(event.data?.['screen'])}`),
    ).toEqual(
      logs.perf.passes.flatMap((pass) => logs.perf.steps.map((step) => `${pass.id}:${step.id}`)),
    );
    // A frame-rate sample in each pass, its pass on it.
    const samples = sent.events.filter((event) => event.type === 'perf.frames');
    for (const pass of logs.perf.passes) {
      expect(samples.some((event) => event.data?.['pass'] === pass.id)).toBe(true);
    }
    const summary = sent.events.find((event) => event.type === 'perf.summary');
    expect(summary?.data?.['passes']).toHaveLength(logs.perf.passes.length);
    // A sandbox: nothing saved.
    expect(await page.evaluate((key) => localStorage.getItem(key), save.key)).toBeNull();

    // Play on: the card goes, and his own play is logged as the "play" pass.
    await card.getByRole('button', { name: 'Play on' }).tap();
    await expect(card).toBeHidden();
    expect(errors).toEqual([]);
  },
);
