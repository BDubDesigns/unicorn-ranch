import { sitterLine, sitterName, sittersOf } from '../core/photos';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { cssColour } from './frameArt';

/** What the big photo's taps hand back. */
export interface PhotoTaps {
  /** A tap on one of the names under it: say it (a line id). */
  say: (line: string) => void;
  /** A tap anywhere else: it goes back on the wall. */
  close: () => void;
}

/**
 * A family photo opened big (Brandon, Dec 11: a tap on one on her wall): over her room, dimmed, the
 * photo in its frame (the view draws its picture into the window), and the three names under it
 * (beside it on a phone on its side). Each name is a button that says it; a tap anywhere else puts
 * the photo back on the wall. Sizes and colours from the data (`photos.card`), in the page's px.
 * Test hooks: <body>'s data-photo is which photo's open (its place on the wall); each name's
 * data-name-line is the line that says it.
 */
export class PhotoCard {
  readonly #root: HTMLElement;
  readonly #window: HTMLElement;
  readonly #names: HTMLElement;
  readonly #dim: SVGPathElement;
  readonly #data: GameData;
  #shown: number | null = null;

  constructor(root: HTMLElement, data: GameData, taps: PhotoTaps) {
    this.#root = root;
    this.#data = data;
    const window = root.querySelector<HTMLElement>('.window');
    const names = root.querySelector<HTMLElement>('.names');
    const dim = root.querySelector<SVGPathElement>('.dim path');
    if (!window || !names || !dim) throw new Error('The photo card is missing parts');
    this.#window = window;
    this.#names = names;
    this.#dim = dim;
    const { card, picture } = data.photos;
    const set = (name: string, value: string): void => {
      root.style.setProperty(name, value);
    };
    const px = (n: number): string => `calc(${String(n)} * var(--u))`;
    set('--photo-px', px(card.px));
    set('--photo-wide-px', px(card.sidewaysPx));
    set('--photo-aspect', String(picture.aspect));
    set('--photo-frame-px', px(card.framePx));
    set('--photo-frame', cssColour(data.palette, card.frame));
    set('--photo-mat', cssColour(data.palette, card.mat));
    set('--photo-name-px', px(card.namePx));
    set('--photo-ink', cssColour(data.palette, card.ink));
    dim.setAttribute(
      'fill',
      `color-mix(in srgb, ${cssColour(data.palette, card.dim)} ${String(card.dimShare * 100)}%, transparent)`,
    );
    root.addEventListener('click', (event) => {
      const name = (event.target as Element | null)?.closest<HTMLElement>('.name');
      const line = name?.dataset['nameLine'];
      if (line) taps.say(line);
      else if (!name) taps.close();
    });
  }

  /** The window the photo's picture is drawn into. */
  get window(): HTMLElement {
    return this.#window;
  }

  /** Shows the photo the state has open (or hides it), changing only what changed. */
  show(state: GameState): void {
    const open = state.home?.photo ?? null;
    const photo = open === null ? undefined : state.photos[open];
    const shown = photo ? open : null;
    if (shown !== this.#shown) {
      this.#shown = shown;
      this.#root.hidden = shown === null;
      if (photo) {
        this.#names.replaceChildren(
          ...sittersOf(photo).map((sitter) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'name';
            button.textContent = sitterName(sitter, this.#data);
            const line = sitterLine(sitter, this.#data);
            if (line !== null) button.dataset['nameLine'] = line;
            return button;
          }),
        );
        this.#root.classList.remove('play');
        this.#root.getBoundingClientRect();
        this.#root.classList.add('play');
      }
      const tags = document.body.dataset;
      if (shown === null) delete tags['photo'];
      else tags['photo'] = String(shown);
    }
    if (shown !== null) this.#hole();
  }

