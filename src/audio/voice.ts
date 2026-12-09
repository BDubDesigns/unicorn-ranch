import {
  asks,
  moments,
  newVoice,
  pickLine,
  recordingUrl,
  voiceOf,
  wordsOf,
  type VoiceState,
} from '../core/voice';
import type { GameState } from '../core/state';
import type { GameData, VoiceLine, VoiceTrigger } from '../data';
import { Speech } from './speech';

/**
 * How a line sounded: its recording, its words in text-to-speech, its speaker's placeholder chime,
 * or nothing (no tap yet).
 */
export type Sound = 'recording' | 'speech' | 'placeholder' | 'silent';

/** A placeholder sound: a short run of notes (see the voice's placeholders). */
type Chime = GameData['voice']['placeholders']['narrator'];
/** A stand-in sound made on the spot: a wobbling, filtered tone (a door's creak, its bump). */
export type Creak = GameData['stable']['sounds']['open'];

/**
 * One line the game said: which, on what moment, who said it (a unicorn's name in the herd, for a
 * unicorn's line), its words as said, when (s of play) and how it sounded.
 */
export interface Said {
  id: string;
  on: VoiceTrigger;
  by: string | null;
  words: string;
  atS: number;
  sound: Sound;
}

/**
 * Plays voice lines: a line's recording once it's loaded (through the Web Audio API), otherwise
 * its words in the browser's text-to-speech, otherwise (no speech on the device, or switched off
 * in the data) its speaker's placeholder chime, made on the spot. The stand-ins need no files.
 * Phones only let a page make sound after a tap, so nothing plays (and nothing loads) till the
 * first one.
 */
export class VoicePlayer {
  private context: AudioContext | null = null;
  private readonly recordings = new Map<string, AudioBuffer>();

  constructor(
    private readonly data: GameData,
    private readonly speech: Speech,
    private readonly makeContext: () => AudioContext = () => new AudioContext(),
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
      console.info('Sound not started yet:', error);
    }
    if (first) void this.load(this.context);
    return this.context.state === 'running';
  }

  /** Fetches every line's recording (when there's somewhere to load them from). */
  private async load(context: AudioContext): Promise<void> {
    await Promise.all(
      this.data.voice.lines.map(async (line) => {
        const url = recordingUrl(line, this.data);
        if (url === null) return;
        try {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
          const buffer = await context.decodeAudioData(await response.arrayBuffer());
          this.recordings.set(line.id, buffer);
        } catch (error) {
          console.info(`No recording for "${line.id}" at ${url}; its stand-in plays:`, error);
        }
      }),
    );
  }

  /** Whether it can make sound yet (it's had its first tap). */
  get on(): boolean {
    return this.context?.state === 'running';
  }

  /**
   * Plays a line now (cutting off any line still speaking), said by a unicorn in the herd (`by`)
   * if it's a unicorn's line; how it sounded.
   */
  play(line: VoiceLine, by: string | null = null): Sound {
    const context = this.context;
    if (!context || context.state !== 'running') return 'silent';
    this.speech.hush();
    const recording = this.recordings.get(line.id);
    if (recording) {
      const source = context.createBufferSource();
      source.buffer = recording;
      source.connect(context.destination);
      source.start();
      return 'recording';
    }
    const spoken = this.speech.say(line, by, () => {
      this.chime(context, line, by);
    });
    if (spoken) return 'speech';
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
    this.notes(context, this.data.voice.placeholders[line.who], shift);
  }

  /** A sound of its own (a level-up's chime), alongside whatever line is playing. */
  ring(sound: Chime): void {
    const context = this.context;
    if (context?.state === 'running') this.notes(context, sound, 1);
  }

  /**
   * A creak (or a bump): one tone sliding from `hz` to `bend` times it, its pitch wobbling, through
   * a resonant low-pass filter, swelling in and dying away over `lengthS`.
   */
  creak(sound: Creak): void {
    const context = this.context;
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
    tone.connect(filter).connect(swell).connect(context.destination);
    tone.start(start);
    wobbler.start(start);
    tone.stop(end);
    wobbler.stop(end);
  }

  /** A run of notes one after another (moved by `shift`), each swelling in and ringing away. */
  private notes(context: AudioContext, sound: Chime, shift: number): void {
    const { wave, notes, noteS, attackS, ringS, bend, volume } = sound;
    const out = context.createGain();
    out.gain.value = volume;
    out.connect(context.destination);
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
 * plays it. Test hook: <body>'s data-said is the last line said, from the frame it's said; `said`
 * lists them all.
 */
export class Voice {
  private rules: VoiceState = newVoice();
  private readonly player: VoicePlayer;
  /** Every line said so far, oldest first. */
  readonly said: Said[] = [];

  constructor(
    private readonly data: GameData,
    private last: GameState,
  ) {
    this.player = new VoicePlayer(data, Speech.browser(data));
    this.player.listen(window);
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
    const { line, by, voice } = pickLine(this.rules, said, now, this.data);
    this.rules = voice;
    if (!line) return;
    const sound = this.player.play(line, by);
    const words = wordsOf(line, this.data);
    this.said.push({ id: line.id, on: line.on, by, words, atS: now, sound });
    document.body.dataset['said'] = line.id;
  }
}
