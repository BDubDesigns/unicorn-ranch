import {
  subjects,
  type GameData,
  type LessonTrigger,
  type MathsRung,
  type Subject,
  type SumKind,
  type Word,
  type WordKind,
  type WordRung,
} from '../data';
import { inS, outS, type Passage } from './door';
import { Rng } from './rng';

/**
 * The owl's lessons (queue item 18): the rules only, no drawing. A lesson is a few story sums told
 * by John Owliver: apples come onto her desk as he tells it ("You have 2 apples", then "you get 3
 * more" and 3 more pop up beside them), or her unicorn in class eats some ("munch, munch"), and she
 * taps one of three big numbers. A wrong one is "Hoo, try again!", never a fail; every lesson ends
 * with a gold star, hers to tap: it swoops into her sticker book, which opens for her to make it a
 * sticker; with the book shut, the owl asks if she'd like another (Brandon, Dec 9: "so she doesn't
 * have to leave school and come back"). Quietly adaptive: two right in a row steps up the subject's
 * ladder, a miss steps down, saved per subject. In and out by the schoolhouse door, as the barn's
 * (door.ts).
 *
 * Maths and words take turns, a lesson each (Brandon, Dec 10: "Take turns, then build"): she doesn't
 * choose, and the turn is saved. A words lesson is the same 3 questions, star and ladder, its
 * questions one of three kinds: first sounds ("Which one starts with buh?", three pictures to tap),
 * reading (a word big on her desk, three pictures: its own, a rhyme and another word) and spelling
 * (a picture, and she drags letter tiles into its slots).
 */

/**
 * A story sum: its kind, the apples she `have`s to start with, how many come (`add`) or her
 * unicorn eats (`take`), the `answer`, and the big number buttons to choose from, in order (the
 * answer one of them).
 */
export interface Sum {
  kind: SumKind;
  have: number;
  change: number;
  answer: number;
  choices: number[];
}

/**
 * The number buttons for an answer: `maths.choices` different numbers in order, the answer one of
 * them, the others picked at random from those within `maths.near` of it (never below 0 or above
 * `maths.highest`).
 */
export function choicesFor(answer: number, rng: Rng, data: GameData): number[] {
  const { near, highest, choices } = data.school.maths;
  const others: number[] = [];
  for (let n = Math.max(0, answer - near); n <= Math.min(highest, answer + near); n++) {
    if (n !== answer) others.push(n);
  }
  const picked: number[] = [answer];
  while (picked.length < choices && others.length > 0) {
    const [n] = others.splice(rng.int(0, others.length - 1), 1);
    if (n !== undefined) picked.push(n);
  }
  return picked.sort((a, b) => a - b);
}

/**
 * A story sum from a rung of the maths ladder (one of its kinds, at random): an adding sum's total
 * no more than `most`, a take-away starting with no more than `most`, each starting with and
 * changing by at least `maths.fewest`, a take-away leaving at least `maths.fewestLeft`. Never the
 * same sum as `last`, so two in a row are told differently.
 */
export function makeSum(rung: MathsRung, rng: Rng, data: GameData, last: Sum | null = null): Sum {
  const { fewest, fewestLeft } = data.school.maths;
  const make = (): Omit<Sum, 'choices'> => {
    const kind = rng.pick(rung.kinds);
    if (kind === 'add') {
      const total = rng.int(fewest * 2, rung.most);
      const have = rng.int(fewest, total - fewest);
      return { kind, have, change: total - have, answer: total };
    }
    const have = rng.int(fewest + fewestLeft, rung.most);
    const change = rng.int(fewest, have - fewestLeft);
    return { kind, have, change, answer: have - change };
  };
  let sum = make();
  const same = (s: Omit<Sum, 'choices'>): boolean =>
    last !== null && s.kind === last.kind && s.have === last.have && s.change === last.change;
  // A few goes at a different one: a rung with only one sum in it (there's none) would keep it.
  for (let tries = 0; tries < 8 && same(sum); tries++) sum = make();
  return { ...sum, choices: choicesFor(sum.answer, rng, data) };
}

