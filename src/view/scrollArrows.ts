import type { GameData } from '../data';
import { cssColour } from './frameArt';

/**
 * The see-through, pulsing arrows that say "there's more this way, swipe or tap" (Brandon, Dec 10:
 * "a transparent pulsing in size arrow so you could see to swipe"): first the stable's stall row's,
 * now the rows of her mirror's buttons too. One look (the `.scroll-arrow` rules in index.html), sized
 * and timed from the data (rest.arrows) and tinted the shared green of her cues (scene.glow); a
 * row can have them smaller (`px`) to fit its buttons.
 */
export interface ArrowStyle {
  px: number;
  opacity: number;
  grow: number;
  pulseS: number;
  colour: string;
}

export type Way = 'left' | 'right';

/** The arrows' look, from the data. */
export function arrowStyle(data: GameData): ArrowStyle {
  const { px, opacity, grow, pulseS } = data.rest.arrows;
  return { px, opacity, grow, pulseS, colour: cssColour(data.palette, data.scene.glow.colour) };
}

/** Sets an arrow button's look (its size, if it isn't the usual one, in screen units). */
export function styleArrow(el: HTMLElement, style: ArrowStyle, px = style.px, grows = false): void {
  // (`grows`: bigger on a roomy sideways screen, as her mirror's buttons are: see `--grow`.)
  el.style.setProperty(
    '--arrow-px',
    `calc(${String(px)} * var(--u)${grows ? ' * var(--grow)' : ''})`,
  );
  el.style.setProperty('--arrow-opacity', String(style.opacity));
  el.style.setProperty('--arrow-grow', String(1 + style.grow));
  el.style.setProperty('--arrow-pulse', `${String(style.pulseS)}s`);
  el.style.setProperty('--arrow-colour', style.colour);
}

/**
 * Arrows for a row that scrolls (`rail`, the middle of `host`): one each side, in room of their own
 * (a button never lies over another), there only while the row has more than fits (`host`'s
 * data-scrolls). Each shows only while there's more row that way, and a tap scrolls most of a
 * screenful. Test hook: `host`'s data-arrows is which show ("left", "right", "left right"; none
 * when the row fits). Returns what stops it when the row is taken down.
 */
export function railArrows(
  rail: HTMLElement,
  host: HTMLElement,
  style: ArrowStyle,
  px: number,
  grows = false,
): () => void {
  const arrows = (['left', 'right'] as const).map((way) => {
    const arrow = document.createElement('button');
    arrow.type = 'button';
    arrow.className = 'scroll-arrow';
    arrow.dataset['way'] = way;
    arrow.setAttribute('aria-label', way === 'left' ? 'Back along the row' : 'On along the row');
    arrow.hidden = true;
    arrow.append(document.createElement('span'));
    styleArrow(arrow, style, px, grows);
    arrow.addEventListener('click', () => {
      rail.scrollBy({ left: (way === 'left' ? -0.8 : 0.8) * rail.clientWidth, behavior: 'smooth' });
    });
    return arrow;
  });
  const [back, on] = arrows;
  if (back) host.prepend(back);
  if (on) host.append(on);
  /** Whether more than fits (measured with the arrows' room given back, so it can't flap). */
  const layout = (): void => {
    delete host.dataset['scrolls'];
    if (rail.scrollWidth > rail.clientWidth + 1) host.dataset['scrolls'] = '';
  };
  /** Which arrows show. */
  const update = (): void => {
    const left = rail.scrollLeft > 1;
    const right = rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 1;
    if (back) back.hidden = !left;
    if (on) on.hidden = !right;
    const now = [left ? 'left' : '', right ? 'right' : ''].filter(Boolean).join(' ');
    if (now) host.dataset['arrows'] = now;
    else delete host.dataset['arrows'];
  };
  const refresh = (): void => {
    layout();
    update();
  };
  rail.addEventListener('scroll', update, { passive: true });
  // Only the host is watched (the rail's own size changes when the arrows come and go).
  const watch = new ResizeObserver(refresh);
  watch.observe(host);
  refresh();
  return () => {
    rail.removeEventListener('scroll', update);
    watch.disconnect();
  };
}
