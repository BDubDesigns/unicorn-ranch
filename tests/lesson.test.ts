import { describe, expect, it } from 'vitest';
import {
  afterAnswer,
  answer,
  applesShown,
  choicesFor,
  doorway,
  lessonMoments,
  makeSum,
  newLesson,
  newSchool,
  phaseLength,
  stepLesson,
  type LessonState,
  type SchoolState,
} from '../src/core/lesson';
import { Rng } from '../src/core/rng';
import { fromSave, toSave } from '../src/core/save';
import {
  leaveSchool,
  newGame,
  startCare,
  startLesson,
  step,
  tapAnswer,
  type GameState,
} from '../src/core/state';
import { moments, newVoice, pickLine, wordsOf } from '../src/core/voice';
import { onGround, spotAt, standPoint } from '../src/core/walk';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const { maths, pace } = data.school;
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
    const school: SchoolState = { ...newSchool(), progress: { maths: { rung: 2, streak: 1 } } };
    const lesson: LessonState = { ...newLesson(school, 'first', new Rng(3), data), phase: 'ask' };
    const wrongChoice = lesson.sum.choices.find((n) => n !== lesson.sum.answer) ?? -1;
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
    const right = answer(twice.lesson, twice.school, lesson.sum.answer, data);
    expect(right.school.progress.maths).toEqual({ rung: 1, streak: 0 });
    expect(right.lesson.phase).toBe('right');
  });

  it('ignores a tap while the owl is still telling the sum', () => {
    const school = newSchool();
    const lesson: LessonState = { ...newLesson(school, 'first', new Rng(3), data), phase: 'have' };
    expect(answer(lesson, school, lesson.sum.answer, data)).toEqual({ lesson, school });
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
      const sum = s.lesson?.sum;
      if (!sum) throw new Error('No sum');
      s = tapAnswer(s, sum.answer, data);
      expect(s.lesson?.phase).toBe('right');
    }
    s = until(s, 'star');
    expect(s.school.stars).toBe(1);
    s = until(s, 'done');
    // Three right: up a rung after the first two, one right on the next.
    expect(s.school.progress.maths).toEqual({ rung: 1, streak: 1 });
    // It waits at the door for her.
    s = run(s, 30);
    expect(s.lesson?.phase).toBe('done');
    expect(s.school.stars).toBe(1);
    s = leaveSchool(s, data);
    s = run(s, pace.fadeS * 2 + 0.2);
    expect(s.lesson).toBeNull();
  });

  it('a wrong tap asks again and the lesson still ends with a star', () => {
    let s = until(inClass(), 'ask');
    const sum = s.lesson?.sum;
    if (!sum) throw new Error('No sum');
    const wrong = sum.choices.find((n) => n !== sum.answer) ?? -1;
    s = tapAnswer(s, wrong, data);
    expect(s.lesson?.phase).toBe('ask');
    s = run(s, 10);
    expect(s.lesson?.phase).toBe('ask');
    s = tapAnswer(s, sum.answer, data);
    for (let q = 1; q < data.school.questions; q++) {
      s = until(s, 'ask');
      s = tapAnswer(s, s.lesson?.sum.answer ?? -1, data);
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
  const school = newSchool();
  const base = newLesson(school, 'first', new Rng(1), data);

  it('come one at a time as the owl says how many she has, then the more beside them', () => {
    const lesson: LessonState = {
      ...base,
      sum: { kind: 'add', have: 3, change: 2, answer: 5, choices: [4, 5, 6] },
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
      sum: { kind: 'take', have: 5, change: 2, answer: 3, choices: [2, 3, 4] },
      phase: 'hungry',
      s: 0,
    };
    expect(applesShown(lesson, data)).toEqual({ have: 5, more: 0, eaten: 0 });
    const munch: LessonState = { ...lesson, phase: 'munch', s: 0 };
    expect(applesShown(munch, data).eaten).toBe(0);
    expect(applesShown({ ...munch, s: pace.munchS * 0.6 }, data).eaten).toBe(1);
    expect(applesShown({ ...munch, s: pace.munchS * 1.6 }, data).eaten).toBe(2);
    expect(applesShown({ ...munch, s: 30 }, data).eaten).toBe(2);
    expect(applesShown({ ...munch, phase: 'ask' }, data).eaten).toBe(2);
    expect(applesShown({ ...munch, phase: 'star' }, data)).toEqual({ have: 0, more: 0, eaten: 0 });
  });

  it('are timed so each line has its apples before the next line', () => {
    for (let have = 1; have <= 10; have++) {
      const lesson: LessonState = {
        ...base,
        sum: { kind: 'take', have, change: 1, answer: have - 1, choices: [0, 1, 2] },
        phase: 'have',
      };
      const end = phaseLength(lesson, data) ?? 0;
      expect(applesShown({ ...lesson, s: end - 0.01 }, data).have).toBe(have);
    }
  });
});

describe('the doorway', () => {
  const lesson = newLesson(newSchool(), 'first', new Rng(1), data);
  it('fades out, cuts inside at the darkest, and fades back in', () => {
    expect(doorway(null, data)).toEqual({ dark: 0, inside: false });
    expect(doorway({ ...lesson, s: 0 }, data)).toEqual({ dark: 0, inside: false });
    expect(doorway({ ...lesson, s: pace.fadeS * 0.5 }, data).inside).toBe(false);
    expect(doorway({ ...lesson, s: pace.fadeS }, data)).toEqual({ dark: 1, inside: true });
    expect(doorway({ ...lesson, s: pace.fadeS * 2 }, data)).toEqual({ dark: 0, inside: true });
    expect(doorway({ ...lesson, phase: 'out', s: pace.fadeS * 0.9 }, data).inside).toBe(true);
    expect(doorway({ ...lesson, phase: 'out', s: pace.fadeS * 1.1 }, data).inside).toBe(false);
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
      if (s.lesson?.phase === 'ask') s = tapAnswer(s, s.lesson.sum.answer, data);
      s = step(s, 1 / 30, data);
      for (const m of moments(last, s, data)) {
        heard.push(m.on);
        if (m.on === 'sumHave') n = m.n;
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
    const sum = before.lesson?.sum;
    const wrong = sum?.choices.find((c) => c !== sum.answer) ?? -1;
    const after = tapAnswer(before, wrong, data);
    expect(lessonMoments(before.lesson, after.lesson).map((m) => m.on)).toEqual(['tryAgain']);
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
      school: { progress: { maths: { rung: 2, streak: 1 } }, stars: 4 },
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
    const bad = { ...s, school: { progress: { maths: { rung: 99, streak: 0 } }, stars: 0 } };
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
    let lesson: LessonState | null = newLesson(newSchool(), 'first', new Rng(9), data);
    let school = newSchool();
    let rng = 9;
    for (let t = 0; t < 120 && lesson && lesson.phase !== 'done'; t += 0.05) {
      if (lesson.phase === 'ask') {
        const tapped = answer(lesson, school, lesson.sum.answer, data);
        lesson = tapped.lesson;
        school = tapped.school;
      }
      const next = stepLesson(lesson, school, rng, 0.05, data);
      lesson = next.lesson;
      school = next.school;
      rng = next.rng;
    }
    expect(lesson?.phase).toBe('done');
    expect(school.stars).toBe(1);
  });
});
