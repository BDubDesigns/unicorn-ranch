import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { afterEach, describe, expect, it, vi } from 'vitest';
import shipped from 'virtual:voice-files';
import { Speech, type Synth } from '../src/audio/speech';
import { VoicePlayer, type Sound } from '../src/audio/voice';
import {
  counted,
  countsOf,
  lineFile,
  nameFile,
  namePlace,
  recordingList,
  recordingOf,
  strayFiles,
  wantedFiles,
} from '../src/core/recordings';
import { loadGameData, type VoiceLine } from '../src/data';
import { filesIn } from '../vite.config';

const data = loadGameData();
const root = join(import.meta.dirname, '..');
const voiceDir = join(root, 'public', data.voice.recordings.dir);

/** The line called this. */
function lineCalled(id: string): VoiceLine {
  const line = data.voice.lines.find((l) => l.id === id);
  if (!line) throw new Error(`No line ${id}`);
  return line;
}

const name = nameFile('unicorn', data.hero.name, data);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('which recorded files a line plays', () => {
  it('names a line’s file after its id, and a name after its speaker and the name', () => {
    expect(lineFile(lineCalled('good-job'), data)).toBe('good-job.mp3');
    expect(name).toBe(`names/unicorn-${data.hero.name.toLowerCase()}.mp3`);
    expect(nameFile('narrator', 'Mary Jo', data)).toBe('names/narrator-mary-jo.mp3');
    expect(nameFile('owl', 'Zoë', data)).toBe('names/owl-zoe.mp3');
  });

  it('plays a line’s file when the game has it, and its stand-in when not', () => {
    const line = lineCalled('good-job');
    expect(recordingOf(line, new Set(['good-job.mp3']), data)).toEqual(['good-job.mp3']);
    expect(recordingOf(line, new Set(), data)).toBeNull();
    expect(recordingOf(line, new Set(['good-job.m4a', 'orchard.mp3']), data)).toBeNull();
  });

  it('splices her name on first or last, and only with both files there', () => {
    const first = lineCalled('thirsty');
    const last = lineCalled('hungry');
    expect(namePlace(first)).toBe('first');
    expect(namePlace(last)).toBe('last');
    expect(namePlace(lineCalled('good-job'))).toBeNull();
    const all = new Set(['thirsty.mp3', 'hungry.mp3', name]);
    expect(recordingOf(first, all, data)).toEqual([name, 'thirsty.mp3']);
    expect(recordingOf(last, all, data)).toEqual(['hungry.mp3', name]);
    // Either missing: the whole line is the stand-in (its words, her name and all).
    expect(recordingOf(first, new Set(['thirsty.mp3']), data)).toBeNull();
    expect(recordingOf(first, new Set([name]), data)).toBeNull();
  });
});

describe('the list of recordings shipped', () => {
  it('is every file in the voice folder, made as the game builds', () => {
    expect([...shipped]).toEqual(filesIn(voiceDir));
    expect(shipped).toContain('level-up.mp3');
    expect(filesIn(join(root, 'no-such-folder'))).toEqual([]);
  });

  it('has nothing no line plays (a misspelt file would never be heard)', () => {
    expect(strayFiles(shipped, data)).toEqual([]);
    expect(strayFiles(['good-job.mp3', 'god-job.mp3', name, 'names/owl-x.mp3'], data)).toEqual([
      'god-job.mp3',
      'names/owl-x.mp3',
    ]);
  });
});

