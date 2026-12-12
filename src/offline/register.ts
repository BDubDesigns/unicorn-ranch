import type { Log } from '@qcfailed/kit/logs';
import { displayModeOf, type DisplayMode } from '../core/homeApp';

/**
 * The page's side of the home-screen app (queue 32). Logs how the game's being shown (installed,
 * full screen or standalone, or in the browser) and whether it's online, then registers the offline
 * cache's service worker (src/offline/sw.ts, built as /sw.js) and logs what it does:
 * - `app.display` at the start: `mode`, `installed`, `online`.
 * - `offline.registered` once the browser has it (`controlled`: this page was opened through it).
 * - `offline.updated` when a new build's worker takes over while she plays (the next open is it).
 * - `offline.failed` if the browser refused it.
 * It asks for a new build each time it opens and comes back from the background.
 *
 * Only in a built game (the dev server has no build to keep), and not in a browser a test drives
 * (`navigator.webdriver`: Playwright's tests and screenshot tools), so no test ever gets a file a
 * worker kept from an earlier build; `?sw` registers it anyway, for the tests of the worker itself
 * (e2e/offline.spec.ts).
 */
export function startHomeApp(log: Log, params: URLSearchParams): DisplayMode {
  const mode = displayModeOf(
    (query) => matchMedia(`(display-mode: ${query})`).matches,
    (navigator as Navigator & { standalone?: boolean }).standalone === true,
  );
  log.log('app.display', { mode, installed: mode !== 'browser', online: navigator.onLine });
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return mode;
  if (navigator.webdriver && !params.has('sw')) return mode;
  const workers = navigator.serviceWorker;
  const controlled = workers.controller !== null;
  // A new build's worker took over (only an update: the first install's isn't a change of build).
  workers.addEventListener('controllerchange', () => {
    if (controlled) log.log('offline.updated');
  });
  const base = import.meta.env.BASE_URL;
  workers.register(`${base}sw.js`, { scope: base }).then(
    (registration) => {
      log.log('offline.registered', { controlled });
      // Ask for a new build every time it opens, and when it's back from the background (an
      // installed app may be left open for days): the browser's own checks can't be counted on
      // to come soon. Offline, the ask just fails, quietly.
      const update = (): void => {
        registration.update().catch(() => undefined);
      };
      if (controlled) update();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') update();
      });
    },
    (error: unknown) => {
      log.log('offline.failed', { error: String(error) });
    },
  );
  return mode;
}
