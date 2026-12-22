import { describe, expect, it } from 'vitest';
import {
  asIsPicks,
  firstUnrecorded,
  recorderItems,
  recorderVoices,
  sayOf,
  takeFile,
  takesOf,
  toDb,
  voiceOf,
  type RecorderVoice,
} from '../src/core/recorder';
import { recordingList, wantedFiles } from '../src/core/recordings';
import { loadGameData, parseGameData, rawGameData } from '../src/data';
import { encodeWav, peakOf } from '../src/recorder/wav';

// The voice recorder's plan (queue 36; Brandon, Dec 13: "starts at the top with the first
// unrecorded line, and then it asks for two takes ... and then it just continues down the list").

const data = loadGameData();
const voices = recorderVoices(data);
const voice = (id: string): RecorderVoice => {
  const found = voices.find((v) => v.id === id);
  if (!found) throw new Error(`No voice ${id}`);
  return found;
};
// Every wild unicorn is cast now (Dec 15); the game as it was with only Midnight cast, for what an
// uncast wild unicorn records.
const fewer = {
  ...data,
  voice: { ...data.voice, recordings: { ...data.voice.recordings, cast: ['midnight'] } },
};
const uncast = (id: string): RecorderVoice => {
  const found = recorderVoices(fewer).find((v) => v.id === id);
  if (!found) throw new Error(`No voice ${id}`);
  return found;
};

describe('the voices', () => {
  it('are Dad, the owl, her first unicorn, then each wild unicorn with lines of its own', () => {
    expect(voices.slice(0, 3).map((v) => v.id)).toEqual(['narrator', 'owl', 'unicorn']);
    expect(voice('narrator').label).toBe(data.voice.cast.narrator);
    expect(voice('unicorn').label).toBe(data.recorder.firstUnicorn);
    // Midnight comes for red apples: "Do you have a red apple?" is hers to say.
    const midnight = voice('midnight');
    expect(midnight).toMatchObject({ speaker: 'unicorn', label: data.herd['midnight']?.name });
    const ids = recorderItems(midnight, data).map((item) => item.file);
    expect(ids).toContain('wants-red.mp3');
    expect(recorderItems(voice('unicorn'), data).map((item) => item.file)).not.toContain(
      'wants-red.mp3',
    );
  });

  it('between them record every file the game plays, each once', () => {
    const files = voices.flatMap((v) => recorderItems(v, data).map((item) => item.file));
    expect(new Set(files).size).toBe(files.length);
    expect(new Set(files)).toEqual(wantedFiles(data));
  });

  it('say each line by its speaker, a wild one’s only the lines asking for its treat', () => {
    for (const line of data.voice.lines) {
      const who = voiceOf(line, data);
      if (line.who !== 'unicorn' || line.likes === undefined) expect(who).toBe(line.who);
      else expect(data.wild.arrivals.find((a) => a.look === who)?.brings).toBe(line.likes);
    }
  });
});

