/**
 * One thing to put on at a mirror: its test hook (data-wear: "horn:gold", "sparkles", "hair:loose",
 * "shirt:sunny"), whether it's worn now (it glows), a label for screen readers, its picture (an
 * SVG or an image, no words), and what a tap does.
 */
export interface Pick {
  /** Which row it goes in (her hair styles, her shirts), if they're in rows of their own. */
  row?: string;
  wear: string;
  on: boolean;
  label: string;
  picture: string;
  choose: () => void;
}

/**
 * What a mirror offers now: which mirror (each lays its buttons out its own way), `key` says
 * everything the buttons show (when it's the same as last frame's, nothing's rebuilt), and `picks`
 * builds them.
 */
export interface Picks {
  mirror: 'stable' | 'home';
  key: string;
  picks: () => Pick[];
  /** A row of more buttons than this is one strip to swipe along (none: always laid out in full). */
  stripAbove?: number;
}

/**
 * A mirror's buttons, along the bottom while she's up at a mirror: one picker for every mirror (the
 * stable's, where her unicorn puts on its horns and sparkles; hers at home, where she puts on her
 * hair and shirts). A big round button for each thing on offer, a picture on each; what's worn now
 * glows; a tap puts it on. Each kind of thing starts a row of its own. Test hooks: each button's
 * data-wear, and data-on while it's worn.
 */
export class MirrorPicker {
  readonly #root: HTMLElement;
  #shown = '';

  constructor(root: HTMLElement) {
    this.#root = root;
  }

  /** Shows what's on offer at the mirror she's at (or hides the buttons), changing only what changed. */
  show(offer: Picks | null): void {
    const now = offer?.key ?? '';
    if (now === this.#shown) return;
    this.#shown = now;
    // A strip she's swiped along keeps its place when a tap rebuilds the buttons.
    const swiped = new Map<string, number>();
    for (const strip of this.#root.querySelectorAll<HTMLElement>('.group.strip')) {
      swiped.set(strip.dataset['row'] ?? '', Math.max(strip.scrollLeft, strip.scrollTop));
    }
    this.#root.hidden = offer === null;
    if (offer) this.#root.dataset['mirror'] = offer.mirror;
    const picks = offer ? offer.picks() : [];
    const counts = new Map<string | undefined, number>();
    for (const pick of picks) counts.set(pick.row, (counts.get(pick.row) ?? 0) + 1);
    // Each row's buttons in a group of their own: upright the groups aren't boxes at all (their
    // buttons flow along the bottom, a row each: `row-end`); sideways each is a block of its own.
    const shown: HTMLElement[] = [];
    let group: HTMLElement | undefined;
    let row: string | undefined;
    for (const pick of picks) {
      if (group && pick.row !== row) {
        const end = document.createElement('span');
        end.className = 'row-end';
        shown.push(end);
        group = undefined;
      }
      if (!group) {
        group = document.createElement('div');
        group.className = 'group';
        group.dataset['row'] = pick.row ?? '';
        if ((counts.get(pick.row) ?? 0) > (offer?.stripAbove ?? Infinity)) {
          group.classList.add('strip');
        }
        shown.push(group);
      }
      row = pick.row;
      group.append(button(pick));
    }
    this.#root.replaceChildren(...shown);
    for (const strip of this.#root.querySelectorAll<HTMLElement>('.group.strip')) {
      const at = swiped.get(strip.dataset['row'] ?? '') ?? 0;
      strip.scrollLeft = at;
      strip.scrollTop = at;
    }
  }
}

/** One of its buttons: a picture, glowing while it's what's worn. */
function button(pick: Pick): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'wear';
  el.dataset['wear'] = pick.wear;
  el.toggleAttribute('data-on', pick.on);
  el.setAttribute('aria-label', pick.label);
  el.setAttribute('aria-pressed', String(pick.on));
  el.innerHTML = pick.picture;
  el.addEventListener('click', pick.choose);
  return el;
}
