import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { recorderItems, recorderVoices, takeFile } from '../src/core/recorder';
import { loadGameData } from '../src/data';

// The voice recorder (queue 36; Brandon, Dec 13): its page on a laptop, with Chromium's fake
// microphone (a steady beep), against its own little server writing into folders of this test's
// own. Dad's first line gets one take (the big button), which is redone and played back before the
// page moves on (Space), Skip skips, a reload starts again at the first line without its take, a
// take 2 left from the two-take days changes nothing, and picking a take, or "Use every take as is",
// ships it (with ffmpeg; where there's none, the page says so).

const data = loadGameData();
const dad = recorderVoices(data).find((v) => v.id === 'narrator');
if (!dad) throw new Error('No narrator voice');
const items = recorderItems(dad, data);
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

test.use({
  viewport: { width: 1280, height: 800 },
  isMobile: false,
  hasTouch: false,
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});

let server: ChildProcess | null = null;
let origin = '';
let dirs = { raw: '', voice: '', list: '' };

test.beforeAll(async () => {
  const base = mkdtempSync(join(tmpdir(), 'recorder-'));
  dirs = { raw: join(base, 'raw'), voice: join(base, 'voice'), list: join(base, 'list.md') };
  const run = spawn(
    process.execPath,
    [
      'tools/voice/record.mjs',
      '--no-open',
      '--port',
      '0',
      '--raw',
      dirs.raw,
      '--voice-dir',
      dirs.voice,
      '--list',
      dirs.list,
    ],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  );
  server = run;
  origin = await new Promise<string>((done, fail) => {
    let said = '';
    run.stdout.on('data', (chunk: Buffer) => {
      said += chunk.toString();
      const found = /http:\/\/localhost:\d+/.exec(said);
      if (found) done(found[0]);
    });
    run.on('exit', () => {
      fail(new Error(`The recorder stopped: ${said}`));
    });
  });
});

test.afterAll(() => {
  server?.kill();
  if (dirs.raw) rmSync(join(dirs.raw, '..'), { recursive: true, force: true });
});

/** A take's sidecar, as saved. */
function sidecar(file: string, take: number): Record<string, unknown> {
  return JSON.parse(readFileSync(join(dirs.raw, takeFile(file, take, 'json')), 'utf8')) as Record<
    string,
    unknown
  >;
}

