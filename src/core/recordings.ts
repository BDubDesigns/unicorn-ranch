import { speakers, type GameData, type Speaker, type VoiceLine } from '../data';

/**
 * The voice's recordings: which recorded files a line plays, if it has them, and the list of every
 * file to record. Plain data, no sound: `files` is the list of files shipped with the game (paths
 * inside `public/<recordings.dir>`, made as it builds), and the player (src/audio/voice.ts) plays
 * what these pick.
 */

/** Where the hero's name goes in a line: first ("{name}, I'm thirsty!"), last, or nowhere. */
export function namePlace(line: VoiceLine): 'first' | 'last' | null {
  if (line.words.startsWith('{name}, ')) return 'first';
  if (/, \{name\}[.!?]?$/.test(line.words)) return 'last';
  return null;
}

/**
 * What fills a line's blank, as it's said: a story sum's number of apples (`{n}`), a word
 * (`{word}`), or a letter whose sound it says (`{sound}`).
 */
export type Fill = number | string;

/** Whether a line says a number of apples (a story sum's: one take per number, `<id>-<n>`). */
export function counted(line: VoiceLine): boolean {
  return line.words.includes('{n}');
}

/**
 * The blank a words lesson's line ends with, spliced on as it plays (as her name is): a word
 * (`{word}`), or a letter's sound (`{sound}`). Null for any other line.
 */
export function splicedOf(line: VoiceLine): 'word' | 'sound' | null {
  if (line.words.includes('{word}')) return 'word';
  if (line.words.includes('{sound}')) return 'sound';
  return null;
}

/** Whether a line is nothing but its blank (a tile's letter sound): it has no file of its own. */
function onlyBlank(line: VoiceLine): boolean {
  return /^\{(word|sound)\}$/.test(line.words);
}

/**
 * Everything a line with a blank can say: each number of apples, each word, or each letter (its
 * sound); null for a line said one way.
 */
export function fillsOf(line: VoiceLine, data: GameData): Fill[] | null {
  if (counted(line)) return countsOf(data);
  const spliced = splicedOf(line);
  if (spliced === 'word') return data.school.words.list.map((w) => w.word);
  if (spliced === 'sound') return Object.keys(data.school.words.sounds);
  return null;
}

/** The numbers a story sum's line can say: 1 to the most apples any sum puts on her desk. */
export function countsOf(data: GameData): number[] {
  const most = Math.max(...data.school.maths.ladder.map((rung) => rung.most));
  return Array.from({ length: most }, (_, i) => i + 1);
}

/**
 * A line's recording (said without the hero's name, or its word or sound, if it has them):
 * `<id>.<ext>`; a story sum's line, a take for each number of apples it says: `<id>-<n>.<ext>`.
 */
export function lineFile(line: VoiceLine, data: GameData, fill?: Fill): string {
  const take = counted(line) && fill !== undefined ? `-${String(fill)}` : '';
  return `${line.id}${take}.${data.voice.recordings.ext}`;
}

/**
 * A word, or a letter's sound, said by a speaker, to splice onto the end of its lines:
 * `<words>/<speaker>-<word>.<ext>` or `<sounds>/<speaker>-<letter>.<ext>`.
 */
export function fillFile(who: Speaker, kind: 'word' | 'sound', fill: Fill, data: GameData): string {
  const { words, sounds, ext } = data.voice.recordings;
  return `${kind === 'word' ? words : sounds}/${who}-${String(fill)}.${ext}`;
}

/**
 * A name said by a speaker, to splice into its lines: `<names>/<speaker>-<name>.<ext>`, the name in
 * lower case with dashes for anything but letters and digits ("Mary Jo" is "mary-jo").
 */
