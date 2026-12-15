import type { GameData } from '../data';
import { mixer } from './mixer';

/** Where the song is: not asked yet, waiting for her first tap, or playing (and then fading out). */
export type SongState = 'idle' | 'waiting' | 'playing' | 'off';

/**
 * The title's song (queue 30). It streams (an <audio> element, so it starts within about a second
 * instead of waiting for the whole file) into Web Audio, through a gain (to fade it) and an
 * AnalyserNode (the logo's beat, core/beat.ts). Phones only allow sound after a tap, except Chrome on
 * Android for a site on the home screen: so it tries at once, and if that's refused it waits,
 * quietly (no error shown), for her first tap anywhere.
 */
export class Song {
  readonly #title: GameData['title'];
  readonly #audio: HTMLAudioElement;
  #context: AudioContext | null = null;
  #gain: GainNode | null = null;
  #analyser: AnalyserNode | null = null;
  #bins: Uint8Array<ArrayBuffer> = new Uint8Array(0);
  #state: SongState = 'idle';
  /** Called whenever its state changes. */
  onState: (state: SongState) => void = () => {};

  constructor(title: GameData['title'], base: string) {
    this.#title = title;
    const audio = new Audio();
    audio.src = `${base}${title.song.file}`;
    audio.loop = true;
    audio.preload = 'auto';
    this.#audio = audio;
    // Quiet while the game's in the background (another app, the phone locked), on again after.
    document.addEventListener('visibilitychange', () => {
      if (this.#state !== 'playing') return;
      if (document.visibilityState === 'hidden') audio.pause();
      else void audio.play().catch(() => {});
    });
  }

  get state(): SongState {
    return this.#state;
  }

  #set(state: SongState): void {
    if (state === this.#state) return;
    this.#state = state;
    document.body.dataset['song'] = state;
    this.onState(state);
  }

  /** The analyser's bins this frame (0 to 255 a bin), or none while it isn't playing. */
  bins(): Uint8Array {
    const analyser = this.#analyser;
    if (!analyser || this.#state !== 'playing') return this.#bins.subarray(0, 0);
    analyser.getByteFrequencyData(this.#bins);
    return this.#bins;
  }

  /** The analyser's sample rate (Hz), for which bin is which. */
  get sampleRate(): number {
    return this.#context?.sampleRate ?? 44100;
  }

  /** Builds the audio graph, once (an element can only be wired into one). */
  #wire(): AudioContext {
    if (this.#context) return this.#context;
    const context = new AudioContext();
    const source = context.createMediaElementSource(this.#audio);
    const gain = context.createGain();
    gain.gain.value = this.#title.song.volume;
    const analyser = context.createAnalyser();
    analyser.fftSize = this.#title.beat.fftSize;
    analyser.smoothingTimeConstant = this.#title.beat.smoothing;
    // On her 🎵 Music slider (queue 44), after the analyser: the logo bounces even turned down.
    source.connect(gain).connect(analyser).connect(mixer.bus(context, 'titleSong'));
    this.#bins = new Uint8Array(analyser.frequencyBinCount);
    this.#context = context;
    this.#gain = gain;
    this.#analyser = analyser;
    return context;
  }

  /**
   * Tries to play it now; if the browser won't (no tap yet), waits for her first tap or key
   * anywhere and starts it then. Resolves once it's known which: true if it's playing.
   */
  async start(target: EventTarget): Promise<boolean> {
    const context = this.#wire();
    if (await this.#play(context)) return true;
    this.#set('waiting');
    const types = ['pointerdown', 'touchend', 'keydown'] as const;
    const tap = (): void => {
      void this.#play(context).then((playing) => {
        if (!playing) return;
        for (const type of types) target.removeEventListener(type, tap, true);
      });
    };
    for (const type of types) target.addEventListener(type, tap, true);
    return false;
  }

  /** Whether her first tap's started it (the tap the title should let go by). */
  get waiting(): boolean {
    return this.#state === 'waiting';
  }

  /** Plays it if the browser allows sound now (true), or leaves it quiet (false). */
  async #play(context: AudioContext): Promise<boolean> {
    if (this.#state === 'playing' || this.#state === 'off') return this.#state === 'playing';
    // Not awaited: where sound isn't allowed yet, a resume can wait till a tap without settling.
    void context.resume().catch(() => {});
    try {
      await this.#audio.play();
    } catch (error) {
      // Refused (no tap yet), or the file won't play: quietly, no error shown.
      console.info('Song not started yet:', error);
      return false;
    }
    // The element plays, but the sound comes through the context: no sound unless it's running.
    if (context.state !== 'running') {
      await Promise.race([context.resume(), new Promise((done) => setTimeout(done, 100))]);
    }
    if (context.state !== 'running') {
      this.#audio.pause();
      this.#audio.currentTime = 0;
      return false;
    }
    this.#set('playing');
    return true;
  }

  /** Fades it out over `seconds`, then stops it (Play: she's going in). */
  fadeOut(seconds: number): void {
    const context = this.#context;
    const gain = this.#gain;
    if (this.#state !== 'playing' || !context || !gain) {
      this.#audio.pause();
      this.#set('off');
      return;
    }
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + seconds);
    setTimeout(() => {
      this.#audio.pause();
      this.#set('off');
      void context.close().catch(() => {});
    }, seconds * 1000);
  }

  /** Stops it at once, for good (a test that skips the title, or leaving it). */
  stop(): void {
    this.#audio.pause();
    this.#set('off');
  }
}