test('records one take a line with its sidecar, redoes it, skips, resumes, and ships every take as is', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const body = page.locator('body');
  const [first, second, third] = items;
  if (!first || !second || !third) throw new Error('Dad has lines');
  await page.goto(origin);
  await expect(body).toHaveAttribute('data-screen', 'voices');
  await page.locator('[data-voice="narrator"]').getByRole('button', { name: 'Record' }).click();
  // Nothing recorded yet: his first line, take 1.
  await expect(body).toHaveAttribute('data-file', first.file);
  await expect(body).toHaveAttribute('data-take', '1');
  await expect(page.getByText(first.say, { exact: true })).toBeVisible();
  // The one take, with the big button: then the page waits (play it back, redo it) for "Next line".
  const big = page.locator('[data-big]');
  await big.click();
  await expect(body).toHaveAttribute('data-state', 'recording');
  await page.waitForTimeout(700);
  await big.click();
  await expect(body).toHaveAttribute('data-state', 'saved');
  await expect(body).toHaveAttribute('data-take', 'done');
  await expect(body).toHaveAttribute('data-file', first.file);
  expect(existsSync(join(dirs.raw, takeFile(first.file, 1, 'wav')))).toBe(true);
  const meta = sidecar(first.file, 1);
  expect(meta).toMatchObject({ file: first.file, voice: 'narrator', take: 1, say: first.say });
  expect(meta['sampleRate']).toBeGreaterThan(8000);
  expect(meta['lengthS']).toBeGreaterThan(0.4);
  expect(typeof meta['mic']).toBe('string');
  expect(Number.isNaN(Date.parse(String(meta['recordedAt'])))).toBe(false);
  // The WAV itself: a RIFF/WAVE file at the mic's sample rate, one channel.
  const wav = readFileSync(join(dirs.raw, takeFile(first.file, 1, 'wav')));
  expect(wav.toString('latin1', 0, 4)).toBe('RIFF');
  expect(wav.readUInt16LE(22)).toBe(1);
  expect(wav.readUInt32LE(24)).toBe(meta['sampleRate']);
  // Play back and redo are there before it moves on; redo records over take 1.
  await expect(page.getByRole('button', { name: '▶ Play take 1' })).toBeVisible();
  await page.getByRole('button', { name: '↺ Redo take 1' }).click();
  await expect(body).toHaveAttribute('data-take', '1');
  await page.keyboard.press('Space');
  await expect(body).toHaveAttribute('data-state', 'recording');
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  await expect(body).toHaveAttribute('data-take', 'done');
  expect(sidecar(first.file, 1)['recordedAt']).not.toBe(meta['recordedAt']);
  expect(existsSync(join(dirs.raw, takeFile(first.file, 2, 'wav')))).toBe(false);
  // Space goes on to the next line.
  await page.keyboard.press('Space');
  await expect(body).toHaveAttribute('data-file', second.file);
  await expect(body).toHaveAttribute('data-take', '1');
  // Skip: the line after, nothing saved for the one skipped.
  await page.getByRole('button', { name: 'Skip →' }).click();
  await expect(body).toHaveAttribute('data-file', third.file);
  expect(existsSync(join(dirs.raw, takeFile(second.file, 1, 'wav')))).toBe(false);
  // A take 2 left from when the recorder asked for two: it changes nothing here.
  for (const ext of ['wav', 'json'] as const) {
    copyFileSync(
      join(dirs.raw, takeFile(first.file, 1, ext)),
      join(dirs.raw, takeFile(first.file, 2, ext)),
    );
  }
  // Come back later: it starts at the first line without its take (the one skipped).
  await page.reload();
  await page.locator('[data-voice="narrator"]').getByRole('button', { name: 'Record' }).click();
  await expect(body).toHaveAttribute('data-file', second.file);
  await expect(page.getByText(`2 of ${String(items.length)} for ${dad.label}`)).toBeVisible();
  // Record the second line's take (the fake mic beeps now and then: long enough to catch one).
  await page.keyboard.press('Space');
  await expect(body).toHaveAttribute('data-state', 'recording');
  await page.waitForTimeout(2000);
  await page.keyboard.press('Space');
  await expect(body).toHaveAttribute('data-take', 'done');
  // The pick screen: one take a line (no "Use take 2", though a take 2 is on disk).
  await page.getByRole('button', { name: '← Voices' }).click();
  await page.locator('[data-voice="narrator"]').getByRole('button', { name: 'Pick takes' }).click();
  const row = page.locator(`tr[data-file="${first.file}"]`);
  await expect(row.locator('[data-use="1"]')).toBeVisible();
  await expect(row.locator('[data-use="2"]')).toHaveCount(0);
  if (!hasFfmpeg) {
    await expect(page.getByText('ffmpeg isn’t installed')).toBeVisible();
    await expect(page.locator('[data-all]')).toBeDisabled();
    expect(errors).toEqual([]);
    return;
  }
  // Pick the first line by hand, then ship the rest as is: that one is left alone.
  await row.locator('[data-use="1"]').click();
  await expect(row).toContainText('in the game', { timeout: 20_000 });
  const shipped = readFileSync(join(dirs.voice, first.file));
  // An mp3: an ID3 tag or an MPEG frame's sync bits.
  expect(shipped.toString('latin1', 0, 3) === 'ID3' || shipped[0] === 0xff).toBe(true);
  expect(sidecar(first.file, 1)).toMatchObject({ picked: true });
  expect(readFileSync(dirs.list, 'utf8')).toMatch(new RegExp(`\`${first.file}\`.*✓`));
  const firstShippedAt = statSync(join(dirs.voice, first.file)).mtimeMs;
  const all = page.locator('[data-all]');
  await expect(all).toContainText('1 to go');
  await all.click();
  await expect(body).toHaveAttribute('data-batch', 'done', { timeout: 30_000 });
  await expect(page.locator(`tr[data-file="${second.file}"]`)).toContainText('in the game');
  await expect(page.getByText('Done: 1 put in the game as they were.')).toBeVisible();
  await expect(page.getByText('1 already in the game (left alone)')).toBeVisible();
  expect(existsSync(join(dirs.voice, second.file))).toBe(true);
  // The line with no take isn't shipped, and the one already in the game wasn't touched.
  expect(existsSync(join(dirs.voice, third.file))).toBe(false);
  expect(statSync(join(dirs.voice, first.file)).mtimeMs).toBe(firstShippedAt);
  expect(sidecar(second.file, 1)).toMatchObject({ picked: true });
  await expect(all).toBeDisabled();
  expect(errors).toEqual([]);
});
