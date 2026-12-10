import { describe, expect, it } from 'vitest';
import {
  dropTile,
  lessonMoments,
  makeWordTask,
  newLesson,
  newSchool,
  nextLessonOn,
  pickPicture,
  readChoices,
  soundChoices,
  subjectNow,
  tilesFor,
  wordOf,
  type LessonState,
  type SchoolState,
  type WordTask,
} from '../src/core/lesson';
import { Rng } from '../src/core/rng';
import { fromSave, toSave } from '../src/core/save';
import {
  anotherLesson,
  closeBook,
  newGame,
  placeTile,
  startLesson,
  step,
  tapAnswer,
  tapPicture,
  tapStar,
  type GameState,
} from '../src/core/state';
import { moments, newVoice, pickLine, wordsOf } from '../src/core/voice';
import { standPoint } from '../src/core/walk';
import { loadGameData, parseGameData, rawGameData, type Word } from '../src/data';

const data = loadGameData();
const { words, star } = data.school;
const seeds = 300;

/** A word in the list. */
function entry(word: string): Word {
  const found = words.list.find((w) => w.word === word);
  if (!found) throw new Error(`No word ${word}`);
  return found;
}

/** Whether two words may sit side by side. */
const apart = (a: string, b: string): boolean =>
  !entry(a).notWith.includes(b) && !entry(b).notWith.includes(a);

