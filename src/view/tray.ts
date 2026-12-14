import type { GameState } from '../core/state';
import { treatNames } from '../core/treats';
import type { GameData } from '../data';
import { shovelIcon } from './shovel';
import { strawberryIcon } from './strawberryPicture';

/** What the tool tray hands back: what she takes into her hand, and a finger carrying an apple. */
export interface TrayInput {
  /** Her bare hand (to pet). */
  hand: () => void;
  /** The brush (to brush it). */
  brush: () => void;
  /** At a seed plot, the shovel (to dig). */
  shovel: () => void;
  /** An apple of this colour (a name in the apples), lifted from her basket. */
  apple: (apple: string) => void;
  /** At a seed plot, a seed of this colour (a name in the apples), lifted from her basket. */
  seed: (seed: string) => void;
  /**
   * A finger dragged an apple out of the row: it's on her finger from here (see RanchView.grab),
   * till `release`.
   */
  grab: (clientX: number, clientY: number) => void;
  drag: (clientX: number, clientY: number) => void;
  /** It lets go: `feed` unless the press was cancelled (then it only goes back in her basket). */
  release: (feed: boolean) => void;
}

/**
 * A tool on the tray: its button, and which it is (her hand, the brush, or the basket, whose
 * apples come in kinds; carrots later).
 */
interface Slot {
  button: HTMLButtonElement;
  kind: 'hand' | 'brush' | 'shovel' | 'basket';
}

/** A press on an apple in the row: where it started, and whether it's been dragged out yet. */
interface Press {
  pointer: number;
  apple: string;
  /** Whether it's a seed (at a seed plot), not an apple. */
  seed: boolean;
  x: number;
  y: number;
  out: boolean;
}

/**
 * The care view's tool tray, along the bottom (the ✓ stays bottom right): big round buttons. Her
 * hand and the brush are always there; the apple basket once she has apples, hidden again when
 * they're all gone. A tap on the brush takes it in her hand, and a tap on her hand puts it down. A
 * tap on the basket slides her hand and the brush away (putting the brush down) and opens a row of
 * the apple colours she has, with their counts, centred along the bottom; a tap on it again closes
 * the row and brings her hand back. A tap on an apple lifts it with a bounce (drag me!) and never
 * feeds; dragged up out of the row, it's on her finger, to carry to the unicorn's mouth. The tool
 * in use grows and glows. More tools are more slots beside her hand, sliding away with it; kinds
 * of a thing (carrots) a row like the basket's.
 *
 * Plain DOM over the canvas, drawn from the data's palette: it shows the state and hands taps back,
 * never changing the state itself. Test hooks: each apple in the row has data-count, the tray
 * data-row while the row's open, and the apple lifted has data-lifted.
 *
 * At a seed plot to dig, her hand and the shovel (Brandon, Dec 9: "she selects the shovel and then
 * swipes down in the dirt to dig"): a tap on the shovel takes it in her hand, as the brush. With
 * its hole dug, the basket holds her seeds instead: no hand or shovel, its row open with the seeds
 * she has (each data-seed), to drag one into the hole.
 */
export class Tray {
  readonly #root: HTMLElement;
  readonly #row: HTMLElement;
  readonly #slots: Slot[];
  readonly #basketButton: HTMLButtonElement;
  readonly #handButton: HTMLButtonElement;
  readonly #brushButton: HTMLButtonElement;
  readonly #shovelButton: HTMLButtonElement;
  /**
   * Whether it's the fence's tray (feeding a wild unicorn, which isn't for petting or brushing):
   * no hand or brush, only the basket, its row open.
   */
  #wild = false;
  readonly #basketCount: HTMLElement;
  readonly #chips = new Map<string, { button: HTMLButtonElement; count: HTMLElement }>();
  readonly #seedChips = new Map<string, { button: HTMLButtonElement; count: HTMLElement }>();
  /** Whether it's a seed plot's tray (her seeds in the basket's row). */
  #sowing = false;
  /** The seed lifted from the row, if any. */
  #liftedSeed: string | null = null;
  readonly #data: GameData;
  #shown = '';
  #open = false;
  /** The finger pressed on an apple in the row, till it lifts. */
  #press: Press | null = null;

