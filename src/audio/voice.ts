import { noLog, type Log } from '@qcfailed/kit/logs';
import shipped from 'virtual:voice-files';
import { mixer } from './mixer';
import {
  asks,
  moments,
  newVoice,
  pickLine,
  sayNow,
  voiceOf,
  wordsOf,
  type VoiceState,
} from '../core/voice';
import { isFoal } from '../core/barn';
import { recordingFor, wantedFiles, type Fill } from '../core/recordings';
import type { GameState } from '../core/state';
import type { Chime, GameData, Noise, Speaker, VoiceLine, VoiceTrigger } from '../data';
import { Sounds } from './sounds';
import { Speech } from './speech';

/**
 * How a line sounded: its recording, its words in text-to-speech, its speaker's placeholder chime,
 * or nothing (no tap yet).
 */
export type Sound = 'recording' | 'speech' | 'placeholder' | 'silent';

/** A stand-in sound made on the spot: a wobbling, filtered tone (a door's creak, its bump). */
export type Creak = GameData['stable']['door']['sounds']['open'];

/**
 * One line the game said: which, on what moment, who said it (a unicorn's name in the herd, for a
 * unicorn's line), its words as said, when (s of play) and how it sounded. A recorded line has the
 * `files` it plays, and is `started` once they've loaded and begun (any other line, at once); if
 * they fail to load, its stand-in plays instead, and `sound` says which.
 */
export interface Said {
  id: string;
  on: VoiceTrigger;
  by: string | null;
  words: string;
  atS: number;
  sound: Sound;
  files: string[];
  started: boolean;
}

/** Fetches a file's bytes (the browser's fetch; a stand-in in the unit tests). */
export type Fetch = (url: string) => Promise<ArrayBuffer>;

const fetchBytes: Fetch = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
  return response.arrayBuffer();
};

/**
 * Plays voice lines: a line's recording when the game ships one (`files`, the list made as it
 * builds), otherwise its words in the browser's text-to-speech, otherwise (no speech on the device,
 * or switched off in the data) its speaker's placeholder chime, made on the spot. A line with no
 * file never asks for one, so it never errors or waits. Phones only let a page make sound after a
 * tap, so nothing plays (and nothing loads) till the first one; then the recorded files load (a few
 * kB each), and each is decoded (many times bigger) only as it's first said, the last few kept.
 */
export class VoicePlayer {
  private context: AudioContext | null = null;
  /** Each recorded file's bytes, by its path in the voice folder (null: it failed to load). */
  private readonly loaded = new Map<string, Promise<ArrayBuffer | null>>();
  /** The last few files said, decoded, the most recent last. */
  private readonly decoded = new Map<string, AudioBuffer>();
  /** The recording playing now, to cut off when the next line starts. */
  private playing: AudioBufferSourceNode[] = [];
  /** Counts the lines played, so a recording that loads after a newer line has started stays quiet. */
  private turn = 0;
  /**
   * Whose line is sounding now, and when it ends on the audio clock (s): a recording's or a
   * chime's own length; text-to-speech till the browser says it's done (`speech.longestS` at most,
   * as a browser can lose a line without saying so).
   */
  private voicing: { who: Speaker; untilS: number } | null = null;
  /**
   * The game's recorded sounds (queue 37), started on this context with its first tap: a stand-in
   * naming one (its `sample`) plays it instead, once it's loaded.
   */
  sounds: Sounds | null = null;

  constructor(
    private readonly data: GameData,
    private readonly speech: Speech,
    private readonly makeContext: () => AudioContext = () => new AudioContext(),
    private readonly files: ReadonlySet<string> = new Set(),
    private readonly fetchFile: Fetch = fetchBytes,
    private readonly log: Log = noLog,
  ) {}

  /** Starts the sound on the first tap or key (and again if the phone suspends it). */
  listen(target: EventTarget): void {
    const types = ['pointerdown', 'touchend', 'keydown'] as const;
    const unlock = (): void => {
      void this.unlock().then((running) => {
        if (!running) return;
        for (const type of types) target.removeEventListener(type, unlock, true);
      });
    };
    for (const type of types) target.addEventListener(type, unlock, true);
  }