/** The word ladder's rung with this id, by its place. */
function rung(id: string): number {
  const at = words.ladder.findIndex((r) => r.id === id);
  if (at < 0) throw new Error(`No rung ${id}`);
  return at;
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

/** A game in the schoolhouse, its lesson (on this rung, by id) just begun. */
function inClass(id: string, s: GameState = newGame(data)): GameState {
  const school = nextLessonOn(s.school, id, data);
  if (!school) throw new Error(`No rung ${id}`);
  const [x, z] = standPoint('school', data);
  return startLesson({ ...s, school, hero: { ...s.hero, at: [x, z] } }, data);
}

/** The words question a lesson's on (it is one). */
function taskIn(lesson: LessonState | null): WordTask {
  const task = wordOf(lesson);
  if (!task) throw new Error('Not a words question');
  return task;
}

/** Answers the question right, first try: its picture, or its letters into their slots in turn. */
function answerRight(s: GameState): GameState {
  const task = taskIn(s.lesson);
  if (task.kind !== 'spell') return tapPicture(s, task.choices.indexOf(task.word), data);
  let now = s;
  const used = new Set<number>();
  for (const [slot, letter] of Array.from(task.word).entries()) {
    const tile = task.choices.findIndex((l, i) => l === letter && !used.has(i));
    used.add(tile);
    now = placeTile(now, tile, slot, data);
  }
  return now;
}

describe('first sounds’ pictures', () => {
  it('are three words, one starting with the sound, none kept apart, every word in turn', () => {
    for (const { word } of words.list) {
      for (let seed = 0; seed < seeds; seed++) {
        const choices = soundChoices(word, new Rng(seed), data);
        expect(choices).toHaveLength(words.choices);
        expect(choices).toContain(word);
        // Only the word starts with its sound: every first letter differs.
        expect(new Set(choices.map((w) => w[0])).size).toBe(words.choices);
        for (const a of choices)
          for (const b of choices) if (a !== b) expect(apart(a, b)).toBe(true);
      }
    }
  });

  it('put the word in every place, so its place gives nothing away', () => {
    const places = new Set<number>();
    for (let seed = 0; seed < 60; seed++) {
      places.add(soundChoices('cat', new Rng(seed), data).indexOf('cat'));
    }
    expect([...places].sort()).toEqual([0, 1, 2]);
  });
});

describe('reading’s pictures', () => {
  it('are the word’s, a rhyme from its family and another word, so she reads the whole word', () => {
    for (const { word, family } of words.list) {
      for (let seed = 0; seed < seeds; seed++) {
        const choices = readChoices(word, new Rng(seed), data);
        expect(choices).toHaveLength(words.choices);
        expect(new Set(choices).size).toBe(words.choices);
        expect(choices).toContain(word);
        const others = choices.filter((w) => w !== word);
        // One rhymes (cat and hat: its first letter tells them apart)…
        expect(others.filter((w) => entry(w).family === family)).toHaveLength(1);
        // …and the rest don't.
        expect(others.filter((w) => entry(w).family !== family)).toHaveLength(words.choices - 2);
        for (const a of choices)
          for (const b of choices) if (a !== b) expect(apart(a, b)).toBe(true);
      }
    }
  });

  it('never put a dog beside a pup, a mug beside a cup or a hat beside a cap', () => {
    for (let seed = 0; seed < seeds; seed++) {
      expect(readChoices('dog', new Rng(seed), data)).not.toContain('pup');
      expect(readChoices('cup', new Rng(seed), data)).not.toContain('mug');
      expect(readChoices('cap', new Rng(seed), data)).not.toContain('hat');
    }
  });
});

describe('spelling’s tiles', () => {
  it('are the word’s letters and the spares, none of them in the word, never laid out spelling it', () => {
    for (const { word } of words.list) {
      for (let seed = 0; seed < seeds; seed++) {
        const tiles = tilesFor(word, new Rng(seed), data);
        expect(tiles).toHaveLength(word.length + words.spares);
        const left = [...tiles];
        for (const letter of word) {
          const at = left.indexOf(letter);
          expect(at).toBeGreaterThanOrEqual(0);
          left.splice(at, 1);
        }
        expect(left).toHaveLength(words.spares);
        for (const spare of left) {
          expect(word).not.toContain(spare);
          expect(spare in words.sounds).toBe(true);
        }
        expect(new Set(left).size).toBe(left.length);
        expect(tiles.join('').startsWith(word)).toBe(false);
      }
    }
  });

  it('spare the first letter of a rhyme, so the first sound is what she listens for', () => {
    // cat: hat and bat rhyme, so h or b is among its spares.
    for (let seed = 0; seed < 50; seed++) {
      const tiles = tilesFor('cat', new Rng(seed), data);
      expect(tiles.some((l) => l === 'h' || l === 'b')).toBe(true);
    }
  });

  it('give pup two p tiles, either of which goes in either p slot', () => {
    const tiles = tilesFor('pup', new Rng(4), data);
    expect(tiles.filter((l) => l === 'p')).toHaveLength(2);
  });
});

describe('a words question', () => {
  it('is never the word asked last, nor (first sounds) one with the same first sound', () => {
    for (let seed = 0; seed < seeds; seed++) {
      const rng = new Rng(seed);
      const ladder = words.ladder;
      for (const r of ladder) {
        const first = makeWordTask(r, rng, data);
        const next = makeWordTask(r, rng, data, first);
        expect(next.word).not.toBe(first.word);
        if (r.kind === 'sound') expect(next.word[0]).not.toBe(first.word[0]);
        expect(next.kind).toBe(r.kind);
      }
    }
  });
});

describe('maths and words take turns', () => {
  it('starts on maths, then words, then maths, and so on: she doesn’t choose', () => {
    let s = newGame(data);
    expect(s.school.turn).toBe(0);
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      const [x, z] = standPoint('school', data);
      s = startLesson({ ...s, lesson: null, hero: { ...s.hero, at: [x, z] } }, data);
      seen.push(s.lesson?.subject ?? '');
    }
    expect(seen).toEqual(['maths', 'words', 'maths', 'words']);
  });

  it('carries on with the next turn after 🔁 another lesson', () => {
    let s = inClass('add-5');
    expect(s.lesson?.subject).toBe('maths');
    for (let q = 0; q < data.school.questions; q++) {
      s = until(s, 'ask');
      const sum = s.lesson?.task;
      if (!sum || !('answer' in sum)) throw new Error('No sum');
      s = tapAnswer(s, sum.answer, data);
    }
    s = run(until(s, 'star'), star.readyS + 0.05);
    s = closeBook(until(tapStar(s, data), 'book'));
    expect(s.lesson?.phase).toBe('done');
    s = anotherLesson(s, data);
    // Straight into a words question, in place: its card, no apples.
    expect(s.lesson).toMatchObject({ subject: 'words', phase: 'show', question: 0 });
    expect(taskIn(s.lesson).kind).toBe('read');
    expect(subjectNow(s.school, data)).toBe('maths');
  });

  it('is saved, with where she is on the word ladder', () => {
    const s = inClass('spelling');
    expect(s.lesson?.subject).toBe('words');
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.school).toEqual(s.school);
    expect(subjectNow(loaded.state.school, data)).toBe('maths');
    expect(loaded.state.school.progress.words.rung).toBe(rung('spelling'));
  });

  it('throws away a save on a word rung or a turn there isn’t', () => {
    const s = newGame(data);
    const badRung = {
      ...s,
      school: { ...s.school, progress: { ...s.school.progress, words: { rung: 9, streak: 0 } } },
    };
    expect('problem' in fromSave(toSave(badRung), data)).toBe(true);
    const badTurn = { ...s, school: { ...s.school, turn: data.school.turns.length } };
    expect('problem' in fromSave(toSave(badTurn), data)).toBe(true);
  });
});

