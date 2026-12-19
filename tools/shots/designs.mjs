// A contact sheet of the everyday designs the sticker book gives on its later rows (new hair
// styles, shirts and umbrellas), for picking by eye on a phone-sized screen. Each design, on her:
// at her mirror in the glass, the mirror button's picture of it, and the sticker book's prize box
// picture of it; a hair style also from behind on the ranch.
//
//   npx vite --port 4351 --strictPort
//   timeout 1800 flock /tmp/unicorn-ranch-e2e.lock \
//     node tools/shots/designs.mjs --out <folder> [--url http://localhost:4351] [--size 360x640] \
//       [--only shirt:cloud,hair:bob] [--kinds hair,shirt,umbrella] [--parts glass,button,prize,ranch]
//
// Writes <folder>/<kind>-<name>-{glass,button,prize,ranch}.png and a sheet per kind
// (<folder>/hair.jpg, shirt.jpg, umbrella.jpg) and one of everything (<folder>/all.jpg).
// The designs listed below are the new ones; add a line to `designs` for another.
// A GPU browser: it takes the e2e lock like any Playwright run.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args[at + 1];
};
const origin = arg('url', 'http://localhost:4351');
const out = arg('out');
if (!out) throw new Error('--out <folder> is needed');
const [width, height] = arg('size', '360x640').split('x').map(Number);
const only = arg('only', '').split(',').filter(Boolean);
const kinds = arg('kinds', 'hair,shirt,umbrella').split(',');
// Which shots to take (the prize box's is the slow one): glass, button, prize, ranch (hair only).
const parts = arg('parts', 'glass,button,prize,ranch').split(',');

/** The new designs: [kind, id, a line about it]. */
const designs = [
  ['shirt', 'unicorn', 'a white unicorn face, pink eyes and smile, on aqua'],
  ['shirt', 'cloud', 'a white cloud with a pink heart, on sky blue'],
  ['shirt', 'moon', 'a gold crescent moon with a white star, on lavender'],
  ['shirt', 'butterfly', 'a pink butterfly with lilac spots, on butter yellow'],
  ['shirt', 'cupcake', 'a pink-frosted cupcake in a gold cup, on peach'],
  ['shirt', 'flower', 'a big pink flower, on mint'],
  ['umbrella', 'umbrella-base-3', 'pink with white polka dots'],
  ['umbrella', 'umbrella-base-4', 'pink and white candy stripes'],
  ['umbrella', 'umbrella-base-5', 'sky blue with a white cloud and pink heart on every panel'],
  ['umbrella', 'umbrella-base-6', 'mint with a pink heart on every panel'],
  ['umbrella', 'umbrella-base-7', 'pastel pink, lilac and blue, a white unicorn on every panel'],
  ['hair', 'rainbow-tail', 'a high ponytail striped in the rainbow, gold ribbon'],
  ['hair', 'twin-braids', 'two braids, one each side, lilac ribbons'],
  ['hair', 'bob', 'a short bob at her shoulders'],
  ['hair', 'topknot', 'one big bun on top, sky-blue tie'],
  ['hair', 'streaks', 'her long hair with pink, lilac and blue streaks'],
].filter(
  ([kind, id]) => kinds.includes(kind) && (only.length === 0 || only.includes(`${kind}:${id}`)),
);

const browser = await chromium.launch({
  args: [
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ],
});
await mkdir(out, { recursive: true });
const context = await browser.newContext({
  viewport: { width, height },
  hasTouch: true,
  deviceScaleFactor: 3,
});
const has = (page, name, value) =>
  page.waitForSelector(`body[data-${name}="${value}"]`, { state: 'attached', timeout: 60_000 });
const call = (page, name, ...rest) => page.evaluate(([n, a]) => window[n]?.(...a), [name, rest]);
const save = (file, url) =>
  writeFile(file, Buffer.from(url.replace(/^data:image\/png;base64,/, ''), 'base64'));
// What she's in the glass: a crop of the screen, as fractions (left, top, width, height).
const crop = { x: 0.2, y: 0.28, width: 0.6, height: 0.3 };
const clip = {
  x: crop.x * width,
  y: crop.y * height,
  width: crop.width * width,
  height: crop.height * height,
};

