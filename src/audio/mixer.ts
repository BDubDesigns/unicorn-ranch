/**
 * The mixer (queue 44): her three volume sliders on the ⚙️ card, 🎵 Music, 🔔 Sounds and 🗣️ Voices,
 * each a bus every sound of its kind plays through, so each slider changes only its own sounds.
 *
 * - Music: the title's song and the ranch's music.
 * - Sounds: every recorded sound and its synthesized stand-in (a chime, a peel, a creak, hooves,
 *   water, a whinny).
 * - Voices: Dad's, the owl's and the unicorns' recorded lines, their stand-in chimes, and
 *   text-to-speech (which can't go through a bus: it reads `level('voices')` as it speaks).
 *
 * One mixer for the page (`mixer`): the title's song starts before the game's settings are read,
 * and every audio context (the song has its own) gets its own three buses, all kept at the levels
 * last `set`. A level (0 to 1, the slider) is heard as `level ** curve` (the ear hears loudness
 * roughly so: half way along sounds about half as loud).
 */

export const channels = ['music', 'sounds', 'voices'] as const;
export type Channel = (typeof channels)[number];
export type Levels = Record<Channel, number>;

/** Every kind of sound the game makes, and the slider it's on. */
export const routes = {
  titleSong: 'music',
  ranchMusic: 'music',
  sample: 'sounds',
  chime: 'sounds',
  rustle: 'sounds',
  creak: 'sounds',
  rain: 'sounds',
  recording: 'voices',
  lineChime: 'voices',
  speech: 'voices',
} as const satisfies Record<string, Channel>;
export type Route = keyof typeof routes;

/** What a bus needs of Web Audio (a GainNode does it; the tests pass stand-ins). */
export interface Bus {
  gain: { value: number };
  connect(destination: never): unknown;
}
/** What a mixer needs of an audio context. */
export interface MixContext {
  createGain(): Bus;
  destination: unknown;
}

export class Mixer {
  #levels: Levels = { music: 1, sounds: 1, voices: 1 };
  #curve: number;
  readonly #buses = new Map<MixContext, Record<Channel, Bus>>();

  constructor(curve = 2) {
    this.#curve = curve;
  }

  /** The levels (0 to 1 each) and how they're heard (`curve`), from the settings. */
  set(levels: Levels, curve = this.#curve): void {
    this.#levels = { ...levels };
    this.#curve = curve;
    for (const buses of this.#buses.values()) {
      for (const channel of channels) buses[channel].gain.value = this.gain(channel);
    }
  }

  /** A channel's level now (0 to 1, the slider's). */
  level(channel: Channel): number {
    return this.#levels[channel];
  }

  /** How loud a channel's bus plays now (its level, as heard). */
  gain(channel: Channel): number {
    return Math.min(1, Math.max(0, this.#levels[channel])) ** this.#curve;
  }

  /** Where a kind of sound plays into on `context`: its channel's bus (made the first time). */
  bus<C extends MixContext>(context: C, route: Route): ReturnType<C['createGain']> {
    let buses = this.#buses.get(context);
    if (!buses) {
      const made = {} as Record<Channel, Bus>;
      for (const channel of channels) {
        const bus = context.createGain();
        bus.gain.value = this.gain(channel);
        bus.connect(context.destination as never);
        made[channel] = bus;
      }
      buses = made;
      this.#buses.set(context, buses);
    }
    return buses[routes[route]] as ReturnType<C['createGain']>;
  }
}

/** The page's one mixer. */
export const mixer = new Mixer();
