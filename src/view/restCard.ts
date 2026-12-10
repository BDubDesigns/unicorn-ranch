import { restChoices, stallOf } from '../core/barn';
import { nameOf } from '../core/naming';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { cssColour, frameImage } from './frameArt';

/** What the card's buttons hand back. */
export interface RestTaps {
  /** One of the unicorns on the card tapped: it goes in for a rest (a name in the herd). */
  choose: (look: string) => void;
  /** ✗: not now (only when she sent one outside from the barn). */
  close: () => void;
  /** A tap on the card's little barn, or round the portraits: Dad asks again. */
  ask: () => void;
}

/**
 * The "who goes to rest?" card (queue 10; Brandon, Dec 9 and 10): over the game, dimmed, a little
 * barn with 💤 over two big portraits of the grown unicorns out on the ranch, framed as their tabs
 * are (the view draws each into its window, live), each name small under it for the grown-ups.
 * She taps one and it goes in for a rest. The same card for a new friend's arrival (no way to wave
 * it off: nobody leaves without her choosing) and for sending one outside from the barn (with a
 * ✗ to change her mind). Dad asks as it comes up, and again at a tap on its barn or round it (see
 * main.ts: till he's asked, her first tap asks instead of choosing). Sizes and colours from the
 * data (`rest.card`), in the page's px. Test hooks: <body>'s data-resting is who's coming out
 * while it's up, and each portrait button's data-rest is who it is.
 */
export class RestCard {
  readonly #root: HTMLElement;
  readonly #choices: HTMLElement;
  readonly #close: HTMLButtonElement;
  readonly #dim: SVGPathElement;
  readonly #data: GameData;
  readonly #taps: RestTaps;
  #shown = '';
  #framed = '';
  /** Each portrait's window, in the order on the card, with who it is. */
  #windows: { look: string; window: HTMLElement }[] = [];

  constructor(root: HTMLElement, data: GameData, taps: RestTaps) {
    this.#root = root;
    this.#data = data;
    this.#taps = taps;
    const choices = root.querySelector<HTMLElement>('.choices');
    const close = root.querySelector<HTMLButtonElement>('.close');
    const dim = root.querySelector<SVGPathElement>('.dim path');
    const barn = root.querySelector<HTMLElement>('.barn');
    if (!choices || !close || !dim || !barn) throw new Error('The rest card is missing parts');
    this.#choices = choices;
    this.#close = close;
    this.#dim = dim;
    const { card } = data.rest;
    const px = (n: number): string => `calc(${String(n)} * var(--u))`;
    const set = (name: string, value: string): void => {
      root.style.setProperty(name, value);
    };
    set('--rest-gap-px', px(card.gapPx));
    set('--rest-label-px', px(card.labelPx));
    set('--rest-close-px', px(card.closePx));
    set('--rest-barn-px', px(card.barnPx));
    set('--rest-ink', cssColour(data.palette, card.ink));
    dim.setAttribute(
      'fill',
      `color-mix(in srgb, ${cssColour(data.palette, card.dim)} ${String(card.dimShare * 100)}%, transparent)`,
    );
    barn.innerHTML = barnPicture(data);
    close.addEventListener('click', () => {
      taps.close();
    });
    // A tap anywhere on the card but a portrait or the ✗ (its barn, the dimmed game round it)
    // asks again.
    root.addEventListener('click', (event) => {
      const target = event.target as Element | null;
      if (target?.closest('.choice, .close')) return;
      taps.ask();
    });
  }

  /** The windows the view draws each portrait into (who, and where), while the card's up. */
  get windows(): readonly { look: string; window: HTMLElement }[] {
    return this.#windows;
  }

