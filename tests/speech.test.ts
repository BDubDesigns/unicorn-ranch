import { afterEach, describe, expect, it, vi } from 'vitest';
import { pickVoice, Speech, spoken, type Synth } from '../src/audio/speech';
import { VoicePlayer } from '../src/audio/voice';
import {
  loadGameData,
  parseGameData,
  rawGameData,
  type GameData,
  type Speaker,
  type VoiceLine,
} from '../src/data';

const data = loadGameData();

/** A device voice. */
function voice(name: string, lang: string, isDefault = false): SpeechSynthesisVoice {
  return { name, lang, default: isDefault, localService: true, voiceURI: name };
}

/** A line for a speaker. */
function line(who: Speaker, id = `${who}-line`): VoiceLine {
  return { id, who, words: `Hello from the ${who}`, on: 'jobDone', cooldownS: 0 };
}

/** A stand-in for the browser's speechSynthesis: records what it's asked to say. */
class FakeSynth implements Synth {
  speaking = false;
  pending = false;
  readonly spoken: SpeechSynthesisUtterance[] = [];
  cancels = 0;
  private readonly listeners: (() => void)[] = [];

  constructor(public voices: SpeechSynthesisVoice[]) {}

  speak(utterance: SpeechSynthesisUtterance): void {
    this.spoken.push(utterance);
    if (utterance.text !== '') this.speaking = true;
  }
  cancel(): void {
    this.cancels += 1;
    this.speaking = false;
  }
  getVoices(): SpeechSynthesisVoice[] {
    return this.voices;
  }
  addEventListener(_type: 'voiceschanged', listener: () => void): void {
    this.listeners.push(listener);
  }
  /** The device's voices arrive. */
  load(voices: SpeechSynthesisVoice[]): void {
    this.voices = voices;
    for (const listener of this.listeners) listener();
  }
  /** The lines it said (not the silent one that starts it). */
  get said(): SpeechSynthesisUtterance[] {
    return this.spoken.filter((u) => u.text !== '');
  }
}

/** An utterance, as the browser's would hold it. */
const utter = (text: string): SpeechSynthesisUtterance =>
  ({ text, pitch: 1, rate: 1, volume: 1, voice: null, lang: '' }) as SpeechSynthesisUtterance;

/** A stand-in AudioContext: counts the recordings and chime notes it plays. */
function fakeContext(): { context: AudioContext; recordings: () => number; notes: () => number } {
  let recordings = 0;
  let notes = 0;
  const param = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  const node = (): Record<string, unknown> => ({
    gain: param,
    frequency: param,
    type: '',
    buffer: null,
    connect: (next?: unknown) => next ?? node(),
    start() {},
    stop() {},
  });
  const context = {
    state: 'running',
    currentTime: 0,
    destination: node(),
    resume: () => Promise.resolve(),
    decodeAudioData: () => Promise.resolve({}),
    createGain: node,
    createOscillator: () => {
      notes += 1;
      return node();
    },
    createBufferSource: () => {
      recordings += 1;
      return node();
    },
  };
  return {
    context: context as unknown as AudioContext,
    recordings: () => recordings,
    notes: () => notes,
  };
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
};

/** A voice player on fakes, already tapped (so it can make sound). */
async function player(synth: FakeSynth | null, game: GameData = data) {
  const audio = fakeContext();
  const voices = new VoicePlayer(game, new Speech(game, synth, utter), () => audio.context);
  const page = new EventTarget();
  voices.listen(page);
  page.dispatchEvent(new Event('pointerdown'));
  await settle();
  return { voices, ...audio };
}

/** The data with the speech settings changed. */
function withSpeech(change: Record<string, unknown>): GameData {
  const speech = { ...rawGameData.voice.speech, ...change };
  return parseGameData({ ...rawGameData, voice: { ...rawGameData.voice, speech } });
}

const desktop = [
  voice('Google Deutsch', 'de-DE', true),
  voice('Google US English', 'en-US'),
  voice('Google UK English Male', 'en-GB'),
  voice('Samantha', 'en-US'),
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the speech settings as data', () => {
  it('has pitch, rate and volume for every speaker, in range', () => {
    for (const settings of Object.values(data.voice.speech.speakers)) {
      expect(settings.pitch).toBeGreaterThanOrEqual(0);
      expect(settings.pitch).toBeLessThanOrEqual(2);
      expect(settings.volume).toBeLessThanOrEqual(1);
    }
    const speakers = Object.fromEntries(
      Object.entries(rawGameData.voice.speech.speakers).filter(([who]) => who !== 'owl'),
    );
    expect(() => withSpeech({ speakers })).toThrow(/voice\.speech\.speakers\.owl/);
    const loud = { ...rawGameData.voice.speech.speakers.owl, pitch: 3 };
    expect(() =>
      withSpeech({ speakers: { ...rawGameData.voice.speech.speakers, owl: loud } }),
    ).toThrow(/voice\.speech\.speakers\.owl\.pitch/);
    expect(() => withSpeech({ lang: 'English' })).toThrow(/voice\.speech\.lang/);
  });

  it('makes the narrator natural, the owl lower and slower, a unicorn higher and quicker', () => {
    const { narrator, owl, unicorn } = data.voice.speech.speakers;
    expect(narrator.pitch).toBe(1);
    expect(owl.pitch).toBeLessThan(narrator.pitch);
    expect(owl.rate).toBeLessThan(narrator.rate);
    expect(unicorn.pitch).toBeGreaterThan(narrator.pitch);
    expect(unicorn.rate).toBeGreaterThan(narrator.rate);
  });

  it("doesn't need a speaker's preferred voices", () => {
    const { pitch, rate, volume } = rawGameData.voice.speech.speakers.owl;
    const owl = { pitch, rate, volume };
    const game = withSpeech({ speakers: { ...rawGameData.voice.speech.speakers, owl } });
    expect(game.voice.speech.speakers.owl.voices).toEqual([]);
  });
});

