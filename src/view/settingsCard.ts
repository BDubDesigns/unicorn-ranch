import {
  aimOff,
  aimShare,
  defaultSettings,
  stepAim,
  stepVolume,
  volumes,
  type Settings,
} from '../core/settings';
import type { GameData } from '../data';
import { cssColour } from './frameArt';

/** Why a setting changed: the aim's slider, a volume's, or ↺. */
export type SettingsWhy = 'slide' | 'volume' | 'reset';

/** What the card hands back. */
export interface SettingsTaps {
  /** A setting changed: the game uses it at once, and it's kept. */
  change: (settings: Settings, why: SettingsWhy) => void;
  /** ✓: back to the pause card. */
  close: () => void;
  /** The grown-ups' 🔒 was held the full time (true) or let go early (false), after `heldS`. */
  gate: (opened: boolean, heldS: number) => void;
  /** Start over, confirmed. */
  startOver: () => void;
  /** Back up: the save, as a file. */
  backup: () => void;
  /** A file picked to restore: its text (the card asks first, if `restore` says it fits). */
  restore: (text: string, name: string) => void;
}

/** What the card's showing: hers, the grown-ups' page, or a question for a grown-up. */
export type SettingsPage = 'kid' | 'grown' | 'confirm';

/**
 * The ⚙️ Settings card (queues 43 and 44; Brandon, Dec 14), from the ⏸ pause card and open to her
 * (no grown-up gate on her part):
 *
 * - One slider for where every tool lands above her finger: far left off (direct tap, a ring round
 *   the spot under her finger), the default, far right about twice that. Over it a live picture: a
 *   fingertip and an apple where things land, at the real distance on this screen.
 * - 🎵 Music, 🔔 Sounds, 🗣️ Voices: a volume slider each (audio/mixer.ts).
 * - ↺ puts them all back to normal; ✓ goes back to the pause card.
 * - 🔒 for grown-ups: pressed and held `settings.grownUps.holdS` (not a sum: the owl teaches her
 *   sums), a ring filling round it, it opens the grown-ups' page: Start over (asked first) and Back
 *   up / Restore (the save as a file; a file that doesn't fit is refused with a message).
 *
 * Sizes and colours from the data (`settings.card`, the page's px). Test hooks: <body>'s
 * data-settings is the page it's on while it's up; the card's data-off while the aim's off and
 * data-lift-px is the picture's distance (CSS px); the note's data-refused when a file was refused.
 */
export class SettingsCard {
  readonly #root: HTMLElement;
  readonly #slider: HTMLInputElement;
  readonly #volumes: Map<(typeof volumes)[number], HTMLInputElement>;
  readonly #kid: HTMLElement;
  readonly #grown: HTMLElement;
  readonly #confirm: HTMLElement;
  readonly #gate: HTMLElement;
  readonly #note: HTMLElement;
  readonly #ask: HTMLElement;
  readonly #yes: HTMLButtonElement;
  readonly #no: HTMLButtonElement;
  readonly #data: GameData;
  #settings: Settings = defaultSettings();
  /** What `yes` does on the confirm, and the page `no` goes back to. */
  #onYes: () => void = () => {};
  /** The hold on 🔒: when it started (ms), and its frame. */
  #hold: { startMs: number; frame: number } | null = null;

  constructor(root: HTMLElement, paused: HTMLElement, data: GameData, taps: SettingsTaps) {
    this.#root = root;
    this.#data = data;
    const find = <T extends HTMLElement>(
      selector: string,
      kind: abstract new () => T = HTMLElement as unknown as abstract new () => T,
    ): T => {
      const el = root.querySelector(selector);
      if (!(el instanceof kind)) throw new Error(`The settings card is missing ${selector}`);
      return el;
    };
    const slider = find('.aim input[type="range"]', HTMLInputElement);
    const reset = find('.reset', HTMLButtonElement);
    const done = find('.done', HTMLButtonElement);
    this.#slider = slider;
    this.#volumes = new Map(
      volumes.map((v) => [v, find(`input[data-volume="${v}"]`, HTMLInputElement)]),
    );
    this.#kid = find('.kid');
    this.#grown = find('.grown');
    this.#confirm = find('.confirm');
    this.#gate = find('.gate');
    this.#note = find('.note');
    this.#ask = find('.ask');
    this.#yes = find('.yes', HTMLButtonElement);
    this.#no = find('.no', HTMLButtonElement);
    const file = find('.restore-file', HTMLInputElement);
    const { card, aim, volume } = data.settings;
    const px = (n: number): string => `calc(${String(n)} * var(--u))`;
    const colour = (key: string): string => cssColour(data.palette, key);
    for (const el of [root, paused]) el.style.setProperty('--set-button', px(card.buttonPx));
    const set = (name: string, value: string): void => {
      root.style.setProperty(name, value);
    };
    set('--set-width', px(card.widthPx));
    set('--set-slider', px(card.sliderPx));
    set('--set-volume', px(card.volumePx));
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