export function nameFile(who: Speaker, name: string, data: GameData): string {
  const { names, ext } = data.voice.recordings;
  const slug = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${names}/${who}-${slug}.${ext}`;
}

/**
 * The recorded files a line plays, one after another: its own, with the hero's name in its
 * speaker's voice before or after it if the line has her name; a story sum's line, its take for
 * `fill` apples; a words lesson's line, with the word or sound (`fill`) in its speaker's voice
 * spliced on the end (a line that's only the sound is only that). Null when any of them isn't in
 * `files` (then its stand-in plays, and nothing is fetched).
 */
export function recordingOf(
  line: VoiceLine,
  files: ReadonlySet<string>,
  data: GameData,
  fill?: Fill,
): string[] | null {
  const own = lineFile(line, data, fill);
  const place = namePlace(line);
  const said =
    place === null
      ? [own]
      : place === 'first'
        ? [nameFile(line.who, data.hero.name, data), own]
        : [own, nameFile(line.who, data.hero.name, data)];
  const spliced = splicedOf(line);
  const parts =
    spliced === null || fill === undefined
      ? said
      : [...(onlyBlank(line) ? [] : said), fillFile(line.who, spliced, fill, data)];
  return parts.every((file) => files.has(file)) ? parts : null;
}

/** Every file some line plays, as they'd be named (recorded or not). */
export function wantedFiles(data: GameData): Set<string> {
  const wanted = new Set<string>();
  for (const line of data.voice.lines) {
    if (counted(line)) for (const n of countsOf(data)) wanted.add(lineFile(line, data, n));
    else if (!onlyBlank(line)) wanted.add(lineFile(line, data));
    if (namePlace(line) !== null) wanted.add(nameFile(line.who, data.hero.name, data));
    const spliced = splicedOf(line);
    for (const fill of spliced ? (fillsOf(line, data) ?? []) : []) {
      if (spliced) wanted.add(fillFile(line.who, spliced, fill, data));
    }
  }
  return wanted;
}

/** The files shipped that no line plays (a misspelt name, or a line since cut). */
export function strayFiles(files: Iterable<string>, data: GameData): string[] {
  const wanted = wantedFiles(data);
  return [...files].filter((file) => !wanted.has(file)).sort();
}

/** A line's words to record: the hero's name, a word or a sound left out, marked where it goes. */
function wordsToRecord(line: VoiceLine): string {
  return line.words
    .replace('{name}', '(name)')
    .replace('{word}', '(word)')
    .replace('{sound}', '(sound)');
}

/**
 * A line's words with its blank filled: `fill` apples ("one apple" in its own words), a word, or a
 * letter's sound (as it's spelt to be said: `school.words.sounds`). The hero's name is left as is.
 */
export function filledWords(line: VoiceLine, data: GameData, fill?: Fill): string {
  if (fill === 1 && line.one !== undefined) return line.one;
  if (fill === undefined) return line.words.replace(/\{(n|word|sound)\}/g, '');
  const sound = data.school.words.sounds[String(fill)] ?? String(fill);
  return line.words
    .replace('{n}', String(fill))
    .replace('{word}', String(fill))
    .replace('{sound}', sound);
}

/**
 * The recording list (Markdown): a table per speaker (Dad first), a row per line with its file,
 * who says it, the words, when it plays and whether it's recorded; then the names to splice in.
 */
export function recordingList(data: GameData, files: ReadonlySet<string>): string {
  const { voice } = data;
  const { dir, ext } = voice.recordings;
  const done = (file: string): string => (files.has(file) ? '✓' : '');
  const out: string[] = [
    '# Recording list',
    '',
    `Every voice line in the game, made from \`src/data/voice.ts\` by \`npm run voice:list\` (don't edit it by hand). Each recording is a file in \`public/${dir}/\`, named as below: an ${ext} file, mono. A line with no file is read out by the browser's text-to-speech until it has one, so record them in any order.`,
    '',
    `Where a line says (name), leave the name out, with a short pause where it goes: ${data.hero.name}'s name is its own file in the same voice (Names, at the end), spliced on as it plays. Lines that end in (word) or (sound) work the same way: record the line without it, and each word and letter sound once (Words and Letter sounds, at the end). Notes in brackets are for whoever records the line.`,
    '',
    '## How to record',
    '',
    '1. On the laptop, in the repo: `npm run voice:record`. A page opens in the browser (it works with no internet).',
    "2. Pick who's at the mic. Each person records only their own voice's lines. It starts at the first line with no takes yet.",
    '3. A quiet room: no TV, no fridge or fan humming, windows shut, phones on silent. Soft things round you (a sofa, curtains) stop the echo.',
    `4. Sit a hand's width from the mic, a little off to one side (so "p" and "b" don't pop), and keep that distance for every line.`,
    '5. Say the big words as the character, with feeling. A note in brackets says how. "⏸ name" means leave the name out, with a short pause where it goes.',
    '6. Press the big button (or Space), wait a moment, say the line, wait a moment, press it again. Two takes a line, then it moves on. Play a take back, and Redo it if it was off.',
    '7. Watch the meter. "Too loud" in red: move back a little and redo it. "A bit quiet": lean in.',
    '8. Stop whenever you like: next time it picks up at the first line without both takes. Skip and Back move around the list.',
    `9. Afterwards, each voice's Pick takes (or \`npm run voice:pick\`): play both takes and choose one. It's trimmed, evened out to the same loudness as every other line, and put in the game (a ✓ below).`,
    '',
    `The raw takes (WAV, with a note of each beside it) are kept beside the repo, in \`${data.recorder.raw.replace(/^\.\.\//, '')}/\`, never in the game.`,
  ];
  // Dad first, then the rest in their order.
  const order: Speaker[] = ['narrator', ...speakers.filter((who) => who !== 'narrator')];
  for (const who of order) {
    const lines = voice.lines.filter((line) => line.who === who);
    if (lines.length === 0) continue;
    out.push('', `## ${voice.cast[who]}`, '');
    out.push('| File | Who | Words | When it plays | Recorded |');
    out.push('| --- | --- | --- | --- | --- |');
    for (const line of lines) {
      if (counted(line)) {
        // A take for each number of apples it can say.
        for (const n of countsOf(data)) {
          const file = lineFile(line, data, n);
          const when = `${voice.moments[line.on]} (${String(n)})`;
          const words = wordsToRecord({ ...line, words: filledWords(line, data, n) });
          out.push(`| \`${file}\` | ${voice.cast[who]} | ${words} | ${when} | ${done(file)} |`);
        }
        continue;
      }
      // Only a sound: nothing of its own to record (see Letter sounds).
      if (onlyBlank(line)) continue;
      const file = lineFile(line, data);
      const likes = line.likes === undefined ? '' : ` (a unicorn whose favourite is ${line.likes})`;
      const about =
        line.about === undefined ? '' : ` (${data.herd[line.about]?.name ?? line.about})`;
      const when = `${voice.moments[line.on]}${likes}${about}`;
      out.push(
        `| \`${file}\` | ${voice.cast[who]} | ${wordsToRecord(line)} | ${when} | ${done(file)} |`,
      );
    }
  }
  const named = order.filter((who) =>
    voice.lines.some((line) => line.who === who && namePlace(line) !== null),
  );
  if (named.length > 0) {
    out.push('', '## Names', '');
    out.push('| File | Who | Words | When it plays | Recorded |');
    out.push('| --- | --- | --- | --- | --- |');
    for (const who of named) {
      const file = nameFile(who, data.hero.name, data);
      const ids = voice.lines
        .filter((line) => line.who === who && namePlace(line) !== null)
        .map((line) => `\`${line.id}\``)
        .join(', ');
      out.push(
        `| \`${file}\` | ${voice.cast[who]} | ${data.hero.name} | Spliced into ${ids} | ${done(file)} |`,
      );
    }
  }
  // The words and letter sounds spliced onto the end of a words lesson's lines, each recorded
  // once by each speaker who says them.
  for (const [kind, title] of [
    ['word', 'Words'],
    ['sound', 'Letter sounds'],
  ] as const) {
    const saying = order.filter((who) =>
      voice.lines.some((line) => line.who === who && splicedOf(line) === kind),
    );
    if (saying.length === 0) continue;
    out.push('', `## ${title}`, '');
    out.push('| File | Who | Words | When it plays | Recorded |');
    out.push('| --- | --- | --- | --- | --- |');
    for (const who of saying) {
      const lines = voice.lines.filter((line) => line.who === who && splicedOf(line) === kind);
      const ids = lines.map((line) => `\`${line.id}\``).join(', ');
      for (const fill of lines[0] ? (fillsOf(lines[0], data) ?? []) : []) {
        const file = fillFile(who, kind, fill, data);
        const words =
          kind === 'word'
            ? String(fill)
            : `${data.school.words.sounds[String(fill)] ?? ''} (the sound of ${String(fill)})`;
        out.push(
          `| \`${file}\` | ${voice.cast[who]} | ${words} | Spliced into ${ids} | ${done(file)} |`,
        );
      }
    }
  }
  return `${out.join('\n')}\n`;
}
