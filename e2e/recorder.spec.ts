import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { recorderItems, recorderVoices, takeFile } from '../src/core/recorder';
import { loadGameData } from '../src/data';

// The voice recorder (queue 36; Brandon, Dec 13): its page on a laptop, with Chromium's fake
// microphone (a steady beep), against its own little server writing into folders of this test's
// own. Dad's first line gets two takes (the big button, then Space), it moves on, Skip skips, a
// reload starts again at the first line without its takes, and picking a take ships it (with
// ffmpeg; where there's none, the page says so).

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

test('records two takes a line with their sidecars, skips, resumes, and picks one to ship', async ({
  page,
}) => {
  test.setTimeout(90_000);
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
  // Take 1 with the big button.
  const big = page.locator('[data-big]');
  await big.click();
  await expect(body).toHaveAttribute('data-state', 'recording');
  await page.waitForTimeout(700);
  await big.click();
  await expect(body).toHaveAttribute('data-state', 'saved');
  await expect(body).toHaveAttribute('data-take', '2');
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
  // Take 2 with Space; then Space again goes on to the next line.
  await page.keyboard.press('Space');
  await expect(body).toHaveAttribute('data-state', 'recording');
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  await expect(body).toHaveAttribute('data-take', 'done');
  expect(sidecar(first.file, 2)).toMatchObject({ take: 2 });
  await page.keyboard.press('Space');
  await expect(body).toHaveAttribute('data-file', second.file);
  // Skip: the line after, nothing saved for the one skipped.
  await page.getByRole('button', { name: 'Skip →' }).click();
  await expect(body).toHaveAttribute('data-file', third.file);
  expect(existsSync(join(dirs.raw, takeFile(second.file, 1, 'wav')))).toBe(false);
  // Come back later: it starts at the first line without both takes (the one skipped).
  await page.reload();
  await page.locator('[data-voice="narrator"]').getByRole('button', { name: 'Record' }).click();
  await expect(body).toHaveAttribute('data-file', second.file);
  await expect(page.getByText(`2 of ${String(items.length)} for ${dad.label}`)).toBeVisible();
  // Pick take 2 of the first line.
  await page.getByRole('button', { name: '← Voices' }).click();
  await page.locator('[data-voice="narrator"]').getByRole('button', { name: 'Pick takes' }).click();
  const row = page.locator(`tr[data-file="${first.file}"]`);
  await row.locator('[data-use="2"]').click();
  if (hasFfmpeg) {
    await expect(row).toContainText('in the game', { timeout: 20_000 });
    const shipped = readFileSync(join(dirs.voice, first.file));
    // An mp3: an ID3 tag or an MPEG frame's sync bits.
    expect(shipped.toString('latin1', 0, 3) === 'ID3' || shipped[0] === 0xff).toBe(true);
    expect(sidecar(first.file, 2)).toMatchObject({ picked: true });
    expect(sidecar(first.file, 1)).toMatchObject({ picked: false });
    expect(readFileSync(dirs.list, 'utf8')).toMatch(new RegExp(`\`${first.file}\`.*✓`));
  } else {
    await expect(page.getByText('ffmpeg isn’t installed')).toBeVisible();
  }
  expect(errors).toEqual([]);
});