    // Her part: the aim, the volumes, ↺ and ✓.
    slider.min = '0';
    slider.max = String(aim.most);
    slider.step = String(aim.step);
    slider.addEventListener('input', () => {
      this.#settings = { ...this.#settings, aim: stepAim(Number(slider.value), data) };
      this.#draw();
      taps.change(this.#settings, 'slide');
    });
    for (const [name, input] of this.#volumes) {
      input.step = String(volume.step);
      input.addEventListener('input', () => {
        this.#settings = { ...this.#settings, [name]: stepVolume(Number(input.value), data) };
        this.#draw();
        taps.change(this.#settings, 'volume');
      });
    }
    reset.addEventListener('click', () => {
      this.#settings = defaultSettings();
      this.#draw();
      taps.change(this.#settings, 'reset');
    });
    done.addEventListener('click', () => {
      taps.close();
    });

    // The grown-ups' 🔒: held the full time, it opens their page.
    const gate = this.#gate;
    const holdMs = data.settings.grownUps.holdS * 1000;
    const letGo = (): void => {
      const hold = this.#hold;
      if (!hold) return;
      cancelAnimationFrame(hold.frame);
      this.#hold = null;
      gate.style.setProperty('--hold', '0');
      taps.gate(false, (performance.now() - hold.startMs) / 1000);
    };
    const tick = (): void => {
      const hold = this.#hold;
      if (!hold) return;
      const held = performance.now() - hold.startMs;
      gate.style.setProperty('--hold', String(Math.min(1, held / holdMs)));
      if (held < holdMs) {
        hold.frame = requestAnimationFrame(tick);
        return;
      }
      this.#hold = null;
      gate.style.setProperty('--hold', '0');
      taps.gate(true, held / 1000);
      this.#note.textContent = '';
      delete this.#note.dataset['refused'];
      this.#page('grown');
    };
    gate.addEventListener('pointerdown', (event) => {
      if (this.#hold) return;
      gate.setPointerCapture(event.pointerId);
      this.#hold = { startMs: performance.now(), frame: requestAnimationFrame(tick) };
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      gate.addEventListener(type, letGo);
    }
    // (A long press shows no menu.)
    gate.addEventListener('contextmenu', (event) => {
      event.preventDefault();
    });

    // The grown-ups' page.
    find('.start-over').addEventListener('click', () => {
      this.#askFirst(
        'Start over? This ranch, its unicorns, stickers and everything done so far will be gone for good. (Back it up first to keep it.)',
        'Keep playing',
        'Start over',
        () => {
          taps.startOver();
        },
      );
    });
    find('.backup').addEventListener('click', () => {
      taps.backup();
    });
    find('.restore').addEventListener('click', () => {
      file.value = '';
      file.click();
    });
    file.addEventListener('change', () => {
      const picked = file.files?.[0];
      if (!picked) return;
      void picked.text().then((text) => {
        taps.restore(text, picked.name);
      });
    });
    find('.back').addEventListener('click', () => {
      this.#page('kid');
    });
    this.#no.addEventListener('click', () => {
      this.#page('grown');
    });
    this.#yes.addEventListener('click', () => {
      this.#onYes();
    });
    addEventListener('resize', () => {
      if (!root.hidden) this.#draw();
    });
  }

  /** Whether it's up. */
  get open(): boolean {
    return !this.#root.hidden;
  }

  /** Brings it up on her part, showing `settings`. */
  show(settings: Settings): void {
    this.#settings = settings;
    this.#root.hidden = false;
    this.#page('kid');
    this.#draw();
  }

  hide(): void {
    this.#root.hidden = true;
    delete document.body.dataset['settings'];
  }

  /** A line on the grown-ups' page (`refused`: a file that was turned away, in red). */
  note(text: string, refused = false): void {
    this.#note.textContent = text;
    if (refused) this.#note.dataset['refused'] = '';
    else delete this.#note.dataset['refused'];
  }

  /** Asks a grown-up first: `yes` does it, `no` goes back to their page. */
  askFirst(question: string, no: string, yes: string, then: () => void): void {
    this.#askFirst(question, no, yes, then);
  }

  #askFirst(question: string, no: string, yes: string, then: () => void): void {
    this.#ask.textContent = question;
    this.#no.textContent = no;
    this.#yes.textContent = yes;
    this.#onYes = then;
    this.#page('confirm');
  }

  #page(page: SettingsPage): void {
    this.#kid.hidden = page !== 'kid';
    this.#grown.hidden = page !== 'grown';
    this.#confirm.hidden = page !== 'confirm';
    document.body.dataset['settings'] = page;
  }

  /**
   * The sliders and the picture for the settings now: the apple as far above the fingertip as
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
    this.#slider.style.setProperty('--fill', `${String((this.#settings.aim / aim.most) * 100)}%`);
    for (const [name, input] of this.#volumes) {
      input.value = String(this.#settings[name]);
      input.style.setProperty('--fill', `${String(this.#settings[name] * 100)}%`);
    }
    const off = aimOff(this.#settings);
    if (off !== (this.#root.dataset['off'] !== undefined)) {
      if (off) this.#root.dataset['off'] = '';
      else delete this.#root.dataset['off'];
    }
    this.#root.dataset['liftPx'] = String(Math.round(lift));
  }
}
