import type { GameData, Speaker, VoiceLine } from '../data';
import {
  counted,
  countsOf,
  everyday,
  fillFile,
  fillsOf,
  filledWords,
  lineFile,
  nameFile,
  namePlace,
  ownTake,
  splicedOf,
} from './recordings';

/**
 * The voice recorder's plan (queue 36; Brandon, Dec 13): who records what, in what order, and where
 * each take goes. Plain data, no sound and no files: the page (src/recorder) and its little server
 * (tools/voice/record.mjs) both work from it.
 *
 * A voice is one person at the mic: Dad, the owl, her first unicorn (every unicorn's lines but a
 * wild one's), and each wild unicorn (the lines asking for the treat it comes for). Each records
 * its items top to bottom: its name clip first if its lines say her name, then its lines in the
 * data's order (a story sum's once for each number of apples), then each word and letter sound
 * spliced onto its lines.
 */

/** One person at the mic: `speaker` the game's speaker its files are said by, `label` who it is. */
export interface RecorderVoice {
  id: string;
  speaker: Speaker;
  label: string;
}

/**
 * One thing to record: the shipped file it becomes (`file`, a path in public/<recordings.dir>), the
 * words to say (`say`: the hero's name, a word or a sound left out), where a left-out name goes
 * (`pause`: say the line with a pause there), a note in brackets for whoever records it, and when it
 * plays in the game.
 */
export interface RecorderItem {
  file: string;
  kind: 'line' | 'name' | 'word' | 'sound';
  voice: string;
  speaker: Speaker;
  say: string;
  pause: 'first' | 'last' | null;
  note: string | null;
  when: string;
}

/**
 * The voices, in the recording list's order (Dad first): the game's speakers (a unicorn's as her
 * first unicorn), then each wild unicorn with lines of its own or a voice of its own (cast: it
 * records every everyday line too, queue 39), then any other cast unicorn.
 */
export function recorderVoices(data: GameData): RecorderVoice[] {
  const { cast } = data.voice;
  const voices: RecorderVoice[] = [
    { id: 'narrator', speaker: 'narrator', label: cast.narrator },
    { id: 'owl', speaker: 'owl', label: cast.owl },
    { id: 'unicorn', speaker: 'unicorn', label: data.recorder.firstUnicorn },
  ];
  const { cast: own } = data.voice.recordings;
  const looks = [...data.wild.arrivals.map((a) => a.look), ...own];
  for (const look of looks) {
    if (voices.some((v) => v.id === look)) continue;
    const lines = data.voice.lines.some((line) => voiceOf(line, data) === look);
    if (lines || own.includes(look)) {
      voices.push({ id: look, speaker: 'unicorn', label: data.herd[look]?.name ?? look });
    }
  }
  return voices;
}

/**
 * Whose voice says a line: its speaker's, but a unicorn's line asking for a treat a wild unicorn
 * comes for is that wild one's (its look's name).
 */
export function voiceOf(line: VoiceLine, data: GameData): string {
  if (line.who !== 'unicorn' || line.likes === undefined) return line.who;
  return data.wild.arrivals.find((a) => a.brings === line.likes)?.look ?? line.who;
}

/** Everything a voice records, in order (see the top of this file). */
export function recorderItems(voice: RecorderVoice, data: GameData): RecorderItem[] {
  const { moments } = data.voice;
  const base = { voice: voice.id, speaker: voice.speaker };
  const items: RecorderItem[] = [];
  // A speaker's own voice (not a wild unicorn's) records its name clip and the words and sounds
  // spliced onto its lines: their files are the speaker's.
  const ownSpeaker = voice.id === voice.speaker;
  const ofSpeaker = data.voice.lines.filter((line) => line.who === voice.speaker);
  const named = ofSpeaker.filter((line) => namePlace(line) !== null);
  if (ownSpeaker && named.length > 0) {
    items.push({
      ...base,
      file: nameFile(voice.speaker, data.hero.name, data),
      kind: 'name',
      say: data.hero.name,
      pause: null,
      note: 'Just the name, on its own: it goes into the lines that leave it out',
      when: `Spliced into ${named.map((line) => line.id).join(', ')}`,
    });
  }
  // A cast unicorn (queue 39): its own takes of her name and every everyday line, in its voice.
  if (data.voice.recordings.cast.includes(voice.id)) {
    if (named.some(everyday)) {
      items.push({
        ...base,
        file: ownTake(nameFile(voice.speaker, data.hero.name, data), voice.id),
        kind: 'name',
        say: data.hero.name,
        pause: null,
        note: 'Just the name, on its own: it goes into the lines that leave it out',
        when: `Spliced into ${named
          .filter(everyday)
          .map((line) => line.id)
          .join(', ')}`,
      });
    }
    for (const line of ofSpeaker) {
      if (!everyday(line) || /^\{(word|sound)\}$/.test(line.words)) continue;
      items.push({
        ...base,
        file: ownTake(lineFile(line, data), voice.id),
        kind: 'line',
        ...sayOf(line.words),
        pause: namePlace(line),
        when: moments[line.on],
      });
    }
  }
  for (const line of data.voice.lines) {
    if (voiceOf(line, data) !== voice.id) continue;
    const when = moments[line.on];
    if (counted(line)) {
      for (const n of countsOf(data)) {
        items.push({
          ...base,
          file: lineFile(line, data, n),
          kind: 'line',
          ...sayOf(filledWords(line, data, n)),
          pause: null,
          when: `${when} (${String(n)})`,
        });
      }
      continue;
    }
    // Only a sound: nothing of its own (its sounds come below).
    if (/^\{(word|sound)\}$/.test(line.words)) continue;
    items.push({
      ...base,
      file: lineFile(line, data),
      kind: 'line',
      ...sayOf(line.words),
      pause: namePlace(line),
      when,
    });
  }
  for (const kind of ownSpeaker ? (['word', 'sound'] as const) : []) {
    const lines = ofSpeaker.filter((line) => splicedOf(line) === kind);
    const first = lines[0];
    if (!first) continue;
    const ids = lines.map((line) => line.id).join(', ');
    for (const fill of fillsOf(first, data) ?? []) {
      const letter = String(fill);
      items.push({
        ...base,
        file: fillFile(voice.speaker, kind, fill, data),
        kind,
        say: kind === 'word' ? letter : (data.school.words.sounds[letter] ?? letter),
        pause: null,
        note:
          kind === 'word'
            ? 'Just the word, on its own'
            : `Just the sound of the letter ${letter}, not its name`,
        when: `Spliced into ${ids}`,
      });
    }
  }
  return items;
}