// Every hair style and shirt and umbrella there is, to leave one out of a closet.
const probe = await context.newPage();
await probe.goto(`${origin}/?named&new&test`);
await has(probe, 'view', 'ready');
const everything = await probe.evaluate(async () => {
  const { loadGameData } = await import('/src/data/index.ts');
  const { wardrobe } = loadGameData();
  return {
    hair: Object.keys(wardrobe.hair),
    shirts: Object.keys(wardrobe.shirts),
    umbrellas: Object.keys(wardrobe.umbrellas),
  };
});
await probe.close();

const done = [];
for (const [kind, id, line] of designs) {
  const stem = path.join(out, `${kind}-${id}`);
  const shots = {};

  // At her mirror, wearing it.
  const page = await context.newPage();
  await page.goto(`${origin}/?named&new&test&opened&closet=all&umbrellas=all`);
  await has(page, 'view', 'ready');
  await call(page, 'atHome');
  await has(page, 'room', 'home');
  await page.waitForTimeout(800);
  const at = await call(page, 'mirrorOnScreen');
  await page.mouse.click(at[0], at[1]);
  await has(page, 'room', 'homeMirror');
  await page.waitForTimeout(1800);
  await page.addStyleTag({ content: '#mirror-tools { visibility: hidden !important; }' });
  const wear = async (selector) =>
    page.evaluate((s) => {
      const button = document.querySelector(`#mirror-tools ${s}`);
      button?.click();
      return button?.querySelector('img,svg')?.outerHTML ?? '';
    }, selector);
  let button = '';
  if (kind === 'umbrella') {
    await wear('[data-wear="kind:umbrellas"]');
    await page.waitForTimeout(300);
    await wear('[data-wear="umbrella-drawer:everyday"]');
    await page.waitForTimeout(300);
    button = await wear(`[data-wear="umbrella:${id}"]`);
    await has(page, 'umbrella-phase', 'open');
    await page.waitForSelector('body:not([data-umbrella-turning])', { timeout: 10_000 });
    await page.waitForTimeout(500);
  } else {
    button = await wear(`[data-wear="${kind}:${id}"]`);
    await page.waitForTimeout(2800);
  }
  shots.glass = `${stem}-glass.png`;
  await page.screenshot({ path: shots.glass, clip: kind === 'umbrella' ? undefined : clip });
  shots.button = `${stem}-button.png`;
  // The button's picture is an <img> (hair, shirt: a data URL) or an inline <svg> (umbrella).
  const src = button.match(/src="([^"]+)"/)?.[1];
  if (src) await save(shots.button, src);
  else {
    const b = await context.newPage();
    await b.setContent(
      `<body style="margin:0;background:#f4eefa">${button.replace('<svg', '<svg width="240" height="240"')}</body>`,
    );
    await b.screenshot({ path: shots.button, clip: { x: 0, y: 0, width: 240, height: 240 } });
    await b.close();
  }
  await page.close();

  if (parts.includes('prize')) {
    // The sticker book's prize box: every other design in her closet, so the random row 3 gives it.
    const query = new URLSearchParams({
      named: '',
      new: '',
      test: '',
      stars: '9',
      closet: [
        ...everything.hair.filter((h) => !(kind === 'hair' && h === id)).map((h) => `hair:${h}`),
        ...everything.shirts
          .filter((s) => !(kind === 'shirt' && s === id))
          .map((s) => `shirt:${s}`),
      ].join(','),
      umbrellas: everything.umbrellas.filter((u) => !(kind === 'umbrella' && u === id)).join(','),
    })
      .toString()
      .replace(/=(&|$)/g, '$1');
    const book = await context.newPage();
    await book.goto(`${origin}/?${query}`);
    await has(book, 'view', 'ready');
    await call(book, 'atSchool');
    await has(book, 'lesson', 'hello');
    await book.getByRole('button', { name: 'Sticker book' }).click();
    await has(book, 'book', 'pick');
    for (let i = 0; i < 9; i++) await call(book, 'stickFirst');
    await has(book, 'unbox', 'tied');
    const prize = await book.evaluate(() => document.body.dataset.prize);
    if (prize !== `${kind}:${id}`) throw new Error(`Row 3 gave ${prize}, not ${kind}:${id}`);
    await book.waitForTimeout(700);
    const tail = await book.locator('#book .prize .tail').boundingBox();
    if (!tail) throw new Error('No ribbon tail');
    const [x, y] = [tail.x + tail.width / 2, tail.y + tail.height * 0.7];
    await book.mouse.move(x, y);
    await book.mouse.down();
    for (let i = 1; i <= 16; i++) {
      await book.mouse.move(x + 3.4 * i, y + 6 * i);
      await book.waitForTimeout(30);
    }
    await book.mouse.up();
    await has(book, 'unbox', 'open');
    await book.evaluate(() => {
      for (const a of document.getAnimations()) {
        const target = a.effect?.target;
        if (!(target instanceof Element) || !target.closest('#book .prize .box')) continue;
        if (a.effect?.getComputedTiming().iterations === Infinity) continue;
        a.pause();
        a.currentTime = 4000;
      }
    });
    await has(book, 'unbox', 'shown');
    await book.waitForTimeout(600);
    shots.prize = `${stem}-prize.png`;
    const item = await book.locator('#book .prize .item').first().boundingBox();
    const side = item ? Math.max(item.width, item.height) * 1.1 : 120;
    const centre = item
      ? [item.x + item.width / 2, item.y + item.height / 2]
      : [width / 2, height / 2];
    await book.screenshot({
      path: shots.prize,
      clip: {
        x: Math.max(0, centre[0] - side / 2),
        y: Math.max(0, centre[1] - side / 2),
        width: Math.min(width, side),
        height: Math.min(height, side),
      },
    });
    await book.close();
  }

  // A hair style from behind, walking away on the ranch.
  if (kind === 'hair' && parts.includes('ranch')) {
    const ranch = await context.newPage();
    await ranch.goto(`${origin}/?named&new&test&opened&closet=all&hair=${id}`);
    await has(ranch, 'view', 'ready');
    await ranch.waitForTimeout(800);
    await ranch.mouse.click(width / 2, height * 0.2);
    await ranch.waitForSelector('body[data-goal]', { state: 'attached', timeout: 60_000 });
    await ranch.waitForTimeout(1200);
    shots.ranch = `${stem}-ranch.png`;
    // (She stays where the camera holds her: a crop round that, from behind.)
    await ranch.screenshot({
      path: shots.ranch,
      clip: { x: width * 0.5 - 70, y: height * 0.52 - 70, width: 140, height: 140 },
    });
    await ranch.close();
  }
  done.push({ kind, id, line, shots });
  console.log(`${kind}:${id}`);
}
await context.close();

