import { bandEnergy, detect, kick, quiet, settle, still, type Onsets } from '../core/beat';
import {
  barOf,
  bytesProgress,
  loaded,
  nothingLoaded,
  shownBar,
  type FileBytes,
  type LoadPart,
  type Progress,
} from '../core/loading';
import type { GameData } from '../data';
import type { Song } from '../audio/song';
import { cssColour, logoFrameImage } from './frameArt';

/**
 * The title screen (queue 30). Every launch opens on it, before any 3D: her logo in the storybook
 * frame over a soft sky, and a real loading bar (core/loading.ts) that turns into the Play button
 * once everything's loaded (it can't be pressed before). Behind the logo, once the world's ready,
 * it fades in and the tour plays (main.ts moves the camera; this fades the sky over it between
 * places). The logo bounces to the song's beat (core/beat.ts) and twinkles on its claps.
 *
 * Test hooks: <body>'s data-title is "loading", "ready" (Play can be pressed), then "going" (she
 * pressed it) and gone once the title is; data-progress on the bar is how full it's drawn (0 to 1,
 * it only rises); data-kicks counts the logo's bounces, data-twinkles its sparkles.
 */
export class TitleScreen {
  readonly #title: GameData['title'];
  readonly #root: HTMLElement;
  readonly #sky: HTMLElement;
  readonly #logo: HTMLElement;
  readonly #bar: HTMLElement;
  readonly #fill: HTMLElement;
  readonly #play: HTMLButtonElement;
  readonly #sparkles: HTMLElement[] = [];
  #progress: Progress = nothingLoaded;
  readonly #files = new Map<string, FileBytes>();
  readonly #expected: Readonly<Record<string, number>>;
  #shown = 0;
  /** Held (?title=loading): never finishes loading, for screenshots of the bar. */
  readonly #held: boolean;
  #ready = false;
  /** How far the world's faded in (0 to 1), once it's ready. */
  #world = 0;
  /** How far the tour's faded to the sky between places (main.ts sets it). */
  tourFade = 0;
  #going = false;
  #goneS = 0;
  #song: Song | null = null;
  #kick: Onsets = quiet;
  #twinkle: Onsets = quiet;
  #spring = still;
  #kicks = 0;
  #twinkles = 0;
  #nextSparkle = 0;
  /**
   * Whether this tap is her first while the song waits for one: it only starts the song (then Play
   * goes in). Only the first: on a phone where the song never plays, the next tap still goes in.
   */
  #tapStartsSong = false;
  #songTapped = false;
  #last = performance.now();
  #frame = 0;
  /** Called when she presses Play (once). */
  onPlay: () => void = () => {};

