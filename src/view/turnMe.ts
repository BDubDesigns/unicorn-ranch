import type { GameData } from '../data';
import { cssColour } from './frameArt';

/**
 * "Turn me": the fallback for a phone held sideways (Brandon, Dec 10: only if playing sideways
 * doesn't work on a real phone; `scene.page.turnMe`, off unless `on`). Over the game, dimmed and
 * waiting behind it: a phone tipping from on its side to upright, over and over, with a round
 * arrow the way it turns and a unicorn peeking up over its screen's bottom edge. No words. It
 * covers the whole screen, so no tap reaches the game. Sizes are in the page's px (index.html).
 * Test hook: <body>'s data-turn-me while it shows.
 */
export class TurnMe {
  readonly #root: HTMLElement;
  #shown = false;

  constructor(host: HTMLElement, data: GameData) {
    const { turnMe } = data.scene.page;
    const colour = (key: string): string => cssColour(data.palette, key);
    const root = document.createElement('div');
    root.id = 'turn';
    root.hidden = true;
    root.setAttribute('role', 'img');
    root.setAttribute('aria-label', 'Turn the phone upright');
    const vars: Record<string, string> = {
      '--turn-phone-px': `calc(${String(turnMe.phonePx)} * var(--u))`,
      '--turn-s': `${String(turnMe.turnS)}s`,
      '--turn-dim': `color-mix(in srgb, ${colour(turnMe.dim)} ${String(turnMe.dimShare * 100)}%, transparent)`,
      '--turn-phone': colour(turnMe.colours.phone),
      '--turn-screen': colour(turnMe.colours.screen),
      '--turn-arrow': colour(turnMe.colours.arrow),
    };
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    // The round arrow: most of a circle, anticlockwise from the top (the way the phone tips up),
    // its head on the right, pointing up.
    root.innerHTML = `
      <svg class="arrow" viewBox="-60 -60 120 120" aria-hidden="true">
        <path d="M 0 -48 A 48 48 0 1 0 48 4" />
        <polygon points="33,6 63,6 48,-20" />
      </svg>
      <div class="phone"><div class="screen"><span class="peek">🦄</span></div></div>`;
    host.appendChild(root);
    this.#root = root;
  }

  /** Whether it's showing. */
  get shown(): boolean {
    return this.#shown;
  }

  /** Shows it (or takes it away): only what changed. */
  show(on: boolean): void {
    if (on === this.#shown) return;
    this.#shown = on;
    this.#root.hidden = !on;
    if (on) document.body.dataset['turnMe'] = '';
    else delete document.body.dataset['turnMe'];
  }
}
