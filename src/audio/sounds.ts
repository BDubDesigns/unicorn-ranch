import type { GameData } from '../data';
import { mixer } from './mixer';

/**
 * The game's recorded sounds and the ranch's music (queue 37; src/data/sounds.ts). Nothing loads or
 * plays till the first tap (phones only let a page make sound after one): then every short sound
 * is fetched and decoded (they're tiny), on the voice's own audio context. A sound not decoded yet
 * says so (`play` is false) and its synthesized stand-in plays instead, so a sound is never
 * missing. The music streams (an <audio> element: decoding two minutes of it would cost a budget
 * phone tens of MB), quiet, ducking under the voice.
 */

type Fetch = (url: string) => Promise<ArrayBuffer>;

/** The pattern a sound's pitch is nudged by, in turn (shares of its `vary`): fixed, never random. */
const nudges = [0, 0.7, -0.5, 1, -0.9, 0.3, -0.2];

/** How far a sound's `turn`th play is nudged up or down (a share of its `vary`, -1 to 1). */
export function nudge(turn: number): number {
  return nudges[turn % nudges.length] ?? 0;
}

/**
 * How loud a hoof sounds `metres` from her: full beside her, fading to nothing at `nearM`, a foal's
 * `foal` as loud.
 */
export function hoofLevel(metres: number, nearM: number, foal: boolean, foalShare: number): number {
  const level = Math.max(0, 1 - metres / nearM);
  return foal ? level * foalShare : level;
}

/**
 * How fast (and so how high) the water into the trough plays when it's `share` full (0 to 1): from
 * `filling.from` empty to `filling.to` full, rising faster near the top (`filling.curve`), as a
 * filling bucket's note does (Brandon, Dec 13: water into the trough "should be different
 * sounding"). It tells her it's getting there.
 */
export function fillRate(share: number, filling: GameData['sounds']['loops']['filling']): number {
  const t = Math.min(1, Math.max(0, share)) ** filling.curve;
  return filling.from + (filling.to - filling.from) * t;
}