/** A labelled sheet of these designs. */
async function sheet(title, list, file) {
  const cells = list
    .map(
      (d) =>
        `<figure><figcaption><b>${d.id}</b><br>${d.line}</figcaption><div>${Object.values(d.shots)
          .map((f) => `<img src="file://${path.resolve(f)}" height="260">`)
          .join('')}</div></figure>`,
    )
    .join('');
  const html = `<!doctype html><body style="margin:10px;font:600 22px system-ui;background:#fff">
    <h2 style="margin:4px 4px 10px">${title}</h2>
    <div style="display:grid;grid-template-columns:repeat(2,auto);gap:14px 28px;justify-content:start">${cells}</div>
    <style>figure{margin:0}figcaption{padding:2px 4px 6px;max-width:700px}div{display:flex;gap:4px}img{display:block;border:1px solid #ccc;background:#f4eefa}</style></body>`;
  await writeFile(file.replace(/\.jpg$/, '.html'), html);
  const browser2 = await chromium.launch();
  const p = await browser2.newPage({ viewport: { width: 1800, height: 600 } });
  await p.goto(`file://${path.resolve(file.replace(/\.jpg$/, '.html'))}`);
  await p.waitForLoadState('load');
  await p.screenshot({ path: file, type: 'jpeg', quality: 88, fullPage: true });
  await browser2.close();
}
for (const kind of kinds) {
  const list = done.filter((d) => d.kind === kind);
  if (list.length > 0) await sheet(`${kind}s`, list, path.join(out, `${kind}.jpg`));
}
await sheet('everyday designs', done, path.join(out, 'all.jpg'));
await browser.close();
console.log(`${String(done.length)} designs`);