  /** Makes (or wakes) the audio context; true once it's running. */
  private async unlock(): Promise<boolean> {
    const first = this.context === null;
    // In the tap itself: the speech must start in one.
    if (first) this.speech.prime();
    this.context ??= this.makeContext();
    try {
      await this.context.resume();
    } catch (error) {
      this.log.log('voice.soundNotStarted', { error: String(error) });
    }
    if (first) this.loadAll();
    if (this.context.state === 'running') this.sounds?.start(this.context);
    return this.context.state === 'running';
  }

  /**
   * Starts loading every recorded file some line plays (each cast unicorn's own takes too) that the
   * game ships, `voice.recordings.loadAtOnce` at a time, so none waits on the network when it's
   * said and the page isn't flooded meanwhile.
   */
  private loadAll(): void {
    const queue = [...wantedFiles(this.data)].filter((file) => this.files.has(file));
    // `loadAtOnce` at a time, each taking the next as it's done.
    const next = async (): Promise<void> => {
      for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
        await this.bytes(file);
      }
    };
    for (let i = 0; i < this.data.voice.recordings.loadAtOnce; i++) void next();
  }

  /** Whether a unicorn (by name) is a foal: told by the voice, which knows the game's state. */
  foalOf: (look: string) => boolean = () => false;

  /**
   * What a line plays, recorded, said by a unicorn (`by`) or its speaker: the files and how fast
   * (a unicorn with no takes of its own plays her first's, pitched to it); null if none (its
   * stand-in plays).
   */
  private takeOf(
    line: VoiceLine,
    by: string | null,
    fill?: Fill,
  ): { files: string[]; rate: number } | null {
    const who = by === null ? null : { look: by, foal: this.foalOf(by) };
    return recordingFor(line, this.files, this.data, fill, who);
  }

  /** The files a line plays, recorded (said by `by`); null if it has none (its stand-in plays). */
  filesOf(line: VoiceLine, fill?: Fill, by: string | null = null): string[] | null {
    return this.takeOf(line, by, fill)?.files ?? null;
  }

  /** A recorded file's bytes, fetched once (null if it can't be). */
  private bytes(file: string): Promise<ArrayBuffer | null> {
    let bytes = this.loaded.get(file);
    if (!bytes) {
      const url = `${import.meta.env.BASE_URL}${this.data.voice.recordings.dir}/${file}`;
      bytes = this.fetchFile(url).catch((error: unknown) => {
        this.log.log('voice.loadFailed', { file, error: String(error) });
        return null;
      });
      this.loaded.set(file, bytes);
    }
    return bytes;
  }

  /** A recorded file, decoded to play (kept among the last few said), or null if it can't be. */
  private async decode(context: AudioContext, file: string): Promise<AudioBuffer | null> {
    const kept = this.decoded.get(file);
    if (kept) {
      this.decoded.delete(file);
      this.decoded.set(file, kept);
      return kept;
    }
    const bytes = await this.bytes(file);
    if (!bytes) return null;
    try {
      // A copy: decoding takes over the bytes it's given.
      const buffer = await context.decodeAudioData(bytes.slice(0));
      this.decoded.set(file, buffer);
      for (const old of this.decoded.keys()) {
        if (this.decoded.size <= this.data.voice.recordings.keepDecoded) break;
        this.decoded.delete(old);
      }
      return buffer;
    } catch (error) {
      this.log.log('voice.decodeFailed', { file, error: String(error) });
      return null;
    }
  }

  /** Whether it can make sound yet (it's had its first tap). */
  get on(): boolean {
    return this.context?.state === 'running';
  }

  /**
   * Who's speaking now: whose line can be heard at this moment (a recording that's still loading
   * hasn't started), or nobody. The view moves the owl's beak by it.
   */
  get speaking(): Speaker | null {
    const { context, voicing } = this;
    if (!context || !voicing || context.state !== 'running') return null;
    return context.currentTime < voicing.untilS ? voicing.who : null;
  }

  /** Stops whatever line is playing, spoken or recorded. */
  private hush(): void {
    this.voicing = null;
    this.speech.hush();
    for (const source of this.playing) source.stop();
    this.playing = [];
  }

  /**
   * Plays a line now (cutting off any line still playing), said by a unicorn in the herd (`by`) if
   * it's a unicorn's line, with its blank filled (`fill`); how it sounds. A recording
   * starts once its files are decoded (a moment, the first time each is said), and `heard` is told
   * when it does, or which stand-in played instead if they couldn't load.
   */
  play(
    line: VoiceLine,
    by: string | null = null,
    heard: (sound: Sound) => void = () => {},
    fill?: Fill,
  ): Sound {
    const context = this.context;
    if (!context || context.state !== 'running') return 'silent';
    this.hush();
    this.turn += 1;
    const take = this.takeOf(line, by, fill);
    if (!take) return this.standIn(context, line, by, fill);
    void this.playFiles(context, take.files, this.turn, line.who, take.rate).then((started) => {
      if (started !== null) heard(started ? 'recording' : this.standIn(context, line, by, fill));
    });
    return 'recording';
  }

  /**
   * Plays recorded files one after another, `nameGapS` apart, once all are decoded, at `rate` (a
   * unicorn's pitch, for one playing another's takes): true once they start, false if any can't
   * load, null if a newer line started meanwhile (they stay quiet).
   */
  private async playFiles(
    context: AudioContext,
    files: readonly string[],
    turn: number,
    who: Speaker,
    rate = 1,
  ): Promise<boolean | null> {
    const buffers = await Promise.all(files.map((file) => this.decode(context, file)));
    if (turn !== this.turn) return null;
    const sources: AudioBufferSourceNode[] = [];
    let at = context.currentTime;
    for (const buffer of buffers) {
      if (!buffer) return false;
      const source = context.createBufferSource();
      source.buffer = buffer;
      if (rate !== 1) source.playbackRate.value = rate;
      // On her 🗣️ Voices slider (queue 44).
      source.connect(mixer.bus(context, 'recording'));
      source.start(at);
      at += buffer.duration / rate + this.data.voice.recordings.nameGapS;
      sources.push(source);
    }
    this.playing = sources;
    this.voicing = { who, untilS: at - this.data.voice.recordings.nameGapS };
    return true;
  }

  /** A line's stand-in: its words in text-to-speech, or its speaker's chime. */
  private standIn(context: AudioContext, line: VoiceLine, by: string | null, fill?: Fill): Sound {
    const turn = this.turn;
    const spoken = this.speech.say(
      line,
      by,
      () => {
        this.chime(context, line, by);
      },
      fill,
      () => {
        if (turn === this.turn) this.voicing = null;
      },
    );
    if (spoken) {
      const untilS = context.currentTime + this.data.voice.speech.longestS;
      this.voicing = { who: line.who, untilS };
      return 'speech';
    }
    this.chime(context, line, by);
    return 'placeholder';
  }

  /**
   * The speaker's placeholder for a line. A unicorn's is moved up or down as its own voice's pitch
   * is from the unicorn's, so two unicorns chime apart too.
   */
  private chime(context: AudioContext, line: VoiceLine, by: string | null): void {
    const shift =
      voiceOf(line, by, this.data).pitch / this.data.voice.speech.speakers[line.who].pitch;
    const sound = this.data.voice.placeholders[line.who];
    this.notes(context, sound, shift, 'lineChime');
    const lengthS = (sound.notes.length - 1) * sound.noteS + sound.attackS + sound.ringS;
    this.voicing = { who: line.who, untilS: context.currentTime + lengthS };
  }

  /** A sound of its own (a level-up's chime), alongside whatever line is playing. */
  ring(sound: Chime): void {
    const context = this.context;
    if (sound.sample !== undefined && this.sounds?.play(sound.sample)) return;
    if (context?.state === 'running') this.notes(context, sound, 1, 'chime');
  }

  /**
   * A burst of noise through a sweeping filter (a sticker's peel, its squish), alongside whatever
   * line is playing: made on the spot, nothing loaded.
   */
  rustle(sound: Noise): void {
    const context = this.context;
    if (sound.sample !== undefined && this.sounds?.play(sound.sample)) return;
    if (context?.state !== 'running') return;
    const { seconds, attackS, from, to, q, volume } = sound;
    const start = context.currentTime;
    const length = Math.max(1, Math.ceil(seconds * context.sampleRate));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    // White noise from a seeded little generator of its own: a sound, not a rule, so it needs no
    // replaying, and never Math.random (all randomness in the game is seeded).
    const samples = buffer.getChannelData(0);
    let seed = 0x9e3779b9;
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      samples[i] = seed / 2147483648 - 1;
    }
    const noise = context.createBufferSource();
    noise.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
    const quiet = 0.0001;
    const swell = context.createGain();
    swell.gain.setValueAtTime(quiet, start);
    swell.gain.exponentialRampToValueAtTime(volume, start + attackS);
    swell.gain.exponentialRampToValueAtTime(quiet, start + seconds);
    noise.connect(filter).connect(swell).connect(mixer.bus(context, 'rustle'));
    noise.start(start);
    noise.stop(start + seconds);
  }

  /**
   * A creak (or a bump): one tone sliding from `hz` to `bend` times it, its pitch wobbling, through
   * a resonant low-pass filter, swelling in and dying away over `lengthS`.
   */
  creak(sound: Creak): void {
    const context = this.context;
    if (sound.sample !== undefined && this.sounds?.play(sound.sample)) return;
    if (context?.state !== 'running') return;
    const { wave, hz, bend, wobbleHz, wobble, filterHz, q, attackS, lengthS, volume } = sound;
    const start = context.currentTime;
    const end = start + lengthS;
    const tone = context.createOscillator();
    tone.type = wave;
    tone.frequency.setValueAtTime(hz, start);
    tone.frequency.exponentialRampToValueAtTime(hz * bend, end);
    // The wobble: a slow wave moving its pitch up and down.
    const wobbler = context.createOscillator();
    wobbler.frequency.value = wobbleHz;
    const depth = context.createGain();
    depth.gain.value = hz * wobble;
    wobbler.connect(depth).connect(tone.frequency);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterHz;
    filter.Q.value = q;
    const quiet = 0.0001;
    const swell = context.createGain();
    swell.gain.setValueAtTime(quiet, start);
    swell.gain.exponentialRampToValueAtTime(volume, start + attackS);
    swell.gain.exponentialRampToValueAtTime(quiet, end);
    tone.connect(filter).connect(swell).connect(mixer.bus(context, 'creak'));
    tone.start(start);
    wobbler.start(start);
    tone.stop(end);
    wobbler.stop(end);
  }

  /**
   * A run of notes one after another (moved by `shift`), each swelling in and ringing away, on
   * its slider: a line's stand-in chime is a voice's, any other a sound's.
   */
  private notes(
    context: AudioContext,
    sound: Chime,
    shift: number,
    route: 'chime' | 'lineChime',
  ): void {
    const { wave, notes, noteS, attackS, ringS, bend, volume } = sound;
    const out = context.createGain();
    out.gain.value = volume;
    out.connect(mixer.bus(context, route));
    const quiet = 0.0001;
    for (const [index, hz] of notes.entries()) {
      const start = context.currentTime + index * noteS;
      const note = context.createOscillator();
      note.type = wave;
      note.frequency.setValueAtTime(hz * shift, start);
      note.frequency.exponentialRampToValueAtTime(hz * shift * bend, start + noteS);
      const swell = context.createGain();
      swell.gain.setValueAtTime(quiet, start);
      swell.gain.exponentialRampToValueAtTime(1, start + attackS);
      swell.gain.exponentialRampToValueAtTime(quiet, start + attackS + ringS);
      note.connect(swell).connect(out);
      note.start(start);
      note.stop(start + attackS + ringS);
    }
  }
}