const fetchBytes: Fetch = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${String(response.status)} ${url}`);
  return response.arrayBuffer();
};

interface Loop {
  source: AudioBufferSourceNode;
  gain: GainNode;
  lastS: number;
}

export class Sounds {
  readonly #config: GameData['sounds'];
  readonly #base: string;
  readonly #fetch: Fetch;
  #context: AudioContext | null = null;
  #out: GainNode | null = null;
  /** Each file, decoded (once it is). */
  readonly #buffers = new Map<string, AudioBuffer>();
  /** How many times each sound has played (which of its files is next, and its nudge). */
  readonly #turns = new Map<string, number>();
  readonly #loops = new Map<string, Loop>();
  /** How far each unicorn has walked since its last hoof step (m), and where it was. */
  readonly #strides = new Map<string, { at: readonly [number, number]; walked: number }>();
  #music: { audio: HTMLAudioElement; gain: GainNode; on: boolean; target: number } | null = null;
  /** The rain's patter, while it plays: its noise, and how loud. */
  #rain: {
    source: AudioBufferSourceNode;
    gain: GainNode;
    low: BiquadFilterNode;
    high: BiquadFilterNode;
    roof: boolean;
  } | null = null;
  /** Whether the patter's listening for the game going into the background (see `rain`). */
  #hushes = false;
  /** The last sound it played (by name), for the test hook <body data-sound>. */
  last: string | null = null;

  constructor(data: GameData, base: string, fetchFile: Fetch = fetchBytes) {
    this.#config = data.sounds;
    this.#base = base;
    this.#fetch = fetchFile;
  }

  /** Starts it on the voice's audio context, once it's running: every short sound starts loading. */
  start(context: AudioContext): void {
    if (this.#context) return;
    this.#context = context;
    const out = context.createGain();
    out.gain.value = this.#config.master;
    // On her 🔔 Sounds slider (queue 44).
    out.connect(mixer.bus(context, 'sample'));
    this.#out = out;
    const files = new Set(Object.values(this.#config.samples).flatMap((s) => s.files));
    for (const file of files) void this.#load(context, file);
  }

  async #load(context: AudioContext, file: string): Promise<void> {
    try {
      const bytes = await this.#fetch(this.#url(file));
      this.#buffers.set(file, await context.decodeAudioData(bytes));
    } catch {
      // (Its stand-in plays instead: nothing to tell her.)
    }
  }

  #url(file: string): string {
    return `${this.#base}${this.#config.dir}/${file}.${this.#config.ext}`;
  }

  /** Whether it can play a sound now (started, the sound decoded). */
  ready(name: string): boolean {
    const sample = this.#config.samples[name];
    return !!this.#context && !!sample && sample.files.every((f) => this.#buffers.has(f));
  }

  /**
   * Plays a sound once, `level` as loud as its own volume: its next file, nudged in pitch (on top of
   * `rate`: a unicorn's whinny plays at its own). False if it can't yet (not started, or its file
   * isn't decoded), so a stand-in can play instead.
   */
  play(name: string, level = 1, rate = 1): boolean {
    const context = this.#context;
    const out = this.#out;
    const sample = this.#config.samples[name];
    if (!context || !out || !sample || context.state !== 'running') return false;
    const turn = this.#turns.get(name) ?? 0;
    const buffer = this.#buffers.get(sample.files[turn % sample.files.length] ?? '');
    if (!buffer) return false;
    this.#turns.set(name, turn + 1);
    this.last = name;
    if (level <= 0) return true;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate * (1 + sample.vary * nudge(turn));
    const gain = context.createGain();
    gain.gain.value = sample.volume * level;
    source.connect(gain).connect(out);
    source.start();
    return true;
  }

  /** Whether a looping sound is being kept going now (see `hold`). */
  holding(name: string): boolean {
    return this.#loops.has(name);
  }

  /** The looping sounds being kept going now, each with its rate (for the test hook). */
  held(): { name: string; rate: number }[] {
    return [...this.#loops].map(([name, loop]) => ({ name, rate: loop.source.playbackRate.value }));
  }

  /**
   * A looping sound kept going (the hose's water, the can's pour): call it every moment it runs; it
   * fades in, and out once `loops.holdS` passes without a call (see `update`), so moving from one
   * to another (the hose's water from the grass into the trough) crossfades them. Its first moment
   * plays `start` too (`loops.start`, the water's first splash), if asked. It plays at `rate`
   * (pitch and speed together), gliding there from where it was.
   */
  hold(name: string, start = false, rate = 1): void {
    const context = this.#context;
    const out = this.#out;
    const sample = this.#config.samples[name];
    if (!context || !out || !sample || context.state !== 'running') return;
    const now = context.currentTime;
    const playing = this.#loops.get(name);
    if (playing) {
      playing.lastS = now;
      if (playing.source.playbackRate.value !== rate) {
        playing.source.playbackRate.setTargetAtTime(rate, now, this.#config.loops.fadeS);
      }
      return;
    }
    const buffer = this.#buffers.get(sample.files[0] ?? '');
    if (!buffer) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(sample.volume, now + this.#config.loops.fadeS);
    source.connect(gain).connect(out);
    source.start();
    this.#loops.set(name, { source, gain, lastS: now });
    this.last = name;
    if (start) this.play(this.#config.loops.start);
  }

  /**
   * Hooves: each unicorn's (by `look`) step every `hooves.strideM` m it walks, heard by how near her
   * it is. A jump (put somewhere, out of the barn) isn't a walk.
   */
  walk(
    unicorns: readonly { look: string; at: readonly [number, number]; foal: boolean }[],
    her: readonly [number, number],
  ): void {
    const { strideM, nearM, foal, sample } = this.#config.hooves;
    const here = new Set<string>();
    for (const u of unicorns) {
      here.add(u.look);
      const was = this.#strides.get(u.look);
      const moved = was ? Math.hypot(u.at[0] - was.at[0], u.at[1] - was.at[1]) : 0;
      let walked = (was?.walked ?? 0) + (moved < strideM * 2 ? moved : 0);
      if (walked >= strideM) {
        walked -= strideM;
        const near = Math.hypot(u.at[0] - her[0], u.at[1] - her[1]);
        const level = hoofLevel(near, nearM, u.foal, foal);
        if (level > 0) this.play(sample, level);
      }
      this.#strides.set(u.look, { at: u.at, walked });
    }
    for (const look of this.#strides.keys()) if (!here.has(look)) this.#strides.delete(look);
  }

  /**
   * The rain's patter (data/weather.ts), `level` as loud as its own volume (0: none, and it stops):
   * soft noise made here, no file, through a band of the hiss a shower makes, on her 🔔 Sounds
   * slider. Called every frame it's raining (it glides to each new level) and once after with 0.
   * `indoors`: it's rain on the roof, quieter and muffled and slower, gliding there and back over
   * the sound's `roof.glideS`.
   */
  rain(level: number, sound: GameData['weather']['sound'], indoors = false): void {
    const context = this.#context;
    if (!context || context.state !== 'running') return;
    const now = context.currentTime;
    if (level <= 0 || document.visibilityState === 'hidden') {
      this.#stopRain(0.1);
      return;
    }
    if (!this.#hushes) {
      // Quiet the moment the game goes into the background (another app, the phone locked), as the
      // music is. Its level is set every frame, and a hidden page gets no frames, so it played on at
      // its last level till the browser froze the page, 5 to 10 s (Brandon's phone, Dec 15). Back
      // in front, the next frame starts it again, gliding in.
      this.#hushes = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.#stopRain(0.02);
      });
    }
    if (!this.#rain) {
      // Two seconds of white noise from a little generator of its own (a sound, not a rule, so
      // not the game's seeded random numbers), looped.
      const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = buffer.getChannelData(0);
      let seed = 0x2f6e2b1;
      for (let i = 0; i < samples.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        samples[i] = seed / 2147483648 - 1;
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const low = context.createBiquadFilter();
      low.type = 'highpass';
      const mode = indoors ? sound.roof : sound;
      low.frequency.value = mode.lowHz;
      const high = context.createBiquadFilter();
      high.type = 'lowpass';
      high.frequency.value = mode.highHz;
      source.playbackRate.value = indoors ? sound.roof.rate : 1;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(low).connect(high).connect(gain).connect(mixer.bus(context, 'rain'));
      source.start();
      this.#rain = { source, gain, low, high, roof: indoors };
    }
    const rain = this.#rain;
    const mode = indoors ? sound.roof : sound;
    rain.roof = indoors;
    // (A time constant of a third of the glide: about 95% of the way there when it's over.)
    const glide = sound.roof.glideS / 3;
    rain.gain.gain.setTargetAtTime(level * mode.volume * this.#config.master, now, 0.2);
    rain.low.frequency.setTargetAtTime(mode.lowHz, now, glide);
    rain.high.frequency.setTargetAtTime(mode.highHz, now, glide);
    rain.source.playbackRate.setTargetAtTime(indoors ? sound.roof.rate : 1, now, glide);
  }

  /** The patter fades out over about `fadeS` (a time constant: gone in six of them) and stops. */
  #stopRain(fadeS: number): void {
    const context = this.#context;
    if (!context || !this.#rain) return;
    const now = context.currentTime;
    this.#rain.gain.gain.setTargetAtTime(0, now, fadeS);
    this.#rain.source.stop(now + fadeS * 6);
    this.#rain = null;
  }

  /** Whether the rain's patter is playing. */
  get raining(): boolean {
    return this.#rain !== null;
  }

  /** What the patter sounds like now (for the test hook <body data-patter>): null when it's off. */
  get patter(): 'roof' | 'outdoors' | null {
    return this.#rain ? (this.#rain.roof ? 'roof' : 'outdoors') : null;
  }

  /**
   * A moment of sound: loops nobody's kept going fade out; the ranch's music plays (`music`, over
   * `music.fadeS`) or not, ducked while anyone speaks.
   */
  update(music: boolean, speaking: boolean): void {
    const context = this.#context;
    if (!context || context.state !== 'running') return;
    const now = context.currentTime;
    const { fadeS, holdS } = this.#config.loops;
    for (const [name, loop] of this.#loops) {
      if (now - loop.lastS < holdS) continue;
      loop.gain.gain.cancelScheduledValues(now);
      loop.gain.gain.setValueAtTime(loop.gain.gain.value, now);
      loop.gain.gain.linearRampToValueAtTime(0.0001, now + fadeS);
      loop.source.stop(now + fadeS);
      this.#loops.delete(name);
    }
    this.#playMusic(context, music, speaking);
  }

  #playMusic(context: AudioContext, on: boolean, speaking: boolean): void {
    const config = this.#config.music;
    let music = this.#music;
    if (!music) {
      if (!on || !this.#out) return;
      const audio = new Audio(this.#url(config.file));
      audio.loop = true;
      const gain = context.createGain();
      gain.gain.value = 0.0001;
      // On her 🎵 Music slider (queue 44), not the sounds' (as loud as through them: `master`).
      context
        .createMediaElementSource(audio)
        .connect(gain)
        .connect(mixer.bus(context, 'ranchMusic'));
      music = this.#music = { audio, gain, on: false, target: 0.0001 };
      // Quiet while the game's in the background, on again after.
      document.addEventListener('visibilitychange', () => {
        if (!this.#music?.on) return;
        if (document.visibilityState === 'hidden') audio.pause();
        else void audio.play().catch(() => undefined);
      });
    }
    const now = context.currentTime;
    if (on !== music.on) {
      music.on = on;
      if (on) void music.audio.play().catch(() => undefined);
      else {
        // (Paused once it's faded out, unless it's been asked back on meanwhile.)
        window.setTimeout(() => {
          if (this.#music?.on === false) music.audio.pause();
        }, config.fadeS * 1000);
      }
    }
    const target = on ? config.volume * this.#config.master * (speaking ? config.duck : 1) : 0.0001;
    if (target === music.target) return;
    // (Fading in or out takes `fadeS`; a duck, `duckS`: the gain eases toward it.)
    const easeS = on && music.target > 0.001 ? config.duckS : config.fadeS;
    music.target = target;
    music.gain.gain.cancelScheduledValues(now);
    music.gain.gain.setTargetAtTime(target, now, easeS / 3);
  }

  /** Whether the music's playing (for the test hook <body data-music>). */
  get music(): boolean {
    return this.#music?.on ?? false;
  }
}
