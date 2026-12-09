import type { GameData, LessonTrigger, MathsRung, Subject, SumKind } from '../data';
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

/** Where she is on one subject's ladder (its rung's index), and how many right in a row. */
export interface Progress {
  rung: number;
  streak: number;
}

/** Her school: where she is in each subject, and the gold stars she's earned (never spent). */
export interface SchoolState {
  progress: Record<Subject, Progress>;
  /**
   * Every gold star she's earned. The sticker book (queue item 9) turns each into a sticker: the
   * ones it hasn't yet are hers to place.
   */
  stars: number;
}

/** A new pupil: the bottom of every ladder, no stars yet. */
export function newSchool(): SchoolState {
  return { progress: { maths: { rung: 0, streak: 0 } }, stars: 0 };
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
 * owl's hello; in each story sum, the apples she has coming, then more coming (adding) or her
 * unicorn getting hungry and munching (taking away), the owl asking (waiting for her tap), and
 * cheering a right answer; then the gold star (waiting for her tap), its swoop into her sticker
 * book, the book open (waiting for her to shut it), another lesson or the door (waiting for her),
 * and going out through the door (the fade, her step out, the door shutting behind her).
 */
export type Phase =
  | 'in'
  | 'hello'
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
 * question it's on (from 0) and its sum, where it is and for how long (s of play), whether she's
 * missed this question (tapped a wrong number), how many wrong taps it's had (each wobbles its
 * button), and the number she tapped last (or null).
 */
export interface LessonState {
  subject: Subject;
  classmate: string;
  question: number;
  sum: Sum;
  phase: Phase;
  s: number;
  missed: boolean;
  wrong: number;
  tapped: number | null;
}

/** The rung she's on in a subject's ladder. */
export function rungOf(school: SchoolState, subject: Subject, data: GameData): MathsRung {
  const { ladder } = data.school.maths;
  const at = Math.min(Math.max(school.progress[subject].rung, 0), ladder.length - 1);
  const rung = ladder[at];
  if (!rung) throw new Error('The maths ladder is empty');
  return rung;
}

/** A lesson starting: in through the door, with this unicorn, its first sum from her rung. */
export function newLesson(
  school: SchoolState,
  classmate: string,
  rng: Rng,
  data: GameData,
): LessonState {
  return {
    subject: 'maths',
    classmate,
    question: 0,
    sum: makeSum(rungOf(school, 'maths', data), rng, data),
    phase: 'in',
    s: 0,
    missed: false,
    wrong: 0,
    tapped: null,
  };
}

/**
 * How long a phase lasts (s of play), or null for one that waits for her (asking, her star, her
 * sticker book, the door).
 */