/**
 * The game's voice: each frame it hears what changed (`moments`) and what the unicorns are asking
 * for (`asks`), picks the line to say (`pickLine`: cooldowns, priority, the gap between lines) and
 * plays it: its recording if the game ships one (the list of them made as it builds,
 * 'virtual:voice-files'), its stand-in if not. Test hook: <body>'s data-said is the last line said,
 * from the frame it's said; `said` lists them all.
 */
export class Voice {
  private rules: VoiceState = newVoice();
  private readonly player: VoicePlayer;
  /** The game's recorded sounds and the ranch's music (see `Sounds`). */
  readonly sounds: Sounds;
  /** Every line said so far, oldest first. */
  readonly said: Said[] = [];

  constructor(
    private readonly data: GameData,
    private last: GameState,
    log: Log = noLog,
  ) {
    this.player = new VoicePlayer(
      data,
      Speech.browser(data, log),
      undefined,
      new Set(shipped),
      fetchBytes,
      log,
    );
    this.sounds = new Sounds(data, import.meta.env.BASE_URL);
    this.player.sounds = this.sounds;
    this.player.foalOf = (look) => isFoal(this.last, look);
    this.player.listen(window);
  }

  /** A sound of its own, apart from the lines (a chime, see `VoicePlayer.ring`). */
  ring(sound: Chime): void {
    this.player.ring(sound);
  }

