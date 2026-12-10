import { nameOf } from '../core/naming';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { cssColour, frameImage } from './frameArt';

/**
 * The "All grown up!" card (queue 26; Brandon, Dec 9: "a card like level-up"): the foal that's
 * just grown, full size now, in a big window framed as its tab is (the level-up card's frame and
 * sizes, `levels.card`), the game dimmed round it, "All grown up!" over it in the reveal card's
 * lettering (Dad says it), its name under it, and a big ✓ back to the ranch. Test hook: <body>'s
 * data-grown-up is who it is while it's up.
 */
export class GrownCard {
  /** The element the unicorn is drawn under (the card's window). */
  readonly window: HTMLElement;
  readonly #root: HTMLElement;
  readonly #name: HTMLElement;
  readonly #data: GameData;
  #shown: string | null = null;
  #framed = '';

  constructor(root: HTMLElement, data: GameData, done: () => void) {
    this.#root = root;
    this.#data = data;
    const window = root.querySelector<HTMLElement>('.window');
    const name = root.querySelector<HTMLElement>('.name');
    const keep = root.querySelector<HTMLElement>('.keep');
    if (!window || !name || !keep) throw new Error('The grown-up card is missing parts');
    this.window = window;
    this.#name = name;
    keep.addEventListener('click', done);
    const { card } = data.levels;
    const { card: intro } = data.wild.intro;
    const set = (key: string, value: string): void => {
      root.style.setProperty(key, value);
    };
    set('--level-pop', `${String(card.popS)}s`);
    set(
      '--level-dim',
      `color-mix(in srgb, ${cssColour(data.palette, card.dim)} ${String(card.dimShare * 100)}%, transparent)`,
    );
    set('--grown-ink', cssColour(data.palette, intro.ink));
    set('--grown-gold', cssColour(data.palette, intro.gold));
  }

  /** Shows the card for the foal the state says has just grown up (or hides it). */
  show(state: GameState): void {
    this.#frame(state.frame);
    const now = state.grownUp;
    if (now === this.#shown) return;
    this.#shown = now;
    this.#root.hidden = now === null;
    const unicorn = state.unicorns.find((u) => u.look === now);
    this.#name.textContent = unicorn ? nameOf(unicorn, this.#data) : '';
    if (now !== null) {
      this.#root.classList.remove('play');
      this.#root.getBoundingClientRect();
      this.#root.classList.add('play');
    }
    const tags = document.body.dataset;
    if (now === null) delete tags['grownUp'];
    else tags['grownUp'] = now;
  }

  /** The card's frame: the tabs' frame's art, as big as a level-up's. */
  #frame(name: string): void {
    if (name === this.#framed) return;
    const frame = this.#data.frames[name];
    if (!frame) return;
    this.#framed = name;
    const px = this.#data.levels.card.framePx;
    const scale = px / frame.size;
    const set = (key: string, value: string): void => {
      this.#root.style.setProperty(key, value);
    };
    set('--level-frame', frameImage(frame, this.#data.palette, px));
    set('--level-frame-px', `calc(${String(px)} * var(--u))`);
    set('--level-window-px', `calc(${String(frame.windowPx * scale)} * var(--u))`);
  }
}
