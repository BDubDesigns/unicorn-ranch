import { describe, expect, it } from 'vitest';
import { brush, holdBrush, isSmooth } from '../src/core/brush';
import {
  guideCue,
  guideLines,
  guideParts,
  lessonRunning,
  linesOf,
  needBuilds,
  quickGuides,
  seeing,
} from '../src/core/guides';
import { arrivesNow } from '../src/core/wild';
import { mangerPoint } from '../src/core/hay';
import { fromSave, toSave } from '../src/core/save';
import {
  isHungry,
  newGame,
  sendToSpot,
  stopHaying,
  step,
  tossHay,
  touchUnicorn,
  type GameState,
} from '../src/core/state';
import { loadGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;
const { guides } = data;

/**
 * A first game just past its opening: nothing taught, free play from here, her unicorn on the
 * screen and wanting nothing (it drank its fill at the opening's trough).
 */
function afterOpening(): GameState {
  const game = newGame(data);
  const looks = game.unicorns.map((u) => u.look);
  const unicorns = game.unicorns.map((u) => ({ ...u, thirst: 0 }));
  return seeing(
    { ...game, unicorns, taught: [], opened: true },
    { looks, forked: false, spots: [], quiet: true },
  );
}

/** Steps on till `until` holds (or `most` seconds); every guide line said on the way. */
function run(
  state: GameState,
  until: (s: GameState) => boolean,
  most = 120,
): { state: GameState; said: string[]; seconds: number } {
  let s = state;
  const said: string[] = [];
  let t = 0;
  for (; t < most && !until(s); t += frame) {
    const next = step(s, frame, data);
    said.push(...guideLines(s, next, data));
    s = next;
  }
  return { state: s, said, seconds: t };
}

/** A forkful landing in the manger's middle. */
function forkful(state: GameState): GameState {
  return tossHay(state, mangerPoint(0, 0, data), data);
}

/** On through the hay guide: to the manger, five forkfuls, to the end. */
function teachHay(state: GameState): GameState {
  let s = run(state, (x) => x.guide?.id === 'hay').state;
  s = run(sendToSpot(s, 'feed', data), (x) => x.haying, 30).state;
  for (let i = 0; i < 10 && s.manger < 1; i++) s = step(forkful(s), frame, data);
  // Done, she steps back out onto the ranch.
  return stopHaying(run(s, (x) => x.guide === null, 30).state);
}

describe('first-time guides', () => {
  it("an untaught need doesn't build; a taught one does", () => {
    const fresh = afterOpening();
    expect(needBuilds(fresh, 'hunger')).toBe(false);
    expect(needBuilds(fresh, 'tangles')).toBe(false);
    expect(needBuilds(fresh, 'thirst')).toBe(true);
    const later = run({ ...fresh, freeS: -1e9 }, () => false, 30).state;
    expect(later.unicorns[0]?.hunger).toBe(fresh.unicorns[0]?.hunger);
    expect(later.unicorns[0]?.tangles).toBe(fresh.unicorns[0]?.tangles);
    // Any other game (and a test's new game) has them all taught.
    expect(needBuilds(newGame(data), 'hunger')).toBe(true);
  });

  it('hay comes first, `gapS` of free play after the opening, on a unicorn she can see', () => {
    const fresh = afterOpening();
    const started = run(fresh, (s) => s.guide !== null);
    expect(started.seconds).toBeCloseTo(guides.gapS, 0);
    expect(started.state.guide?.id).toBe(guides.order[0]);
    const unicorn = started.state.unicorns.find((u) => u.look === started.state.guide?.look);
    expect(unicorn && isHungry(unicorn, data)).toBe(true);
    // Not with none on the screen, nor while she's busy up close.
    const unseen = seeing(fresh, { looks: [], forked: false, spots: [], quiet: true });
    expect(run(unseen, (s) => s.guide !== null, guides.gapS + 5).state.guide).toBeNull();
    const busy = touchUnicorn(fresh, 0, data);
    const caring = run(busy, (s) => s.caring === 0, 20).state;
    expect(run(caring, (s) => s.guide !== null, guides.gapS + 5).state.guide).toBeNull();
  });

  it('while a guide runs, needs stop, arrivals and level-ups wait, and nothing else plays', () => {
    const on = run(afterOpening(), (s) => s.guide !== null).state;
    expect(lessonRunning(on)).toBe(true);
    expect(needBuilds(on, 'thirst')).toBe(false);
    expect(needBuilds(on, 'loneliness')).toBe(false);
    const thirst = on.unicorns[0]?.thirst;
    const later = run(on, () => false, 10).state;
    expect(later.unicorns[0]?.thirst).toBe(thirst);
    expect(arrivesNow({ ...on, wildDue: data.wild.arrivals[0]?.look ?? null }, data)).toBe(false);
    // A level-up waits for the lesson to end.
    const hearts = { ...on, unicorns: on.unicorns.map((u) => ({ ...u, hearts: u.hearts + 99 })) };
    expect(step(hearts, frame, data).levelUp).toBeNull();
  });

  it('hay: the manger glows; at it, the pile, then the rim; Dad says each once, then praise', () => {
    const on = run(afterOpening(), (s) => s.guide !== null).state;
    const asked = run(on, (s) => (s.guide?.s ?? 0) >= guides.hay.sayAfterS);
    expect(asked.said).toEqual([guides.lines.hay.ask]);
    expect(guideCue(asked.state, data)?.on).toBe('manger');
    // She waits: a nudge.
    const nudged = run(asked.state, (s) => (s.guide?.nudges ?? 0) > 0, 30);
    expect(nudged.said).toEqual([guides.lines.hay.askNudge]);
    expect(guideCue(nudged.state, data)?.strength).toBe(guides.cue.nudged);
    // To the manger: scoop (the pile glows), a forkful on her fork (the rim glows).
    const there = run(sendToSpot(nudged.state, 'feed', data), (s) => s.haying, 30);
    expect(there.said).toEqual([guides.lines.hay.scoop]);
    expect(guideCue(there.state, data)?.on).toBe('pile');
    const forked = run(
      seeing(there.state, { ...there.state.sees, forked: true }),
      () => false,
      0.1,
    );
    expect(forked.said).toEqual([guides.lines.hay.drop]);
    expect(guideCue(forked.state, data)?.on).toBe('manger');
    // It lands: "more", once; scooping and dropping again says nothing new.
    const landed = seeing(forkful(forked.state), { ...forked.state.sees, forked: false });
    const more = run(landed, () => false, 0.1);
    expect(more.said).toEqual([guides.lines.hay.more]);
    let s = more.state;
    const said: string[] = [];
    for (let i = 0; i < 10 && s.manger < 1; i++) {
      const loaded = run(seeing(s, { ...s.sees, forked: true }), () => false, 0.1);
      const next = step(forkful(seeing(loaded.state, { ...s.sees, forked: false })), frame, data);
      said.push(...loaded.said, ...guideLines(loaded.state, next, data));
      s = next;
    }
    expect(said).toEqual([guides.lines.hay.praise]);
    // Over: taught for good, free play's clock from zero.
    const over = run(s, (x) => x.guide === null, 30).state;
    expect(over.taught).toContain('hay');
    expect(over.freeS).toBeLessThan(1);
  });

  it('every part she can be waited on in has a nudge, and Dad keeps on nudging there', () => {
    for (const id of data.guides.order) {
      const lines = linesOf(id, data);
      for (const part of guideParts[id]) {
        const nudge = lines[part]?.nudge;
        expect(nudge, `${id}'s ${part}`).toBeDefined();
        expect(data.voice.lines.some((l) => l.id === nudge)).toBe(true);
      }
    }
    // At the manger after the first forkful (it eaten, she waits): the nudges keep coming, every
    // `againS`, at the pile and with hay on her fork.
    const on = run(afterOpening(), (s) => s.guide !== null).state;
    const there = run(sendToSpot(on, 'feed', data), (s) => s.haying, 30).state;
    const landed = run(forkful(there), () => false, 0.1).state;
    const waiting = run(landed, () => false, guides.nudge.afterS + guides.nudge.againS * 2 + 0.5);
    expect(waiting.said).toEqual(Array(3).fill(guides.lines.hay.scoopNudge));
    const loaded = seeing(landed, { ...landed.sees, forked: true });
    const holding = run(loaded, () => false, guides.nudge.afterS + guides.nudge.againS + 0.5);
    // (Its line was told for the first forkful: now only its nudges.)
    expect(holding.said).toEqual(Array(2).fill(guides.lines.hay.dropNudge));
  });

  it("hay's over once its unicorn has eaten its fill, the manger full or not: Dad's praise", () => {
    const on = run(afterOpening(), (s) => s.guide !== null).state;
    let s = run(sendToSpot(on, 'feed', data), (x) => x.haying, 30).state;
    s = step(forkful(s), frame, data);
    const said: string[] = [];
    const look = s.guide?.look;
    const fed = (x: GameState): boolean => {
      const u = x.unicorns.find((v) => v.look === look);
      return u !== undefined && u.hunger <= 0 && !u.eating;
    };
    // One more forkful whenever the manger's emptied, till it's fed.
    for (let i = 0; i < 60 && !fed(s) && s.guide?.step === 'on'; i++) {
      const r = run(s, (x) => x.guide?.step !== 'on', 2);
      said.push(...r.said);
      s = r.state.manger < 0.3 ? step(forkful(r.state), frame, data) : r.state;
    }
    const praised = run(s, (x) => x.guide?.step === 'praise', 5);
    said.push(...praised.said);
    expect(praised.state.guide?.step).toBe('praise');
    expect(praised.state.manger).toBeLessThan(1);
    expect(said).toContain(guides.lines.hay.praise);
    expect(run(praised.state, (x) => x.guide === null, 30).state.taught).toContain('hay');
  });

  it('brushing comes next: tap it, the brush glows, brush it smooth; then no more guides', () => {
    const hay = teachHay(afterOpening());
    // (Its hunger met, so it's free for the next.)
    const fed = { ...hay, unicorns: hay.unicorns.map((u) => ({ ...u, hunger: 0, eating: false })) };
    const on = run(fed, (s) => s.guide !== null);
    expect(on.seconds).toBeCloseTo(guides.gapS, 0);
    expect(on.state.guide?.id).toBe('brush');
    const asked = run(on.state, (s) => (s.guide?.s ?? 0) >= guides.brush.sayAfterS);
    expect(asked.said).toEqual([guides.lines.brush.ask]);
    expect(guideCue(asked.state, data)?.on).toBe('unicorn');
    const index = asked.state.unicorns.findIndex((u) => u.look === asked.state.guide?.look);
    const up = run(touchUnicorn(asked.state, index, data), (s) => s.caring === index, 20);
    expect(up.said).toEqual([guides.lines.brush.pick]);
    expect(guideCue(up.state, data)?.on).toBe('brush');
    const holding = run(holdBrush(up.state), () => false, 0.1);
    expect(holding.said).toEqual([guides.lines.brush.rub]);
    // It brushes smooth (as in the game: her stroke lands between frames).
    let s = holding.state;
    const said: string[] = [];
    for (let i = 0; i < 600 && s.guide?.step === 'on'; i++) {
      const brushed = brush(s, 0.05, data);
      const next = step(brushed, frame, data);
      said.push(...guideLines(brushed, next, data));
      s = next;
    }
    const smooth = s.unicorns[index];
    expect(smooth && isSmooth(smooth)).toBe(true);
    expect(said).toEqual([guides.lines.brush.praise]);
    const over = run(s, (x) => x.guide === null, 30).state;
    expect(over.taught).toEqual(['hay', 'brush']);
    expect(run(over, (x) => x.guide !== null, guides.gapS * 3).state.guide).toBeNull();
  });

  it('brushing up close: stop brushing, and Dad nudges her to brush', () => {
    const fed = teachHay(afterOpening());
    const hungry = {
      ...fed,
      unicorns: fed.unicorns.map((u) => ({ ...u, hunger: 0, eating: false })),
    };
    const on = run(hungry, (s) => s.guide !== null).state;
    const index = on.unicorns.findIndex((u) => u.look === on.guide?.look);
    const up = run(touchUnicorn(on, index, data), (s) => s.caring === index, 20).state;
    const holding = run(holdBrush(up), () => false, 0.1).state;
    const nudged = run(holding, (s) => (s.guide?.nudges ?? 0) > 0, 30);
    expect(nudged.seconds).toBeCloseTo(guides.nudge.afterS, 0);
    expect(nudged.said).toEqual([guides.lines.brush.rubNudge]);
  });

  it('saved, it keeps what she was taught; a guide part way comes again in its turn', () => {
    const on = run(afterOpening(), (s) => s.guide !== null).state;
    const loaded = fromSave(toSave(on), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.taught).toEqual([]);
    expect(loaded.state.guide).toBeNull();
    const taught = fromSave(toSave(teachHay(afterOpening())), data);
    if (!('state' in taught)) throw new Error(taught.problem);
    expect(taught.state.taught).toEqual(['hay']);
  });

  it('?quick paces its waits faster', () => {
    const quick = quickGuides(data);
    const share = data.timing.quickLessons;
    expect(quick.guides.gapS).toBeCloseTo(guides.gapS * share);
    expect(quick.guides.nudge.afterS).toBeCloseTo(guides.nudge.afterS * share);
  });
});
