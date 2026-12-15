import { aimOff, aimShare, defaultSettings, stepAim, type Settings } from '../core/settings';
import type { GameData } from '../data';
import { cssColour } from './frameArt';

/** What the card hands back. */
export interface SettingsTaps {
  /** A setting changed (the slider moved, or ↺): the game uses it at once, and it's kept. */
  change: (settings: Settings, why: 'slide' | 'reset') => void;
  /** ✓: back to the pause card. */
  close: () => void;
}

/**
 * The ⚙️ Settings card (queue 43; Brandon, Dec 14), from the ⏸ pause card and open to her (no
 * grown-up gate). One slider for where every tool lands above her finger: far left off (direct tap,
 * a ring round the spot under her finger), the middle-ish default, far right about twice that. Over
 * it a live picture: a fingertip and an apple where things land, at the real distance on this
 * screen, moving as she slides. ↺ puts it back to normal; ✓ goes back to the pause card. Sizes and
 * colours from the data (`settings.card`, the page's px). Test hooks: <body>'s data-settings is
 * there while it's up; the card's data-off while the aim's off and data-lift-px is the picture's
 * distance (CSS px), from the frame they change.
 */
export class SettingsCard {
  readonly #root: HTMLElement;
  readonly #slider: HTMLInputElement;
  readonly #data: GameData;
  #settings: Settings = defaultSettings();

  constructor(root: HTMLElement, paused: HTMLElement, data: GameData, taps: SettingsTaps) {
    this.#root = root;
    this.#data = data;
    const slider = root.querySelector<HTMLInputElement>('input[type="range"]');
    const reset = root.querySelector<HTMLButtonElement>('.reset');
    const done = root.querySelector<HTMLButtonElement>('.done');
    if (!slider || !reset || !done) throw new Error('The settings card is missing parts');
    this.#slider = slider;
    const { card, aim } = data.settings;
    const px = (n: number): string => `calc(${String(n)} * var(--u))`;
    const colour = (key: string): string => cssColour(data.palette, key);
    for (const el of [root, paused]) el.style.setProperty('--set-button', px(card.buttonPx));
    const set = (name: string, value: string): void => {
      root.style.setProperty(name, value);
    };
    set('--set-width', px(card.widthPx));
    set('--set-slider', px(card.sliderPx));
    set('--set-thumb', px(card.thumbPx));
    set('--set-finger', px(card.fingerPx));
    set('--set-apple', px(card.applePx));
    set('--set-ink', colour(card.ink));
    set('--set-ground', colour(card.ground));
    set('--set-apple-colour', colour(card.apple));
    set('--set-leaf', colour(card.leaf));
    set('--set-skin', colour(card.finger));
    // The ring as the game draws it (real CSS px, as in the game).
    set('--set-ring', `${String(aim.ring.px)}px`);
    set('--set-ring-line', `${String(aim.ring.linePx)}px`);
    set(
      '--set-ring-colour',
      `color-mix(in srgb, ${colour(aim.ring.colour)} ${String(aim.ring.alpha * 100)}%, transparent)`,
    );
    slider.min = '0';
    slider.max = String(aim.most);
    slider.step = String(aim.step);
    slider.addEventListener('input', () => {
      this.#settings = { ...this.#settings, aim: stepAim(Number(slider.value), data) };
      this.#draw();
      taps.change(this.#settings, 'slide');
    });
    reset.addEventListener('click', () => {
      this.#settings = { ...this.#settings, aim: defaultSettings().aim };
      this.#draw();
      taps.change(this.#settings, 'reset');
    });
    done.addEventListener('click', () => {
      taps.close();
    });
    addEventListener('resize', () => {
      if (!root.hidden) this.#draw();
    });
  }

  /** Whether it's up. */
  get open(): boolean {
    return !this.#root.hidden;
  }

  /** Brings it up, showing `settings`. */
  show(settings: Settings): void {
    this.#settings = settings;
    this.#root.hidden = false;
    document.body.dataset['settings'] = '';
    this.#draw();
  }

  hide(): void {
    this.#root.hidden = true;
    delete document.body.dataset['settings'];
  }

  /**
   * The slider and the picture for the settings now: the apple as far above the fingertip as
   * things land on this screen (a share of its height, as in the game), the picture tall enough for
   * the slider's far right.
   */
  #draw(): void {
    const { card, aim } = this.#data.settings;
    const height = innerHeight;
    const lift = aimShare(this.#settings, this.#data) * height;
    const most = aim.share * aim.most * height;
    const set = (name: string, value: string): void => {
      this.#root.style.setProperty(name, value);
    };
    // Room under the fingertip for the finger, and over the farthest apple for the apple.
    const below = card.fingerPx * 1.3;
    const touch = most + card.applePx * 1.3;
    set('--set-touch', `${String(touch)}px`);
    set('--set-preview-h', `${String(touch + below)}px`);
    set('--set-lift', `${String(lift)}px`);
    this.#slider.value = String(this.#settings.aim);
    set('--set-fill', `${String((this.#settings.aim / aim.most) * 100)}%`);
    const off = aimOff(this.#settings);
    if (off !== (this.#root.dataset['off'] !== undefined)) {
      if (off) this.#root.dataset['off'] = '';
      else delete this.#root.dataset['off'];
    }
    this.#root.dataset['liftPx'] = String(Math.round(lift));
  }
}