/**
 * A words question: its `kind`, the `word` it's about, and what she chooses from, in order: for
 * first sounds and reading, the words whose pictures are offered (`word` one of them); for
 * spelling, the letter tiles (the word's letters and spares, shuffled).
 */
export interface WordTask {
  kind: WordKind;
  word: string;
  choices: string[];
}

/** A lesson's question: a story sum, or a words question. */
export type Task = Sum | WordTask;

/** Whether a question is a story sum (or else a words question). */
export function isSum(task: Task): task is Sum {
  return task.kind === 'add' || task.kind === 'take';
}

/** The story sum a lesson's on, or null in a words lesson. */
export function sumOf(lesson: LessonState | null): Sum | null {
  return lesson && isSum(lesson.task) ? lesson.task : null;
}

/** The words question a lesson's on, or null in a maths lesson. */
export function wordOf(lesson: LessonState | null): WordTask | null {
  return lesson && !isSum(lesson.task) ? lesson.task : null;
}

/** A word in the list, by itself. */
function entryOf(word: string, data: GameData): Word {
  const entry = data.school.words.list.find((w) => w.word === word);
  if (!entry) throw new Error(`No word "${word}"`);
  return entry;
}

/** Whether two words may be offered side by side (neither's picture could be taken for the other's). */
function apart(a: Word, b: Word): boolean {
  return a.word !== b.word && !a.notWith.includes(b.word) && !b.notWith.includes(a.word);
}

/**
 * First sounds' pictures: the word's, and others starting with a different letter from it and
 * from each other (so only one starts with the sound), never one kept apart from it; shuffled.
 */
export function soundChoices(word: string, rng: Rng, data: GameData): string[] {
  const { list, choices } = data.school.words;
  const entry = entryOf(word, data);
  const picked = [entry];
  for (const other of rng.shuffle(list)) {
    if (picked.length >= choices) break;
    if (picked.some((p) => p.word[0] === other.word[0] || !apart(p, other))) continue;
    picked.push(other);
  }
  return rng.shuffle(picked.map((p) => p.word));
}

/**
 * Reading's pictures: the word's, a rhyme from its family where there is one (cat and hat: she has
 * to read its first letter), and the rest other words from other families (so she reads the whole
 * word), none kept apart from it or each other; shuffled.
 */
export function readChoices(word: string, rng: Rng, data: GameData): string[] {
  const { list, choices } = data.school.words;
  const entry = entryOf(word, data);
  const picked = [entry];
  const fits = (other: Word): boolean => picked.every((p) => apart(p, other));
  const rhyme = rng.shuffle(list).find((w) => w.family === entry.family && fits(w));
  if (rhyme) picked.push(rhyme);
  for (const other of rng.shuffle(list)) {
    if (picked.length >= choices) break;
    if (other.family === entry.family || !fits(other)) continue;
    picked.push(other);
  }
  return rng.shuffle(picked.map((p) => p.word));
}

/**
 * Spelling's tiles: the word's letters and `spares` others (the first, where it can be, the first
 * letter of a rhyme, so the first sound is what she listens for; the rest any other letter in the
 * words), shuffled, never laid out spelling the word already.
 */
export function tilesFor(word: string, rng: Rng, data: GameData): string[] {
  const { list, spares } = data.school.words;
  const entry = entryOf(word, data);
  const others = (letter: string | undefined): letter is string =>
    letter !== undefined && !word.includes(letter);
  const extra: string[] = [];
  const rhymes = rng.shuffle(list.filter((w) => w.family === entry.family && w.word !== word));
  const rhymeFirst = rhymes.map((w) => w.word[0]).find(others);
  if (rhymeFirst && spares > 0) extra.push(rhymeFirst);
  const letters = [...new Set(list.flatMap((w) => Array.from(w.word)))];
  for (const letter of rng.shuffle(letters)) {
    if (extra.length >= spares) break;
    if (others(letter) && !extra.includes(letter)) extra.push(letter);
  }
  const tiles = [...Array.from(word), ...extra];
  let laid = rng.shuffle(tiles);
  for (let tries = 0; tries < 8 && laid.join('').startsWith(word); tries++)
    laid = rng.shuffle(tiles);
  return laid;
}

