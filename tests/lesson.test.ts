import { describe, expect, it } from 'vitest';
import { doorOpen, doorwayPoint, inS, outS } from '../src/core/door';
import {
  afterAnswer,
  another,
  answer,
  appleEatenS,
  applesShown,
  bookShut,
  choicesFor,
  collectStar,
  eatenApple,
  eating,
  lessonMoments,
  lessonPassage,
  makeSum,
  newLesson,
  newSchool,
  phaseLength,
  starReady,
  stepLesson,
  sumOf,
  swoopS,
  type LessonState,
  type SchoolState,
  type Sum,
  quickLessons,
} from '../src/core/lesson';
import { Rng } from '../src/core/rng';
import { fromSave, toSave } from '../src/core/save';
import {
  anotherLesson,
  closeBook,
  closePrize,
  doorSoundsOf,
  leaveSchool,
  chooseSticker,
  newGame,
  openBook,
  placeSticker,
  startCare,
  startLesson,
  step,
  tapAnswer,
  tapStar,
  type GameState,
} from '../src/core/state';
import { moments, newVoice, pickLine, wordsOf } from '../src/core/voice';
import { onGround, spotAt, standPoint } from '../src/core/walk';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const { maths, pace, door, star } = data.school;

/** The sum a maths lesson's on (it is one). */
function sumIn(lesson: LessonState | null): Sum {
  const sum = sumOf(lesson);
  if (!sum) throw new Error('Not a sum');
  return sum;
}
const seeds = 400;

/** A rung of the maths ladder, by its place on it. */
function rungAt(index: number): (typeof maths.ladder)[number] {
  const rung = maths.ladder[index];
  if (!rung) throw new Error(`No rung ${String(index)}`);
  return rung;
}

/** Steps the rules on, a frame at a time, for `seconds` (s of play). */
function run(s: GameState, seconds: number, dtS = 1 / 30): GameState {
  let now = s;
  for (let t = 0; t < seconds; t += dtS) now = step(now, dtS, data);
  return now;
}

/** Steps on till the lesson's at this phase (or gives up after a minute of play). */
function until(s: GameState, phase: LessonState['phase'], dtS = 1 / 30): GameState {
  let now = s;
  for (let t = 0; t < 60 && now.lesson?.phase !== phase; t += dtS) now = step(now, dtS, data);
  if (now.lesson?.phase !== phase) throw new Error(`Never got to ${phase}`);
  return now;
}

/**
 * From the gold star (it's just come): she taps it once it's popped in, it swoops into her sticker
 * book, and she shuts the book (the owl asks if she'd like another).
 */
function collect(s: GameState): GameState {
  let now = run(s, star.readyS + 0.05);
  now = tapStar(now, data);
  now = until(now, 'book');
  if (!now.book) throw new Error('The book never opened');
  return closeBook(now);
}

/** A game in the schoolhouse, its lesson just begun. */
function inClass(s: GameState = newGame(data)): GameState {
  const [x, z] = standPoint('school', data);
  return startLesson({ ...s, hero: { ...s.hero, at: [x, z] } }, data);
}

describe('the number buttons', () => {
  it('are always three different numbers in order, the answer one of them, all near it and 0 to 10', () => {
    for (let answer = 0; answer <= maths.highest; answer++) {
      for (let seed = 0; seed < seeds; seed++) {
        const choices = choicesFor(answer, new Rng(seed), data);
        expect(choices).toHaveLength(maths.choices);
        expect(new Set(choices).size).toBe(maths.choices);
        expect(choices).toContain(answer);
        expect([...choices].sort((a, b) => a - b)).toEqual(choices);
        for (const n of choices) {
          expect(n).toBeGreaterThanOrEqual(0);
          expect(n).toBeLessThanOrEqual(maths.highest);
          expect(Math.abs(n - answer)).toBeLessThanOrEqual(maths.near);
        }
      }
    }
  });

  it('put the answer in every place, so its place gives nothing away', () => {
    const places = new Set<number>();
    for (let seed = 0; seed < seeds; seed++) {
      const choices = choicesFor(5, new Rng(seed), data);
      places.add(choices.indexOf(5));
    }
    expect([...places].sort()).toEqual([0, 1, 2]);
  });
});