  /** A burst of noise of its own, apart from the lines (see `VoicePlayer.rustle`). */
  rustle(sound: Noise): void {
    this.player.rustle(sound);
  }

  /** A sound of the game's own (a door's creak), alongside whatever line is playing. */
  sound(sound: Creak): void {
    this.player.creak(sound);
  }

  /**
   * Says the line for whatever happened since the last state it heard, or for what a unicorn
   * wants, if any. `seen` names the unicorns on the screen (one off it is heard only near her).
   * The unicorns ask only once there's sound (after the first tap): a need asked for in silence
   * would wait out its cooldown unheard.
   */
  hear(state: GameState, seen: ReadonlySet<string>): void {
    const now = state.elapsedS;
    const said = moments(this.last, state, this.data);
    this.last = state;
    if (this.player.on) said.push(...asks(state, this.rules, now, seen, this.data));
    // Going up a level: its chime rings with its whinny.
    if (said.some((m) => m.on === 'levelUp')) this.player.ring(this.data.levels.celebration.chime);
    const { line, by, fill, voice } = pickLine(this.rules, said, now, this.data);
    this.rules = voice;
    if (!line) return;
    this.#play(line, by, now, fill);
  }

  /** Whether it can make sound yet (it's had its first tap). */
  get on(): boolean {
    return this.player.on;
  }