  constructor(
    root: HTMLElement,
    data: GameData,
    expected: Readonly<Record<string, number>>,
    held: boolean,
  ) {
    this.#title = data.title;
    this.#root = root;
    this.#expected = expected;
    this.#held = held;
    const { title, palette } = data;
    const frame = data.frames[title.logo.frame];
    if (!frame) throw new Error(`No frame ${title.logo.frame}`);
    const colour = (key: string): string => cssColour(palette, key);
    root.style.setProperty('--title-ink', colour(title.colours.ink));
    root.style.setProperty('--title-gold', colour(title.colours.gold));
    root.style.setProperty('--title-sky', colour(title.colours.sky));
    root.style.setProperty('--title-sky-high', colour(title.colours.skyHigh));
    root.style.setProperty('--title-pulse', `${String(title.button.pulseS)}s`);
    const [width, height] = title.logo.size;
    root.style.setProperty('--logo-w', String(width));
    root.style.setProperty('--logo-h', String(height));
    const rainbow = frame.scallops.colours.map(colour);
    root.style.setProperty('--title-rainbow', rainbow.join(', '));

    root.replaceChildren();
    this.#sky = div('sky');
    const logo = div('logo');
    logo.style.backgroundImage = logoFrameImage(frame, palette, width, height, title.logo.beads);
    const owner = div('owner');
    owner.textContent = title.logo.owner.replace('{name}', data.hero.name);
    const name = div('name');
    name.textContent = title.logo.name;
    logo.append(owner, name);
    for (let i = 0; i < title.beat.sparkles; i++) {
      const sparkle = div('sparkle');
      sparkle.textContent = '✦';
      // Round the frame's edge, evenly, starting top left.
      const angle = (i / Math.max(1, title.beat.sparkles)) * Math.PI * 2 - Math.PI * 0.8;
      sparkle.style.left = `${String(50 + Math.cos(angle) * 49)}%`;
      sparkle.style.top = `${String(50 + Math.sin(angle) * 47)}%`;
      sparkle.style.color = rainbow[i % rainbow.length] ?? '#fff';
      logo.append(sparkle);
      this.#sparkles.push(sparkle);
    }
    this.#logo = logo;
    this.#bar = div('bar');
    this.#bar.setAttribute('role', 'progressbar');
    this.#bar.setAttribute('aria-label', 'Loading');
    this.#bar.setAttribute('aria-valuemin', '0');
    this.#bar.setAttribute('aria-valuemax', '100');
    this.#fill = div('fill');
    this.#bar.append(this.#fill);
    const play = document.createElement('button');
    play.type = 'button';
    play.id = 'title-play';
    play.disabled = true;
    play.hidden = true;
    const picture = document.createElement('span');
    picture.className = 'picture';
    picture.textContent = title.button.picture;
    const word = document.createElement('span');
    word.className = 'word';
    word.textContent = title.button.word;
    play.append(picture, word);
    play.setAttribute('aria-label', title.button.word);
    this.#play = play;
    root.append(this.#sky, logo, this.#bar, play);
    root.hidden = false;
    document.body.dataset['title'] = 'loading';
    this.#showBar();

    // Her first tap, while the song waits for one, only starts the song (then Play goes in).
    document.addEventListener(
      'pointerdown',
      () => {
        this.#tapStartsSong = !this.#songTapped && (this.#song?.waiting ?? false);
        if (this.#tapStartsSong) this.#songTapped = true;
      },
      { capture: true },
    );
    play.addEventListener('click', () => {
      if (this.#tapStartsSong) {
        this.#tapStartsSong = false;
        return;
      }
      this.#go();
    });
    // Its own frames from the start, before the game's are running.
    this.#frame = requestAnimationFrame(this.#tick);
  }

  /** Whether the title's still up (till Play's fade is over). */
  get up(): boolean {
    return !this.#root.hidden;
  }

  /** Whether she's pressed Play. */
  get going(): boolean {
    return this.#going;
  }

  /** Whether everything's loaded (the world can show, and Play be pressed). */
  get ready(): boolean {
    return this.#ready;
  }

  /** The song, for the logo's beat. */
  listen(song: Song): void {
    this.#song = song;
  }

  /** A part of the load done. */
  done(part: LoadPart): void {
    this.#progress = { ...this.#progress, [part]: 1 };
  }

  /** A file's bytes so far (the models' part): `total` 0 if the download doesn't say. */
  bytes(path: string, loadedBytes: number, total: number, done = false): void {
    this.#files.set(path, { loaded: loadedBytes, total, done });
    this.#progress = { ...this.#progress, models: bytesProgress(this.#files, this.#expected) };
  }

  /** The models are all in (whatever the downloads said). */
  modelsDone(): void {
    for (const [path, file] of this.#files) this.#files.set(path, { ...file, done: true });
    this.#progress = { ...this.#progress, models: 1 };
  }

  #showBar(): void {
    const percent = Math.round(this.#shown * 100);
    this.#fill.style.width = `${String(this.#shown * 100)}%`;
    this.#bar.setAttribute('aria-valuenow', String(percent));
    this.#bar.dataset['progress'] = this.#shown.toFixed(4);
  }

  readonly #tick = (now: number): void => {
    const dtS = Math.min(Math.max((now - this.#last) / 1000, 0), 0.1);
    this.#last = now;
    // The bar: eased up toward what's loaded, and Play once it's all in.
    const real = barOf(this.#progress, this.#title.loading.shares);
    const full = loaded(this.#progress) && !this.#held;
    this.#shown = shownBar(
      this.#shown,
      full ? 1 : Math.min(real, 0.999),
      dtS,
      this.#title.loading.easeS,
    );
    this.#showBar();
    if (full && this.#shown >= 1 && !this.#ready) this.#becomeReady();
    // The world fades in behind the logo; between the tour's places the sky fades over it again.
    if (this.#ready) this.#world = Math.min(1, this.#world + dtS / this.#title.worldFadeS);
    const sky = Math.max(1 - this.#world, this.tourFade);
    this.#sky.style.opacity = sky.toFixed(3);
    this.#beat(dtS);
    if (this.#going) {
      this.#goneS += dtS;
      const t = Math.min(1, this.#goneS / this.#title.play.flyS);
      this.#root.style.opacity = (1 - t).toFixed(3);
      if (t >= 1) {
        this.#root.hidden = true;
        delete document.body.dataset['title'];
        return;
      }
    }
    this.#frame = requestAnimationFrame(this.#tick);
  };

  #becomeReady(): void {
    this.#ready = true;
    this.#bar.hidden = true;
    this.#play.hidden = false;
    this.#play.disabled = false;
    document.body.dataset['title'] = 'ready';
  }

  /** The logo's bounce to the song's beat, and its sparkles on the claps. */
  #beat(dtS: number): void {
    const { beat } = this.#title;
    const bins = this.#song?.bins();
    if (bins && bins.length > 0) {
      const rate = this.#song?.sampleRate ?? 44100;
      const kicked = detect(this.#kick, bandEnergy(bins, beat.kick.band, rate), dtS, beat.kick);
      this.#kick = kicked.onsets;
      if (kicked.hit > 0) {
        this.#spring = kick(this.#spring, kicked.hit, beat.spring);
        this.#kicks++;
        document.body.dataset['kicks'] = String(this.#kicks);
      }
      const twinkled = detect(
        this.#twinkle,
        bandEnergy(bins, beat.sparkle.band, rate),
        dtS,
        beat.sparkle,
      );
      this.#twinkle = twinkled.onsets;
      if (twinkled.hit > 0) this.#sparkle(twinkled.hit);
    }
    this.#spring = settle(this.#spring, dtS, beat.spring);
    this.#logo.style.scale = (1 + this.#spring.at).toFixed(4);
  }

  /** Twinkles the next sparkle round the logo (brighter for a harder hit). */
  #sparkle(hit: number): void {
    const sparkle = this.#sparkles[this.#nextSparkle];
    if (!sparkle) return;
    this.#nextSparkle = (this.#nextSparkle + 1) % this.#sparkles.length;
    sparkle.style.setProperty('--twinkle', (0.6 + 0.4 * hit).toFixed(2));
    // Starts its twinkle (from the top, if it's twinkled before).
    if (!sparkle.classList.contains('on')) sparkle.classList.add('on');
    else {
      for (const animation of sparkle.getAnimations()) {
        animation.currentTime = 0;
        animation.play();
      }
    }
    this.#twinkles++;
    document.body.dataset['twinkles'] = String(this.#twinkles);
  }

  /** Play: she's going in. The title fades as the camera flies down to her, and the song fades. */
  #go(): void {
    if (!this.#ready || this.#going) return;
    this.#going = true;
    this.#play.disabled = true;
    document.body.dataset['title'] = 'going';
    this.#song?.fadeOut(this.#title.song.fadeOutS);
    this.onPlay();
  }

  /** Gone at once (a test that skips the title). */
  skip(): void {
    cancelAnimationFrame(this.#frame);
    this.#root.hidden = true;
    delete document.body.dataset['title'];
    this.#song?.stop();
  }
}

function div(className: string): HTMLElement {
  const element = document.createElement('div');
  element.className = className;
  return element;
}

/** The title up on this launch (boot.ts puts it up), or null (a test that skips it). */
let current: TitleScreen | null = null;

export function titleScreen(): TitleScreen | null {
  return current;
}

export function showTitle(title: TitleScreen): void {
  current = title;
}