describe('the recording list', () => {
  it('is up to date (npm run voice:list)', async () => {
    const path = join(root, 'docs', 'voice', 'recording-list.md');
    const made = await format(recordingList(data, new Set(shipped)), {
      ...(await resolveConfig(path)),
      filepath: path,
    });
    expect(readFileSync(path, 'utf8')).toBe(made);
  });

  it('has a row per line and per name, Dad’s first, grouped by speaker', () => {
    const list = recordingList(data, new Set(['good-job.mp3']));
    const rows = list.split('\n').filter((row) => row.startsWith('| `'));
    const named = new Set(data.voice.lines.filter((l) => namePlace(l) !== null).map((l) => l.who));
    // A story sum's line has a take for each number of apples it says; a line that's only a
    // letter's sound has none of its own; each word and letter sound is its own file, once.
    const takes = data.voice.lines.reduce(
      (n, l) => n + (counted(l) ? countsOf(data).length : l.words === '{sound}' ? 0 : 1),
      0,
    );
    const { words } = data.school;
    const spliced = words.list.length + Object.keys(words.sounds).length;
    expect(rows).toHaveLength(takes + named.size + spliced);
    const headings = list.split('\n').filter((row) => row.startsWith('## '));
    // (How to record first, then Dad's lines.)
    expect(headings.slice(0, 2)).toEqual(['## How to record', `## ${data.voice.cast.narrator}`]);
    expect(headings.slice(-3)).toEqual(['## Names', '## Words', '## Letter sounds']);
    expect(list).toContain(
      `| \`good-job.mp3\` | Dad | Good job! | ${data.voice.moments.jobDone} | ✓ |`,
    );
    expect(list).toContain('| (name), I’m thirsty! |');
    expect(list).toContain('| `owl-you-have-3.mp3` | John Owliver, the owl | You have 3 apples. |');
    expect(list).toContain(
      '| `owl-you-have-1.mp3` | John Owliver, the owl | You have one apple. |',
    );
  });

  it('splices a word or a letter’s sound onto the end of a words lesson’s line', () => {
    const spell = data.voice.lines.find((l) => l.id === 'owl-spell');
    const sound = data.voice.lines.find((l) => l.on === 'letterSound');
    if (!spell || !sound) throw new Error('No line');
    expect(lineFile(spell, data, 'cat')).toBe('owl-spell.mp3');
    const files = new Set(['owl-spell.mp3', 'words/owl-cat.mp3', 'sounds/owl-c.mp3']);
    expect(recordingOf(spell, files, data, 'cat')).toEqual(['owl-spell.mp3', 'words/owl-cat.mp3']);
    // A word not recorded yet: the whole line's stand-in.
    expect(recordingOf(spell, files, data, 'dog')).toBeNull();
    // A tile's sound is only the sound.
    expect(recordingOf(sound, files, data, 'c')).toEqual(['sounds/owl-c.mp3']);
    expect(strayFiles(files, data)).toEqual([]);
    const list = recordingList(data, files);
    expect(list).toContain('| Can you spell (word)? |');
    expect(list).toContain('| `words/owl-cat.mp3` | John Owliver, the owl | cat |');
    expect(list).toContain('| `sounds/owl-c.mp3` | John Owliver, the owl | cuh (the sound of c) |');
    expect(list).not.toContain('`letter-sound.mp3`');
  });

  it('plays a story sum’s take for its number, and its stand-in without one', () => {
    const line = data.voice.lines.find((l) => l.id === 'owl-you-have');
    if (!line) throw new Error('No line');
    expect(lineFile(line, data, 4)).toBe('owl-you-have-4.mp3');
    expect(recordingOf(line, new Set(['owl-you-have-4.mp3']), data, 4)).toEqual([
      'owl-you-have-4.mp3',
    ]);
    expect(recordingOf(line, new Set(['owl-you-have-4.mp3']), data, 5)).toBeNull();
    expect(wantedFiles(data).has('owl-you-have-10.mp3')).toBe(true);
    expect(wantedFiles(data).has('owl-you-have.mp3')).toBe(false);
  });
});

/** A stand-in for speech that says nothing (so every stand-in here is a chime). */
const noSpeech = (): Speech =>
  new Speech(data, null as Synth | null, () => ({}) as SpeechSynthesisUtterance);

/** A stand-in AudioContext: what it decodes and when each recording starts. */
function fakeContext() {
  const started: { file: string; atS: number }[] = [];
  const stopped: string[] = [];
  let decodes = 0;
  let notes = 0;
  const param = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  const node = (): Record<string, unknown> => ({
    gain: param,
    frequency: param,
    connect: (next?: unknown) => next ?? node(),
    start() {},
    stop() {},
  });
  const context = {
    state: 'running',
    currentTime: 10,
    destination: node(),
    resume: () => Promise.resolve(),
    decodeAudioData: (bytes: ArrayBuffer) => {
      decodes += 1;
      const file = new TextDecoder().decode(bytes);
      return file === 'broken'
        ? Promise.reject(new Error('Not audio'))
        : Promise.resolve({ duration: 0.5, file });
    },
    createGain: node,
    createOscillator: () => {
      notes += 1;
      return node();
    },
    createBufferSource: () => {
      const source = {
        buffer: null as { file: string } | null,
        connect: () => source,
        start: (atS: number) => started.push({ file: source.buffer?.file ?? '', atS }),
        stop: () => stopped.push(source.buffer?.file ?? ''),
      };
      return source;
    },
  };
  return {
    context: context as unknown as AudioContext,
    started,
    stopped,
    decodes: () => decodes,
    notes: () => notes,
  };
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
};

/** A player on fakes with these files shipped, already tapped; each file's bytes are its name. */
async function player(files: string[], bytes: (url: string) => string = (url) => url) {
  const audio = fakeContext();
  const fetched: string[] = [];
  const voices = new VoicePlayer(
    data,
    noSpeech(),
    () => audio.context,
    new Set(files),
    (url) => {
      fetched.push(url);
      const body = bytes(url.slice(`/${data.voice.recordings.dir}/`.length));
      return body === 'missing'
        ? Promise.reject(new Error('HTTP 404'))
        : Promise.resolve(new TextEncoder().encode(body).buffer);
    },
  );
  const page = new EventTarget();
  voices.listen(page);
  page.dispatchEvent(new Event('pointerdown'));
  await settle();
  return { voices, fetched, ...audio };
}