/**
 * A words question from a rung of the word ladder: a word at random, never the one asked about
 * last (nor, for first sounds, one starting with the same letter), with its pictures or tiles.
 */
export function makeWordTask(
  rung: WordRung,
  rng: Rng,
  data: GameData,
  last: WordTask | null = null,
): WordTask {
  const { list } = data.school.words;
  const fresh = list.filter(
    (w) => w.word !== last?.word && (rung.kind !== 'sound' || w.word[0] !== last?.word[0]),
  );
  const word = rng.pick(fresh.length > 0 ? fresh : list).word;
  const choices =
    rung.kind === 'sound'
      ? soundChoices(word, rng, data)
      : rung.kind === 'read'
        ? readChoices(word, rng, data)
        : tilesFor(word, rng, data);
  return { kind: rung.kind, word, choices };
}

/** Where she is on one subject's ladder (its rung's index), and how many right in a row. */
export interface Progress {
  rung: number;
  streak: number;
}

/**
 * Her school: where she is in each subject, whose turn it is next (an index in `school.turns`), and
 * the gold stars she's earned (never spent).
 */
export interface SchoolState {
  progress: Record<Subject, Progress>;
  turn: number;
  /**
   * Every gold star she's earned. The sticker book (queue item 9) turns each into a sticker: the
   * ones it hasn't yet are hers to place.
   */
  stars: number;
}

/** A new pupil: on each ladder's starting rung, the first turn's subject next, no stars yet. */
export function newSchool(data: GameData): SchoolState {
  const { maths, words } = data.school;
  return {
    progress: { maths: { rung: maths.start, streak: 0 }, words: { rung: words.start, streak: 0 } },
    turn: 0,
    stars: 0,
  };
}

/** The subject whose turn it is next. */
export function subjectNow(school: SchoolState, data: GameData): Subject {
  const { turns } = data.school;
  const subject = turns[school.turn % turns.length];
  if (!subject) throw new Error('No subjects take turns');
  return subject;
}

/** Her school with the next subject's turn up (a lesson's just started). */
export function nextTurn(school: SchoolState, data: GameData): SchoolState {
  return { ...school, turn: (school.turn + 1) % data.school.turns.length };
}

/**
 * Her school with the next lesson set to a rung (by its id, on either ladder): that subject's turn
 * next, on that rung (for the tests, and links to try one step: `?lesson=spelling`). Null for a
 * rung there isn't, or a subject that never takes a turn.
 */
export function nextLessonOn(school: SchoolState, id: string, data: GameData): SchoolState | null {
  const { turns } = data.school;
  for (const subject of subjects) {
    const rung = data.school[subject].ladder.findIndex((r) => r.id === id);
    const turn = turns.indexOf(subject);
    if (rung < 0 || turn < 0) continue;
    return {
      ...school,
      turn,
      progress: { ...school.progress, [subject]: { rung, streak: 0 } },
    };
  }
  return null;
}

/** How many rungs a subject's ladder has. */
export function rungsOf(subject: Subject, data: GameData): number {
  return data.school[subject].ladder.length;
}

/**
 * Quietly adaptive: after a question she got right first time (`right`), or missed (any wrong tap
 * first), where she is on a ladder of `rungs`. `upAfter` right in a row steps up one (and the
 * count starts again); a miss steps down one; never off either end.
 */
export function afterAnswer(
  progress: Progress,
  right: boolean,
  rungs: number,
  upAfter: number,
): Progress {
  if (!right) return { rung: Math.max(0, progress.rung - 1), streak: 0 };
  const streak = progress.streak + 1;
  if (streak < upAfter) return { rung: progress.rung, streak };
  return { rung: Math.min(rungs - 1, progress.rung + 1), streak: 0 };
}

