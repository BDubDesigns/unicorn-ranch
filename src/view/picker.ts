import { railArrows, type ArrowStyle } from './scrollArrows';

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
  /**
   * A drawer's tab, not a thing to put on (`on` is "open"): the colour it's drawn on, and whether
   * the drawer holds something she hasn't looked at (it twinkles).
   */
  tab?: { colour: string; fresh: boolean };
  /** A button for a kind of thing (not one thing) whose drawers hold something she hasn't looked at: it twinkles too. */
  fresh?: boolean;
  /** Which drawer's contents this is, in a row of a drawer's things: when it changes, the row opens. */
  drawer?: string;
}

/**
 * What a mirror offers now: which mirror (each lays its buttons out its own way), `key` says
 * everything the buttons show (when it's the same as last frame's, nothing's rebuilt), and `picks`
 * builds them. With `rails`, each row is one rail that scrolls (with the stable's arrows) when it
 * holds more than fits, and a drawer's row opens when its drawer changes; without, the buttons just
 * flow along the bottom and wrap.
 */
export interface Picks {
  mirror: 'stable' | 'home';
  key: string;
  picks: () => Pick[];
  rails?: boolean;
}

/** What `home.picks` sets: the arrows' size, a drawer's opening and a tab's twinkle. */
export interface PickerLook {
  arrowPx: number;
  openMs: number;
  sparkleS: number;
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
  readonly #arrows: ArrowStyle;
  readonly #look: PickerLook;
  #shown = '';
  /** What stops each rail's arrows when the buttons are rebuilt. */
  #stops: (() => void)[] = [];
  /** Which drawer each row showed last (so a changed one opens). */
  readonly #drawer = new Map<string, string>();

  constructor(root: HTMLElement, arrows: ArrowStyle, look: PickerLook) {
    this.#root = root;
    this.#arrows = arrows;
    this.#look = look;
    root.style.setProperty('--drawer-open', `${String(look.openMs)}ms`);
    root.style.setProperty('--tab-twinkle', `${String(look.sparkleS)}s`);
  }

  /**
   * How see-through her mirror's rows are (1 solid): a CSS variable the dimmed rows read (index.html;
   * the shirts / umbrellas switch stays solid). `phase` is the test hook, <body>'s data-mirror-fade:
   * "out" while they dim, "faded" while they stay dim, "in" while they come back; none when solid.
   */
  fade(level: number, phase: string): void {
    this.#root.style.setProperty('--mirror-fade', String(level));
    if (phase === 'solid') delete document.body.dataset['mirrorFade'];
    else document.body.dataset['mirrorFade'] = phase;
  }

  /** Shows what's on offer at the mirror she's at (or hides the buttons), changing only what changed. */
  show(offer: Picks | null): void {
    const now = offer?.key ?? '';
    if (now === this.#shown) return;
    this.#shown = now;
    // A rail she's swiped along keeps its place when a tap rebuilds the buttons.
    const swiped = new Map<string, number>();
    for (const rail of this.#root.querySelectorAll<HTMLElement>('.rail')) {
      swiped.set(rail.dataset['row'] ?? '', rail.scrollLeft);
    }
    for (const stop of this.#stops) stop();
    this.#stops = [];
    this.#root.hidden = offer === null;
    if (offer) this.#root.dataset['mirror'] = offer.mirror;
    const picks = offer ? offer.picks() : [];
    if (offer?.rails) {
      this.#showRails(picks, swiped);
      return;
    }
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
        shown.push(group);
      }
      row = pick.row;
      group.append(button(pick));
    }
    this.#root.replaceChildren(...shown);
  }

  /**
   * Her mirror's rows: each a shelf (laid out as a block of its own) holding one rail of buttons,
   * with arrows over its ends while it has more to scroll to; a drawer's row opens (a quick pop)
   * when the drawer shown is a different one.
   */
  #showRails(picks: Pick[], swiped: ReadonlyMap<string, number>): void {
    const rows = new Map<string, Pick[]>();
    for (const pick of picks) {
      const row = pick.row ?? '';
      rows.set(row, [...(rows.get(row) ?? []), pick]);
    }
    const shelves: { shelf: HTMLElement; rail: HTMLElement; row: string; moved: boolean }[] = [];
    for (const [row, list] of rows) {
      const shelf = document.createElement('div');
      shelf.className = 'group shelf';
      shelf.dataset['row'] = row;
      const rail = document.createElement('div');
      rail.className = 'rail';
      rail.dataset['row'] = row;
      for (const pick of list) rail.append(button(pick));
      shelf.append(rail);
      // A different drawer than last time opens: its buttons pop in (not on a first look, and not
      // when a tap in the same drawer rebuilds them).
      const drawer = list[0]?.drawer;
      const before = this.#drawer.get(row);
      let moved = false;
      if (drawer !== undefined) {
        this.#drawer.set(row, drawer);
        if (before !== undefined && before !== drawer) {
          rail.classList.add('opening');
          moved = true;
        }
      }
      shelves.push({ shelf, rail, row, moved });
    }
    this.#root.replaceChildren(...shelves.map(({ shelf }) => shelf));
    // Now they're on the page and have a size: give each its arrows (which take their room, so the
    // rail's width is what it'll be), then put it back where she'd swiped it (or at what she's
    // wearing, the first time and in a new drawer).
    for (const { shelf, rail, row, moved } of shelves) {
      this.#stops.push(railArrows(rail, shelf, this.#arrows, this.#look.arrowPx, true));
      const at = moved ? undefined : swiped.get(row);
      if (at === undefined) {
        const on = rail.querySelector<HTMLElement>('[data-on]');
        rail.scrollLeft = on
          ? Math.max(0, on.offsetLeft - rail.clientWidth / 2 + on.offsetWidth / 2)
          : 0;
      } else {
        rail.scrollLeft = at;
      }
    }
  }
}

/** One of its buttons: a picture, glowing while it's what's worn (or, a tab, what's open). */
function button(pick: Pick): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = pick.tab ? 'wear tab' : 'wear';
  el.dataset['wear'] = pick.wear;
  el.toggleAttribute('data-on', pick.on);
  el.setAttribute('aria-label', pick.label);
  el.setAttribute('aria-pressed', String(pick.on));
  if (pick.tab) {
    el.style.setProperty('--tab', pick.tab.colour);
    el.toggleAttribute('data-fresh', pick.tab.fresh);
  }
  if (pick.fresh) el.toggleAttribute('data-fresh', true);
  el.innerHTML = pick.picture;
  el.addEventListener('click', pick.choose);
  return el;
}