describe('the word ladder', () => {
  it('starts her on reading (Brandon, Dec 10)', () => {
    expect(words.ladder[newSchool(data).progress.words.rung]?.id).toBe('reading');
  });

  it('a miss steps down to first sounds, two right step up to spelling', () => {
    const school: SchoolState = newSchool(data);
    const lesson: LessonState = { ...newLesson(school, 'first', new Rng(2), data), phase: 'ask' };
    // Words's turn first in this school.
    const words1 = nextLessonOn(school, 'reading', data);
    if (!words1) throw new Error('No reading');
    const reading: LessonState = { ...newLesson(words1, 'first', new Rng(2), data), phase: 'ask' };
    expect(lesson.subject).toBe('maths');
    const task = taskIn(reading);
    const wrong = task.choices.findIndex((w) => w !== task.word);
    const missed = pickPicture(reading, words1, wrong, data);
    expect(missed.school.progress.words).toEqual({ rung: rung('first-sounds'), streak: 0 });
    expect(missed.lesson).toMatchObject({ phase: 'ask', missed: true, wrong: 1, tapped: wrong });
    const once = pickPicture(reading, words1, task.choices.indexOf(task.word), data);
    expect(once.lesson.phase).toBe('right');
    expect(once.school.progress.words).toEqual({ rung: rung('reading'), streak: 1 });
    const twice = { ...once.school };
    const again = pickPicture(
      { ...reading, phase: 'ask' },
      twice,
      task.choices.indexOf(task.word),
      data,
    );
    expect(again.school.progress.words).toEqual({ rung: rung('spelling'), streak: 0 });
    // Maths isn't touched.
    expect(again.school.progress.maths).toEqual(school.progress.maths);
  });

  it('plays a reading lesson to its star, stepping up to spelling mid-lesson', () => {
    let s = inClass('reading');
    s = until(s, 'hello');
    const kinds: string[] = [];
    for (let q = 0; q < data.school.questions; q++) {
      s = until(s, 'show');
      expect(s.lesson?.question).toBe(q);
      s = until(s, 'ask');
      kinds.push(taskIn(s.lesson).kind);
      s = answerRight(s);
      expect(s.lesson?.phase).toBe('right');
    }
    // Two right on reading step her up: the third question's spelling.
    expect(kinds).toEqual(['read', 'read', 'spell']);
    s = until(s, 'star');
    expect(s.school.stars).toBe(1);
  });
});

describe('tapping a picture', () => {
  it('does nothing while the owl is still asking, or in spelling', () => {
    const school = nextLessonOn(newSchool(data), 'reading', data);
    if (!school) throw new Error('No reading');
    const showing: LessonState = { ...newLesson(school, 'first', new Rng(1), data), phase: 'show' };
    expect(pickPicture(showing, school, 0, data)).toEqual({ lesson: showing, school });
    const spellSchool = nextLessonOn(school, 'spelling', data);
    if (!spellSchool) throw new Error('No spelling');
    const spelling = {
      ...newLesson(spellSchool, 'first', new Rng(1), data),
      phase: 'ask' as const,
    };
    expect(pickPicture(spelling, spellSchool, 0, data).lesson).toBe(spelling);
  });
});