/**
 * Where a lesson is: coming in through the door (it swings open, she steps in, the fade), the
 * owl's hello; in each words question, its card popping onto her desk as the owl asks (`show`),
 * then her pictures or tiles up (`ask`); in each story sum, the apples she has coming, then more coming (adding) or her
 * unicorn getting hungry and munching (taking away), the owl asking (waiting for her tap), and
 * cheering a right answer; then the gold star (waiting for her tap), its swoop into her sticker
 * book, the book open (waiting for her to shut it), another lesson or the door (waiting for her),
 * and going out through the door (the fade, her step out, the door shutting behind her).
 */
export type Phase =
  | 'in'
  | 'hello'
  | 'show'
  | 'have'
  | 'more'
  | 'hungry'
  | 'munch'
  | 'ask'
  | 'right'
  | 'star'
  | 'swoop'
  | 'book'
  | 'done'
  | 'out';

/**
 * A lesson in the schoolhouse: its subject, the unicorn she brought (a name in the herd), which
 * question it's on (from 0) and its `task` (a sum or a words question), where it is and for how
 * long (s of play), whether she's missed this question (a wrong number, picture or tile), how many
 * wrong taps or drops it's had (each wobbles), what she tapped last (a sum's number, or the index
 * of a picture or tile; or null), and in spelling which tile is in each of the word's slots (by
 * index; empty for other questions).
 */
export interface LessonState {
  subject: Subject;
  classmate: string;
  question: number;
  task: Task;
  phase: Phase;
  s: number;
  missed: boolean;
  wrong: number;
  tapped: number | null;
  slots: (number | null)[];
}

/** Where she is on a subject's ladder (its rung's index, kept on the ladder). */
export function rungAt(school: SchoolState, subject: Subject, data: GameData): number {
  return Math.min(Math.max(school.progress[subject].rung, 0), rungsOf(subject, data) - 1);
}

/** The rung she's on in the maths ladder. */
export function rungOf(school: SchoolState, data: GameData): MathsRung {
  const rung = data.school.maths.ladder[rungAt(school, 'maths', data)];
  if (!rung) throw new Error('The maths ladder is empty');
  return rung;
}

/** The rung she's on in the word ladder. */
export function wordRungOf(school: SchoolState, data: GameData): WordRung {
  const rung = data.school.words.ladder[rungAt(school, 'words', data)];
  if (!rung) throw new Error('The word ladder is empty');
  return rung;
}

/** A question in a subject from where she is on its ladder, never the same as the `last`. */
export function makeTask(
  subject: Subject,
  school: SchoolState,
  rng: Rng,
  data: GameData,
  last: Task | null = null,
): Task {
  if (subject === 'maths') {
    return makeSum(rungOf(school, data), rng, data, last && isSum(last) ? last : null);
  }
  return makeWordTask(wordRungOf(school, data), rng, data, last && !isSum(last) ? last : null);
}

/** Spelling's slots for a question, all empty (none for any other question). */
function slotsFor(task: Task): (number | null)[] {
  return task.kind === 'spell' ? Array.from(task.word, () => null) : [];
}

/** A question's first phase: a sum starts with her apples, a words question with its card. */
function opening(task: Task): Phase {
  return isSum(task) ? 'have' : 'show';
}

/**
 * A lesson starting: in through the door, with this unicorn, in the subject whose turn it is (see
 * `nextTurn`: the turn moves on as it starts), its first question from her rung.
 */
export function newLesson(
  school: SchoolState,
  classmate: string,
  rng: Rng,
  data: GameData,
): LessonState {
  const subject = subjectNow(school, data);
  const task = makeTask(subject, school, rng, data);
  return {
    subject,
    classmate,
    question: 0,
    task,
    phase: 'in',
    s: 0,
    missed: false,
    wrong: 0,
    tapped: null,
    slots: slotsFor(task),
  };
}

/**
 * How long a phase lasts (s of play), or null for one that waits for her (asking, her star, her
 * sticker book, the door).
 */