  constructor(host: HTMLElement, data: GameData, input: TrayInput) {
    this.#data = data;
    const { tray } = data.scene;
    const css = (key: string): string => hex(data.palette[key] ?? 0);
    const root = document.createElement('div');
    root.id = 'tray';
    root.hidden = true;
    const vars: Record<string, string> = {
      '--tray-button': `calc(${String(tray.button)} * var(--u))`,
      '--tray-gap': `calc(${String(tray.gap)} * var(--u))`,
      '--tray-edge': `calc(${String(tray.edge)} * var(--u))`,
      '--tray-clear': `calc(${String(tray.clear)} * var(--u))`,
      '--tray-held': String(tray.held),
      '--tray-chip': `calc(${String(tray.row.chip)} * var(--u))`,
      '--tray-least': `calc(${String(tray.row.least)} * var(--u))`,
      '--tray-row-gap': `calc(${String(tray.row.gap)} * var(--u))`,
      '--tray-slide': `${String(tray.row.slideS)}s`,
      '--tray-lift': `calc(${String(tray.row.liftPx)} * var(--u))`,
      '--tray-bounce': `${String(tray.row.bounceS)}s`,
      '--tray-face': css(tray.colours.face),
      '--tray-ring': css(tray.colours.ring),
      '--tray-glow': css(tray.colours.glow),
      '--tray-count': css(tray.colours.count),
    };
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);

    // Her hand: a mitten in her skin with the rainbow cuff, as it looks in the view.
    const hand = button('tool hand', 'Hand');
    hand.innerHTML = mitten(css('skin'), data.hero.doll.rainbow.arcs.map(css));
    hand.addEventListener('click', () => {
      input.hand();
    });

    // The brush: a paddle brush in its colours, as its thought bubble draws it.
    const { brush: looks } = data.scene;
    const brush = button('tool brush', 'Brush');
    brush.innerHTML = brushIcon(css(looks.back), css(looks.bristles));
    brush.addEventListener('click', () => {
      input.brush();
    });

    // The shovel, at a seed plot: a pink spade, as it looks in her hand.
    const shovel = button('tool shovel', 'Shovel');
    const { shovel: spade } = data.scene.plot;
    shovel.innerHTML = shovelIcon(css(spade.colours.blade), css(spade.colours.handle));
    shovel.addEventListener('click', () => {
      input.shovel();
    });