  /** The lines that say the names under the photo open now, in order (none it has no line for). */
  lines(state: GameState): string[] {
    const open = state.home?.photo ?? null;
    const photo = open === null ? undefined : state.photos[open];
    if (!photo) return [];
    return sittersOf(photo).flatMap((sitter) => sitterLine(sitter, this.#data) ?? []);
  }

  /** The dimming over the room, with a hole for the photo's window. */
  #hole(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const r = this.#window.getBoundingClientRect();
    this.#dim.setAttribute(
      'd',
      `M0 0H${String(w)}V${String(h)}H0Z M${String(r.left)} ${String(r.top)}H${String(r.right)}V${String(r.bottom)}H${String(r.left)}Z`,
    );
  }
}

/**
 * The family photo being taken at the end of a wedding (Brandon, Dec 11): a white flash over the
 * screen as the camera clicks, the photo on the screen in a white print's border (the view draws
 * its picture into the window), and then it slides off toward her house, shrinking, so she sees
 * where it went. Driven by the wedding's own clock (`wedding.snap`), so it keeps pace with the
 * rules (and with ?quick). Test hook: <body>'s data-snap is the step it's at (flash, show, slide).
 */
export class SnapCard {
  readonly #root: HTMLElement;
  readonly #flash: HTMLElement;
  readonly #print: HTMLElement;
  readonly #window: HTMLElement;
  readonly #data: GameData;
  #step = '';

  constructor(root: HTMLElement, data: GameData) {
    this.#root = root;
    this.#data = data;
    const flash = root.querySelector<HTMLElement>('.flash');
    const print = root.querySelector<HTMLElement>('.print');
    const window = root.querySelector<HTMLElement>('.window');
    if (!flash || !print || !window) throw new Error('The snap card is missing parts');
    this.#flash = flash;
    this.#print = print;
    this.#window = window;
    const { snap } = data.wedding;
    const px = (n: number): string => `calc(${String(n)} * var(--u))`;
    root.style.setProperty('--snap-px', px(snap.cardPx));
    root.style.setProperty('--snap-wide-px', px(snap.sidewaysCardPx));
    root.style.setProperty('--snap-aspect', String(data.photos.picture.aspect));
    flash.style.background = cssColour(data.palette, snap.flash);
  }

  /** The window the photo's picture is drawn into. */
  get window(): HTMLElement {
    return this.#window;
  }

  /**
   * Shows the snap where the wedding's got to (or hides it); `house`: where her house is on the
   * screen (the photo slides off toward it), or null.
   */
  show(state: GameState, house: [number, number] | null): void {
    const w = state.wedding;
    const { lineUpS, flashS, showS, slideS, shrink } = this.#data.wedding.snap;
    const s = w?.phase === 'snap' && state.photos.length > 0 ? w.s - lineUpS : -1;
    const step = s < 0 ? '' : s < flashS ? 'flash' : s < showS ? 'show' : 'slide';
    this.#root.hidden = step === '';
    if (step !== this.#step) {
      this.#step = step;
      if (step === 'flash') {
        this.#print.classList.remove('play');
        this.#print.getBoundingClientRect();
        this.#print.classList.add('play');
      }
      const tags = document.body.dataset;
      if (step === '') delete tags['snap'];
      else tags['snap'] = step;
    }
    if (step === '') return;
    this.#flash.style.opacity = String(Math.max(0, 1 - s / flashS));
    // Sliding off: toward her house (kept on the screen), shrinking, fading at the very end.
    const t = Math.min(1, Math.max(0, (s - showS) / slideS));
    const eased = t * t * (3 - 2 * t);
    const middle: [number, number] = [window.innerWidth / 2, window.innerHeight / 2];
    const to: [number, number] = house
      ? [
          Math.min(window.innerWidth, Math.max(0, house[0])),
          Math.min(window.innerHeight, Math.max(0, house[1])),
        ]
      : [window.innerWidth, middle[1]];
    const [dx, dy] = [(to[0] - middle[0]) * eased, (to[1] - middle[1]) * eased];
    const scale = 1 + (shrink - 1) * eased;
    this.#print.style.translate = `${String(dx)}px ${String(dy)}px`;
    this.#print.style.scale = String(scale);
    this.#print.style.opacity = String(t < 0.85 ? 1 : Math.max(0, (1 - t) / 0.15));
  }
}