export function phaseLength(lesson: LessonState, data: GameData): number | null {
  const { pace } = data.school;
  const sum = sumOf(lesson);
  switch (lesson.phase) {
    case 'in':
      return inS(data.school.door);
    case 'out':
      return outS(data.school.door);
    case 'hello':
      return pace.helloS;
    case 'show':
      return pace.showS;
    case 'have':
      return pace.firstS + (sum?.have ?? 0) * pace.appleS + pace.afterS;
    case 'more':
      return pace.firstS + (sum?.change ?? 0) * pace.appleS + pace.afterS;
    case 'hungry':
      return pace.hungryS;
    case 'munch':
      return (sum?.change ?? 0) * appleEatenS(data) + pace.afterS;
    case 'right':
      return pace.rightS;
    case 'swoop':
      return swoopS(data);
    case 'ask':
    case 'star':
    case 'book':
    case 'done':
      return null;
  }
}

/** Her gold star's swoop into the 📖, from her tap to the book opening: squash, flight, landing. */
export function swoopS(data: GameData): number {
  const { squashS, flyS, landS } = data.school.star;
  return squashS + flyS + landS;
}

/** Whether her gold star's there to be tapped (it's popped in, and not been tapped yet). */
export function starReady(lesson: LessonState | null, data: GameData): boolean {
  return lesson?.phase === 'star' && lesson.s >= data.school.star.readyS;
}

/**
 * She taps her gold star (anywhere on the screen counts): it swoops off into her sticker book.
 * Not there to be tapped yet (or any more), a tap does nothing.
 */
export function collectStar(lesson: LessonState, data: GameData): LessonState {
  return starReady(lesson, data) ? { ...lesson, phase: 'swoop', s: 0 } : lesson;
}

/**
 * Her sticker book's shut after the gold star: the owl asks if she'd like another lesson. The book
 * shut at any other time (she opened it from the 📖 mid-lesson), the lesson just goes on.
 */
export function bookShut(lesson: LessonState): LessonState {
  return lesson.phase === 'book' ? { ...lesson, phase: 'done', s: 0 } : lesson;
}

/** How long her unicorn takes over each apple it eats: reaching it, munching, and gulping it down. */
export function appleEatenS(data: GameData): number {
  const { reachS, chewS, gulpS } = data.school.pace.munch;
  return reachS + chewS + gulpS;
}

/** Whether her answer buttons are up (the owl's asked), and so can be tapped. */
export function asking(lesson: LessonState | null): boolean {
  return lesson?.phase === 'ask';
}

/**
 * The apples on her desk as the story's told: how many of the ones she has are there, how many
 * more have come beside them, and how many of hers her unicorn's eaten. Each comes `pace.appleS`
 * after the last (the first `pace.firstS` into the owl's line); each eaten one is gone once it's
 * been gulped down (see `eating`); cleared for the gold star.
 */
export function applesShown(
  lesson: LessonState | null,
  data: GameData,
): { have: number; more: number; eaten: number } {
  const none = { have: 0, more: 0, eaten: 0 };
  const sum = sumOf(lesson);
  if (!lesson || !sum) return none;
  const { pace } = data.school;
  const { phase, s } = lesson;
  const come = (most: number): number =>
    Math.min(most, Math.max(0, Math.floor((s - pace.firstS) / pace.appleS) + 1));
  const all = { have: sum.have, more: 0, eaten: 0 };
  switch (phase) {
    case 'have':
      return { ...none, have: come(sum.have) };
    case 'more':
      return { ...all, more: come(sum.change) };
    case 'hungry':
      return all;
    case 'munch':
      return {
        ...all,
        eaten: Math.min(sum.change, Math.max(0, Math.floor(s / appleEatenS(data)))),
      };
    case 'ask':
    case 'right':
      return sum.kind === 'add' ? { ...all, more: sum.change } : { ...all, eaten: sum.change };
    default:
      return none;
  }
}

/**
 * The apple she has that her unicorn eats `k`th (from 0): the last of hers first, then the one
 * before it (the desk lays the last nearest it).
 */