describe('story sums', () => {
  for (const rung of maths.ladder) {
    it(`on ${rung.id} stay in their bounds over ${String(seeds)} seeds`, () => {
      const kinds = new Set<string>();
      for (let seed = 0; seed < seeds; seed++) {
        const sum = makeSum(rung, new Rng(seed), data);
        kinds.add(sum.kind);
        expect(rung.kinds).toContain(sum.kind);
        expect(sum.have).toBeGreaterThanOrEqual(maths.fewest);
        expect(sum.change).toBeGreaterThanOrEqual(maths.fewest);
        if (sum.kind === 'add') {
          expect(sum.answer).toBe(sum.have + sum.change);
          expect(sum.answer).toBeLessThanOrEqual(rung.most);
        } else {
          expect(sum.answer).toBe(sum.have - sum.change);
          expect(sum.have).toBeLessThanOrEqual(rung.most);
          expect(sum.answer).toBeGreaterThanOrEqual(maths.fewestLeft);
        }
        // Never above 10 or below 0; three different buttons, the right one there.
        expect(sum.answer).toBeGreaterThanOrEqual(0);
        expect(sum.answer).toBeLessThanOrEqual(10);
        expect(new Set(sum.choices).size).toBe(maths.choices);
        expect(sum.choices).toContain(sum.answer);
        for (const n of sum.choices) {
          expect(n).toBeGreaterThanOrEqual(0);
          expect(n).toBeLessThanOrEqual(10);
        }
      }
      // A mixed rung gives both kinds.
      expect([...kinds].sort()).toEqual([...rung.kinds].sort());
    });
  }

  it('never tells the same sum twice in a row', () => {
    const rng = new Rng(7);
    let last = null;
    for (let i = 0; i < seeds; i++) {
      const sum = makeSum(rungAt(0), rng, data, last);
      if (last) expect([sum.have, sum.change]).not.toEqual([last.have, last.change]);
      last = sum;
    }
  });

  it('replay from the same seed', () => {
    const rung = rungAt(3);
    expect(makeSum(rung, new Rng(42), data)).toEqual(makeSum(rung, new Rng(42), data));
  });
});

describe('quietly adaptive', () => {
  const rungs = maths.ladder.length;
  it('steps up after two right in a row, and starts counting again', () => {
    let p = { rung: 0, streak: 0 };
    p = afterAnswer(p, true, rungs, data.school.upAfter);
    expect(p).toEqual({ rung: 0, streak: 1 });
    p = afterAnswer(p, true, rungs, data.school.upAfter);
    expect(p).toEqual({ rung: 1, streak: 0 });
  });

  it('steps down after a miss, and a miss breaks a run of right ones', () => {
    expect(afterAnswer({ rung: 2, streak: 1 }, false, rungs, 2)).toEqual({ rung: 1, streak: 0 });
    expect(afterAnswer({ rung: 2, streak: 0 }, true, rungs, 2)).toEqual({ rung: 2, streak: 1 });
  });

  it('never steps off either end of the ladder', () => {
    expect(afterAnswer({ rung: 0, streak: 0 }, false, rungs, 2)).toEqual({ rung: 0, streak: 0 });
    expect(afterAnswer({ rung: rungs - 1, streak: 1 }, true, rungs, 2)).toEqual({
      rung: rungs - 1,
      streak: 0,
    });
  });

  it('counts only her first try at a question: a wrong tap steps down once, the right one after it not at all', () => {
    const school: SchoolState = {
      ...newSchool(data),
      progress: { ...newSchool(data).progress, maths: { rung: 2, streak: 1 } },
    };
    const lesson: LessonState = { ...newLesson(school, 'first', new Rng(3), data), phase: 'ask' };
    const wrongChoice = sumIn(lesson).choices.find((n) => n !== sumIn(lesson).answer) ?? -1;
    const once = answer(lesson, school, wrongChoice, data);
    expect(once.school.progress.maths).toEqual({ rung: 1, streak: 0 });
    expect(once.lesson).toMatchObject({
      phase: 'ask',
      missed: true,
      wrong: 1,
      tapped: wrongChoice,
    });
    const twice = answer(once.lesson, once.school, wrongChoice, data);
    expect(twice.school.progress.maths).toEqual({ rung: 1, streak: 0 });
    expect(twice.lesson.wrong).toBe(2);
    const right = answer(twice.lesson, twice.school, sumIn(lesson).answer, data);
    expect(right.school.progress.maths).toEqual({ rung: 1, streak: 0 });
    expect(right.lesson.phase).toBe('right');
  });

  it('ignores a tap while the owl is still telling the sum', () => {
    const school = newSchool(data);
    const lesson: LessonState = { ...newLesson(school, 'first', new Rng(3), data), phase: 'have' };
    expect(answer(lesson, school, sumIn(lesson).answer, data)).toEqual({ lesson, school });
  });
});

