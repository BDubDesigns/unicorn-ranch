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
  const parts = partsOf(line, data, fill);
  return parts.every((file) => files.has(file)) ? parts : null;
}

/** The files a line plays (see `recordingOf`), as they're named, recorded or not. */
export function partsOf(line: VoiceLine, data: GameData, fill?: Fill): string[] {
  const own = lineFile(line, data, fill);
  const place = namePlace(line);
  const said =
    place === null
      ? [own]
      : place === 'first'
        ? [nameFile(line.who, data.hero.name, data), own]
        : [own, nameFile(line.who, data.hero.name, data)];
  const spliced = splicedOf(line);
  return spliced === null || fill === undefined
    ? said
    : [...(onlyBlank(line) ? [] : said), fillFile(line.who, spliced, fill, data)];
}

/**
 * A unicorn's everyday line: one any unicorn says ("I'm thirsty!"), not a wild one's ask for the
 * treat it comes for (that one's only ever its own).
 */
export function everyday(line: VoiceLine): boolean {
  return line.who === 'unicorn' && line.likes === undefined;
}

/**
 * A unicorn's own take of a file (queue 39; Brandon, Dec 13, each unicorn in its own voice): the
 * file with the unicorn's name (lower case, dashes) before its extension. `thirsty.mp3` said by
 * Midnight is `thirsty.midnight.mp3`; her name in Midnight's voice, `names/unicorn-lara.midnight.mp3`.
 */
export function ownTake(file: string, look: string): string {
  const slug = look.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  return file.replace(/(\.[a-z0-9]+)$/, `.${slug}$1`);
}

/**
 * How fast a unicorn with no take of its own plays the shared one (her first unicorn's), so it
 * still sounds like itself: a foal at `pitched.foal`; any other moved `pitched.share` of the way
 * from her first's pitch to its own (its text-to-speech voice's), within `min` and `max`. A
 * recording's speed and pitch go together, so a deep voice is a slower one too.
 */
export function pitchedRate(look: string, foal: boolean, data: GameData): number {
  const { pitched } = data.voice.recordings;
  if (foal) return pitched.foal;
  const { speakers, unicorns } = data.voice.speech;
  const base = speakers.unicorn.pitch;
  const own = unicorns[look]?.pitch ?? base;
  const first = unicorns[data.unicorn.start]?.pitch ?? base;
  const rate = 1 + (own / first - 1) * pitched.share;
  return Math.min(pitched.max, Math.max(pitched.min, rate));
}

/**
 * What a line plays, said by a unicorn (`by`: which, and whether it's a foal) or by its speaker:
 * a unicorn's everyday line in its own takes if all of them are recorded; otherwise the shared
 * takes, a unicorn's pitched to it (`pitchedRate`; her first unicorn's own, as they are); null if
 * those aren't recorded either (its stand-in plays). `rate` is how fast they play.
 */
