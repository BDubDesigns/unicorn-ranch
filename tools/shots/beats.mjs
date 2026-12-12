// The wedding's beats on a frozen clock, from the play camera and from test cameras (side on to the
// couple at their height, and from above), one labelled sheet per size and camera, with how close
// the figures' meshes come at each beat (the ?test hook weddingGaps). The way to look for one
// unicorn passing through the other, or the owl hidden between them.
//
//   npx vite --port 4341 --strictPort          (in the background)
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/beats.mjs --out <folder> [--url http://localhost:4341] [--sizes 360x640,640x360]
//       [--cameras play,side,top]
//
// It writes <folder>/<size>-<camera>/<beat>.png, <folder>/<size>-<camera>.jpg (the sheet) and
// <folder>/gaps.json. The clock is Playwright's (page.clock): each beat is the same moment every run.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args[at + 1];
};
const origin = arg('url', 'http://localhost:4341');
const out = arg('out');
if (!out) throw new Error('--out <folder> is needed');
const sizes = arg('sizes', '360x640,640x360')
  .split(',')
  .map((size) => size.split('x').map(Number));

// The cameras, in the arch's frame (m: x across it, y up, z out of its front). The couple stand
// facing each other across x, a step out in front of the arch.
const cameras = {
  play: null,
  side: { eye: [0.9, 1.3, 4.6], look: [0, 1.0, 0.9] },
  top: { eye: [0, 5.5, 1.0], look: [0, 0, 0.95] },
  near: { eye: [0.3, 2.1, 3.3], look: [0, 1.45, 0.95] },
};

// Each beat: the phase it's in, and how far into it (s).
const beats = [
  { name: 'a-arrive', phase: 'walk', s: 2.6 },
  { name: 'b-vows', phase: 'vows', s: 4.0 },
  { name: 'c-cheeks', phase: 'garland', s: 2.4 },
  { name: 'd-garland-on', phase: 'nuzzle', s: 1.0, tap: true },
  { name: 'e-rub-in', phase: 'nuzzle', s: 1.3 + 0.375 },
  { name: 'f-rub-back', phase: 'nuzzle', s: 1.3 + 1.125 },
  { name: 'g-hearts', phase: 'hearts', s: 2.3 },
  { name: 'h-foal', phase: 'reveal', s: 0.6 },
];

const call = (page, name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);

/** Runs the frozen clock on to `s` s into `phase` (in steps, so the game sees every frame). */
async function runTo(page, phase, s) {
  for (let i = 0; i < 2000; i++) {
    const w = await call(page, 'wedding');
    if (w?.phase === phase && w.s >= s) return;
    if (w?.phase === phase) await page.clock.runFor(Math.max(17, Math.ceil((s - w.s) * 1000)));
    else await page.clock.runFor(100);
  }
  throw new Error(`never got to ${phase} ${String(s)}`);
}

const only = arg('cameras', '').split(',').filter(Boolean);
for (const name of Object.keys(cameras))
  if (only.length > 0 && !only.includes(name)) delete cameras[name];

