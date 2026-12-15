import { describe, expect, it } from 'vitest';
import { EventWatcher, screenOf } from '../src/core/events';
import { insideStable } from '../src/core/stable';
import { leave, newGame, startLesson, tapAnswer, type GameState } from '../src/core/state';
import { standPoint } from '../src/core/walk';
import { openArch, pickBride } from '../src/core/wedding';
import { comeToFence, join } from '../src/core/wild';
import { loadGameData, type GameData } from '../src/data';

const data: GameData = loadGameData();
const first = data.unicorn.start;
const midnight = data.wild.arrivals[0]?.look ?? '';

/** A watcher that keeps what it logs. */
function watching(): {
  events: { type: string; data: Record<string, unknown> }[];
  watch: EventWatcher;
} {
  const events: { type: string; data: Record<string, unknown> }[] = [];
  const watch = new EventWatcher({ log: (type, d) => events.push({ type, data: { ...d } }) }, data);
  return { events, watch };
}

const at = (state: GameState, s: number): GameState => ({ ...state, elapsedS: s });

describe('the playtest log’s events', () => {
  it('logs nothing when nothing changed', () => {
    const { events, watch } = watching();
    const state = newGame(data);
    watch.watch(state, state);
    watch.watch(state, { ...state });
    expect(events).toEqual([]);
  });

  it('logs care started and finished, how long it took, and the hearts it brought', () => {
    const { events, watch } = watching();
    const idle = newGame(data);
    const petting = at({ ...idle, caring: 0 }, 10);
    watch.watch(idle, petting);
    const unicorn = petting.unicorns[0];
    if (!unicorn) throw new Error('No unicorn');
    const loved = at({ ...petting, unicorns: [{ ...unicorn, hearts: unicorn.hearts + 2 }] }, 13);
    watch.watch(petting, loved);
    watch.watch(loved, at({ ...loved, caring: null }, 16.5));
    expect(events).toEqual([
      { type: 'care.start', data: { atS: 10, care: 'pet', unicorn: first } },
      {
        type: 'hearts',
        data: { atS: 13, unicorn: first, gained: 2, total: unicorn.hearts + 2 },
      },
      { type: 'care.end', data: { atS: 16.5, care: 'pet', unicorn: first, s: 6.5 } },
    ]);
  });

  it('logs a chore changing to another as one ending and the next starting', () => {
    const { events, watch } = watching();
    const idle = newGame(data);
    const watering = { ...idle, watering: true };
    watch.watch(idle, watering);
    watch.watch(watering, { ...watering, watering: false, haying: true });
    expect(events.map((e) => [e.type, e.data['care']])).toEqual([
      ['care.start', 'water'],
      ['care.end', 'water'],
      ['care.start', 'hay'],
    ]);
  });

  it('logs a level-up and a new friend', () => {
    const { events, watch } = watching();
    const state = newGame(data);
    const unicorn = state.unicorns[0];
    if (!unicorn) throw new Error('No unicorn');
    const up = { ...state, unicorns: [{ ...unicorn, level: unicorn.level + 1 }] };
    watch.watch(state, up);
    watch.watch(up, join(comeToFence(up, midnight, data), data));
    expect(events.map((e) => e.type)).toEqual(['level.up', 'unicorn.joined']);
    expect(events[0]?.data).toMatchObject({ unicorn: first, level: unicorn.level + 1 });
    expect(events[1]?.data).toMatchObject({ unicorn: midnight, count: 2 });
  });

  it('logs going into the barn and coming out', () => {
    const { events, watch } = watching();
    const outside = newGame(data);
    const hero = { ...outside.hero, at: standPoint('stable', data), goal: null };
    const inside = at(insideStable({ ...outside, hero }), 4);
    watch.watch(outside, inside);
    watch.watch(inside, at(leave(inside, data), 9));
    expect(events).toEqual([
      { type: 'place.enter', data: { atS: 4, place: 'stable' } },
      { type: 'place.leave', data: { atS: 9, place: 'stable', s: 5 } },
    ]);
  });

  it('logs each lesson answer, right or wrong, with its question', () => {
    const { events, watch } = watching();
    const outside = newGame(data);
    const hero = { ...outside.hero, at: standPoint('school', data), goal: null };
    // A maths lesson: a sum's answer is the number she taps.
    const turn = data.school.turns.findIndex((t) => t === 'maths');
    let state = startLesson({ ...outside, hero, school: { ...outside.school, turn } }, data);
    watch.watch(outside, state);
    const lesson = state.lesson;
    if (!lesson) throw new Error('No lesson');
    // Straight to the question (as if the owl had asked it), and a wrong answer, then the right one.
    state = { ...state, lesson: { ...lesson, phase: 'ask', s: 0 } };
    const asked = state;
    if (!('answer' in lesson.task)) throw new Error('Not a sum');
    const { answer, choices } = lesson.task;
    const wrong = choices.find((c) => c !== answer) ?? -1;
    const missed = tapAnswer(asked, wrong, data);
    watch.watch(asked, missed);
    const got = tapAnswer(missed, answer, data);
    watch.watch(missed, got);
    const answers = events.filter((e) => e.type === 'lesson.answer');
    expect(events.slice(0, 2)).toEqual([
      { type: 'place.enter', data: { atS: 0, place: 'school' } },
      { type: 'lesson.start', data: { atS: 0, subject: lesson.subject } },
    ]);
    expect(answers.map((e) => e.data['right'])).toEqual([false, true]);
    expect(answers[0]?.data).toMatchObject({
      subject: lesson.subject,
      kind: lesson.task.kind,
      chose: wrong,
      tries: 1,
    });
    expect(answers[1]?.data).toMatchObject({ chose: answer, tries: 2 });
    expect(typeof answers[0]?.data['question']).toBe('string');
  });

  it('logs a wedding phase by phase, and never a photo, only how many', () => {
    const { events, watch } = watching();
    const two = join(comeToFence(newGame(data), midnight, data), data);
    const hero = { ...two.hero, at: standPoint('arch', data), goal: null };
    const picking = openArch({ ...two, hero });
    watch.watch(two, picking);
    const walking = pickBride(pickBride(picking, first, data), midnight, data);
    watch.watch(picking, walking);
    const photo = { ...walking, photos: [...walking.photos, {} as GameState['photos'][number]] };
    watch.watch(walking, photo);
    watch.watch(photo, at({ ...photo, wedding: null }, 30));
    expect(events.map((e) => [e.type, e.data['phase']])).toEqual([
      ['wedding.phase', 'pick'],
      ['wedding.phase', 'walk'],
      ['photo.taken', undefined],
      ['wedding.end', 'walk'],
    ]);
    expect(events[1]?.data['couple']).toEqual([first, midnight]);
    expect(events[2]?.data).toEqual({ atS: 0, photos: 1 });
    expect(events[3]?.data['s']).toBe(30);
  });

  it('logs which parent a wedding’s foal sets off home with', () => {
    const { events, watch } = watching();
    const state = newGame(data);
    const wedding = {
      phase: 'snap' as const,
      picked: [first, midnight],
      kin: null,
      s: 0,
      foal: 'foal1',
      married: null,
    };
    const foal = { look: 'foal1', follows: midnight } as GameState['foals'][number];
    const before = { ...state, wedding, foals: [foal] };
    watch.watch(before, at({ ...before, wedding: null }, 5));
    expect(events.at(-1)?.type).toBe('wedding.end');
    expect(events.at(-1)?.data['leads']).toBe(midnight);
  });

  it('logs a walk she gave up on, with where, and not one she finished', () => {
    const { events, watch } = watching();
    const state = newGame(data);
    const goal = { at: [3, 3] as const, spot: null, face: null, pet: null };
    const walking = { ...state, hero: { ...state.hero, goal, stuckS: data.logs.stallS + 0.5 } };
    watch.watch(walking, { ...walking, hero: { ...walking.hero, goal: null, stuckS: 0 } });
    const arriving = { ...state, hero: { ...state.hero, goal, stuckS: 0 } };
    watch.watch(arriving, { ...arriving, hero: { ...arriving.hero, goal: null } });
    expect(events.map((e) => e.type)).toEqual(['walk.stall']);
    expect(events[0]?.data).toMatchObject({ to: [3, 3], spot: null, area: 'ranch' });
    expect(events[0]?.data['at']).toHaveLength(2);
  });

  it('logs her walking through unicorns that held her up, once', () => {
    const { events, watch } = watching();
    const state = newGame(data);
    const held = { to: [2, 2] as const, best: 3, s: 0.7, through: false, out: false };
    const before = { ...state, hero: { ...state.hero, held } };
    const through = { ...state, hero: { ...state.hero, held: { ...held, through: true } } };
    watch.watch(before, through);
    watch.watch(through, { ...through, elapsedS: 1 });
    expect(events.map((e) => e.type)).toEqual(['walk.ghost']);
    expect(events[0]?.data).toMatchObject({ to: [2, 2], heldS: 0.7 });
  });

  it('names the screen by the camera, and by her area when it follows her', () => {
    const state = newGame(data);
    expect(screenOf('follow', state, data)).toBe('ranch');
    const there = { ...state, hero: { ...state.hero, at: data.walk.areas.orchard.at } };
    expect(screenOf('follow', there, data)).toBe('orchard');
    expect(screenOf('stable', state, data)).toBe('stable');
  });

  it('only ever logs plain values (no photos, no game objects)', () => {
    const { events, watch } = watching();
    const two = join(comeToFence(newGame(data), midnight, data), data);
    const picking = openArch({ ...two, hero: { ...two.hero, at: standPoint('arch', data) } });
    watch.watch(two, picking);
    watch.watch(picking, pickBride(pickBride(picking, first, data), midnight, data));
    for (const event of events) {
      expect(JSON.parse(JSON.stringify(event.data))).toEqual(event.data);
      expect(JSON.stringify(event.data).length).toBeLessThan(300);
    }
  });
});