export function recordingFor(
  line: VoiceLine,
  files: ReadonlySet<string>,
  data: GameData,
  fill: Fill | undefined,
  by: { look: string; foal: boolean } | null,
): { files: string[]; rate: number } | null {
  const shared = recordingOf(line, files, data, fill);
  if (!everyday(line) || by === null || by.look === data.unicorn.start) {
    return shared && { files: shared, rate: 1 };
  }
  const own = partsOf(line, data, fill).map((file) => ownTake(file, by.look));
  if (own.every((file) => files.has(file))) return { files: own, rate: 1 };
  return shared && { files: shared, rate: pitchedRate(by.look, by.foal, data) };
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
    // Each cast unicorn's own takes of the everyday lines (and its name clip).
    if (everyday(line)) {
      for (const look of data.voice.recordings.cast) {
        for (const file of partsOf(line, data)) wanted.add(ownTake(file, look));
      }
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
    '6. Press the big button (or Space), wait a moment, say the line, wait a moment, press it again. One take a line: play it back, and Redo it right away if it was off, then go on to the next line.',
    '7. Watch the meter. "Too loud" in red: move back a little and redo it. "A bit quiet": lean in.',
    '8. Stop whenever you like: next time it picks up at the first line without a take. Skip and Back move around the list.',
    `9. Afterwards, each voice's Pick takes (or \`npm run voice:pick\`): press "Use every take as is" and every line with a take goes in the game (it leaves lines already in the game alone; to change one of those, Redo it and press its Use take). Each is trimmed, evened out to the same loudness as every other line, and put in the game (a ✓ below).`,
    '',
    `The raw takes (WAV, with a note of each beside it) are kept beside the repo, in \`${data.recorder.raw.replace(/^\.\.\//, '')}/\`, never in the game.`,
  ];
  // Dad first, then the rest in their order.
  const order: Speaker[] = ['narrator', ...speakers.filter((who) => who !== 'narrator')];
  for (const who of order) {
    // A unicorn's lines by who says them (her first unicorn, each wild or cast one: queue 39).
    if (who === 'unicorn') {
      out.push(...unicornSections(data, done));
      continue;
    }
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
      const label = who === 'unicorn' ? data.recorder.firstUnicorn : voice.cast[who];
      out.push(
        `| \`${file}\` | ${label} | ${data.hero.name} | Spliced into ${ids} | ${done(file)} |`,
      );
      // Each cast unicorn's own take of it, for its own lines.
      if (who !== 'unicorn') continue;
      for (const look of voice.recordings.cast) {
        const own = ownTake(file, look);
        const name = data.herd[look]?.name ?? look;
        out.push(
          `| \`${own}\` | ${name} | ${data.hero.name} | Spliced into ${ids}, said by ${name} | ${done(own)} |`,
        );
      }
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

/**
 * The recording list's unicorn sections, by who says them (queue 39): her first unicorn's (every
 * unicorn's everyday lines, the shared takes), then each wild unicorn's or cast one's: a cast one's
 * own takes of the everyday lines, then its own lines asking for its treat.
 */
function unicornSections(data: GameData, done: (file: string) => string): string[] {
  const { voice } = data;
  const out: string[] = [];
  const header = (title: string): void => {
    out.push('', `## ${title}`, '');
    out.push('| File | Who | Words | When it plays | Recorded |');
    out.push('| --- | --- | --- | --- | --- |');
  };
  const row = (file: string, who: string, line: VoiceLine): void => {
    const likes = line.likes === undefined ? '' : ` (a unicorn whose favourite is ${line.likes})`;
    const when = `${voice.moments[line.on]}${likes}`;
    out.push(`| \`${file}\` | ${who} | ${wordsToRecord(line)} | ${when} | ${done(file)} |`);
  };
  // Whose a line asking for a treat is: the wild unicorn that comes for it (else her first's).
  const owner = (line: VoiceLine): string | null =>
    line.likes === undefined
      ? null
      : (data.wild.arrivals.find((a) => a.brings === line.likes)?.look ?? null);
  const lines = voice.lines.filter((line) => line.who === 'unicorn' && !onlyBlank(line));
  const first = data.recorder.firstUnicorn;
  header(first);
  for (const line of lines) if (owner(line) === null) row(lineFile(line, data), first, line);
  const { cast } = voice.recordings;
  for (const look of new Set([...data.wild.arrivals.map((a) => a.look), ...cast])) {
    const own = lines.filter((line) => owner(line) === look);
    const isCast = cast.includes(look);
    if (!isCast && own.length === 0) continue;
    const name = data.herd[look]?.name ?? look;
    header(isCast ? `${name} (her own voice)` : name);
    if (isCast) {
      for (const line of lines.filter(everyday))
        row(ownTake(lineFile(line, data), look), name, line);
    }
    for (const line of own) row(lineFile(line, data), name, line);
  }
  return out;
}