    // The basket: a tap opens its row of apples (her hand slides away), and again closes it.
    this.#basketButton = button('tool basket', 'Apples');
    this.#basketButton.innerHTML = basket(css(tray.colours.basket), css(tray.colours.weave));
    this.#basketCount = document.createElement('span');
    this.#basketCount.className = 'count';
    this.#basketButton.append(this.#basketCount);
    this.#basketButton.addEventListener('click', () => {
      // At the fence the row stays open: there's no hand to go back to.
      if (this.#open && this.#wild) return;
      if (this.#open) {
        this.#close();
        input.hand();
      } else {
        // The brush goes down as her hand slides away: what's in her hand now is from the basket.
        input.hand();
        this.#show(true);
      }
    });

    this.#row = document.createElement('div');
    this.#row.className = 'row';
    const { stem, leaf } = data.scene.treat;
    // Every treat: the apples by colour, then the crops (a carrot, a strawberry), each its own
    // picture.
    const pictures = [
      ...Object.entries(data.apples).map(([name, look]) => ({
        name,
        label: `${name} apple`,
        picture: appleIcon(css(look.colour), css(stem), css(leaf)),
      })),
      ...Object.entries(data.crops).map(([name, crop]) => ({
        name,
        label: name,
        picture:
          crop.model === 'strawberry'
            ? strawberryIcon(crop, css)
            : carrotIcon(css(crop.colours.fruit), css(crop.colours.leaf), css(crop.colours.light)),
      })),
    ];
    for (const { name, label, picture } of pictures) {
      const chip = button('chip', label);
      chip.dataset['apple'] = name;
      chip.innerHTML = picture;
      const count = document.createElement('span');
      count.className = 'count';
      chip.append(count);
      this.#chips.set(name, { button: chip, count });
      this.#row.append(chip);
      // A press on an apple lifts it into her hand (with a bounce: drag me!); dragged far enough,
      // it comes out of the row on her finger.
      chip.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        input.apple(name);
        bounce(chip);
        this.#press = {
          pointer: event.pointerId,
          apple: name,
          seed: false,
          x: event.clientX,
          y: event.clientY,
          out: false,
        };
      });
    }
    // Her seeds, for a seed plot: a pip in its apple's colour, picked up and dragged as an apple is.
    for (const name of data.planting.seeds) {
      const look = data.apples[name];
      const chip = button('chip seed', `${name} seed`);
      chip.dataset['seed'] = name;
      chip.innerHTML = seedIcon(css(look?.colour ?? 'soil'));
      const count = document.createElement('span');
      count.className = 'count';
      chip.append(count);
      chip.hidden = true;
      this.#seedChips.set(name, { button: chip, count });
      this.#row.append(chip);
      chip.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        input.seed(name);
        this.#liftedSeed = name;
        this.#shown = '';
        bounce(chip);
        this.#press = {
          pointer: event.pointerId,
          apple: name,
          seed: true,
          x: event.clientX,
          y: event.clientY,
          out: false,
        };
      });
    }
    // Followed wherever the finger goes (over the canvas, or back over the tray) till it lifts.
    window.addEventListener('pointermove', (event) => {
      const press = this.#press;
      if (event.pointerId !== press?.pointer) return;
      if (!press.out) {
        const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
        if (moved <= tray.dragPx) return;
        press.out = true;
        (press.seed ? this.#seedChips : this.#chips).get(press.apple)?.button.classList.add('out');
        input.grab(event.clientX, event.clientY);
      }
      input.drag(event.clientX, event.clientY);
    });
    const lift = (event: PointerEvent, feed: boolean): void => {
      const press = this.#press;
      if (event.pointerId !== press?.pointer) return;
      this.#press = null;
      (press.seed ? this.#seedChips : this.#chips).get(press.apple)?.button.classList.remove('out');
      if (press.seed) {
        this.#liftedSeed = null;
        this.#shown = '';
      }
      // A tap only lifts it: only an apple she carried out can be fed.
      if (press.out) input.release(feed);
    };
    window.addEventListener('pointerup', (event) => {
      lift(event, true);
    });
    window.addEventListener('pointercancel', (event) => {
      lift(event, false);
    });

    root.append(hand, brush, shovel, this.#basketButton, this.#row);
    this.#handButton = hand;
    this.#brushButton = brush;
    this.#shovelButton = shovel;
    host.append(root);
    this.#root = root;
    this.#slots = [
      { button: hand, kind: 'hand' },
      { button: brush, kind: 'brush' },
      { button: shovel, kind: 'shovel' },
      { button: this.#basketButton, kind: 'basket' },
    ];
  }

  /**
   * Shows the tray as the state says: there in the care view, the basket while she has apples (the
   * colours she has in its row, with their counts), the tool in use grown and glowing, and the
   * apple in her hand lifted. At the fence (a wild unicorn isn't for petting: Brandon's Dec 8
   * playtest; nor for brushing) there's no hand or brush, only the basket, its row open from the
   * start.
   */
  show(state: GameState): void {
    const plot = state.planting && state.plot !== null ? state.plots[state.plot] : undefined;
    const sowing = plot?.stage === 'dug';
    const digging = plot?.stage === 'bare' || plot?.stage === 'digging';
    const caring = state.caring !== null || state.befriending || sowing || digging;
    // Digging, there's no basket (her seed comes out once the hole's dug).
    const counts = sowing
      ? this.#data.planting.seeds.map((name) => state.seeds[name] ?? 0)
      : digging
        ? []
        : treatNames(this.#data).map((name) => state.basket[name] ?? 0);
    const held = sowing
      ? (this.#liftedSeed ?? 'seed')
      : state.held.kind === 'treat'
        ? state.held.treat
        : state.held.kind;
    const now = [caring, state.befriending, sowing, digging, held, this.#open, ...counts].join(' ');
    if (now === this.#shown) return;
    this.#shown = now;
    this.#root.hidden = !caring;
    // At the fence and at a seed plot, only the basket, its row open.
    this.#wild = state.befriending || sowing;
    this.#sowing = sowing;
    this.#handButton.hidden = this.#wild;
    this.#brushButton.hidden = this.#wild || digging;
    this.#shovelButton.hidden = !digging;
    for (const [name, chip] of this.#seedChips) {
      const count = state.seeds[name] ?? 0;
      chip.button.hidden = !sowing || count === 0;
      chip.count.textContent = String(count);
      chip.button.classList.toggle('lifted', sowing && name === this.#liftedSeed);
    }
    const total = counts.reduce((sum, n) => sum + n, 0);
    this.#basketButton.hidden = total === 0;
    if (!caring || total === 0) this.#close();
    else if (this.#wild && !this.#open) {
      this.#show(true);
      this.#shown = now;
    }
    this.#basketCount.textContent = String(total);
    for (const [name, chip] of this.#chips) {
      const count = state.basket[name] ?? 0;
      chip.button.hidden = this.#sowing || count === 0;
      chip.count.textContent = String(count);
      chip.button.dataset['count'] = String(count);
      const lifted = name === held;
      chip.button.classList.toggle('lifted', lifted);
      if (lifted) chip.button.dataset['lifted'] = '';
      else delete chip.button.dataset['lifted'];
    }
    // The tool in use: her hand or the brush, or (the row open) the basket.
    for (const slot of this.#slots) {
      const on = slot.kind === 'basket' ? this.#open : !this.#open && held === slot.kind;
      slot.button.classList.toggle('held', on);
      slot.button.setAttribute('aria-pressed', String(on));
    }
  }

  /**
   * The guides' green cue on a tool (queue 39: "Tap the brush"; queue 40: the shovel, and her
   * seeds at a dug hole), pulsing at `strength`, or none.
   */
  cue(kind: 'brush' | 'shovel' | 'seed' | null, strength: number): void {
    const buttons = [
      ...this.#slots.map((slot) => ({ button: slot.button, on: slot.kind === kind })),
      ...[...this.#seedChips.values()].map((chip) => ({
        button: chip.button,
        on: kind === 'seed',
      })),
    ];
    for (const { button, on } of buttons) {
      if (button.classList.contains('cued') !== on) button.classList.toggle('cued', on);
      if (on) button.style.setProperty('--cue-strength', String(strength));
    }
  }

  #show(open: boolean): void {
    this.#open = open;
    this.#root.classList.toggle('open', open);
    if (open) this.#root.dataset['row'] = '';
    else delete this.#root.dataset['row'];
    this.#shown = '';
  }

  #close(): void {
    if (this.#open) this.#show(false);
  }
}

function button(className: string, label: string): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = className;
  el.setAttribute('aria-label', label);
  return el;
}

/** Bounces an apple in the row (again from the start, if it was bouncing already). */
function bounce(chip: HTMLElement): void {
  chip.classList.remove('bounce');
  // Asking for its size lays it out without the animation, so adding it back starts it over.
  chip.getBoundingClientRect();
  chip.classList.add('bounce');
}

/** A palette colour (0xRRGGBB) as CSS. */
function hex(colour: number): string {
  return `#${colour.toString(16).padStart(6, '0')}`;
}

/** Her mitten, fingers up, its thumb out to the side, in a cuff of rainbow rings. */
function mitten(skin: string, rainbow: string[]): string {
  const ring = 13 / Math.max(1, rainbow.length);
  const cuff = rainbow
    .map(
      (colour, i) =>
        `<rect x="19" y="${(41 + i * ring).toFixed(1)}" width="26" height="${(ring + 0.4).toFixed(1)}" rx="2" fill="${colour}"/>`,
    )
    .join('');
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="16" cy="33" rx="6" ry="8.5" transform="rotate(-30 16 33)" fill="${skin}"/><ellipse cx="32" cy="26" rx="14" ry="17" fill="${skin}"/>${cuff}</svg>`;
}

/**
 * A round paddle hairbrush on its handle, tipped up to the right, its pad dotted with bristles (as
 * its thought bubble draws it): the tray's brush, and the picture on its card's brushed bar.
 */
export function brushIcon(back: string, bristles: string): string {
  const dots = [
    [-5.5, -18],
    [0, -18],
    [5.5, -18],
    [-8, -12.5],
    [-2.7, -12.5],
    [2.7, -12.5],
    [8, -12.5],
    [-8, -7],
    [-2.7, -7],
    [2.7, -7],
    [8, -7],
    [-5.5, -1.5],
    [0, -1.5],
    [5.5, -1.5],
  ]
    .map(([x, y]) => `<circle cx="${String(x)}" cy="${String(y)}" r="1.9" fill="${bristles}"/>`)
    .join('');
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><g transform="translate(32 32) rotate(45)"><rect x="-5" y="4" width="10" height="26" rx="5" fill="${back}" stroke="#0002" stroke-width="2"/><ellipse cx="0" cy="-10" rx="17" ry="20" fill="${back}" stroke="#0002" stroke-width="2"/><ellipse cx="0" cy="-10" rx="12" ry="15" fill="#fff" opacity="0.45"/>${dots}</g></svg>`;
}

/** A round apple with a stem, a leaf and a shine. */
function appleIcon(colour: string, stem: string, leaf: string): string {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="30" y="8" width="4" height="12" rx="2" fill="${stem}" transform="rotate(12 32 14)"/><ellipse cx="42" cy="13" rx="9" ry="4.5" transform="rotate(-25 42 13)" fill="${leaf}"/><circle cx="24" cy="38" r="18" fill="${colour}"/><circle cx="40" cy="38" r="18" fill="${colour}"/><ellipse cx="22" cy="30" rx="5" ry="7" transform="rotate(25 22 30)" fill="#fff" opacity="0.45"/></svg>`;
}

/** A carrot, its point down and to the left, with three leaves out of its top (queue 34). */
function carrotIcon(root: string, leaf: string, light: string): string {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="36" cy="13" rx="4.5" ry="11" transform="rotate(-28 40 22)" fill="${leaf}"/><ellipse cx="40" cy="11" rx="4.5" ry="11" fill="${light}"/><ellipse cx="44" cy="13" rx="4.5" ry="11" transform="rotate(28 40 22)" fill="${leaf}"/><path d="M30 22 Q40 16 48 26 Q34 46 14 58 Q22 38 30 22 Z" fill="${root}"/><path d="M33 31 l5 2 M27 39 l5 2 M22 47 l4 2" stroke="#0003" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="33" cy="27" rx="2.5" ry="5" transform="rotate(35 33 27)" fill="#fff" opacity="0.4"/></svg>`;
}

/** A woven basket: wider at its rim, with a handle and a weave. */
function basket(wood: string, weave: string): string {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M16 30 C16 8 48 8 48 30" fill="none" stroke="${weave}" stroke-width="4"/><path d="M8 30 H56 L50 54 Q49 57 46 57 H18 Q15 57 14 54 Z" fill="${wood}"/><path d="M11 38 H53 M13 46 H51" stroke="${weave}" stroke-width="2.5"/><path d="M24 30 V57 M32 30 V57 M40 30 V57" stroke="${weave}" stroke-width="2" opacity="0.6"/><rect x="6" y="27" width="52" height="6" rx="3" fill="${weave}"/></svg>`;
}

/** An apple pip, its point up, in its apple's colour, with a shine: a seed to plant. */
function seedIcon(colour: string): string {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 10 C44 18 46 32 46 40 A14 14 0 0 1 18 40 C18 32 20 18 32 10 Z" fill="${colour}" stroke="#0003" stroke-width="2.5"/><ellipse cx="26" cy="34" rx="3.5" ry="7" transform="rotate(-20 26 34)" fill="#fff" opacity="0.6"/></svg>`;
}