describe('a voice’s list', () => {
  it('starts with her name, once, when its lines leave it out, then its lines in order', () => {
    const items = recorderItems(voice('unicorn'), data);
    expect(items[0]).toMatchObject({
      kind: 'name',
      file: `names/unicorn-${data.hero.name.toLowerCase()}.mp3`,
      say: data.hero.name,
    });
    expect(items.filter((item) => item.kind === 'name')).toHaveLength(1);
    // An uncast wild unicorn's lines never ask for the name; a cast one (Midnight, queue 39)
    // records its own take of it, first.
    expect(recorderItems(uncast('cottonCandy'), fewer).some((item) => item.kind === 'name')).toBe(
      false,
    );
    expect(recorderItems(voice('midnight'), data)[0]).toMatchObject({
      kind: 'name',
      file: `names/unicorn-${data.hero.name.toLowerCase()}.midnight.mp3`,
    });
  });

  it('gives each cast unicorn its own take of every everyday line, an uncast one only its own', () => {
    // (Queue 39; Brandon, Dec 13: each unicorn says its everyday lines in its own voice.)
    const everydayFiles = recorderItems(voice('unicorn'), data)
      .filter((item) => item.kind === 'line')
      .map((item) => item.file);
    const midnight = recorderItems(voice('midnight'), data).map((item) => item.file);
    for (const file of everydayFiles)
      expect(midnight).toContain(file.replace('.mp3', '.midnight.mp3'));
    expect(midnight).toContain('wants-red.mp3');
    expect(
      recorderItems(uncast('cottonCandy'), fewer).every((i) => !i.file.includes('.cotton')),
    ).toBe(true);
  });

  it('shows the words to say without the name, and where to pause for it', () => {
    const thirsty = recorderItems(voice('unicorn'), data).find((i) => i.file === 'thirsty.mp3');
    expect(thirsty).toMatchObject({ say: 'I’m thirsty!', pause: 'first' });
    const drink = recorderItems(voice('unicorn'), data).find((i) => i.file === 'thirsty-drink.mp3');
    expect(drink).toMatchObject({ say: 'I need a drink!', pause: 'last' });
  });

  it('takes a note in brackets out of the words', () => {
    expect(sayOf('Neigh-hee-hee! (a happy whinny)')).toEqual({
      say: 'Neigh-hee-hee!',
      note: 'a happy whinny',
    });
    expect(sayOf('Good job!')).toEqual({ say: 'Good job!', note: null });
  });

  it('records the owl’s words and letter sounds once each, after its lines', () => {
    const items = recorderItems(voice('owl'), data);
    const firstFill = items.findIndex((i) => i.kind === 'word' || i.kind === 'sound');
    expect(firstFill).toBeGreaterThan(0);
    expect(items.slice(firstFill).every((i) => i.kind === 'word' || i.kind === 'sound')).toBe(true);
    expect(items.find((i) => i.file === 'words/owl-cat.mp3')).toMatchObject({ say: 'cat' });
  });
});

describe('where it starts', () => {
  it('at the first line without both takes, so stopping part way picks up there', () => {
    expect(firstUnrecorded([2, 2, 0, 0], 2)).toBe(2);
    expect(firstUnrecorded([2, 1, 0], 2)).toBe(1);
    expect(firstUnrecorded([0, 2, 2], 2)).toBe(0);
    expect(firstUnrecorded([2, 2], 2)).toBe(2);
    expect(firstUnrecorded([], 2)).toBe(0);
  });

  it('counts a take only once its sound and its sidecar are both saved', () => {
    const items = recorderItems(voice('narrator'), data).slice(0, 3);
    const [a, b] = items.map((item) => item.file);
    if (!a || !b) throw new Error('Lines expected');
    const raw = new Set([
      takeFile(a, 1, 'wav'),
      takeFile(a, 1, 'json'),
      takeFile(a, 2, 'wav'),
      takeFile(a, 2, 'json'),
      takeFile(b, 1, 'wav'),
    ]);
    // (Two takes saved, but only `recorder.takes` count: a take 2 from the two-take days is kept in
    // the raw folder and changes nothing.)
    const takes = takesOf(items, raw, data.recorder.takes);
    expect(takes).toEqual([data.recorder.takes, 0, 0]);
    expect(firstUnrecorded(takes, data.recorder.takes)).toBe(1);
    expect(takesOf(items, raw, 2)).toEqual([2, 0, 0]);
  });

  it('asks for one take a line, so a line with its take 1 is a line recorded', () => {
    // (Brandon, Dec 20: one take each, play it back, redo it if it's off.)
    expect(data.recorder.takes).toBe(1);
    const items = recorderItems(voice('narrator'), data).slice(0, 3);
    const raw = new Set(
      items.flatMap((i) => [takeFile(i.file, 1, 'wav'), takeFile(i.file, 1, 'json')]),
    );
    const takes = takesOf(items, raw, data.recorder.takes);
    expect(takes).toEqual([1, 1, 1]);
    expect(firstUnrecorded(takes, data.recorder.takes)).toBe(3);
    // A line with only a take 2 (never a take 1) has nothing yet.
    const only2 = new Set(
      items.flatMap((i) => [takeFile(i.file, 2, 'wav'), takeFile(i.file, 2, 'json')]),
    );
    expect(takesOf(items, only2, data.recorder.takes)).toEqual([0, 0, 0]);
  });

  it('ships every take as is: the first take of each line with one, not in the game yet', () => {
    const items = recorderItems(voice('narrator'), data).slice(0, 5);
    const files = items.map((i) => i.file);
    // Lines 0 and 1 have takes (1 already shipped), 2 has none, 3 has a take, 4 has none and is shipped.
    const picks = asIsPicks(items, [1, 1, 0, 1, 0], [false, true, false, false, true]);
    expect(picks).toEqual([
      { file: files[0], take: 1 },
      { file: files[3], take: 1 },
    ]);
    // A line with extra takes still goes in by its take 1; nothing recorded, nothing to ship.
    expect(asIsPicks(items, [2, 0], [false, false])).toEqual([{ file: files[0], take: 1 }]);
    expect(asIsPicks(items, [0, 0, 0, 0, 0], [false, false, false, false, false])).toEqual([]);
  });
});