describe('a lesson', () => {
  it('plays from the door to the gold star: three sums, answered right, then the door', () => {
    let s = inClass();
    expect(s.lesson?.phase).toBe('in');
    s = until(s, 'hello');
    for (let q = 0; q < data.school.questions; q++) {
      s = until(s, 'ask');
      expect(s.lesson?.question).toBe(q);
      const sum = sumOf(s.lesson);
      if (!sum) throw new Error('No sum');
      s = tapAnswer(s, sum.answer, data);
      expect(s.lesson?.phase).toBe('right');
    }
    s = until(s, 'star');
    expect(s.school.stars).toBe(1);
    s = collect(s);
    expect(s.lesson?.phase).toBe('done');
    // Three right: up a rung after the first two, one right on the next.
    expect(s.school.progress.maths).toEqual({ rung: 1, streak: 1 });
    // It waits at the door for her.
    s = run(s, 30);
    expect(s.lesson?.phase).toBe('done');
    expect(s.school.stars).toBe(1);
    s = leaveSchool(s, data);
    s = run(s, outS(door) + 0.2);
    expect(s.lesson).toBeNull();
  });

  it('a wrong tap asks again and the lesson still ends with a star', () => {
    let s = until(inClass(), 'ask');
    const sum = sumOf(s.lesson);
    if (!sum) throw new Error('No sum');
    const wrong = sum.choices.find((n) => n !== sum.answer) ?? -1;
    s = tapAnswer(s, wrong, data);
    expect(s.lesson?.phase).toBe('ask');
    s = run(s, 10);
    expect(s.lesson?.phase).toBe('ask');
    s = tapAnswer(s, sum.answer, data);
    for (let q = 1; q < data.school.questions; q++) {
      s = until(s, 'ask');
      s = tapAnswer(s, sumIn(s.lesson).answer, data);
    }
    s = until(s, 'star');
    expect(s.school.stars).toBe(1);
  });

  it('takes the unicorn she last cared for to class, held still, and it comes out beside the door', () => {
    let s = newGame(data);
    // Midnight joined, and she cared for Midnight last.
    const own = s.unicorns[0];
    if (!own) throw new Error('No unicorn');
    const second = { ...own, look: 'midnight', at: [-1, 1.5] as [number, number] };
    s = { ...s, unicorns: [...s.unicorns, second] };
    s = { ...s, hero: { ...s.hero, at: [-0.45, 1.5] } };
    s = startCare(s, 1, data);
    expect(s.lastCared).toBe('midnight');
    s = inClass({ ...s, caring: null });
    expect(s.lesson?.classmate).toBe('midnight');
    const where = s.unicorns[1]?.at;
    s = run(s, 10);
    expect(s.unicorns[1]?.at).toEqual(where);
    s = leaveSchool(s, data);
    expect(s.unicorns[1]?.at).toEqual(data.school.waits);
    s = run(s, 5);
    expect(s.lesson).toBeNull();
  });

  it('goes in when she gets to the schoolhouse door', () => {
    let s = newGame(data);
    const [x, z] = standPoint('school', data);
    s = { ...s, hero: { ...s.hero, at: [x - 0.3, z + 0.3] } };
    s = step(
      {
        ...s,
        hero: {
          ...s.hero,
          goal: { at: [x, z], spot: 'school', face: null, pet: null, via: [], cross: false },
        },
      },
      0.1,
      data,
    );
    s = run(s, 2);
    expect(s.lesson).not.toBeNull();
  });

  it('stops while paused', () => {
    let s = until(inClass(), 'have');
    const was = s.lesson;
    s = run({ ...s, paused: true }, 5);
    expect(s.lesson).toEqual(was);
  });

  it('waits for her unicorn to be by the door: the place it waits is on the grass, clear of every spot', () => {
    expect(onGround(data.school.waits, data)).toBe(true);
    expect(spotAt(data.school.waits, data)).toBeNull();
  });
});

