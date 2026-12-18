import { screenShape, type ScreenShape } from '../core/fit';
import type { GameData } from '../data';

/**
 * The page's shape, from the screen's (scene.page, core/fit.ts): `--u`, one of the page's px as
 * drawn for a phone held upright (index.html sizes everything in these), `--grow` (how many times
 * bigger a roomy sideways screen lets what grows be: 1 upright), and data-wide on <html>
 * while it's laid out sideways (a phone on its side, a tablet, a laptop), which index.html's
 * sideways layouts hang on. Measured by the small viewport (what's left with the browser's bars
 * showing), so nothing's ever under a bar. The title shapes the page before the game's code is in
 * (boot.ts); main.ts again as the phone turns.
 */
let smallViewport: HTMLElement | null = null;

export function shapePage(page: GameData['scene']['page']): ScreenShape {
  if (!smallViewport) {
    smallViewport = document.createElement('div');
    smallViewport.style.cssText =
      'position:fixed;left:0;top:0;width:100svw;height:100svh;visibility:hidden;pointer-events:none';
    document.body.appendChild(smallViewport);
  }
  const shape = screenShape(
    smallViewport.clientWidth || innerWidth,
    smallViewport.clientHeight || innerHeight,
    page,
  );
  const root = document.documentElement;
  root.style.setProperty('--u', `${String(shape.unit)}px`);
  root.style.setProperty('--grow', String(shape.grow));
  root.toggleAttribute('data-wide', shape.wide);
  return shape;
}
