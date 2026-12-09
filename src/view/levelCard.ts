import { offering } from '../core/levels';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { cssColour, frameImage } from './frameArt';

/** What the level-up card's buttons hand back to the rules. */
export interface LevelChoice {
  /** ✓: keep the reward on. */
  keep: () => void;
  /** ✗: put back what it wore before. */
  back: () => void;
}

/**
 * A level-up's card, over the game wherever she is (Brandon, Dec 8): the unicorn in a big window
 * framed as its tab is (the view draws it there, on the canvas under the window; everything else
 * is dimmed, framed on the new thing), its new level's number slamming in in a big star on the
 * frame's edge (no words), and once the celebration's over and the reward's gone on, the offer: a
 * big ✓ to keep what it's wearing now and a ✗ to put the old one back. Its timing and sizes come from the data (`levels`). It covers the whole screen, so a
 * tap meanwhile does nothing else. Test hooks: <body>'s data-level-up is "index:level" while one
 * plays, and data-offer is there while ✓ and ✗ show.
 */
export class LevelCard {
  /** The element the unicorn is drawn under (the card's window). */
  readonly window: HTMLElement;
  readonly #root: HTMLElement;
  readonly #number: HTMLElement;
  readonly #data: GameData;
  #shown = '';
  #playing = '';
  #framed = '';

  constructor(root: HTMLElement, data: GameData, choose: LevelChoice) {
    this.#root = root;
    this.#data = data;
    const window = root.querySelector<HTMLElement>('.window');
    const number = root.querySelector<HTMLElement>('.number span');
    const keep = root.querySelector<HTMLElement>('.keep');
    const back = root.querySelector<HTMLElement>('.back');
    if (!window || !number || !keep || !back) throw new Error('The level-up card is missing parts');
    this.window = window;
    this.#number = number;
    keep.addEventListener('click', choose.keep);
    back.addEventListener('click', choose.back);
    const { card, celebration } = data.levels;
    const set = (name: string, value: string): void => {
      root.style.setProperty(name, value);
    };
    set('--level-pop', `${String(card.popS)}s`);
    set('--level-number-at', `${String(celebration.numberAtS)}s`);
    // Its level's star, on the frame's edge (never over the window, where the reward is).
    set('--level-star-px', `calc(${String(card.star.px)} * var(--u))`);
    set('--level-star-x', String(card.star.at[0]));
    set('--level-star-y', String(card.star.at[1]));
    set(
      '--level-dim',
      `color-mix(in srgb, ${cssColour(data.palette, card.dim)} ${String(card.dimShare * 100)}%, transparent)`,
    );
  }

  /** Shows the level-up the state says is playing (or hides the card), changing only what changed. */
  show(state: GameState): void {
    this.#frame(state.frame);
    const up = state.levelUp;
    const offer = offering(state, this.#data);
    const now = up ? `${String(up.index)}:${String(up.level)} ${String(offer)}` : '';
    if (now === this.#shown) return;
    this.#shown = now;
    this.#root.hidden = up === null;
    // A new level-up plays its card from the start (even straight after another).
    const playing = up ? `${String(up.index)}:${String(up.level)}` : '';
    if (playing !== this.#playing && up) {
      this.#root.classList.remove('play');
      this.#root.getBoundingClientRect();
      this.#root.classList.add('play');
    }
    this.#playing = playing;
    this.#root.classList.toggle('offer', offer);
    this.#number.textContent = up ? String(up.level) : '';
    const tags = document.body.dataset;
    if (up) tags['levelUp'] = `${String(up.index)}:${String(up.level)}`;
    else delete tags['levelUp'];
    if (offer) tags['offer'] = '';
    else delete tags['offer'];
  }

  /** The card's frame: the tabs' frame's art, bigger. */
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
    set('--level-star', cssColour(this.#data.palette, frame.badge));
    set('--level-ink', cssColour(this.#data.palette, frame.ink));
  }
}
