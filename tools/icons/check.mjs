// Checks a deployed copy of the game as a home-screen app (queue 32), headless: Chrome reads its
// manifest (and says what, if anything, stops it installing), its service worker takes the page
// and keeps the build, and every icon loads at its size. Prints the report and saves a picture of
// it, the icons drawn from the site itself, to docs/icons/check.png (for the PR). Only a real
// phone shows the install prompt itself, the home screen and full screen.
//
//   node tools/icons/check.mjs https://<branch>.unicorn-ranch.pages.dev
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const site = (process.argv[2] ?? '').replace(/\/$/, '');
if (!site) throw new Error('Usage: node tools/icons/check.mjs <site url>');

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await context.newPage();
  // A browser a test drives doesn't register the worker without ?sw; no title (nobody presses Play).
  await page.goto(`${site}/?sw&notitle`);
  await page.waitForSelector('body[data-view="ready"]', { state: 'attached', timeout: 120_000 });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
    timeout: 60_000,
  });
  const cdp = await context.newCDPSession(page);
  const manifest = await cdp.send('Page.getAppManifest');
  const installability = await cdp.send('Page.getInstallabilityErrors');
  const data = JSON.parse(manifest.data ?? '{}');
  const worker = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const kept = {};
    for (const name of await caches.keys()) {
      kept[name] = (await (await caches.open(name)).keys()).length;
    }
    return {
      controlled: navigator.serviceWorker.controller !== null,
      script: registration?.active?.scriptURL ?? null,
      state: registration?.active?.state ?? null,
      caches: kept,
    };
  });
  const iconLinks = await page.evaluate(() =>
    [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')].map(
      (link) => ({ rel: link.getAttribute('rel'), href: link.href }),
    ),
  );
  const icons = [
    ...(data.icons ?? []).map((icon) => ({
      src: new URL(icon.src, manifest.url).href,
      label: `${icon.purpose} ${icon.sizes}`,
      sizes: icon.sizes,
    })),
    ...iconLinks.map((link) => ({ src: link.href, label: link.rel, sizes: null })),
  ];
  const loaded = await page.evaluate(
    (list) =>
      Promise.all(
        list.map(
          (icon) =>
            new Promise((resolve) => {
              const image = new Image();
              image.onload = () =>
                resolve({ ...icon, px: `${image.naturalWidth}x${image.naturalHeight}` });
              image.onerror = () => resolve({ ...icon, px: 'failed' });
              image.src = icon.src;
            }),
        ),
      ),
    icons,
  );
  const report = {
    site,
    manifest: manifest.url,
    manifestErrors: manifest.errors,
    installabilityErrors: installability.installabilityErrors,
    name: data.name,
    shortName: data.short_name,
    display: data.display,
    orientation: data.orientation,
    startUrl: data.start_url,
    themeColour: data.theme_color,
    backgroundColour: data.background_color,
    worker,
    icons: loaded.map(({ label, px, sizes }) => ({
      label,
      px,
      ok: px !== 'failed' && (sizes === null || px === sizes),
    })),
  };
  console.log(JSON.stringify(report, null, 2));

  // The picture: the report, and each icon as the site serves it.
  const row = (key, value) => `<tr><th>${key}</th><td>${value}</td></tr>`;
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    body { font: 14px sans-serif; margin: 16px; background: #fff; }
    th { text-align: left; padding-right: 12px; vertical-align: top; }
    figure { display: inline-block; margin: 8px; text-align: center; font-size: 12px; }
    .maskable img { border-radius: 50%; }
  </style>
  <h3>Home-screen app check: ${site}</h3>
  <table>
    ${row('Manifest', report.manifest)}
    ${row('Manifest errors', report.manifestErrors.length ? JSON.stringify(report.manifestErrors) : 'none')}
    ${row('Install blockers', report.installabilityErrors.length ? JSON.stringify(report.installabilityErrors) : 'none')}
    ${row('Name / label', `${report.name} / ${report.shortName}`)}
    ${row('Display / orientation', `${report.display} / ${report.orientation}`)}
    ${row('Starts at', report.startUrl)}
    ${row('Colours', `theme ${report.themeColour}, background ${report.backgroundColour}`)}
    ${row('Service worker', `${worker.state}, controls the page: ${worker.controlled}`)}
    ${row(
      'Kept',
      Object.entries(worker.caches)
        .map(([name, n]) => `${name}: ${n} files`)
        .join('<br>'),
    )}
  </table>
  ${loaded
    .map(
      (icon) =>
        `<figure class="${icon.label.startsWith('maskable') ? 'maskable' : ''}"><img src="${icon.src}" width="${Math.min(128, Number.parseInt(icon.px) || 128)}"><figcaption>${icon.label}<br>${icon.px}</figcaption></figure>`,
    )
    .join('')}`);
  await page.waitForFunction(() => [...document.images].every((image) => image.complete));
  mkdirSync(join(process.cwd(), 'docs', 'icons'), { recursive: true });
  await page.screenshot({
    path: join(process.cwd(), 'docs', 'icons', 'check.png'),
    fullPage: true,
  });
  console.log('docs/icons/check.png');
  const bad =
    report.manifestErrors.length > 0 ||
    report.installabilityErrors.length > 0 ||
    !worker.controlled ||
    report.icons.some((icon) => !icon.ok);
  process.exitCode = bad ? 1 : 0;
} finally {
  await browser.close();
}