describe('the apples, in step with the story', () => {
  const school = newSchool(data);
  const base = newLesson(school, 'first', new Rng(1), data);

  it('come one at a time as the owl says how many she has, then the more beside them', () => {
    const lesson: LessonState = {
      ...base,
      task: { kind: 'add', have: 3, change: 2, answer: 5, choices: [4, 5, 6] },
      phase: 'have',
      s: 0,
    };
    expect(applesShown(lesson, data).have).toBe(0);
    expect(applesShown({ ...lesson, s: pace.firstS }, data).have).toBe(1);
    expect(applesShown({ ...lesson, s: pace.firstS + pace.appleS }, data).have).toBe(2);
    expect(applesShown({ ...lesson, s: 30 }, data).have).toBe(3);
    const more: LessonState = { ...lesson, phase: 'more', s: pace.firstS };
    expect(applesShown(more, data)).toEqual({ have: 3, more: 1, eaten: 0 });
    expect(applesShown({ ...more, phase: 'ask' }, data)).toEqual({ have: 3, more: 2, eaten: 0 });
    // All there by the end of each line's phase.
    const haveS = phaseLength(lesson, data) ?? 0;
    expect(applesShown({ ...lesson, s: haveS - pace.afterS }, data).have).toBe(3);
  });

  it('vanish one at a time as her unicorn munches, a take-away', () => {
    const lesson: LessonState = {
      ...base,
      task: { kind: 'take', have: 5, change: 2, answer: 3, choices: [2, 3, 4] },
      phase: 'hungry',
      s: 0,
    };
    expect(applesShown(lesson, data)).toEqual({ have: 5, more: 0, eaten: 0 });
    const munch: LessonState = { ...lesson, phase: 'munch', s: 0 };
    expect(applesShown(munch, data).eaten).toBe(0);
    // Each one's gone once it's gulped down, not before.
    const each = appleEatenS(data);
    expect(applesShown({ ...munch, s: each * 0.95 }, data).eaten).toBe(0);
    expect(applesShown({ ...munch, s: each * 1.05 }, data).eaten).toBe(1);
    expect(applesShown({ ...munch, s: each * 2.05 }, data).eaten).toBe(2);
    expect(applesShown({ ...munch, s: 30 }, data).eaten).toBe(2);
    expect(applesShown({ ...munch, phase: 'ask' }, data).eaten).toBe(2);
    expect(applesShown({ ...munch, phase: 'star' }, data)).toEqual({ have: 0, more: 0, eaten: 0 });
  });

  it('are timed so each line has its apples before the next line', () => {
    for (let have = 1; have <= 10; have++) {
      const lesson: LessonState = {
        ...base,
        task: { kind: 'take', have, change: 1, answer: have - 1, choices: [0, 1, 2] },
        phase: 'have',
      };
      const end = phaseLength(lesson, data) ?? 0;
      expect(applesShown({ ...lesson, s: end - 0.01 }, data).have).toBe(have);
    }
  });
});

describe('the eating', () => {
  const school = newSchool(data);
  const base = newLesson(school, 'first', new Rng(1), data);
  const munch: LessonState = {
    ...base,
    task: { kind: 'take', have: 6, change: 3, answer: 3, choices: [2, 3, 4] },
    phase: 'munch',
    s: 0,
  };
  const { reachS, chewS, gulpS } = pace.munch;

  it('eats the last of hers first, then the one before, and never one it leaves', () => {
    expect([0, 1, 2].map((k) => eatenApple(sumIn(munch), k))).toEqual([5, 4, 3]);
    const all = new Set<number>();
    for (let s = 0; s < (phaseLength(munch, data) ?? 0); s += 0.05) {
      const now = eating({ ...munch, s }, data);
      if (now) all.add(now.apple);
    }
    expect([...all].sort()).toEqual([3, 4, 5]);
  });

  it('reaches each apple, munches it, then gulps it down, before the next', () => {
    expect(eating({ ...munch, s: reachS * 0.5 }, data)).toEqual({
      apple: 5,
      step: 'reach',
      t: 0.5,
    });
    expect(eating({ ...munch, s: reachS + chewS * 0.5 }, data)).toMatchObject({
      apple: 5,
      step: 'chew',
    });
    expect(eating({ ...munch, s: reachS + chewS + gulpS * 0.5 }, data)).toMatchObject({
      apple: 5,
      step: 'gulp',
    });
    // Gulped down: gone from the desk, and on to the next.
    const next = { ...munch, s: appleEatenS(data) + 0.01 };
    expect(eating(next, data)).toMatchObject({ apple: 4, step: 'reach' });
    expect(applesShown(next, data).eaten).toBe(1);
    // All eaten, its head comes up: it isn't eating, and the line has its pause after.
    expect(eating({ ...munch, s: appleEatenS(data) * 3 + 0.01 }, data)).toBeNull();
    expect(eating({ ...munch, phase: 'ask' }, data)).toBeNull();
  });

  it('never leaves her desk with no apples', () => {
    for (let seed = 1; seed <= seeds; seed++) {
      const rng = new Rng(seed);
      for (const rung of maths.ladder) {
        const sum = makeSum(rung, rng, data);
        if (sum.kind !== 'take') continue;
        expect(sum.have - sum.change).toBeGreaterThanOrEqual(Math.max(1, maths.fewestLeft));
      }
    }
  });
});

