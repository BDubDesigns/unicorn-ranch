import type { GameState } from '../core/state';
import type { GameData } from '../data';

/** What the tool tray hands back: what she takes into her hand, and a finger dragging an apple. */
export interface TrayInput {
  /** Her bare hand (to pet). */
  hand: () => void;
  /** An apple of this colour (a name in the apples), from her basket. */
  apple: (apple: string) => void;
  /** A finger pressed on an apple in the fan carries it on from there (see RanchView.grab). */
  grab: (clientX: number, clientY: number) => void;
  drag: (clientX: number, clientY: number) => void;
  /** It lets go: `feed` unless the press was cancelled (then it only stays in her hand). */
  release: (feed: boolean) => void;
}

/**
 * A tool on the tray: its button, and which it is (her hand, or the basket, whose apples come in
 * kinds; the brush next, carrots later).
 */
interface Slot {
  button: HTMLButtonElement;
  kind: 'hand' | 'basket';
}

/**
 * The care view's tool tray: big round buttons bottom left (the ✓ is bottom right). Her hand is
 * always there; the apple basket once she has apples, hidden again when they're all gone. A tap on
 * the basket fans out the apple colours she has, with their counts; a tap on one (or a press and a
 * drag) puts it in her hand and folds the fan. The tool in her hand grows and glows. More tools
 * (the brush next) are more slots, and kinds of a thing (carrots) another fan like the basket's.
 *
 * Plain DOM over the canvas, drawn from the data's palette: it shows the state and hands taps back,
 * never changing the state itself. Test hooks: each apple in the fan has data-count, and the tray
 * data-fan while it's fanned out.
 */
export class Tray {
  readonly #root: HTMLElement;
  readonly #fan: HTMLElement;
  readonly #slots: Slot[];
  readonly #basketSlot: HTMLElement;
  readonly #basketCount: HTMLElement;
  readonly #heldApple: HTMLElement;
  readonly #chips = new Map<string, { button: HTMLButtonElement; count: HTMLElement }>();
  readonly #data: GameData;
  #shown = '';
  #open = false;
  /** The finger carrying an apple out of the fan, till it lifts. */
  #dragging: number | null = null;

  constructor(host: HTMLElement, data: GameData, input: TrayInput) {
    this.#data = data;
    const { tray } = data.scene;
    const css = (key: string): string => hex(data.palette[key] ?? 0);
    const root = document.createElement('div');
    root.id = 'tray';
    root.hidden = true;
    const vars: Record<string, string> = {
      '--tray-button': `${String(tray.button)}px`,
      '--tray-gap': `${String(tray.gap)}px`,
      '--tray-edge': `${String(tray.edge)}px`,
      '--tray-held': String(tray.held),
      '--tray-chip': `${String(tray.fan.chip)}px`,
      '--tray-fold': `${String(tray.fan.foldS)}s`,
      '--tray-face': css(tray.colours.face),
      '--tray-ring': css(tray.colours.ring),
      '--tray-glow': css(tray.colours.glow),
      '--tray-count': css(tray.colours.count),
    };
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);

    // Her hand: a mitten in her skin with the rainbow cuff, as it looks in the view.
    const hand = button('tool', 'Hand');
    hand.innerHTML = mitten(css('skin'), data.hero.doll.rainbow.arcs.map(css));
    hand.addEventListener('click', () => {
      this.#fold();
      input.hand();
    });