describe('dropping a tile', () => {
  const school = nextLessonOn(newSchool(data), 'spelling', data);
  if (!school) throw new Error('No spelling');
  const base: LessonState = { ...newLesson(school, 'first', new Rng(5), data), phase: 'ask' };
  const task = taskIn(base);
  const tileOf = (letter: string, not: number[] = []): number =>
    task.choices.findIndex((l, i) => l === letter && !not.includes(i));

  it('the right letter stays in its slot; the last one in spells the word', () => {
    const [a, b, c] = Array.from(task.word) as [string, string, string];
    const first = dropTile(base, school, tileOf(a), 0, data);
    expect(first.lesson.slots).toEqual([tileOf(a), null, null]);
    expect(first.lesson.phase).toBe('ask');
    expect(first.school).toBe(school);
    // Any order: the last letter next.
    const last = dropTile(first.lesson, first.school, tileOf(c, [tileOf(a)]), 2, data);
    expect(last.lesson.phase).toBe('ask');
    const used = [tileOf(a), tileOf(c, [tileOf(a)])];
    const done = dropTile(last.lesson, last.school, tileOf(b, used), 1, data);
    expect(done.lesson.phase).toBe('right');
    expect(done.lesson.slots.every((at) => at !== null)).toBe(true);
    expect(done.school.progress.words.streak).toBe(1);
  });

  it('a wrong letter is a miss: it wobbles back, and she steps down once', () => {
    const spare = task.choices.findIndex((l) => !task.word.includes(l));
    const wrong = dropTile(base, school, spare, 0, data);
    expect(wrong.lesson).toMatchObject({ phase: 'ask', missed: true, wrong: 1, tapped: spare });
    expect(wrong.lesson.slots).toEqual([null, null, null]);
    expect(wrong.school.progress.words.rung).toBe(rung('reading'));
    // The right letter in the wrong slot is wrong too.
    const [a] = Array.from(task.word) as [string];
    const misplaced = dropTile(wrong.lesson, wrong.school, tileOf(a), 1, data);
    expect(misplaced.lesson.wrong).toBe(task.word[1] === a ? 0 + 1 : 2);
    expect(misplaced.school.progress.words.rung).toBe(rung('reading'));
  });

  it('does nothing with a tile already in, a slot already filled, or before he’s asked', () => {
    const [a] = Array.from(task.word) as [string];
    const first = dropTile(base, school, tileOf(a), 0, data);
    expect(dropTile(first.lesson, first.school, tileOf(a), 1, data).lesson).toBe(first.lesson);
    const other = task.choices.findIndex((_, i) => i !== tileOf(a));
    expect(dropTile(first.lesson, first.school, other, 0, data).lesson).toBe(first.lesson);
    const showing: LessonState = { ...base, phase: 'show' };
    expect(dropTile(showing, school, tileOf(a), 0, data).lesson).toBe(showing);
  });

  it('pup takes either p in either p slot', () => {
    const pup: LessonState = {
      ...base,
      task: { kind: 'spell', word: 'pup', choices: ['p', 'x', 'u', 'p', 'h'] },
      slots: [null, null, null],
    };
    const end = dropTile(pup, school, 0, 2, data);
    expect(end.lesson.slots).toEqual([null, null, 0]);
    const start = dropTile(end.lesson, end.school, 3, 0, data);
    const u = dropTile(start.lesson, start.school, 2, 1, data);
    expect(u.lesson.phase).toBe('right');
  });
});

