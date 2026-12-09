import { describe, expect, it } from 'vitest';
import { withHearts } from '../src/core/levels';
import { fromSave, toSave } from '../src/core/save';
import {
  chooseAtMirror,
  enterStable,
  stepOut,
  touchMirror,
  wearAtMirror,
} from '../src/core/stable';
import {
  jobDone,
  newGame,
  sendToSpot,
  step,
  type GameState,
  type UnicornState,
} from '../src/core/state';
import { arrivesNow, join, comeToFence } from '../src/core/wild';
import { loadGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 30;
const own = data.herd[data.unicorn.start]?.horn ?? '';
const top = data.levels.ladder[data.levels.ladder.length - 1]?.hearts ?? NaN;

/** Her first unicorn. */
function first(s: GameState): UnicornState {
  const unicorn = s.unicorns[0];
  if (!unicorn) throw new Error('No unicorn');
  return unicorn;
}

/** A game with her first unicorn at this many hearts (wearing all it's earned), in the stable. */
function inStable(hearts = 0): GameState {
  const s = newGame(data);
  return enterStable({ ...s, unicorns: [withHearts(first(s), hearts, data)] });
}

describe('the stable', () => {
  it('goes in when she gets to its door (a tap on the barn), her first unicorn at the mirror', () => {
    let s = sendToSpot(newGame(data), 'stable', data);
    for (let i = 0; i < 30 * 30 && !s.stable; i++) s = step(s, frame, data);
    expect(s.stable).toEqual({ who: 0, mirror: false });
    expect(s.hero.goal).toBeNull();
    // Nothing to pulse: the door button isn't a ✓ for a job.
    expect(jobDone(s)).toBe(false);
  });

  it('goes up to the mirror with a tap on it, and the door button steps out one at a time', () => {
    const s = touchMirror(inStable());
    expect(s.stable).toEqual({ who: 0, mirror: true });
    const room = stepOut(s);
    expect(room.stable).toEqual({ who: 0, mirror: false });
    expect(stepOut(room).stable).toBeNull();
  });

  it('brings another of her unicorns to the mirror', () => {
    const two = join(comeToFence(newGame(data), data), data);
    const s = enterStable(two);
    expect(chooseAtMirror(s, 1).stable?.who).toBe(1);
    // One she hasn't got, or the one already there: nothing changes.
    expect(chooseAtMirror(s, 5)).toBe(s);
    expect(chooseAtMirror(s, 0)).toBe(s);
  });

  it('puts on only what the one at the mirror has earned', () => {
    const low = touchMirror(inStable(0));
    expect(wearAtMirror(low, { kind: 'horn', horn: 'gold' }, data)).toBe(low);
    expect(wearAtMirror(low, { kind: 'sparkles', on: true }, data)).toBe(low);
    const high = touchMirror(inStable(top));
    expect(first(high)).toMatchObject({ horn: 'rainbow', sparkles: true, shimmer: true });
    let s = wearAtMirror(high, { kind: 'horn', horn: own }, data);
    s = wearAtMirror(s, { kind: 'sparkles', on: false }, data);
    expect(first(s)).toMatchObject({ horn: own, sparkles: false, shimmer: true });
    // Not until she's up at the mirror.
    const room = inStable(top);
    expect(wearAtMirror(room, { kind: 'horn', horn: 'gold' }, data)).toBe(room);
  });

  it('keeps what she chose at the mirror in the save (the stable itself is not saved)', () => {
    let s = touchMirror(inStable(top));
    s = wearAtMirror(s, { kind: 'horn', horn: 'gold' }, data);
    s = wearAtMirror(s, { kind: 'shimmer', on: false }, data);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(first(loaded.state)).toMatchObject({ horn: 'gold', shimmer: false, sparkles: true });
    expect(loaded.state.stable).toBeNull();
  });

  it('leaves the stable when she is sent off somewhere else', () => {
    expect(sendToSpot(inStable(), 'trough', data).stable).toBeNull();
  });

  it('holds a wild unicorn’s arrival till she comes out', () => {
    const due = { ...inStable(), wildDue: data.wild.look };
    expect(arrivesNow(due, data)).toBe(false);
    expect(arrivesNow(stepOut(due), data)).toBe(true);
  });
});