describe('picking a voice', () => {
  it('takes the first preferred name the device has, ignoring case, in the language', () => {
    expect(pickVoice(desktop, ['aaron', 'samantha', 'Google US'], 'en')?.name).toBe('Samantha');
    expect(pickVoice(desktop, ['Google'], 'en')?.name).toBe('Google US English');
    // Not a German voice for English words, though its name matches.
    expect(pickVoice(desktop, ['Deutsch'], 'en')?.name).toBe('Google US English');
    // Some Androids write en_US.
    expect(pickVoice([voice('English', 'en_US')], [], 'en')?.name).toBe('English');
  });

  it('falls back to the default voice in the language, then any in it, then the default', () => {
    const phone = [voice('Español', 'es-ES', true), voice('B', 'en-GB'), voice('A', 'en-US', true)];
    expect(pickVoice(phone, ['Aaron'], 'en')?.name).toBe('A');
    expect(pickVoice(phone.slice(0, 2), ['Aaron'], 'en')?.name).toBe('B');
    expect(pickVoice(phone.slice(0, 1), ['Aaron'], 'en')?.name).toBe('Español');
    expect(pickVoice([], ['Aaron'], 'en')).toBeNull();
  });
});

describe('how a line sounds', () => {
  it('says nothing before the first tap', () => {
    const synth = new FakeSynth(desktop);
    const voices = new VoicePlayer(data, new Speech(data, synth, utter), () => {
      throw new Error('No sound before a tap');
    });
    expect(voices.play(line('narrator'))).toBe('silent');
    expect(synth.spoken).toEqual([]);
  });

  it('primes the speech in the first tap, silently', async () => {
    const synth = new FakeSynth(desktop);
    await player(synth);
    expect(synth.spoken).toEqual([expect.objectContaining({ text: '', volume: 0 })]);
  });

  it('plays its recording when the game ships one, and speaks the rest', async () => {
    const recorded = 'pet-heart';
    const fetched: string[] = [];
    const audio = fakeContext();
    const synth = new FakeSynth(desktop);
    const voices = new VoicePlayer(
      data,
      new Speech(data, synth, utter),
      () => audio.context,
      new Set([`${recorded}.mp3`]),
      (url) => {
        fetched.push(url);
        return Promise.resolve(new ArrayBuffer(1));
      },
    );
    const page = new EventTarget();
    voices.listen(page);
    page.dispatchEvent(new Event('pointerdown'));
    await settle();
    // Loaded after the tap: only the one there is.
    expect(fetched).toEqual([`/voice/${recorded}.mp3`]);
    expect(voices.play(line('unicorn', recorded))).toBe('recording');
    await settle();
    expect(audio.recordings()).toBe(1);
    expect(synth.said).toEqual([]);
    // One with no recording is spoken, and never asked for.
    expect(voices.play(line('unicorn', 'eat'))).toBe('speech');
    expect(fetched).toHaveLength(1);
    expect(audio.notes()).toBe(0);
  });

  it('otherwise speaks its words in its speaker’s voice, pitch, rate and volume', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const synth = new FakeSynth(desktop);
    const audio = await player(synth);
    for (const who of ['narrator', 'owl', 'unicorn'] as const) {
      expect(audio.voices.play(line(who))).toBe('speech');
      const said = synth.said.at(-1);
      const settings = data.voice.speech.speakers[who];
      expect(said).toMatchObject({
        text: `Hello from the ${who}`,
        pitch: settings.pitch,
        rate: settings.rate,
        volume: settings.volume,
      });
      expect(said?.voice).toBe(pickVoice(desktop, settings.voices, 'en'));
    }
    expect(synth.said.map((u) => u.voice?.name)).toEqual([
      'Google UK English Male',
      'Google UK English Male',
      'Samantha',
    ]);
    // Each line cut off the one before, still speaking.
    expect(synth.cancels).toBe(2);
    expect(audio.notes()).toBe(0);
  });

  it('says a unicorn’s line in that unicorn’s own voice, with the hero’s name filled in', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const synth = new FakeSynth(desktop);
    const audio = await player(synth);
    const thirsty = data.voice.lines.find((l) => l.id === 'thirsty');
    if (!thirsty) throw new Error('No thirsty line');
    expect(audio.voices.play(thirsty, 'first')).toBe('speech');
    expect(audio.voices.play(thirsty, 'midnight')).toBe('speech');
    const [first, midnight] = synth.said;
    const { unicorn } = data.voice.speech.speakers;
    expect(first).toMatchObject({ text: `${data.hero.name}, I’m thirsty!`, pitch: unicorn.pitch });
    expect(midnight?.text).toBe(first?.text);
    expect(midnight?.pitch).toBe(data.voice.speech.unicorns['midnight']?.pitch);
    expect(midnight?.pitch).not.toBe(first?.pitch);
  });

  it('chimes while the device has no voices, and speaks once they load', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const synth = new FakeSynth([]);
    const audio = await player(synth);
    expect(audio.voices.play(line('owl'))).toBe('placeholder');
    expect(audio.notes()).toBe(data.voice.placeholders.owl.notes.length);
    synth.load(desktop);
    expect(audio.voices.play(line('owl'))).toBe('speech');
    expect(synth.said).toHaveLength(1);
  });

  it('chimes on a browser with no speech, or with speech switched off in the data', async () => {
    const none = await player(null);
    expect(none.voices.play(line('unicorn'))).toBe('placeholder');
    expect(none.notes()).toBe(data.voice.placeholders.unicorn.notes.length);

    const synth = new FakeSynth(desktop);
    const off = await player(synth, withSpeech({ enabled: false }));
    expect(off.voices.play(line('narrator'))).toBe('placeholder');
    expect(synth.spoken).toEqual([]);
  });

  it('chimes instead if the speech fails, but not when the next line cuts it off', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const synth = new FakeSynth(desktop);
    const audio = await player(synth);
    audio.voices.play(line('narrator'));
    const fail = (error: string): void => {
      const said = synth.said.at(-1);
      said?.onerror?.call(said, { error } as SpeechSynthesisErrorEvent);
    };
    fail('interrupted');
    expect(audio.notes()).toBe(0);
    audio.voices.play(line('narrator'));
    fail('synthesis-failed');
    expect(audio.notes()).toBe(data.voice.placeholders.narrator.notes.length);
  });
});