describe('the owl’s words lines', () => {
  /** What's said as a words lesson on this rung plays, a frame at a time. */
  function heard(id: string): { on: string; fill?: number | string; subject?: string }[] {
    let s = inClass(id);
    let last = s;
    const out: { on: string; fill?: number | string; subject?: string }[] = [];
    for (let t = 0; t < 60 && last.lesson?.phase !== 'star'; t += 1 / 30) {
      if (s.lesson?.phase === 'ask') s = answerRight(s);
      s = step(s, 1 / 30, data);
      for (const m of moments(last, s, data)) out.push(m);
      last = s;
    }
    return out;
  }

  it('asks for a first sound with its letter, and names the word when she gets it', () => {
    const said = heard('first-sounds');
    expect(said[0]).toMatchObject({ on: 'lessonHello', subject: 'words' });
    // Two right step her up: the third question is reading.
    const asks = said.filter((m) => m.on.startsWith('ask'));
    expect(asks.map((m) => m.on)).toEqual(['askSound', 'askSound', 'askRead']);
    const rights = said.filter((m) => m.on === 'wordRight');
    expect(rights).toHaveLength(data.school.questions);
    for (const [i, ask] of asks.slice(0, 2).entries()) {
      expect(typeof ask.fill === 'string' && ask.fill.length).toBe(1);
      expect(String(rights[i]?.fill)[0]).toBe(ask.fill);
    }
  });

  it('never says a reading word before she reads it; asks to spell it by name', () => {
    const read = heard('reading');
    const ask = read.find((m) => m.on === 'askRead');
    expect(ask).toBeDefined();
    expect(ask?.fill).toBeUndefined();
    const spell = heard('spelling').filter((m) => m.on === 'askSpell');
    expect(spell).toHaveLength(data.school.questions);
    for (const m of spell) expect(words.list.some((w) => w.word === m.fill)).toBe(true);
  });

  it('says a words hello in a words lesson, never “Shall we count some apples?”', () => {
    for (let i = 0; i < 6; i++) {
      let voice = newVoice();
      const lineIds: string[] = [];
      for (let k = 0; k < 4; k++) {
        const picked = pickLine(
          voice,
          [{ on: 'lessonHello', by: null, subject: 'words' }],
          k * 10,
          data,
        );
        voice = picked.voice;
        if (picked.line) lineIds.push(picked.line.id);
        expect(picked.line?.subject === 'maths').toBe(false);
      }
      expect(lineIds.length).toBe(4);
    }
  });

  it('fills a sound with how it’s said, and a word as it is', () => {
    const ask = data.voice.lines.find((l) => l.on === 'askSound');
    const right = data.voice.lines.find((l) => l.on === 'wordRight');
    const sound = data.voice.lines.find((l) => l.on === 'letterSound');
    if (!ask || !right || !sound) throw new Error('No lines');
    expect(wordsOf(ask, data, 'c')).toContain(words.sounds['c'] ?? '?');
    expect(wordsOf(right, data, 'cat')).toContain('cat');
    expect(wordsOf(sound, data, 'x')).toBe(words.sounds['x']);
  });

  it('lessonMoments tells the subject and the fill', () => {
    const s = inClass('spelling');
    const lesson = s.lesson;
    if (!lesson) throw new Error('No lesson');
    const showing: LessonState = { ...lesson, phase: 'show' };
    expect(lessonMoments({ ...lesson, phase: 'hello' }, showing, data)).toEqual([
      { on: 'askSpell', subject: 'words', fill: taskIn(lesson).word },
    ]);
  });
});

describe('the words data', () => {
  const withWords = (change: Partial<typeof rawGameData.school.words>): unknown =>
    parseGameData({
      ...rawGameData,
      school: { ...rawGameData.school, words: { ...rawGameData.school.words, ...change } },
    });

  it('has the 20 agreed words in rhyming families, each with a sound for every letter', () => {
    expect(words.list.map((w) => w.word)).toEqual([
      'cat',
      'hat',
      'bat',
      'bug',
      'mug',
      'rug',
      'dog',
      'log',
      'pig',
      'wig',
      'fox',
      'box',
      'hen',
      'pen',
      'cup',
      'pup',
      'sun',
      'bun',
      'map',
      'cap',
    ]);
    for (const w of words.list) for (const l of w.word) expect(words.sounds[l]).toBeDefined();
  });

  it('spells every sound as a syllable, never one bare letter (a voice would say its name)', () => {
    for (const sound of Object.values(words.sounds)) expect(sound.length).toBeGreaterThan(1);
  });

  it('fails loudly on a word with no sound, a family it doesn’t end in, or an unknown neighbour', () => {
    const list = rawGameData.school.words.list;
    const noC = Object.fromEntries(Object.entries(words.sounds).filter(([l]) => l !== 'c'));
    expect(() => withWords({ sounds: noC })).toThrow(/No sound for its "c"/);
    expect(() =>
      withWords({ list: [...list.slice(1), { ...list[0], family: 'og' }] as never }),
    ).toThrow(/doesn't end in "og"/);
    expect(() =>
      withWords({ list: [...list.slice(1), { ...list[0], notWith: ['zebra'] }] as never }),
    ).toThrow(/No word "zebra"/);
    expect(() => withWords({ start: 3 })).toThrow(/school\.words\.start/);
  });

  it('keeps a word or sound at the end of its line, to splice its recording on', () => {
    const lines = rawGameData.voice.lines.map((l) =>
      l.id === 'owl-spell' ? { ...l, words: 'Spell {word} for me!' } : l,
    );
    expect(() => parseGameData({ ...rawGameData, voice: { ...rawGameData.voice, lines } })).toThrow(
      /\{word\} ends the line/,
    );
  });
});