describe('the schoolhouse door', () => {
  it('swings open with a creak, steps her into the doorway, and only then is she in class', () => {
    let s = inClass();
    const outside = standPoint('school', data);
    const sounds: string[] = [];
    let wasIn = false;
    for (let t = 0; t < inS(door) + 1; t += 1 / 30) {
      const before = s;
      s = step(s, 1 / 30, data);
      sounds.push(...doorSoundsOf(before, s, 'school', data));
      const passage = lessonPassage(s.lesson);
      const open = doorOpen(passage, door);
      // She waits at the door till it's all the way open.
      if (open < 1) {
        expect(Math.hypot(s.hero.at[0] - outside[0], s.hero.at[1] - outside[1])).toBeLessThan(1e-6);
      }
      if (passage?.way === 'inside') wasIn = true;
    }
    expect(wasIn).toBe(true);
    expect(sounds).toEqual(['open']);
    // In the doorway, a step or two in.
    const doorway = doorwayPoint('school', door, data);
    expect(Math.hypot(s.hero.at[0] - doorway[0], s.hero.at[1] - doorway[1])).toBeLessThan(1e-6);
    expect(Math.hypot(s.hero.at[0] - outside[0], s.hero.at[1] - outside[1])).toBeCloseTo(
      door.stepM,
      5,
    );
  });

  it('steps her out and shuts behind her, a softer creak and a bump, and she is out', () => {
    let s = until(inClass(), 'hello');
    s = leaveSchool(s, data);
    expect(s.lesson?.phase).toBe('out');
    const sounds: string[] = [];
    for (let t = 0; t < outS(door) + 0.5; t += 1 / 30) {
      const before = s;
      s = step(s, 1 / 30, data);
      sounds.push(...doorSoundsOf(before, s, 'school', data));
    }
    expect(s.lesson).toBeNull();
    expect(sounds).toEqual(['shut', 'bump']);
    const outside = standPoint('school', data);
    expect(Math.hypot(s.hero.at[0] - outside[0], s.hero.at[1] - outside[1])).toBeLessThan(1e-6);
  });

  it('is the same door the barn has: in, inside, out', () => {
    expect(lessonPassage(null)).toBeNull();
    const lesson = newLesson(newSchool(data), 'first', new Rng(1), data);
    expect(lessonPassage(lesson)).toEqual({ way: 'in', s: 0 });
    expect(lessonPassage({ ...lesson, phase: 'ask' })).toEqual({ way: 'inside', s: 0 });
    expect(lessonPassage({ ...lesson, phase: 'out', s: 0.2 })).toEqual({ way: 'out', s: 0.2 });
    expect(phaseLength(lesson, data)).toBe(inS(door));
    expect(phaseLength({ ...lesson, phase: 'out' }, data)).toBe(outS(door));
  });
});

