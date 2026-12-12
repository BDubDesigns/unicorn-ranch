import { canKeep, nameChoice } from '../core/naming';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { cssColour, frameImage } from './frameArt';

/** What the naming card's buttons hand back. */
export interface NameTaps {
  /** A name tapped (its id in `naming.names`). */
  pick: (id: string) => void;
  /** ✓: keep the last one tapped. */
  keep: () => void;
}

/**
 * The naming card (Brandon, Dec 9: Lara names her first unicorn Christmas morning): over the game,
 * dimmed, the unicorn up close in a big window framed as its tab is (the view draws it there, as
 * the level-up card's), its name in big chunky letters once she's tapped one, and a grid of names,
 * each a big button with a picture on a colour (she can't read yet; its name small under it, for
 * the grown-ups), then a big ✓ that keeps the last one tapped, greyed out till she's tapped one.
 * Sizes and colours from the data (`naming.card`), in the page's px. The same card names foals
 * later. Test hooks: <body>'s data-naming is the index of the unicorn she's naming while the card's
 * up, and data-name-picked the name she's tapped (its id), from the frame the state says so.
 */
export class NamingCard {
  /** The element the unicorn is drawn under (the card's window). */
  readonly window: HTMLElement;
  readonly #root: HTMLElement;
  readonly #chosen: HTMLElement;
  readonly #keep: HTMLButtonElement;
  readonly #buttons = new Map<string, HTMLButtonElement>();
  readonly #data: GameData;
  #shown = '';
  #framed = '';

  constructor(root: HTMLElement, data: GameData, taps: NameTaps) {
    this.#root = root;
    this.#data = data;
    const window = root.querySelector<HTMLElement>('.window');
    const chosen = root.querySelector<HTMLElement>('.chosen');
    const grid = root.querySelector<HTMLElement>('.names');
    const keep = root.querySelector<HTMLButtonElement>('.keep');
    if (!window || !chosen || !grid || !keep) throw new Error('The naming card is missing parts');
    this.window = window;
    this.#chosen = chosen;
    this.#keep = keep;
    const { card, names } = data.naming;
    const px = (n: number): string => `calc(${String(n)} * var(--u))`;
    const set = (name: string, value: string): void => {
      root.style.setProperty(name, value);
    };
    set('--name-button-px', px(card.buttonPx));
    set('--name-icon-px', px(card.iconPx));
    set('--name-label-px', px(card.labelPx));
    set('--name-gap-px', px(card.gapPx));
    set('--name-keep-px', px(card.keepPx));
    set('--name-columns', String(card.columns.upright));
    set('--name-columns-sideways', String(card.columns.sideways));
    set('--name-ink', cssColour(data.palette, card.ink));
    set(
      '--name-dim',
      `color-mix(in srgb, ${cssColour(data.palette, card.dim)} ${String(card.dimShare * 100)}%, transparent)`,
    );
    for (const choice of names) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'name';
      button.setAttribute('aria-label', choice.name);
      button.setAttribute('aria-pressed', 'false');
      button.dataset['name'] = choice.id;
      button.style.setProperty('--name-colour', cssColour(data.palette, choice.colour));
      const icon = document.createElement('span');
      icon.className = 'icon';
      icon.textContent = choice.icon;
      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = choice.name;
      button.append(icon, label);
      button.addEventListener('click', () => {
        taps.pick(choice.id);
      });
      grid.append(button);
      this.#buttons.set(choice.id, button);
    }
    keep.addEventListener('click', () => {
      taps.keep();
    });
  }

  /** Shows the naming card the state says is up (or hides it), changing only what changed. */
  show(state: GameState): void {
    this.#frame(state.frame);
    const naming = state.naming;
    const now = naming ? `${String(naming.index)} ${naming.picked ?? ''}` : '';
    if (now === this.#shown) return;
    const opening = this.#shown === '' && naming !== null;
    this.#shown = now;
    this.#root.hidden = naming === null;
    if (opening) {
      this.#root.classList.remove('play');
      this.#root.getBoundingClientRect();
      this.#root.classList.add('play');
      this.#fitLabels();
    }
    const picked = naming?.picked ?? null;
    for (const [id, button] of this.#buttons) {
      button.setAttribute('aria-pressed', String(id === picked));
    }
    // Its name, big, popping in again with each new one tapped.
    this.#chosen.textContent = nameChoice(picked, this.#data)?.name ?? '';
    this.#chosen.classList.remove('pop');
    if (picked !== null) {
      this.#chosen.getBoundingClientRect();
      this.#chosen.classList.add('pop');
    }
    this.#keep.disabled = !canKeep(state);
    const tags = document.body.dataset;
    if (naming) tags['naming'] = String(naming.index);
    else delete tags['naming'];
    if (picked !== null) tags['namePicked'] = picked;
    else delete tags['namePicked'];
  }

  /**
   * A long name (Snickerdoodle) shrinks to fit inside its button, rather than being cut off; the
   * rest keep the data's `labelPx`. Measured as the card opens (it's laid out then): everything is
   * in the page's units, so the share holds at any size, upright or sideways.
   */
  #fitLabels(): void {
    const { labelPx } = this.#data.naming.card;
    for (const button of this.#buttons.values()) {
      const label = button.querySelector<HTMLElement>('.label');
      if (!label) continue;
      label.style.removeProperty('font-size');
      const room = label.clientWidth;
      const needs = label.scrollWidth;
      if (needs > room && room > 0) {
        // A little under, so a font that settles a touch wider still fits.
        const px = Math.floor(((labelPx * room * 0.96) / needs) * 10) / 10;
        label.style.fontSize = `calc(${String(px)} * var(--u))`;
      }
    }
  }

  /** The card's frame: the tabs' frame's art, bigger. */
  #frame(name: string): void {
    if (name === this.#framed) return;
    const frame = this.#data.frames[name];
    if (!frame) return;
    this.#framed = name;
    const px = this.#data.naming.card.framePx;
    const scale = px / frame.size;
    const set = (key: string, value: string): void => {
      this.#root.style.setProperty(key, value);
    };
    set('--name-frame', frameImage(frame, this.#data.palette, px));
    set('--name-frame-px', `calc(${String(px)} * var(--u))`);
    set('--name-window-px', `calc(${String(frame.windowPx * scale)} * var(--u))`);
    // Sideways, a smaller one (the same art, scaled by the page).
    const sideways = this.#data.naming.card.sidewaysFramePx;
    set('--name-frame-sideways-px', `calc(${String(sideways)} * var(--u))`);
    set(
      '--name-window-sideways-px',
      `calc(${String((frame.windowPx * sideways) / frame.size)} * var(--u))`,
    );
  }
}