describe('who’s speaking (the owl’s beak goes by it)', () => {
  /** The audio clock moved to `s`. */
  const at = (context: AudioContext, s: number): void => {
    (context as unknown as { currentTime: number }).currentTime = s;
  };

  it('is nobody before a line, and nobody before the first tap', async () => {
    const audio = fakeContext();
    const untapped = new VoicePlayer(data, new Speech(data, null, utter), () => audio.context);
    untapped.play(line('owl'));
    expect(untapped.speaking).toBeNull();
    expect((await player(null)).voices.speaking).toBeNull();
  });

  it('is a chime’s speaker for as long as its notes ring', async () => {
    const audio = await player(null);
    audio.voices.play(line('owl'));
    expect(audio.voices.speaking).toBe('owl');
    const { notes, noteS, attackS, ringS } = data.voice.placeholders.owl;
    const lengthS = (notes.length - 1) * noteS + attackS + ringS;
    at(audio.context, lengthS - 0.01);
    expect(audio.voices.speaking).toBe('owl');
    at(audio.context, lengthS + 0.01);
    expect(audio.voices.speaking).toBeNull();
  });

  it('is a spoken line’s speaker till the browser says it’s done', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const synth = new FakeSynth(desktop);
    const audio = await player(synth);
    audio.voices.play(line('owl'));
    at(audio.context, 2);
    expect(audio.voices.speaking).toBe('owl');
    synth.said[0]?.onend?.call(synth.said[0], {} as SpeechSynthesisEvent);
    expect(audio.voices.speaking).toBeNull();
  });

  it('is the next line’s speaker once it cuts in, whatever the last one then says', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const synth = new FakeSynth(desktop);
    const audio = await player(synth);
    audio.voices.play(line('owl'));
    audio.voices.play(line('unicorn'));
    expect(audio.voices.speaking).toBe('unicorn');
    // The owl's line, cut off, ends late: the unicorn is still speaking.
    synth.said[0]?.onend?.call(synth.said[0], {} as SpeechSynthesisEvent);
    expect(audio.voices.speaking).toBe('unicorn');
  });

  it('gives up on a spoken line the browser never ends', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const audio = await player(new FakeSynth(desktop));
    audio.voices.play(line('owl'));
    at(audio.context, data.voice.speech.longestS + 0.01);
    expect(audio.voices.speaking).toBeNull();
  });
});

describe('the words said aloud', () => {
  it('leave out notes in brackets, which are for whoever records the line', () => {
    expect(spoken('Hee-hee! (a happy whinny)')).toBe('Hee-hee!');
    expect(spoken('(softly) Good job!')).toBe('Good job!');
    expect(spoken('Yum, hay!')).toBe('Yum, hay!');
  });
});
