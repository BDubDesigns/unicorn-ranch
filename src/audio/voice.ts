import { moments, newVoice, pickLine, recordingUrl, type VoiceState } from '../core/voice';
import type { GameState } from '../core/state';
import type { GameData, VoiceLine } from '../data';

/** How a line sounded: its recording, its speaker's placeholder, or nothing (no tap yet). */
export type Sound = 'recording' | 'placeholder' | 'silent';

/** One line the game said: which, when (s of play) and how it sounded. */
export interface Said {
  id: string;
  atS: number;
  sound: Sound;
}

/**
 * Plays voice lines through the Web Audio API: a line's recording once it's loaded, otherwise its
 * speaker's placeholder chime, made on the spot (no files needed). Phones only let a page make
 * sound after a tap, so nothing plays (and nothing loads) till the first one.
 */
class VoicePlayer {
  private context: AudioContext | null = null;
  private readonly recordings = new Map<string, AudioBuffer>();

  constructor(private readonly data: GameData) {}

  /** Starts the sound on the first tap or key (and again if the phone suspends it). */
  listen(target: Window): void {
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
    this.context ??= new AudioContext();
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
          console.info(`No recording for "${line.id}" at ${url}; its placeholder plays:`, error);
        }
      }),
    );
  }

  /** Plays a line now; how it sounded. */
  play(line: VoiceLine): Sound {
    const context = this.context;
    if (!context || context.state !== 'running') return 'silent';
    const recording = this.recordings.get(line.id);
    if (recording) {
      const source = context.createBufferSource();
      source.buffer = recording;
      source.connect(context.destination);
      source.start();
      return 'recording';
    }
    this.chime(context, line);
    return 'placeholder';
  }

  /** The speaker's placeholder: its notes one after another, each swelling in and ringing away. */
  private chime(context: AudioContext, line: VoiceLine): void {
    const { wave, notes, noteS, attackS, ringS, bend, volume } =
      this.data.voice.placeholders[line.who];
    const out = context.createGain();
    out.gain.value = volume;
    out.connect(context.destination);
    const quiet = 0.0001;
    for (const [index, hz] of notes.entries()) {
      const start = context.currentTime + index * noteS;
      const note = context.createOscillator();
      note.type = wave;
      note.frequency.setValueAtTime(hz, start);
      note.frequency.exponentialRampToValueAtTime(hz * bend, start + noteS);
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
 * The game's voice: each frame it hears what changed (`moments`), picks the line to say
 * (`pickLine`: cooldowns, priority, the gap between lines) and plays it. Test hook: <body>'s
 * data-said is the last line said, from the frame it's said; `said` lists them all.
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
    this.player = new VoicePlayer(data);
    this.player.listen(window);
  }

  /** Says the line for whatever happened since the last state it heard, if any. */
  hear(state: GameState): void {
    const triggers = moments(this.last, state, this.data);
    this.last = state;
    const { line, voice } = pickLine(this.rules, triggers, state.elapsedS, this.data);
    this.rules = voice;
    if (!line) return;
    const sound = this.player.play(line);
    this.said.push({ id: line.id, atS: state.elapsedS, sound });
    document.body.dataset['said'] = line.id;
  }
}