export function eatenApple(sum: Sum, k: number): number {
  return sum.have - 1 - k;
}

/**
 * In a take-away, the apple her unicorn's eating now (its index among hers) and how far into it:
 * reaching its muzzle down to it, munching it, or gulping it down (it shrinks into its mouth), each
 * `t` of the way through (0 to 1). Null while it isn't eating one.
 */
export function eating(
  lesson: LessonState | null,
  data: GameData,
): { apple: number; step: 'reach' | 'chew' | 'gulp'; t: number } | null {
  const sum = sumOf(lesson);
  if (lesson?.phase !== 'munch' || !sum) return null;
  const each = appleEatenS(data);
  const k = Math.floor(lesson.s / each);
  if (k < 0 || k >= sum.change) return null;
  const { reachS, chewS, gulpS } = data.school.pace.munch;
  const into = lesson.s - k * each;
  const apple = eatenApple(sum, k);
  if (into < reachS) return { apple, step: 'reach', t: into / reachS };
  if (into < reachS + chewS) return { apple, step: 'chew', t: (into - reachS) / chewS };
  return { apple, step: 'gulp', t: Math.min(1, (into - reachS - chewS) / gulpS) };
}

/**
 * Going through the schoolhouse door: in (as the lesson starts), out (as it ends), or inside (the
 * rest of it). See door.ts.
 */
export function lessonPassage(lesson: LessonState | null): Passage | null {
  if (!lesson) return null;
  if (lesson.phase === 'in' || lesson.phase === 'out') return { way: lesson.phase, s: lesson.s };
  return { way: 'inside', s: 0 };
}

/**
 * A moment in a lesson to say a line for: the moment (see `lessonTriggers`), the lesson's
 * subject (some lines are for one subject's lessons), and what fills the line's blank: a story
 * sum's number of apples (`{n}`), a word (`{word}`), or a letter whose sound it says (`{sound}`).
 */
export interface LessonMoment {
  on: LessonTrigger;
  subject: Subject;
  fill?: number | string;
}

/**
 * What the lesson says next, from one state of it to the next (a frame apart): its moments (see
 * `LessonMoment`). None when nothing new has happened. A words question's card comes with the
 * owl's question: a first sound's is the word's first letter, said as its sound; spelling's says
 * the word (reading's never does: she reads it). Got right, he says the word. Her gold star waiting untapped, the owl nudges her once, as it's waited
 * `star.nudgeAfterS`, and never again for that star (its pulse is the reminder after that).
 */
export function lessonMoments(
  before: LessonState | null,
  after: LessonState | null,
  data: GameData,
): LessonMoment[] {
  if (!after) return [];
  const found: LessonMoment[] = [];
  const { subject, task } = after;
  const say = (on: LessonTrigger, fill?: number | string): void => {
    found.push(fill === undefined ? { on, subject } : { on, subject, fill });
  };
  // Another lesson starts in place, maybe in the other subject: a move all the same.
  const moved =
    !before ||
    before.phase !== after.phase ||
    before.question !== after.question ||
    before.subject !== after.subject;
  if (moved) {
    if (after.phase === 'hello') say('lessonHello');
    if (isSum(task)) {
      if (after.phase === 'have') say('sumHave', task.have);
      if (after.phase === 'more') say('sumMore', task.change);
      if (after.phase === 'hungry') say('sumHungry', task.change);
      if (after.phase === 'munch') say('sumMunch');
      if (after.phase === 'ask') say(task.kind === 'add' ? 'askAdd' : 'askTake');
      if (after.phase === 'right') say('sumRight');
    } else {
      if (after.phase === 'show' && task.kind === 'sound') say('askSound', task.word[0]);
      if (after.phase === 'show' && task.kind === 'read') say('askRead');
      if (after.phase === 'show' && task.kind === 'spell') say('askSpell', task.word);
      if (after.phase === 'right') say('wordRight', task.word);
    }
    if (after.phase === 'star') say('goldStar');
    if (after.phase === 'done') say('anotherAsk');
    if (after.phase === 'out') say('lessonBye');
  }
  if (before && after.wrong > before.wrong && after.question === before.question) {
    say('tryAgain');
  }
  // (Not moved: there's a `before`, in the same phase.)
  if (before && !moved && after.phase === 'star') {
    const { nudgeAfterS } = data.school.star;
    if (before.s < nudgeAfterS && after.s >= nudgeAfterS) say('tapStar');
  }
  return found;
}

