import type { Log } from '@qcfailed/kit/logs';
import type { DisplayMode } from '../core/homeApp';

/**
 * Full screen from inside the game (`app.fullscreenOnTap`), for a browser that won't open it full
 * screen itself: Silk on her Fire tablet keeps its bars even from the home screen (Brandon, Dec 24).
 * A browser only goes full screen in answer to a tap or a key, so each one asks while the page
 * isn't full screen; once it is, taps pass by untouched. Leaving it (a back swipe) is fine: her next
 * tap goes back in. Not when the app is already shown without bars (installed full screen or
 * standalone), where the browser can't do it (an iPhone: no `fullscreenEnabled`), or in a browser a
 * test drives (`navigator.webdriver`) unless the link has `?fullscreen` (e2e/fullscreen.spec.ts),
 * so no other test's screen changes size under it.
 * Logs `app.fullscreen` each time it's asked: `ok`, and the browser's `error` if it said no.
 */
export function keepFullscreen(
  log: Log,
  mode: DisplayMode,
  on: boolean,
  params: URLSearchParams,
  target: EventTarget = window,
): void {
  if (!on || mode !== 'browser' || !document.fullscreenEnabled) return;
  if (navigator.webdriver && !params.has('fullscreen')) return;
  const ask = (): void => {
    if (document.fullscreenElement !== null) return;
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(
      () => {
        log.log('app.fullscreen', { ok: true });
      },
      (error: unknown) => {
        log.log('app.fullscreen', { ok: false, error: String(error) });
      },
    );
  };
  // `pointerup` (a finger's: a mouse's counts on `pointerdown`) and `keydown` are the events a
  // browser lets ask; capturing them on the window means no handler that stops a tap stops this.
  for (const type of ['pointerup', 'pointerdown', 'keydown'] as const) {
    target.addEventListener(
      type,
      (event) => {
        const pointer = event instanceof PointerEvent ? event.pointerType : null;
        if (type === 'pointerdown' && pointer !== 'mouse') return;
        if (type === 'pointerup' && pointer === 'mouse') return;
        ask();
      },
      { capture: true },
    );
  }
}