  /** Shows the card the state says is up (or hides it), changing only what changed. */
  show(state: GameState): void {
    this.#frame(state.frame);
    const card = state.resting;
    const choices = restChoices(state);
    const now = card ? `${card.coming} ${choices.map((u) => u.look).join(' ')}` : '';
    if (now !== this.#shown) {
      const opening = this.#shown === '' && card !== null;
      this.#shown = now;
      this.#root.hidden = card === null;
      this.#windows = [];
      this.#choices.replaceChildren(
        ...choices.map((unicorn) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'choice';
          const name = nameOf(unicorn, this.#data);
          button.setAttribute('aria-label', name || unicorn.look);
          button.dataset['rest'] = unicorn.look;
          const stage = document.createElement('span');
          stage.className = 'stage';
          const window = document.createElement('span');
          window.className = 'window';
          stage.append(window);
          const label = document.createElement('span');
          label.className = 'label';
          label.textContent = name;
          button.append(stage, label);
          button.addEventListener('click', () => {
            this.#taps.choose(unicorn.look);
          });
          this.#windows.push({ look: unicorn.look, window });
          return button;
        }),
      );
      // Only sending one outside from the barn can be called off.
      this.#close.hidden = !card || stallOf(state, card.coming) < 0;
      if (opening) {
        this.#root.classList.remove('play');
        this.#root.getBoundingClientRect();
        this.#root.classList.add('play');
      }
      const tags = document.body.dataset;
      if (card) tags['resting'] = card.coming;
      else delete tags['resting'];
    }
    if (card) this.#holes();
  }

  /**
   * The dimming over the game, with a round hole at each portrait's window (where the view draws
   * it, under the page): a box-shadow round each, as the naming card's, would cover the other.
   */
  #holes(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    let path = `M0 0H${String(w)}V${String(h)}H0Z`;
    for (const { window: hole } of this.#windows) {
      const rect = hole.getBoundingClientRect();
      const r = rect.width / 2;
      const x = rect.left + r;
      const y = rect.top + rect.height / 2;
      path += `M${String(x - r)} ${String(y)}a${String(r)} ${String(r)} 0 1 0 ${String(2 * r)} 0a${String(r)} ${String(r)} 0 1 0 ${String(-2 * r)} 0Z`;
    }
    this.#dim.setAttribute('d', path);
  }

  /** The portraits' frame: the tabs' frame's art, bigger. */
  #frame(name: string): void {
    if (name === this.#framed) return;
    const frame = this.#data.frames[name];
    if (!frame) return;
    this.#framed = name;
    const px = this.#data.rest.card.framePx;
    const scale = px / frame.size;
    const set = (key: string, value: string): void => {
      this.#root.style.setProperty(key, value);
    };
    set('--rest-frame', frameImage(frame, this.#data.palette, px));
    set('--rest-frame-px', `calc(${String(px)} * var(--u))`);
    set('--rest-window-px', `calc(${String(frame.windowPx * scale)} * var(--u))`);
  }
}

/**
 * A little picture of her barn (its colours from the ranch's barn): soft red with white trim, a
 * darker roof, the doors with their X brace, and 💤 beside it: "a rest in the barn".
 */
function barnPicture(data: GameData): string {
  const colours = data.ranch.spots.stable.colours;
  const colour = (key: string | undefined, fallback: string): string =>
    cssColour(data.palette, key ?? fallback);
  const wall = colour(colours['wall'], 'stableWall');
  const roof = colour(colours['roof'], 'stableRoof');
  const door = colour(colours['door'], 'barnDoor');
  const trim = colour(colours['trim'], 'trim');
  return `<svg viewBox="0 0 100 80" aria-hidden="true">
    <path d="M10 38 L50 10 L90 38 V76 H10 Z" fill="${wall}" stroke="${trim}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M4 40 L50 6 L96 40" fill="none" stroke="${roof}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="34" y="46" width="32" height="30" fill="${door}" stroke="${trim}" stroke-width="3"/>
    <path d="M34 46 L66 76 M66 46 L34 76 M50 46 V76" stroke="${trim}" stroke-width="2.5"/>
  </svg><span class="zzz">💤</span>`;
}
