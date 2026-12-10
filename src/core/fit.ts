import type { Fit, GameData } from '../data';

/** The screen's shape and the page's px, worked out from its size: see `screenShape`. */
export interface ScreenShape {
  /** Laid out sideways (a phone on its side, a tablet, a laptop) rather than upright. */
  wide: boolean;
  /**
   * One of the page's px (as drawn for a phone held upright) in CSS px: 1, or less on a screen too
   * small for the layout (never more).
   */
  unit: number;
  /** A phone on its side: wide, and small enough on its short side to be one (for "turn me"). */
  phoneSideways: boolean;
}

/**
 * How the page is laid out on a screen `width` × `height` CSS px (its small viewport: what's left
 * with the browser's bars showing), from `scene.page`. Upright, the page's px shrink together on a
 * screen narrower than the phone they're drawn for or too short for the tallest stack; wide, only
 * on one shorter than the sideways layouts are drawn for.
 */
export function screenShape(
  width: number,
  height: number,
  page: GameData['scene']['page'],
): ScreenShape {
  const wide = width >= height * page.wide.aspect;
  const unit = wide
    ? Math.min(1, height / page.wide.shortPx, width / page.wide.longPx)
    : Math.min(1, Math.min(width, height) / page.shortPx, height / page.tallPx);
  return { wide, unit, phoneSideways: wide && height < page.turnMe.belowPx };
}

const halfTan = (deg: number): number => Math.tan((deg * Math.PI) / 360);
const fromHalfTan = (tan: number): number => (Math.atan(tan) * 360) / Math.PI;

/**
 * A camera's field of view up and down (degrees) on a screen `width` × `height` CSS px, from its
 * `fit`: wide enough to show `horizontalDeg` across and `verticalDeg` up and down, whichever the
 * screen's shape limits. On a screen laid out `wide` and short (a phone on its side) that would
 * draw everything about half as big as upright, so there it narrows: till a subject is as big as on
 * a phone `shortPx` across held upright (which shows `horizontalDeg` across those px), though never
 * narrower than `sidewaysDeg`, and never wider than `verticalDeg` (so a tall wide screen, a tablet
 * or a laptop, is fitted by its height as ever).
 */
export function verticalFov(
  fit: Fit,
  width: number,
  height: number,
  page: GameData['scene']['page'],
): number {
  const across = fromHalfTan(halfTan(fit.horizontalDeg) / (width / height));
  if (!screenShape(width, height, page).wide) return Math.max(fit.verticalDeg, across);
  // As big as upright: the same px for each metre, so this share of what upright shows across.
  const asBig = fromHalfTan((halfTan(fit.horizontalDeg) * height) / page.shortPx);
  const least = Math.min(fit.sidewaysDeg, fit.verticalDeg);
  return Math.max(across, Math.min(fit.verticalDeg, Math.max(least, asBig)));
}