describe('another lesson', () => {
  /** Through a whole lesson to the gold star and the owl's question, every answer right. */
  function toDone(): GameState {
    let s = inClass();
    for (let q = 0; q < data.school.questions; q++) {
      s = until(s, 'ask');
      s = tapAnswer(s, sumIn(s.lesson).answer, data);
    }
    return collect(until(s, 'star'));
  }

  it('the owl asks once her sticker book is shut, never before', () => {
    let s = toDone();
    // Back to the star, to hear everything said from there to the owl's question.
    s = { ...s, lesson: s.lesson && { ...s.lesson, phase: 'star', s: 0 } };
    const heard: string[] = [];
    let last = s;
    const hear = (): void => {
      heard.push(...moments(last, s, data).map((m) => m.on));
      last = s;
    };
    for (let t = 0; t < star.readyS + 0.1; t += 1 / 30) {
      s = step(s, 1 / 30, data);
      hear();
    }
    s = tapStar(s, data);
    while (s.lesson?.phase !== 'book') {
      s = step(s, 1 / 30, data);
      hear();
    }
    s = run(s, 5);
    hear();
    expect(s.lesson?.phase).toBe('book');
    expect(heard).not.toContain('anotherAsk');
    const before = s;
    s = closeBook(s);
    expect(s.lesson?.phase).toBe('done');
    expect(lessonMoments(before.lesson, s.lesson, data).map((m) => m.on)).toEqual(['anotherAsk']);
  });

  it('starts a fresh three-sum lesson in place, from where she is on the ladder', () => {
    // Maths's turn again (as if words had only one turn in three): a sum lesson in place.
    const finished = toDone();
    const s = { ...finished, school: { ...finished.school, turn: 0 } };
    const done = s.lesson;
    if (!done) throw new Error('No lesson');
    const again = anotherLesson(s, data);
    expect(again.lesson).toMatchObject({ phase: 'have', question: 0, wrong: 0, missed: false });
    expect(again.lesson?.classmate).toBe(done.classmate);
    // Where she's got to on the ladder stays: the next sum's from her rung now; the turn moves on.
    expect(again.school).toEqual({ ...s.school, turn: 1 });
    const rung = rungAt(s.school.progress.maths.rung);
    expect(rung.kinds).toContain(sumIn(again.lesson).kind);
    // Never the same sum straight after the last.
    const last = sumIn(done);
    const next = sumOf(again.lesson);
    expect(
      next && next.kind === last.kind && next.have === last.have && next.change === last.change,
    ).toBe(false);
    // The rules' random numbers moved on (it replays the same from the same seed).
    expect(again.rng).not.toBe(s.rng);
    expect(anotherLesson(s, data)).toEqual(again);
    // And it plays to another gold star.
    let t = again;
    for (let q = 0; q < data.school.questions; q++) {
      t = until(t, 'ask');
      t = tapAnswer(t, sumIn(t.lesson).answer, data);
    }
    t = until(t, 'star');
    expect(t.school.stars).toBe(2);
    // Its star's collected the same way: tapped, into the book, the book shut, and the owl asks.
    expect(t.lesson?.phase).toBe('star');
    t = collect(t);
    expect(t.lesson?.phase).toBe('done');
    expect(t.stickers).toHaveLength(0);
  });

  it('does nothing before the gold star', () => {
    const s = until(inClass(), 'ask');
    expect(anotherLesson(s, data)).toBe(s);
    const lesson = s.lesson;
    if (!lesson) throw new Error('No lesson');
    expect(another(lesson, s.school, new Rng(1), data)).toBe(lesson);
  });
});

describe('the owl’s lines', () => {
  it('come in the lesson’s order, with the number each is about, the munching said by her unicorn', () => {
    // As the game hears it: a frame's tap, then its step, then what's changed since the last.
    let s = inClass();
    let last = s;
    const heard: string[] = [];
    let n: number | undefined;
    for (let t = 0; t < 60 && last.lesson?.phase !== 'star'; t += 1 / 30) {
      if (s.lesson?.phase === 'ask') s = tapAnswer(s, sumIn(s.lesson).answer, data);
      s = step(s, 1 / 30, data);
      for (const m of moments(last, s, data)) {
        heard.push(m.on);
        if (m.on === 'sumHave' && typeof m.fill === 'number') n = m.fill;
        if (m.on === 'sumMunch') expect(m.by).toBe(s.lesson?.classmate);
      }
      last = s;
    }
    expect(heard[0]).toBe('lessonHello');
    expect(heard.filter((on) => on === 'sumRight')).toHaveLength(data.school.questions);
    expect(heard.at(-1)).toBe('goldStar');
    expect(n).toBeGreaterThan(0);
  });

  it('say "Hoo, try again!" at each wrong tap', () => {
    const before = until(inClass(), 'ask');
    const sum = sumOf(before.lesson);
    const wrong = sum?.choices.find((c) => c !== sum.answer) ?? -1;
    const after = tapAnswer(before, wrong, data);
    expect(lessonMoments(before.lesson, after.lesson, data).map((m) => m.on)).toEqual(['tryAgain']);
    const said = pickLine(newVoice(), moments(before, after, data), 10, data);
    expect(said.line?.words).toBe('Hoo, try again!');
  });

  it('are never held back by the gap after the last line', () => {
    const voice = { ...newVoice(), lastS: 10, playedS: { treat: 10 } };
    const said = pickLine(voice, [{ on: 'sumRight', by: null }], 10.2, data);
    expect(said.line?.who).toBe('owl');
  });

  it('fill in the number, with the words for one apple when it’s one', () => {
    const line = data.voice.lines.find((l) => l.id === 'owl-you-have');
    if (!line) throw new Error('No line');
    expect(wordsOf(line, data, 4)).toBe('You have 4 apples.');
    expect(wordsOf(line, data, 1)).toBe('You have one apple.');
  });

  it('keep the unicorns from asking for things in class', () => {
    const s = inClass();
    const thirsty = {
      ...s,
      unicorns: s.unicorns.map((u) => ({ ...u, thirst: 1 })),
    };
    const after = step(thirsty, 0.1, data);
    expect(moments(thirsty, after, data).every((m) => m.on !== 'thirsty')).toBe(true);
  });
});

