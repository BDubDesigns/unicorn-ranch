import { starReady } from '../core/lesson';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { cssColour } from './frameArt';

/** A point on the screen (px). */
type At = [number, number];

/** Eases in and out (0 to 1, slow at both ends). */
function smooth(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** 0 to 1, held at both ends. */
function clamp01(t: number): number {
  return Math.min(1, Math.max(0, t));
}

/**
 * Her gold star, collected (Brandon, Dec 9: "Tapping the screen should collect the gold star in a
 * fun way"). Waiting for her tap, it pulses and wiggles, and a tap anywhere on the screen takes it
 * (a clear button over the whole classroom). Tapped, it squashes and spins, then swoops in an arc
 * to the 📖, turning and shrinking, a trail of sparkles behind it; the 📖 bounces as it lands, and
 * the book opens (the rules open it). A rising chime rings as it goes.
 *
 * Drawn from the lesson's time in its phase (s of play, so a pause holds it), sized and timed by
 * the data's `school.star`: plain DOM over the canvas, never changing the state. Test hook:
 * <body>'s data-star is 'ready' while a tap collects it, from the frame it does.
 */
export class StarSwoop {
  readonly #data: GameData;
  readonly #star: HTMLElement;
  readonly #book: HTMLElement;
  readonly #tap: HTMLButtonElement;
  readonly #ring: () => void;
  /** The swoop's two ends (the star's middle at rest, the 📖's), measured as she taps. */
  #from: At | null = null;
  #to: At = [0, 0];
  /** How many sparkles this swoop has left behind. */
  #sparkled = 0;
  #phase: string | undefined;
  /** The sparkles' colours in turn (CSS). */
  readonly #colours: string[];
  #ready = false;

  constructor(
    data: GameData,
    star: HTMLElement,
    book: HTMLElement,
    host: HTMLElement,
    collect: () => void,
    ring: () => void,
  ) {
    this.#data = data;
    this.#star = star;
    this.#book = book;
    this.#ring = ring;
    const { readyS, look } = data.school.star;
    this.#colours = look.sparkles.colours.map((key) => cssColour(data.palette, key));
    const vars: Record<string, string> = {
      '--star-ready': `${String(readyS)}s`,
      '--star-pulse': String(look.pulse),
      '--star-wiggle': `${String(look.wiggleDeg)}deg`,
      '--star-pulse-s': `${String(look.pulseS)}s`,
      '--sparkle': `calc(${String(look.sparkles.px)} * var(--u))`,
      '--sparkle-s': `${String(look.sparkles.lifeS)}s`,
    };
    for (const [name, value] of Object.entries(vars)) document.body.style.setProperty(name, value);
    const tap = document.createElement('button');
    tap.id = 'star-tap';
    tap.type = 'button';
    tap.hidden = true;
    tap.setAttribute('aria-label', 'Collect the star');
    tap.addEventListener('click', collect);
    host.appendChild(tap);
    this.#tap = tap;
  }

  /** Draws the star for the state now: waiting for her tap, swooping, or gone into the book. */
  show(state: GameState): void {
    const lesson = state.lesson;
    const phase = lesson?.phase;
    const ready = starReady(lesson, this.#data);
    if (ready !== this.#ready) {
      this.#ready = ready;
      this.#tap.hidden = !ready;
      this.#star.classList.toggle('waiting', ready);
      if (ready) document.body.dataset['star'] = 'ready';
      else delete document.body.dataset['star'];
    }
    if (phase !== this.#phase) {
      if (phase === 'swoop') this.#start();
      if (this.#phase === 'swoop') this.#end();
      this.#phase = phase;
    }
    if (phase === 'swoop' && lesson) this.#swoop(lesson.s);
  }

  /** She's tapped: measure the way to the 📖, and the chime. */
  #start(): void {
    this.#star.classList.remove('waiting');
    const star = this.#star.getBoundingClientRect();
    const book = this.#book.getBoundingClientRect();
    this.#from = [star.left + star.width / 2, star.top + star.height / 2];
    this.#to = [book.left + book.width / 2, book.top + book.height / 2];
    this.#sparkled = 0;
    this.#ring();
  }

  /** Landed (or the lesson's gone on some other way): everything back as it was. */
  #end(): void {
    this.#from = null;
    this.#star.style.transform = '';
    this.#star.style.opacity = '';
    this.#book.style.scale = '';
  }

  /** Where it is on its arc `t` of the way along (0 to 1). */
  #arc(t: number): At {
    const [fx, fy] = this.#from ?? this.#to;
    const [tx, ty] = this.#to;
    const lift = Math.hypot(tx - fx, ty - fy) * this.#data.school.star.look.arc;
    // A curve through a point above the middle of the way (up the screen).
    const cx = (fx + tx) / 2;
    const cy = (fy + ty) / 2 - lift;
    const u = 1 - t;
    return [u * u * fx + 2 * u * t * cx + t * t * tx, u * u * fy + 2 * u * t * cy + t * t * ty];
  }

  /** The swoop `s` (s of play) after her tap: squash and spin, the flight, the 📖's bounce. */
  #swoop(s: number): void {
    const from = this.#from;
    if (!from) return;
    const { squashS, flyS, landS, look } = this.#data.school.star;
    const spin = look.spinTurns * 360 * smooth(clamp01(s / (squashS + flyS)));
    if (s < squashS) {
      // Squashed flat and wide, and springing back.
      const bump = Math.sin(Math.PI * clamp01(s / squashS));
      const wide = 1 + (look.squash.wide - 1) * bump;
      const flat = 1 + (look.squash.flat - 1) * bump;
      this.#star.style.transform = `rotate(${String(spin)}deg) scale(${String(wide)}, ${String(flat)})`;
      return;
    }
    const flown = clamp01((s - squashS) / flyS);
    const t = smooth(flown);
    const [x, y] = this.#arc(t);
    const size = 1 + (look.endScale - 1) * t;
    if (flown < 1) {
      this.#star.style.transform =
        `translate(${String(x - from[0])}px, ${String(y - from[1])}px) ` +
        `rotate(${String(spin)}deg) scale(${String(size)})`;
    } else this.#star.style.opacity = '0';
    // The trail: a sparkle every `everyS` of the flight, where the star was then.
    const { everyS } = look.sparkles;
    const due = Math.min(Math.floor(flyS / everyS), Math.floor((s - squashS) / everyS));
    for (; this.#sparkled < due; this.#sparkled++) {
      this.#sparkle(this.#arc(smooth(clamp01(((this.#sparkled + 1) * everyS) / flyS))));
    }
    // Landed: the 📖 bounces.
    const landed = s - squashS - flyS;
    if (landed >= 0) {
      const bump = Math.sin(Math.PI * clamp01(landed / landS));
      this.#book.style.scale = String(1 + (look.bounce - 1) * bump);
    }
  }

  /** One sparkle at `at`, a little off the star's path, fading away by itself. */
  #sparkle([x, y]: At): void {
    const n = this.#sparkled;
    const spark = document.createElement('span');
    spark.className = 'sparkle';
    // Scattered either side of the path in a set pattern (a look, not a rule: no randomness).
    const jitter = (k: number): number => ((n * k) % 13) - 6;
    spark.style.left = `${String(x + jitter(7) * 2)}px`;
    spark.style.top = `${String(y + jitter(5) * 2)}px`;
    spark.style.color = this.#colours[n % this.#colours.length] ?? '';
    spark.addEventListener('animationend', () => {
      spark.remove();
    });
    document.body.appendChild(spark);
  }
}
