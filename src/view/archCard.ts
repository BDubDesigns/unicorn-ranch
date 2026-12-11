import { nameOf } from '../core/naming';
import type { GameState } from '../core/state';
import { archChoices, isMarried, partnerOf } from '../core/wedding';
import type { GameData } from '../data';
import { cssColour, frameImage } from './frameArt';

/** What the picker's buttons hand back. */
export interface ArchTaps {
  /** A portrait tapped (a name among her unicorns). */
  pick: (look: string) => void;
  /** ✗: not now. */
  close: () => void;
  /** A tap on the card's little arch, or round the portraits: Dad asks again. */
  ask: () => void;
}

/**
 * The wedding arch's picker (queue 24; Brandon, Dec 9): over the game, dimmed, a little flowered
 * arch over big portraits of her grown unicorns (framed as their tabs are; the view draws each
 * into its window, live, resting ones too), names small under them for the grown-ups, and a ✗.
 * She taps two: the first lifts, ringed in its colour (a tap on it again puts it back). If the two
 * are family, only they show, bouncing together inside a little drawn house while the owl
 * explains, and then the second pick clears. Married ones stay in it (Brandon, Dec 11), greyed with
 * a 💍: a tap on one shows just it and its partner, sliding in beside it with a heart between
 * them, while the owl says they're married already; then the picker's as it was. Sizes and colours
 * from the data (`wedding.card`), in the page's px. Test hooks: <body>'s data-wedding-card is the
 * phase while it's up (pick or family) and data-wedding-married who's shown married; each
 * portrait button's data-bride is who it is, data-picked marks the one picked and data-married
 * the married ones.
 */
export class ArchCard {
  readonly #root: HTMLElement;
  readonly #choices: HTMLElement;
  readonly #dim: SVGPathElement;
  readonly #data: GameData;
  readonly #taps: ArchTaps;
  #shown = '';
  #framed = '';
  #windows: { look: string; window: HTMLElement }[] = [];

