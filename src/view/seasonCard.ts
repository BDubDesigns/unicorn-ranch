import type { GameData, Season } from '../data';
import { cssColour } from './frameArt';

/**
 * The seasonal greeting card (data/seasons.ts `greeting`): "Merry Christmas," and her name big under
 * it, over a couple of bobbing pictures and a ✓, on a card over the dimmed game. No reading is needed
 * to carry on: a tap anywhere puts it away (`onClose`). Sizes and colours from the data
 * (`seasons.card`, in the page's px). Test hook: <body>'s data-greeting is the season's id while the
 * card's up, from the frame it shows.
 */
export class SeasonCard {
  readonly #root: HTMLElement;
  readonly #icons: HTMLElement;
  readonly #line: HTMLElement;
  readonly #name: HTMLElement;

  constructor(root: HTMLElement, data: GameData, onClose: () => void) {
    this.#root = root;
    const find = (selector: string): HTMLElement => {
      const el = root.querySelector<HTMLElement>(selector);
      if (!el) throw new Error(`The seasonal card is missing ${selector}`);
      return el;
    };
    this.#icons = find('.icons');
    this.#line = find('.line');
    this.#name = find('.name');
    const { card } = data.seasons;
    const set = (name: string, value: string): void => {
      root.style.setProperty(name, value);
    };
    const px = (n: number): string => `calc(${String(n)} * var(--u))`;
    set('--season-width', px(card.widthPx));
    set('--season-icon', px(card.iconPx));
    set('--season-text', px(card.textPx));
    set('--season-tick', px(card.tickPx));
    set('--season-paper', cssColour(data.palette, card.paper));
    set('--season-ink', cssColour(data.palette, card.ink));
    set('--season-trim-a', cssColour(data.palette, card.trim[0] ?? card.paper));
    set('--season-trim-b', cssColour(data.palette, card.trim[1] ?? card.paper));
    set('--season-tick-colour', cssColour(data.palette, card.tick));
    set(
      '--season-dim',
      `color-mix(in srgb, ${cssColour(data.palette, card.dim)} ${String(card.dimShare * 100)}%, transparent)`,
    );
    root.addEventListener('click', onClose);
  }

  /** Whether the card's up. */
  get open(): boolean {
    return !this.#root.hidden;
  }

  /** Puts the card up for `season`, greeting `heroName`. */
  show(season: Season, heroName: string): void {
    const greeting = season.greeting;
    if (!greeting || this.open) return;
    this.#icons.replaceChildren(
      ...greeting.icons.map((icon) => {
        const el = document.createElement('span');
        el.className = 'icon';
        el.textContent = icon;
        return el;
      }),
    );
    this.#line.textContent = `${greeting.line},`;
    this.#name.textContent = `${heroName}!`;
    // The pop plays again each time it's shown.
    this.#root.hidden = false;
    const card = this.#root.querySelector<HTMLElement>('.card');
    card?.getBoundingClientRect();
    document.body.dataset['greeting'] = season.id;
  }

  /** Puts the card away. */
  hide(): void {
    this.#root.hidden = true;
    delete document.body.dataset['greeting'];
  }
}
