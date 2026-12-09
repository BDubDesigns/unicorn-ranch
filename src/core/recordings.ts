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

/** A line's recording (said without the hero's name, if it has it): `<id>.<ext>`. */
export function lineFile(line: VoiceLine, data: GameData): string {
  return `${line.id}.${data.voice.recordings.ext}`;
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
 * speaker's voice before or after it if the line has her name. Null when any of them isn't in
 * `files` (then its stand-in plays, and nothing is fetched).
 */
export function recordingOf(
  line: VoiceLine,
  files: ReadonlySet<string>,
  data: GameData,
): string[] | null {
  const own = lineFile(line, data);
  const place = namePlace(line);
  const parts =
    place === null
      ? [own]
      : place === 'first'
        ? [nameFile(line.who, data.hero.name, data), own]
        : [own, nameFile(line.who, data.hero.name, data)];
  return parts.every((file) => files.has(file)) ? parts : null;
}

/** Every file some line plays, as they'd be named (recorded or not). */
export function wantedFiles(data: GameData): Set<string> {
  const wanted = new Set<string>();
  for (const line of data.voice.lines) {
    wanted.add(lineFile(line, data));
    if (namePlace(line) !== null) wanted.add(nameFile(line.who, data.hero.name, data));
  }
  return wanted;
}

/** The files shipped that no line plays (a misspelt name, or a line since cut). */
export function strayFiles(files: Iterable<string>, data: GameData): string[] {
  const wanted = wantedFiles(data);
  return [...files].filter((file) => !wanted.has(file)).sort();
}

/** A line's words to record: the hero's name left out, marked where it goes. */
function wordsToRecord(line: VoiceLine): string {
  return line.words.replace('{name}', '(name)');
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
    `Where a line says (name), leave the name out, with a short pause where it goes: ${data.hero.name}'s name is its own file in the same voice (Names, at the end), spliced on as it plays. Notes in brackets are for whoever records the line.`,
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
      const file = lineFile(line, data);
      const likes = line.likes === undefined ? '' : ` (a unicorn whose favourite is ${line.likes})`;
      const when = `${voice.moments[line.on]}${likes}`;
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
  return `${out.join('\n')}\n`;
}