  /** Who's speaking now (whose line can be heard at this moment), or nobody. */
  get speaking(): Speaker | null {
    return this.player.speaking;
  }

  /**
   * Says a line now, by its id, cutting off any line still speaking (a name she taps on the naming
   * card, a spelling tile she touches: each is heard at once), its blank filled with `fill` if it
   * has one (a tile's letter). `atS`: s of play.
   */
  say(id: string, atS: number, fill?: Fill): void {
    const line = this.data.voice.lines.find((l) => l.id === id);
    if (!line) return;
    this.rules = sayNow(this.rules, line, atS);
    this.#play(line, null, atS, fill);
  }

  /** Plays a line (`fill`: what fills its blank, for its words and the take it plays). */
  #play(line: VoiceLine, by: string | null, atS: number, fill?: Fill): void {
    const words = wordsOf(line, this.data, fill);
    const entry: Said = {
      id: line.id,
      on: line.on,
      by,
      words,
      atS,
      sound: 'silent',
      files: [],
      started: true,
    };
    entry.sound = this.player.play(
      line,
      by,
      (sound) => {
        entry.sound = sound;
        entry.started = true;
        if (sound !== 'recording') entry.files = [];
      },
      fill,
    );
    if (entry.sound === 'recording') {
      entry.files = this.player.filesOf(line, fill, by) ?? [];
      entry.started = false;
    }
    this.said.push(entry);
    document.body.dataset['said'] = line.id;
  }
}