const browser = await chromium.launch({
  args: [
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ],
});
const gaps = {};
const walks = {};
for (const [width, height] of sizes) {
  const size = `${String(width)}x${String(height)}`;
  for (const [camera, pin] of Object.entries(cameras)) {
    const key = `${size}-${camera}`;
    const folder = path.join(out, key);
    await mkdir(folder, { recursive: true });
    const phone = Math.min(width, height) < 600;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: phone });
    const page = await context.newPage();
    await page.clock.install();
    await page.goto(`${origin}/?named&test&guests=1`);
    await page.waitForSelector('body[data-view="ready"]', { state: 'attached' });
    await call(page, 'atArch');
    await page.waitForSelector('body[data-wedding-card="pick"]', { state: 'attached' });
    await page.locator('[data-bride="first"]').click();
    await page.locator('[data-bride="midnight"]').click();
    await page.waitForSelector('body[data-wedding="walk"]', { state: 'attached' });
    // From here the clock only moves when it's told to.
    for (let i = 0; ; i++) {
      // (A moment a little ahead of the page's time, again if a busy machine's already past it.)
      const now = await page.evaluate(() => Date.now());
      const paused = await page.clock.pauseAt(now + 200).then(
        () => true,
        () => i > 20,
      );
      if (paused) break;
    }
    if (pin) await call(page, 'archCamera', pin.eye, pin.look);
    const shot = {};
    for (const beat of beats) {
      if (beat.tap) {
        // The garland, tapped from the play camera (a test camera may not see it).
        await call(page, 'archCamera', null);
        await page.clock.runFor(34);
        const at = await call(page, 'garlandAt');
        await page.mouse.click(at[0], at[1]);
        await page.clock.runFor(34);
        if (pin) await call(page, 'archCamera', pin.eye, pin.look);
      }
      await runTo(page, beat.phase, beat.s);
      // One more frame, so the pinned camera's drawn.
      await page.clock.runFor(17);
      await page.screenshot({ path: path.join(folder, `${beat.name}.png`) });
      shot[beat.name] = await call(page, 'weddingGaps');
    }
    gaps[key] = shot;
    // Then home: the naming card, and the three of them walk home up the lane, the ranch camera on
    // their foal; the closest its mesh comes to its parent's, every 0.1 s, and where it walks.
    if (camera === 'play') {
      await runTo(page, 'naming', 0.5);
      await page.locator('#naming').getByRole('button', { name: 'Buttercup' }).click();
      await page.clock.runFor(100);
      await page.locator('#naming').getByRole('button', { name: 'Keep this name' }).click();
      await page.clock.runFor(100);
      await call(page, 'cameraOn', 'foal1');
      const walk = { closest: Infinity, mostBehind: Infinity, at: [] };
      const frames = arg('walk', '0.5,2,4,7,11,16').split(',').map(Number);
      for (let t = 0.1; t <= 20.05; t += 0.1) {
        await page.clock.runFor(100);
        const [foal] = (await call(page, 'foalGaps')) ?? [];
        if (foal) {
          if (foal.parent < walk.closest) walk.closestAt = { s: Number(t.toFixed(1)), ...foal };
          walk.closest = Math.min(walk.closest, foal.parent);
          walk.mostBehind = Math.min(walk.mostBehind, foal.ahead);
        }
        const at = frames.find((f) => Math.abs(f - t) < 0.05);
        if (at !== undefined) {
          await page.screenshot({ path: path.join(folder, `walk-${String(at)}s.png`) });
          walk.at.push({ s: at, ...foal });
        }
      }
      shot.walk = walk;
      walks[key] = { folder, frames, walk };
      console.log(`${key} walk: ${JSON.stringify(walk)}`);
    }
    await context.close();

    // The sheet: every beat from this camera at this size, labelled with its gaps.
    const shown = width > height ? 420 : 236;
    const cells = beats
      .map(({ name }) => {
        const g = shot[name] ?? {};

        const text = Object.entries(g)
          .map(([k, v]) => `${k} ${v.toFixed(2)}`)
          .join(' · ');
        return `<figure><figcaption><b>${name}</b><br><small>${text}</small></figcaption><img src="file://${path.resolve(folder, `${name}.png`)}" width="${String(shown)}"></figure>`;
      })
      .join('');
    const sheet = `<!doctype html><body style="margin:8px;font:600 14px system-ui;background:#fff">
      <h3 style="margin:4px">${size}, ${camera} camera (m between meshes)</h3>
      <div style="display:grid;grid-template-columns:repeat(${width > height ? 4 : 8},${String(shown)}px);gap:8px">${cells}</div>
      <style>figure{margin:0}figcaption{padding:2px 4px;min-height:52px}small{font-weight:400}img{display:block}</style></body>`;
    const file = path.join(out, `${key}.html`);
    await writeFile(file, sheet);
    const sheetContext = await browser.newContext({
      viewport: { width: (width > height ? 4 : 8) * (shown + 8) + 16, height: 400 },
    });
    const sheetPage = await sheetContext.newPage();
    await sheetPage.goto(`file://${path.resolve(file)}`);
    await sheetPage.screenshot({
      path: path.join(out, `${key}.jpg`),
      type: 'jpeg',
      quality: 80,
      fullPage: true,
    });
    await sheetContext.close();
    console.log(`${key}: ${JSON.stringify(shot)}`);
  }
}
// The walk home: a sheet per size.
for (const [key, { folder, frames, walk }] of Object.entries(walks)) {
  const shown = 300;
  const cells = frames
    .map((f) => {
      const g = walk.at.find((a) => a.s === f) ?? {};
      const text = ['parent', 'side', 'ahead']
        .map((k) => `${k} ${(g[k] ?? NaN).toFixed(2)}`)
        .join(' · ');
      return `<figure><figcaption><b>${String(f)} s</b> <small>${text}</small></figcaption><img src="file://${path.resolve(folder, `walk-${String(f)}s.png`)}" width="${String(shown)}"></figure>`;
    })
    .join('');
  const sheet = `<!doctype html><body style="margin:8px;font:600 14px system-ui;background:#fff">
    <h3 style="margin:4px">${key}: walking home, the ranch camera on the foal. Closest to its parent ${walk.closest.toFixed(2)} m; furthest back ${walk.mostBehind.toFixed(2)} m (ahead of its parent's middle)</h3>
    <div style="display:grid;grid-template-columns:repeat(6,${String(shown)}px);gap:8px">${cells}</div>
    <style>figure{margin:0}figcaption{padding:2px 4px;min-height:40px}small{font-weight:400}img{display:block}</style></body>`;
  const file = path.join(out, `${key}-walk.html`);
  await writeFile(file, sheet);
  const sheetContext = await browser.newContext({
    viewport: { width: 6 * (shown + 8) + 16, height: 400 },
  });
  const sheetPage = await sheetContext.newPage();
  await sheetPage.goto(`file://${path.resolve(file)}`);
  await sheetPage.screenshot({
    path: path.join(out, `${key}-walk.jpg`),
    type: 'jpeg',
    quality: 80,
    fullPage: true,
  });
  await sheetContext.close();
}
await writeFile(path.join(out, 'gaps.json'), JSON.stringify(gaps, null, 2));
await browser.close();