describe('playing a recorded line', () => {
  it('loads the files after the first tap, only those a line plays, and decodes none yet', async () => {
    const audio = await player(['good-job.mp3', 'thirsty.mp3', name, 'names/owl-x.mp3']);
    expect(audio.fetched.sort()).toEqual(
      ['/voice/good-job.mp3', '/voice/thirsty.mp3', `/voice/${name}`].sort(),
    );
    expect(audio.decodes()).toBe(0);
  });

  it('plays its file, and tells when it starts', async () => {
    const audio = await player(['good-job.mp3']);
    const heard: Sound[] = [];
    expect(audio.voices.play(lineCalled('good-job'), null, (s) => heard.push(s))).toBe('recording');
    await settle();
    expect(audio.started).toEqual([{ file: 'good-job.mp3', atS: 10 }]);
    expect(heard).toEqual(['recording']);
    expect(audio.notes()).toBe(0);
  });

  it('splices her name on, one after the other, a small gap apart', async () => {
    const audio = await player(['thirsty.mp3', 'hungry.mp3', name]);
    audio.voices.play(lineCalled('thirsty'), 'first');
    await settle();
    const after = 10 + 0.5 + data.voice.recordings.nameGapS;
    expect(audio.started).toEqual([
      { file: name, atS: 10 },
      { file: 'thirsty.mp3', atS: after },
    ]);
    audio.voices.play(lineCalled('hungry'), 'first');
    await settle();
    expect(audio.started.slice(2)).toEqual([
      { file: 'hungry.mp3', atS: 10 },
      { file: name, atS: after },
    ]);
    // The line before was cut off.
    expect(audio.stopped).toEqual([name, 'thirsty.mp3']);
  });

  it('never asks for a missing file, and logs no error', async () => {
    const errors = vi.spyOn(console, 'error');
    const audio = await player([]);
    expect(audio.voices.play(lineCalled('good-job'))).toBe('placeholder');
    expect(audio.fetched).toEqual([]);
    expect(audio.notes()).toBe(data.voice.placeholders.narrator.notes.length);
    expect(errors).not.toHaveBeenCalled();
  });

  it('plays its stand-in if its file won’t load or decode, quietly', async () => {
    const errors = vi.spyOn(console, 'error');
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const audio = await player(['good-job.mp3', 'orchard.mp3'], (file) =>
      file === 'good-job.mp3' ? 'missing' : 'broken',
    );
    for (const id of ['good-job', 'orchard']) {
      const heard: Sound[] = [];
      expect(audio.voices.play(lineCalled(id), null, (s) => heard.push(s))).toBe('recording');
      await settle();
      expect(heard).toEqual(['placeholder']);
    }
    expect(audio.started).toEqual([]);
    expect(errors).not.toHaveBeenCalled();
  });

  it('has its speaker speaking from when it starts (not while it loads) to its end', async () => {
    const audio = await player(['good-job.mp3']);
    const line = lineCalled('good-job');
    audio.voices.play(line);
    expect(audio.voices.speaking).toBeNull();
    await settle();
    expect(audio.voices.speaking).toBe(line.who);
    // Each stand-in file is half a second long.
    const clock = audio.context as unknown as { currentTime: number };
    clock.currentTime = 10.49;
    expect(audio.voices.speaking).toBe(line.who);
    clock.currentTime = 10.51;
    expect(audio.voices.speaking).toBeNull();
  });

  it('stays quiet if a newer line starts while it decodes', async () => {
    const audio = await player(['good-job.mp3']);
    const heard: Sound[] = [];
    audio.voices.play(lineCalled('good-job'), null, (s) => heard.push(s));
    audio.voices.play(lineCalled('orchard'));
    await settle();
    expect(audio.started).toEqual([]);
    expect(heard).toEqual([]);
  });

  it('keeps only the last few decoded, decoding again one said long ago', async () => {
    const ids = data.voice.lines
      .filter((l) => namePlace(l) === null)
      .slice(0, data.voice.recordings.keepDecoded + 1)
      .map((l) => l.id);
    const audio = await player(ids.map((id) => `${id}.mp3`));
    for (const id of ids) {
      audio.voices.play(lineCalled(id));
      await settle();
    }
    expect(audio.decodes()).toBe(ids.length);
    // The latest is kept; the first was let go.
    audio.voices.play(lineCalled(ids.at(-1) ?? ''));
    await settle();
    expect(audio.decodes()).toBe(ids.length);
    audio.voices.play(lineCalled(ids[0] ?? ''));
    await settle();
    expect(audio.decodes()).toBe(ids.length + 1);
  });
});