describe('the save', () => {
  it('keeps where she is on the ladder, her stars and who she last cared for', () => {
    const s = newGame(data);
    const saved = {
      ...s,
      school: {
        progress: { maths: { rung: 2, streak: 1 }, words: { rung: 2, streak: 1 } },
        turn: 1,
        stars: 4,
      },
      lastCared: 'first',
    };
    const loaded = fromSave(toSave(saved), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.school).toEqual(saved.school);
    expect(loaded.state.lastCared).toBe('first');
    expect(loaded.state.lesson).toBeNull();
  });

  it('starts a lesson saved part way back outside, with its stars', () => {
    const s = until(inClass(), 'have');
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.lesson).toBeNull();
  });

  it('throws away a save on a rung the ladder doesn’t have', () => {
    const s = newGame(data);
    const bad = {
      ...s,
      school: { ...s.school, progress: { ...s.school.progress, maths: { rung: 99, streak: 0 } } },
    };
    expect('problem' in fromSave(toSave(bad), data)).toBe(true);
  });
});

describe('the school’s data', () => {
  it('fails loudly on a sum that can’t fit, or too few numbers near an answer', () => {
    const bad = structuredClone(rawGameData);
    bad.school.maths.ladder = [{ id: 'tiny', kinds: ['take'], most: 1 }];
    expect(() => parseGameData(bad)).toThrow(/take-away/);
    const near = structuredClone(rawGameData);
    near.school.maths.near = 1;
    expect(() => parseGameData(near)).toThrow(/near/);
  });

  it('fails loudly on a lesson moment with no line, or a sum line with no number', () => {
    const bad = structuredClone(rawGameData);
    bad.voice.lines = bad.voice.lines.filter((line) => line.on !== 'tryAgain');
    expect(() => parseGameData(bad)).toThrow(/tryAgain/);
    const numberless = structuredClone(rawGameData);
    numberless.voice.lines = numberless.voice.lines.map((line) =>
      line.id === 'owl-you-have' ? { ...line, words: 'You have apples.' } : line,
    );
    expect(() => parseGameData(numberless)).toThrow(/\{n\}/);
  });

  it('is played to the star by stepLesson alone, the star counted once', () => {
    let lesson: LessonState | null = newLesson(newSchool(data), 'first', new Rng(9), data);
    let school = newSchool(data);
    let rng = 9;
    for (let t = 0; t < 120 && lesson && lesson.phase !== 'done'; t += 0.05) {
      if (lesson.phase === 'ask') {
        const tapped = answer(lesson, school, sumIn(lesson).answer, data);
        lesson = tapped.lesson;
        school = tapped.school;
      }
      // Her tap on the star, and the book shut.
      lesson = bookShut(collectStar(lesson, data));
      const next = stepLesson(lesson, school, rng, 0.05, data);
      lesson = next.lesson;
      school = next.school;
      rng = next.rng;
    }
    expect(lesson?.phase).toBe('done');
    expect(school.stars).toBe(1);
  });
});