/**
 * A lesson moved on by `dt` (s of play): each phase that's run its length gives way to the next
 * (several in one step, if it's long), new sums made from where she is on the ladder. Done going
 * out, it's over: null. `school` is where she is, `rng` the seeded random numbers' state; a gold
 * star earned on the way is added to her stars.
 */
export function stepLesson(
  lesson: LessonState,
  school: SchoolState,
  rng: number,
  dt: number,
  data: GameData,
): { lesson: LessonState | null; school: SchoolState; rng: number } {
  const random = new Rng(rng);
  let now: LessonState = { ...lesson, s: lesson.s + dt };
  let pupil = school;
  for (;;) {
    const length = phaseLength(now, data);
    if (length === null || now.s < length) break;
    const over = now.s - length;
    if (now.phase === 'out') return { lesson: null, school: pupil, rng: random.state };
    const next = nextPhase(now, pupil, random, data);
    if (next.phase === 'star') pupil = { ...pupil, stars: pupil.stars + 1 };
    now = { ...next, s: over };
  }
  return { lesson: now, school: pupil, rng: random.state };
}

/** The phase after this one (it's run its length), with the next sum if there's one to come. */
function nextPhase(
  lesson: LessonState,
  school: SchoolState,
  rng: Rng,
  data: GameData,
): LessonState {
  const at = (phase: Phase): LessonState => ({ ...lesson, phase });
  switch (lesson.phase) {
    case 'in':
      return at('hello');
    case 'hello':
      return at(opening(lesson.task));
    case 'show':
      return at('ask');
    case 'have':
      return at(lesson.task.kind === 'add' ? 'more' : 'hungry');
    case 'more':
      return at('ask');
    case 'hungry':
      return at('munch');
    case 'munch':
      return at('ask');
    case 'right': {
      if (lesson.question + 1 >= data.school.questions) return at('star');
      const task = makeTask(lesson.subject, school, rng, data, lesson.task);
      return {
        ...lesson,
        phase: opening(task),
        question: lesson.question + 1,
        task,
        missed: false,
        wrong: 0,
        tapped: null,
        slots: slotsFor(task),
      };
    }
    case 'swoop':
      return at('book');
    default:
      return lesson;
  }
}

/**
 * A question answered right (cheered, and if right first time it counts toward stepping up) or
 * wrong (it wobbles, "Hoo, try again!", and the first wrong try at a question steps her down: a
 * miss). `tapped` is what she tapped (or dropped).
 */
function judged(
  lesson: LessonState,
  school: SchoolState,
  right: boolean,
  tapped: number,
  data: GameData,
): { lesson: LessonState; school: SchoolState } {
  const progress = school.progress[lesson.subject];
  // Only her first try at a question counts: a right one after a miss neither steps her up nor
  // down again.
  const stepped = !lesson.missed
    ? afterAnswer(progress, right, rungsOf(lesson.subject, data), data.school.upAfter)
    : progress;
  const pupil = { ...school, progress: { ...school.progress, [lesson.subject]: stepped } };
  const now = { ...lesson, tapped };
  if (right) return { lesson: { ...now, phase: 'right', s: 0 }, school: pupil };
  return { lesson: { ...now, missed: true, wrong: lesson.wrong + 1 }, school: pupil };
}

/**
 * She taps a number while the owl's asking a sum: the right one or a wrong one (see `judged`). Not
 * asking, a tap does nothing.
 */
export function answer(
  lesson: LessonState,
  school: SchoolState,
  choice: number,
  data: GameData,
): { lesson: LessonState; school: SchoolState } {
  const sum = sumOf(lesson);
  if (lesson.phase !== 'ask' || !sum || !sum.choices.includes(choice)) return { lesson, school };
  return judged(lesson, school, choice === sum.answer, choice, data);
}