  constructor(root: HTMLElement, data: GameData, taps: ArchTaps) {
    this.#root = root;
    this.#data = data;
    this.#taps = taps;
    const choices = root.querySelector<HTMLElement>('.choices');
    const close = root.querySelector<HTMLButtonElement>('.close');
    const dim = root.querySelector<SVGPathElement>('.dim path');
    const arch = root.querySelector<HTMLElement>('.arch');
    if (!choices || !close || !dim || !arch) throw new Error('The arch card is missing parts');
    this.#choices = choices;
    this.#dim = dim;
    const { card } = data.wedding;
    const px = (n: number): string => `calc(${String(n)} * var(--u))`;
    const set = (name: string, value: string): void => {
      root.style.setProperty(name, value);
    };
    set('--wed-gap-px', px(card.gapPx));
    set('--wed-label-px', px(card.labelPx));
    set('--wed-close-px', px(card.closePx));
    set('--wed-arch-px', px(card.archPx));
    set('--wed-columns', String(card.columns.upright));
    set('--wed-columns-wide', String(card.columns.sideways));
    set('--wed-ink', cssColour(data.palette, card.ink));
    set('--wed-picked', cssColour(data.palette, card.picked));
    set('--wed-family-s', `${String(card.familyS)}s`);
    set('--wed-married-grey', String(1 - card.marriedShare));
    set('--wed-ring-px', px(card.ringPx));
    dim.setAttribute(
      'fill',
      `color-mix(in srgb, ${cssColour(data.palette, card.dim)} ${String(card.dimShare * 100)}%, transparent)`,
    );
    arch.innerHTML = archPicture(data);
    close.addEventListener('click', () => {
      taps.close();
    });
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

  /** Shows the picker the state says is up (or hides it), changing only what changed. */
  show(state: GameState): void {
    this.#frame(state.frame);
    const w = state.wedding;
    const up = w?.phase === 'pick' || w?.phase === 'family' ? w : null;
    const family = up?.phase === 'family';
    // A married one she tapped, and its partner beside it.
    const tapped = up?.phase === 'pick' ? up.married?.look : undefined;
    const partner = tapped === undefined ? null : partnerOf(state, tapped);
    const married = tapped !== undefined && partner !== null;
    // Family: only the two she picked, in their little house. Married: the one she tapped and its
    // partner.
    const shown = family
      ? up.picked.flatMap((look) => everyoneNamed(state, look))
      : married
        ? [tapped, partner].flatMap((look) => everyoneNamed(state, look))
        : up
          ? archChoices(state)
          : [];
    const now = up
      ? `${up.phase} ${up.picked.join(',')} ${married ? 'married ' : ''}${shown.map((u) => u.look).join(' ')}`
      : '';
    if (now !== this.#shown) {
      const opening = this.#shown === '' && up !== null;
      this.#shown = now;
      this.#root.hidden = up === null;
      this.#root.classList.toggle('family', family);
      this.#root.classList.toggle('married', married);
      this.#windows = [];
      this.#choices.replaceChildren(
        ...shown.map((unicorn) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'choice';
          const name = nameOf(unicorn, this.#data);
          button.setAttribute('aria-label', name || unicorn.look);
          button.dataset['bride'] = unicorn.look;
          const picked = !family && !married && up?.picked.includes(unicorn.look) === true;
          button.toggleAttribute('data-picked', picked);
          button.setAttribute('aria-pressed', String(picked));
          const wed = isMarried(state, unicorn.look);
          button.toggleAttribute('data-married', wed);
          const stage = document.createElement('span');
          stage.className = 'stage';
          const window = document.createElement('span');
          window.className = 'window';
          stage.append(window);
          if (wed) {
            const ring = document.createElement('span');
            ring.className = 'ring';
            ring.textContent = '💍';
            ring.setAttribute('aria-hidden', 'true');
            stage.append(ring);
          }
          const label = document.createElement('span');
          label.className = 'label';
          label.textContent = name;
          button.append(stage, label);
          button.addEventListener('click', () => {
            this.#taps.pick(unicorn.look);
          });
          this.#windows.push({ look: unicorn.look, window });
          return button;
        }),
      );
      if (married) {
        // A heart between the two.
        const heart = document.createElement('span');
        heart.className = 'heart';
        heart.textContent = '❤️';
        heart.setAttribute('aria-hidden', 'true');
        this.#choices.firstElementChild?.after(heart);
      }
      if (family) {
        const house = document.createElement('span');
        house.className = 'house';
        house.innerHTML = housePicture(this.#data);
        this.#choices.prepend(house);
      }
      if (opening) {
        this.#root.classList.remove('play');
        this.#root.getBoundingClientRect();
        this.#root.classList.add('play');
      }
      const tags = document.body.dataset;
      if (up) tags['weddingCard'] = up.phase;
      else delete tags['weddingCard'];
      if (married) tags['weddingMarried'] = tapped;
      else delete tags['weddingMarried'];
    }
    if (up) this.#holes();
  }

  /** The dimming over the game, with a round hole at each portrait's window (as the rest card's). */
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
    const px = this.#data.wedding.card.framePx;
    const scale = px / frame.size;
    const set = (key: string, value: string): void => {
      this.#root.style.setProperty(key, value);
    };
    set('--wed-frame', frameImage(frame, this.#data.palette, px));
    set('--wed-frame-px', `calc(${String(px)} * var(--u))`);
    set('--wed-window-px', `calc(${String(frame.windowPx * scale)} * var(--u))`);
  }
}

/** One of her unicorns by who it is (out or resting), as a list of it or none. */
function everyoneNamed(state: GameState, look: string): GameState['unicorns'] {
  return [...state.unicorns, ...state.barn].filter((u) => u.look === look);
}

/** A little picture of the wedding arch, in the arch's own colours: white posts, flowers over it. */
function archPicture(data: GameData): string {
  const { arch } = data.ranch.spots;
  const colour = (key: string | undefined, fallback: string): string =>
    cssColour(data.palette, key ?? fallback);
  const wood = colour(arch.colours['wood'], 'cloud');
  const leaf = colour(arch.colours['leaf'], 'leaf');
  const flowers = arch.flowers.map((f) => cssColour(data.palette, f));
  const dots = Array.from({ length: 9 }, (_, i) => {
    const a = Math.PI - (i / 8) * Math.PI;
    const x = 50 + Math.cos(a) * 34;
    const y = 44 - Math.sin(a) * 34;
    const fill = flowers[i % flowers.length] ?? wood;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="${fill}" stroke="${leaf}" stroke-width="2"/>`;
  }).join('');
  return `<svg viewBox="0 0 100 92" aria-hidden="true">
    <path d="M16 90 V44 A34 34 0 0 1 84 44 V90" fill="none" stroke="${wood}" stroke-width="7" stroke-linecap="round"/>
    ${dots}
  </svg><span class="hearts">💕</span>`;
}

/**
 * A little drawn house round two who are family (Brandon, Dec 9): a roof, a chimney and the walls'
 * outline, open inside (the portraits are drawn under the page, through the dimming's holes).
 */
function housePicture(data: GameData): string {
  const colours = data.ranch.spots.house.colours;
  const wall = cssColour(data.palette, colours['wall'] ?? 'houseWall');
  const roof = cssColour(data.palette, colours['roof'] ?? 'houseRoof');
  const trim = cssColour(data.palette, colours['trim'] ?? 'trim');
  return `<svg viewBox="0 0 200 130" preserveAspectRatio="none" aria-hidden="true">
    <rect x="14" y="44" width="172" height="82" rx="8" fill="none" stroke="${wall}" stroke-width="9"/>
    <rect x="14" y="44" width="172" height="82" rx="8" fill="none" stroke="${trim}" stroke-width="3"/>
    <path d="M4 50 L100 6 L196 50" fill="none" stroke="${roof}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="146" y="14" width="16" height="22" fill="${roof}"/>
  </svg>`;
}