export function phaseLength(lesson: LessonState, data: GameData): number | null {
  const { pace } = data.school;
  const { sum } = lesson;
  switch (lesson.phase) {
    case 'in':
      return inS(data.school.door);
    case 'out':
      return outS(data.school.door);
    case 'hello':
      return pace.helloS;
    case 'have':
      return pace.firstS + sum.have * pace.appleS + pace.afterS;
    case 'more':
      return pace.firstS + sum.change * pace.appleS + pace.afterS;
    case 'hungry':
      return pace.hungryS;
    case 'munch':
      return sum.change * appleEatenS(data) + pace.afterS;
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
  if (!lesson) return none;
  const { pace } = data.school;
  const { sum, phase, s } = lesson;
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
  if (lesson?.phase !== 'munch') return null;
  const each = appleEatenS(data);
  const k = Math.floor(lesson.s / each);
  if (k < 0 || k >= lesson.sum.change) return null;
  const { reachS, chewS, gulpS } = data.school.pace.munch;
  const into = lesson.s - k * each;
  const apple = eatenApple(lesson.sum, k);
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
 * What the lesson says next, from one state of it to the next (a frame apart): its moment (see
 * `lessonTriggers`) and, for a story sum's line, the number of apples it's about. Null when nothing
 * new has happened. Her gold star waiting untapped, the owl nudges her once, as it's waited
 * `star.nudgeAfterS`, and never again for that star (its pulse is the reminder after that).
 */
export function lessonMoments(
  before: LessonState | null,
  after: LessonState | null,
  data: GameData,
): { on: LessonTrigger; n?: number }[] {
  if (!after) return [];
  const found: { on: LessonTrigger; n?: number }[] = [];
  const moved = !before || before.phase !== after.phase || before.question !== after.question;
  const { sum } = after;
  if (moved) {
    if (after.phase === 'hello') found.push({ on: 'lessonHello' });
    if (after.phase === 'have') found.push({ on: 'sumHave', n: sum.have });
    if (after.phase === 'more') found.push({ on: 'sumMore', n: sum.change });
    if (after.phase === 'hungry') found.push({ on: 'sumHungry', n: sum.change });
    if (after.phase === 'munch') found.push({ on: 'sumMunch' });
    if (after.phase === 'ask') found.push({ on: sum.kind === 'add' ? 'askAdd' : 'askTake' });
    if (after.phase === 'right') found.push({ on: 'sumRight' });
    if (after.phase === 'star') found.push({ on: 'goldStar' });
    if (after.phase === 'done') found.push({ on: 'anotherAsk' });
    if (after.phase === 'out') found.push({ on: 'lessonBye' });
  }
  if (before && after.wrong > before.wrong && after.question === before.question) {
    found.push({ on: 'tryAgain' });
  }
  // (Not moved: there's a `before`, in the same phase.)
  if (before && !moved && after.phase === 'star') {
    const { nudgeAfterS } = data.school.star;
    if (before.s < nudgeAfterS && after.s >= nudgeAfterS) found.push({ on: 'tapStar' });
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
      return at('have');
    case 'have':
      return at(lesson.sum.kind === 'add' ? 'more' : 'hungry');
    case 'more':
      return at('ask');
    case 'hungry':
      return at('munch');
    case 'munch':
      return at('ask');
    case 'right': {
      if (lesson.question + 1 >= data.school.questions) return at('star');
      const rung = rungOf(school, lesson.subject, data);
      return {
        ...lesson,
        phase: 'have',
        question: lesson.question + 1,
        sum: makeSum(rung, rng, data, lesson.sum),
        missed: false,
        wrong: 0,
        tapped: null,
      };
    }
    case 'swoop':
      return at('book');
    default:
      return lesson;
  }
}

/**
 * She taps a number while the owl's asking. The right one: cheered, and if it was right first
 * time it counts toward stepping up. A wrong one: its button wobbles, "Hoo, try again!", and the
 * first wrong tap on a question steps her down (a miss). Not asking, a tap does nothing.
 */
export function answer(
  lesson: LessonState,
  school: SchoolState,
  choice: number,
  data: GameData,
): { lesson: LessonState; school: SchoolState } {
  if (lesson.phase !== 'ask' || !lesson.sum.choices.includes(choice)) return { lesson, school };
  const right = choice === lesson.sum.answer;
  const progress = school.progress[lesson.subject];
  const rungs = data.school.maths.ladder.length;
  // Only her first try at a question counts: a right one after a miss neither steps her up nor
  // down again.
  const stepped = !lesson.missed
    ? afterAnswer(progress, right, rungs, data.school.upAfter)
    : progress;
  const pupil = { ...school, progress: { ...school.progress, [lesson.subject]: stepped } };
  const tapped = { ...lesson, tapped: choice };
  if (right) return { lesson: { ...tapped, phase: 'right', s: 0 }, school: pupil };
  return { lesson: { ...tapped, missed: true, wrong: lesson.wrong + 1 }, school: pupil };
}

/** She goes out of the door (the way back out): any time but coming in or already going. */
export function goOut(lesson: LessonState): LessonState {
  if (lesson.phase === 'in' || lesson.phase === 'out') return lesson;
  return { ...lesson, phase: 'out', s: 0 };
}

/**
 * Another lesson, after the gold star (she tapped 🔁): a fresh one, in place (no door, no hello),
 * its first sum from where she is on the ladder now (never the same as the last). Not done yet,
 * it does nothing.
 */
export function another(
  lesson: LessonState,
  school: SchoolState,
  rng: Rng,
  data: GameData,
): LessonState {
  if (lesson.phase !== 'done') return lesson;
  return {
    ...lesson,
    question: 0,
    sum: makeSum(rungOf(school, lesson.subject, data), rng, data, lesson.sum),
    phase: 'have',
    s: 0,
    missed: false,
    wrong: 0,
    tapped: null,
  };
}