/**
 * A line's words as said, and its note: notes in brackets come out, and so does the hero's name, a
 * word or a sound left out ("Hee-hee! (a happy whinny)" says "Hee-hee!", noting "a happy whinny";
 * "{name}, I'm thirsty!" says "I'm thirsty!").
 */
export function sayOf(words: string): { say: string; note: string | null } {
  const notes: string[] = [];
  const say = words
    .replace(/\s*\(([^)]*)\)/g, (_: string, note: string) => {
      notes.push(note.trim());
      return '';
    })
    .replace(/^\{name\},\s*/, '')
    .replace(/,\s*\{name\}/, '')
    .replace(/\s*\{(word|sound|n)\}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return { say, note: notes.length > 0 ? notes.join('; ') : null };
}

/**
 * Where a raw take is kept, in the raw folder: the shipped file's path with `.take<n>` and the
 * take's own kind (`wav`, or `json` for its sidecar) in place of its extension
 * (`names/unicorn-lara.mp3` take 2 is `names/unicorn-lara.take2.wav`).
 */
export function takeFile(file: string, take: number, ext: 'wav' | 'json'): string {
  return `${file.replace(/\.[^./]+$/, '')}.take${String(take)}.${ext}`;
}

/**
 * How many takes each item has, in order (a take is its `.wav` and its sidecar, both saved), no more
 * than `max` (`recorder.takes`): a take 2 left from when the recorder asked for two is kept in the
 * raw folder but no longer counts, so a line with its take 1 is a line recorded.
 */
export function takesOf(
  items: readonly RecorderItem[],
  raw: ReadonlySet<string>,
  max: number,
): number[] {
  return items.map((item) => {
    let n = 0;
    const saved = (take: number): boolean =>
      raw.has(takeFile(item.file, take, 'wav')) && raw.has(takeFile(item.file, take, 'json'));
    while (n < max && saved(n + 1)) n++;
    return n;
  });
}

/**
 * What "Use every take as is" ships (Brandon, Dec 20): each item with a take that isn't in the game
 * yet, in order, by its first take. Lines with no take and lines already shipped (picked, or shipped
 * by an earlier run) are left alone, so it never overwrites a pick.
 */
export function asIsPicks(
  items: readonly RecorderItem[],
  counts: readonly number[],
  shipped: readonly boolean[],
): { file: string; take: number }[] {
  return items.flatMap((item, i) =>
    (counts[i] ?? 0) >= 1 && !shipped[i] ? [{ file: item.file, take: 1 }] : [],
  );
}

/**
 * Where to start: the first item without all its takes (stopped part way through a line, the take
 * it was on). `takes.length` when every item has them.
 */
export function firstUnrecorded(takes: readonly number[], perLine: number): number {
  const at = takes.findIndex((n) => n < perLine);
  return at === -1 ? takes.length : at;
}

/** What's known about a take, saved beside it (its sidecar). */
export interface TakeMeta {
  file: string;
  voice: string;
  speaker: Speaker;
  say: string;
  note: string | null;
  take: number;
  recordedAt: string;
  sampleRate: number;
  lengthS: number;
  peakDb: number;
  clipped: boolean;
  mic: string;
  picked?: boolean;
}

/** A level (0 to 1 of full scale) in decibels, never below `floor`. */
export function toDb(level: number, floor: number): number {
  return level <= 0 ? floor : Math.max(floor, 20 * Math.log10(level));
}
