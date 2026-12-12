// Makes the home-screen app's icons (queue 32): starts the dev server, opens tools/icons/icon.html
// headless (it draws every icon from the game's look data, see icon.ts) and writes each PNG to
// public/, plus a contact sheet of them all to docs/icons/sheet.png for the PR. Run it from the
// repo root after changing data.app.icons or her unicorn's look:
//
//   node tools/icons/make.mjs [--port 5194]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const at = args.indexOf('--port');
const port = at < 0 ? 5194 : Number(args[at + 1]);
const root = process.cwd();

const server = await createServer({
  root,
  logLevel: 'warn',
  server: { port, strictPort: true },
});
await server.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
  page.on('pageerror', (error) => console.error(error));
  await page.goto(`http://localhost:${String(port)}/tools/icons/icon.html`);
  await page.waitForSelector('body[data-view="ready"]', { state: 'attached', timeout: 120_000 });
  const icons = await page.evaluate(() => window.icons);
  for (const [path, url] of Object.entries(icons)) {
    const file = join(root, 'public', path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(url.replace(/^data:image\/png;base64,/, ''), 'base64'));
    console.log(`public/${path}`);
  }
  mkdirSync(join(root, 'docs', 'icons'), { recursive: true });
  await page.screenshot({ path: join(root, 'docs', 'icons', 'sheet.png'), fullPage: true });
  console.log('docs/icons/sheet.png');
} finally {
  await browser.close();
  await server.close();
}
