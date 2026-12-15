import { noLog, type Log } from '@qcfailed/kit/logs';
import type { Fill } from '../core/recordings';
import { voiceOf, wordsOf } from '../core/voice';
import { mixer, routes } from './mixer';
import type { GameData, VoiceLine } from '../data';

/** What the speech needs of the browser's `speechSynthesis` (a stand-in in the unit tests). */
export interface Synth {
  readonly speaking: boolean;
  readonly pending: boolean;
  speak(utterance: SpeechSynthesisUtterance): void;
  cancel(): void;
  getVoices(): SpeechSynthesisVoice[];
  addEventListener(type: 'voiceschanged', listener: () => void): void;
}

/** Makes an utterance of some words (the browser's `SpeechSynthesisUtterance`). */
export type Utter = (text: string) => SpeechSynthesisUtterance;

/** A voice's language as "en-us", whichever way the device writes it ("en_US" on some Androids). */
const languageOf = (voice: SpeechSynthesisVoice): string =>
  voice.lang.toLowerCase().replace('_', '-');

/**
 * The words as said aloud: notes in brackets ("(a happy whinny)") are for whoever records the
 * line, not for the voice, so they're left out.
 */
export function spoken(words: string): string {
  return words
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The voice to say a speaker's lines in: the first of its preferred `names` the device has (a
 * voice whose name holds it, ignoring case) in the language `lang`; otherwise the default voice
 * in that language, then any in it, then the device's default, then any. Null with no voices.
 */
export function pickVoice(
  voices: readonly SpeechSynthesisVoice[],
  names: readonly string[],
  lang: string,
): SpeechSynthesisVoice | null {
  const inLang = voices.filter(
    (v) => languageOf(v) === lang || languageOf(v).startsWith(`${lang}-`),
  );
  for (const name of names) {
    const wanted = name.toLowerCase();
    const found = inLang.find((v) => v.name.toLowerCase().includes(wanted));
    if (found) return found;
  }
  return (
    inLang.find((v) => v.default) ?? inLang[0] ?? voices.find((v) => v.default) ?? voices[0] ?? null
  );
}

/**
 * Says lines' words with the browser's own text-to-speech (no files, nothing to download), each
 * speaker in its own voice, pitch and speed (`voice.speech` in the data). It can't speak with
 * speech switched off in the data, on a browser without it, or before the device has any voices
 * (they load a moment after the page, with a `voiceschanged`).
 */
export class Speech {
  /**
   * Each speaker's voice (and each unicorn's, by its name in the herd), picked the first time it
   * speaks (again once the voices change).
   */
  private readonly chosen = new Map<string, SpeechSynthesisVoice | null>();
  /** The line speaking now: held on to, since Chrome can drop one mid-line it isn't holding. */
  private current: SpeechSynthesisUtterance | null = null;

  constructor(
    private readonly data: GameData,
    private readonly synth: Synth | null,
    private readonly utter: Utter,
    private readonly log: Log = noLog,
  ) {
    synth?.addEventListener('voiceschanged', () => {
      this.chosen.clear();
    });
  }

  /** The browser's speech, if it has any. */
  static browser(data: GameData, log: Log = noLog): Speech {
    const has = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
    return new Speech(
      data,
      has ? window.speechSynthesis : null,
      (text) => new SpeechSynthesisUtterance(text),
      log,
    );
  }

  /**
   * Starts the speech in the first tap (iPhones only let a page speak once a tap has): a silent,
   * empty utterance.
   */
  prime(): void {
    if (!this.synth || !this.data.voice.speech.enabled) return;
    const blank = this.utter('');
    blank.volume = 0;
    this.synth.speak(blank);
  }

  /** Stops any line still speaking. */
  hush(): void {
    if (this.synth && (this.synth.speaking || this.synth.pending)) this.synth.cancel();
  }

  /**
   * The voice a speaker (or one unicorn in the herd) speaks in, from its preferred `names`, or
   * null while there's none to speak in.
   */
  private voiceFor(who: string, names: readonly string[]): SpeechSynthesisVoice | null {
    if (!this.synth) return null;
    if (!this.chosen.has(who)) {
      const voice = pickVoice(this.synth.getVoices(), names, this.data.voice.speech.lang);
      // Not kept while there's none: the voices may just not have loaded yet.
      if (!voice) return null;
      this.chosen.set(who, voice);
      this.log.log('voice.chosen', { who, voice: voice.name, lang: voice.lang });
    }
    return this.chosen.get(who) ?? null;
  }

  /**
   * Says a line's words (the hero's name filled in, and its blank, `fill`) in its
   * speaker's voice, or for a unicorn's line said by one in the herd (`by`), in that one's own;
   * false if it can't (and nothing happens). If the browser fails at it after starting, `failed` is
   * called (so its chime can play instead); `done` once it's said to the end.
   */
  say(
    line: VoiceLine,
    by: string | null,
    failed: () => void,
    fill?: Fill,
    done: () => void = () => {},
  ): boolean {
    if (!this.synth || !this.data.voice.speech.enabled) return false;
    const { pitch, rate, volume, voices } = voiceOf(line, by, this.data);
    const voice = this.voiceFor(line.who === 'unicorn' && by !== null ? by : line.who, voices);
    if (!voice) return false;
    const utterance = this.utter(spoken(wordsOf(line, this.data, fill)));
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.pitch = pitch;
    utterance.rate = rate;
    // On her 🗣️ Voices slider (queue 44): speech can't go through the mixer's bus, so it reads it.
    utterance.volume = volume * mixer.gain(routes.speech);
    utterance.onend = () => {
      if (this.current === utterance) this.current = null;
      done();
    };
    utterance.onerror = (event) => {
      if (this.current === utterance) this.current = null;
      // Cut off by the next line: that's meant.
      if (event.error === 'interrupted' || event.error === 'canceled') return;
      this.log.log('voice.speechFailed', { line: line.id, error: event.error });
      failed();
    };
    this.hush();
    this.current = utterance;
    this.synth.speak(utterance);
    return true;
  }
}