describe('the paths', () => {
  it('keep a take beside where its line ships, numbered', () => {
    expect(takeFile('thirsty.mp3', 1, 'wav')).toBe('thirsty.take1.wav');
    expect(takeFile('names/unicorn-lara.mp3', 2, 'json')).toBe('names/unicorn-lara.take2.json');
    expect(takeFile('sum-have-3.mp3', 2, 'wav')).toBe('sum-have-3.take2.wav');
  });

  it('read levels in decibels, never below the meter’s floor', () => {
    expect(toDb(1, -60)).toBe(0);
    expect(toDb(0.5, -60)).toBeCloseTo(-6.02, 2);
    expect(toDb(0, -60)).toBe(-60);
  });
});

describe('a take’s WAV', () => {
  it('is 16-bit PCM, one channel, at the mic’s rate, held at full scale', () => {
    const wav = new DataView(encodeWav(new Float32Array([0, 0.5, -1, 2]), 48000));
    const text = (at: number): string =>
      String.fromCharCode(...[0, 1, 2, 3].map((i) => wav.getUint8(at + i)));
    expect([text(0), text(8), text(12), text(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data']);
    expect(wav.getUint16(22, true)).toBe(1);
    expect(wav.getUint32(24, true)).toBe(48000);
    expect(wav.getUint16(34, true)).toBe(16);
    expect(wav.getUint32(40, true)).toBe(8);
    expect([1, 2, 3].map((i) => wav.getInt16(44 + i * 2, true))).toEqual([16383, -32768, 32767]);
    expect(peakOf(new Float32Array([0.1, -0.7, 0.3]))).toBeCloseTo(0.7);
  });
});

describe('the recording list', () => {
  it('starts with how to record, for whoever’s at the mic', () => {
    const list = recordingList(data, new Set());
    expect(list).toContain('## How to record');
    expect(list).toContain('`npm run voice:record`');
    expect(list).toContain('a hand’s width'.replace('’', "'"));
    expect(list.indexOf('## How to record')).toBeLessThan(list.indexOf('## Dad'));
  });
});

describe('the data', () => {
  it('fails loudly on a recorder that keeps no takes', () => {
    const bad = { ...rawGameData, recorder: { ...rawGameData.recorder, takes: 0 } };
    expect(() => parseGameData(bad)).toThrow(/recorder\.takes/);
  });
});

describe('the AI voices (npm run voice:ai)', () => {
  it('has a Kokoro voice for every voice that records, and horse sounds only for real lines', () => {
    for (const voice of recorderVoices(data))
      expect(data.recorder.ai.cast).toHaveProperty(voice.id);
    const ids = new Set(data.voice.lines.map((line) => line.id));
    for (const id of Object.keys(data.recorder.ai.sampled)) expect(ids).toContain(id);
  });
});