describe('the gold star', () => {
  /** Through a whole lesson to its gold star, just come, every answer right. */
  function toStar(s: GameState = inClass()): GameState {
    let now = s;
    for (let q = 0; q < data.school.questions; q++) {
      now = until(now, 'ask');
      now = tapAnswer(now, sumIn(now.lesson).answer, data);
    }
    return until(now, 'star');
  }

  it('waits for her tap, never going on by itself, the owl nudging her once after nudgeAfterS', () => {
    let s = toStar();
    let last = s;
    const nudges: number[] = [];
    // Long enough that a repeating nudge would have come three times over.
    const waitS = star.nudgeAfterS * 4 + 0.5;
    for (let t = 0; t < waitS; t += 1 / 30) {
      s = step(s, 1 / 30, data);
      for (const m of moments(last, s, data))
        if (m.on === 'tapStar') nudges.push(s.lesson?.s ?? -1);
      last = s;
    }
    expect(s.lesson?.phase).toBe('star');
    expect(s.book).toBeNull();
    expect(s.school.stars).toBe(1);
    // Once, on the frame nudgeAfterS is crossed, and never again for that star (its pulse is the
    // reminder after that).
    expect(nudges).toHaveLength(1);
    expect(nudges[0]).toBeGreaterThanOrEqual(star.nudgeAfterS);
    expect(nudges[0]).toBeLessThan(star.nudgeAfterS + 0.05);
    // The nudge's line has her name in it.
    const said = pickLine(newVoice(), [{ on: 'tapStar', by: null }], 100, data);
    expect(said.line?.id).toBe('owl-tap-star');
  });

  it('counts a tap only once it has popped in, then swoops into the book, and the book opens', () => {
    let s = toStar();
    expect(starReady(s.lesson, data)).toBe(star.readyS === 0);
    if (star.readyS > 0) expect(tapStar(s, data)).toBe(s);
    s = run(s, star.readyS + 0.05);
    expect(starReady(s.lesson, data)).toBe(true);
    s = tapStar(s, data);
    expect(s.lesson).toMatchObject({ phase: 'swoop', s: 0 });
    // Tapped again mid-swoop (or the 📖 tapped): nothing more.
    expect(tapStar(s, data)).toBe(s);
    expect(openBook(s, data)).toBe(s);
    expect(phaseLength(lessonOf(s), data)).toBeCloseTo(swoopS(data));
    // Just before it lands the book's still shut; as it lands, the book opens on three to pick.
    s = run(s, swoopS(data) - 0.1);
    expect(s.lesson?.phase).toBe('swoop');
    expect(s.book).toBeNull();
    s = until(s, 'book');
    expect(s.book?.offer).toHaveLength(data.stickers.choices);
    // The lesson waits on the book.
    s = run(s, 10);
    expect(s.lesson?.phase).toBe('book');
    expect(s.book).not.toBeNull();
  });

  it('is collected by the 📖 too, as a tap anywhere is', () => {
    let s = run(toStar(), star.readyS + 0.05);
    s = openBook(s, data);
    expect(s.lesson?.phase).toBe('swoop');
    expect(s.book).toBeNull();
  });

  it("shuts the book with the prize's ✓ when it opened for the star and there's nothing more to place", () => {
    let s = toStar();
    // Three in the row already: this star's sticker fills it.
    const placed = data.stickers.pool
      .slice(0, data.stickers.perRow - 1)
      .map((sticker) => ({ sticker: sticker.id, at: [0.5, 0.5] as [number, number], tilt: 0 }));
    s = { ...s, stickers: placed, school: { ...s.school, stars: placed.length + 1 } };
    s = run(s, star.readyS + 0.05);
    s = until(tapStar(s, data), 'book');
    const offer = s.book?.offer ?? [];
    expect(offer.length).toBeGreaterThan(0);
    s = placeSticker(chooseSticker(s, offer[0] ?? ''), [0.5, 0.5], data);
    expect(s.book?.prize).not.toBeNull();
    s = closePrize(s);
    expect(s.book).toBeNull();
    expect(s.lesson?.phase).toBe('done');
  });

  it('leaves a lesson alone when the book is shut mid-lesson', () => {
    let s = until(inClass(), 'ask');
    s = openBook(s, data);
    expect(s.book).not.toBeNull();
    s = closeBook(s);
    expect(s.lesson?.phase).toBe('ask');
  });
});

/** The lesson, there or not. */
function lessonOf(s: GameState): LessonState {
  if (!s.lesson) throw new Error('No lesson');
  return s.lesson;
}

describe('?quick, the test hook for lessons', () => {
  it('paces a lesson at timing.quickLessons of its length, all but the cheer, and nothing else', () => {
    const quick = quickLessons(data);
    const share = data.timing.quickLessons;
    const { pace } = data.school;
    expect(quick.school.pace.helloS).toBeCloseTo(pace.helloS * share);
    expect(quick.school.pace.showS).toBeCloseTo(pace.showS * share);
    expect(quick.school.pace.munch.chewS).toBeCloseTo(pace.munch.chewS * share);
    expect(quick.school.pace.rightS).toBe(pace.rightS);
    expect(quick.school.star).toBe(data.school.star);
    expect(quick.home).toBe(data.home);
    // The game's own data is untouched.
    expect(data.school.pace.helloS).toBe(pace.helloS);
  });
});