/**
 * She taps a picture (by its place in the row) while the owl's asking a first sound or a reading
 * question: the word's own picture is right (see `judged`). Not asking, a tap does nothing.
 */
export function pickPicture(
  lesson: LessonState,
  school: SchoolState,
  index: number,
  data: GameData,
): { lesson: LessonState; school: SchoolState } {
  const task = wordOf(lesson);
  const word = task?.choices[index];
  if (lesson.phase !== 'ask' || !task || task.kind === 'spell' || word === undefined) {
    return { lesson, school };
  }
  return judged(lesson, school, word === task.word, index, data);
}

/**
 * She drops a letter tile (by its place in the row) on one of the word's slots while spelling. The
 * word's letter for that slot: it stays there, and the last one in spells the word (right, see
 * `judged`). Any other letter: wrong (it wobbles and slides back). A tile already in a slot, or a
 * slot already filled, or not asking: nothing happens (it slides back).
 */
export function dropTile(
  lesson: LessonState,
  school: SchoolState,
  tile: number,
  slot: number,
  data: GameData,
): { lesson: LessonState; school: SchoolState } {
  const task = wordOf(lesson);
  const letter = task?.choices[tile];
  const none = { lesson, school };
  if (lesson.phase !== 'ask' || task?.kind !== 'spell' || letter === undefined) return none;
  if (lesson.slots[slot] !== null || lesson.slots.includes(tile)) return none;
  if (letter !== task.word[slot]) return judged(lesson, school, false, tile, data);
  const slots = lesson.slots.map((at, i) => (i === slot ? tile : at));
  const placed = { ...lesson, slots, tapped: tile };
  if (slots.every((at) => at !== null)) return judged(placed, school, true, tile, data);
  return { lesson: placed, school };
}

/** She goes out of the door (the way back out): any time but coming in or already going. */
export function goOut(lesson: LessonState): LessonState {
  if (lesson.phase === 'in' || lesson.phase === 'out') return lesson;
  return { ...lesson, phase: 'out', s: 0 };
}

/**
 * Another lesson, after the gold star (she tapped 🔁): a fresh one, in place (no door, no hello),
 * in the subject whose turn it is (the turn moves on as it starts: see `nextTurn`), its first
 * question from where she is on that ladder now (never the same as the last). Not done yet, it
 * does nothing.
 */
export function another(
  lesson: LessonState,
  school: SchoolState,
  rng: Rng,
  data: GameData,
): LessonState {
  if (lesson.phase !== 'done') return lesson;
  const subject = subjectNow(school, data);
  const task = makeTask(subject, school, rng, data, lesson.task);
  return {
    ...lesson,
    subject,
    question: 0,
    task,
    phase: opening(task),
    s: 0,
    missed: false,
    wrong: 0,
    tapped: null,
    slots: slotsFor(task),
  };
}

/**
 * The game data with every lesson's pacing (`school.pace`) at `timing.quickLessons` of its length:
 * the ?quick test hook, for tests that play lessons through for what happens rather than how it's
 * timed. The cheer after a right answer (`rightS`) keeps its length: tests check its glow while it
 * shows, and a quarter of it is short enough to slip between a slow machine's checks. Everything
 * else, the star and the owl included, is as it is.
 */
export function quickLessons(data: GameData): GameData {
  const share = data.timing.quickLessons;
  const { pace } = data.school;
  return {
    ...data,
    school: {
      ...data.school,
      pace: {
        helloS: pace.helloS * share,
        firstS: pace.firstS * share,
        appleS: pace.appleS * share,
        afterS: pace.afterS * share,
        hungryS: pace.hungryS * share,
        munch: {
          reachS: pace.munch.reachS * share,
          chewS: pace.munch.chewS * share,
          gulpS: pace.munch.gulpS * share,
        },
        rightS: pace.rightS,
        showS: pace.showS * share,
      },
    },
  };
}