    // The basket, its apples fanned out above it, and the apple in her hand shown in it.
    this.#basketSlot = document.createElement('div');
    this.#basketSlot.className = 'basket';
    const basketButton = button('tool', 'Apples');
    basketButton.innerHTML = basket(css(tray.colours.basket), css(tray.colours.weave));
    this.#heldApple = document.createElement('span');
    this.#heldApple.className = 'held-apple';
    this.#basketCount = document.createElement('span');
    this.#basketCount.className = 'count';
    basketButton.append(this.#heldApple, this.#basketCount);
    basketButton.addEventListener('click', () => {
      if (this.#open) this.#fold();
      else this.#unfold();
    });
    this.#fan = document.createElement('div');
    this.#fan.className = 'fan';
    const { stem, leaf } = data.scene.treat;
    for (const [name, look] of Object.entries(data.apples)) {
      const chip = button('chip', `${name} apple`);
      chip.dataset['apple'] = name;
      chip.innerHTML = appleIcon(css(look.colour), css(stem), css(leaf));
      const count = document.createElement('span');
      count.className = 'count';
      chip.append(count);
      this.#chips.set(name, { button: chip, count });
      this.#fan.append(chip);
      // A press on an apple takes it into her hand, and the finger carries it from there.
      chip.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        input.apple(name);
        this.#fold();
        this.#dragging = event.pointerId;
        input.grab(event.clientX, event.clientY);
      });
    }
    // Followed wherever the finger goes (over the canvas, or back over the tray) till it lifts.
    window.addEventListener('pointermove', (event) => {
      if (event.pointerId === this.#dragging) input.drag(event.clientX, event.clientY);
    });
    const lift = (event: PointerEvent, feed: boolean): void => {
      if (event.pointerId !== this.#dragging) return;
      this.#dragging = null;
      input.release(feed);
    };
    window.addEventListener('pointerup', (event) => {
      lift(event, true);
    });
    window.addEventListener('pointercancel', (event) => {
      lift(event, false);
    });
    this.#basketSlot.append(this.#fan, basketButton);
    root.append(hand, this.#basketSlot);
    host.append(root);
    this.#root = root;
    this.#slots = [
      { button: hand, kind: 'hand' },
      { button: basketButton, kind: 'basket' },
    ];
  }

  /**
   * Shows the tray as the state says: there in the care view, the basket while she has apples (the
   * colours she has in its fan, with their counts), the tool in her hand grown and glowing.
   */
  show(state: GameState): void {
    const caring = state.caring !== null || state.befriending;
    const counts = Object.keys(this.#data.apples).map((name) => state.basket[name] ?? 0);
    const held = state.held.kind === 'apple' ? state.held.apple : 'hand';
    const now = [caring, held, this.#open, ...counts].join(' ');
    if (now === this.#shown) return;
    this.#shown = now;
    this.#root.hidden = !caring;
    const total = counts.reduce((sum, n) => sum + n, 0);
    this.#basketSlot.hidden = total === 0;
    if (!caring || total === 0) this.#fold();
    this.#basketCount.textContent = String(total);
    // The colours she has, fanned out in an arc above the basket.
    const have = [...this.#chips].filter(([name]) => (state.basket[name] ?? 0) > 0);
    const { radius, apartDeg } = this.#data.scene.tray.fan;
    for (const [name, chip] of this.#chips) {
      const count = state.basket[name] ?? 0;
      chip.button.hidden = count === 0;
      chip.count.textContent = String(count);
      chip.button.dataset['count'] = String(count);
    }
    for (const [index, [, chip]] of have.entries()) {
      const turn = ((index - (have.length - 1) / 2) * apartDeg * Math.PI) / 180;
      chip.button.style.setProperty('--fan-x', `${(Math.sin(turn) * radius).toFixed(1)}px`);
      chip.button.style.setProperty('--fan-y', `${(-Math.cos(turn) * radius).toFixed(1)}px`);
    }
    // The tool in her hand: the hand, or an apple (shown in the basket).
    for (const slot of this.#slots) {
      const on = slot.kind === 'hand' ? held === 'hand' : held !== 'hand';
      slot.button.classList.toggle('held', on);
      slot.button.setAttribute('aria-pressed', String(on));
    }
    const look = this.#data.apples[held];
    const { stem, leaf } = this.#data.scene.treat;
    const css = (key: string): string => hex(this.#data.palette[key] ?? 0);
    this.#heldApple.innerHTML = look ? appleIcon(css(look.colour), css(stem), css(leaf)) : '';
  }

  #unfold(): void {
    this.#open = true;
    this.#root.classList.add('open');
    this.#root.dataset['fan'] = '';
  }

  #fold(): void {
    this.#open = false;
    this.#root.classList.remove('open');
    delete this.#root.dataset['fan'];
  }
}

function button(className: string, label: string): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = className;
  el.setAttribute('aria-label', label);
  return el;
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

/** A round apple with a stem, a leaf and a shine. */
function appleIcon(colour: string, stem: string, leaf: string): string {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="30" y="8" width="4" height="12" rx="2" fill="${stem}" transform="rotate(12 32 14)"/><ellipse cx="42" cy="13" rx="9" ry="4.5" transform="rotate(-25 42 13)" fill="${leaf}"/><circle cx="24" cy="38" r="18" fill="${colour}"/><circle cx="40" cy="38" r="18" fill="${colour}"/><ellipse cx="22" cy="30" rx="5" ry="7" transform="rotate(25 22 30)" fill="#fff" opacity="0.45"/></svg>`;
}

/** A woven basket: wider at its rim, with a handle and a weave. */
function basket(wood: string, weave: string): string {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M16 30 C16 8 48 8 48 30" fill="none" stroke="${weave}" stroke-width="4"/><path d="M8 30 H56 L50 54 Q49 57 46 57 H18 Q15 57 14 54 Z" fill="${wood}"/><path d="M11 38 H53 M13 46 H51" stroke="${weave}" stroke-width="2.5"/><path d="M24 30 V57 M32 30 V57 M40 30 V57" stroke="${weave}" stroke-width="2" opacity="0.6"/><rect x="6" y="27" width="52" height="6" rx="3" fill="${weave}"/></svg>`;
}
