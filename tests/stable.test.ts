import { describe, expect, it } from 'vitest';
import { withHearts } from '../src/core/levels';
import { fromSave, toSave } from '../src/core/save';
import {
  chooseAtMirror,
  doorSounds,
  doorsOpen,
  insideStable,
  stepOut,
  touchMirror,
  wearAtMirror,
} from '../src/core/stable';
import { standPoint } from '../src/core/walk';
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
/** Just inside: her first unicorn at the mirror, nobody stepped forward, no swap. */
const justIn = { who: data.unicorn.start, mirror: false, forward: null, swap: null };

/** Her first unicorn. */
function first(s: GameState): UnicornState {
  const unicorn = s.unicorns[0];
  if (!unicorn) throw new Error('No unicorn');
  return unicorn;
}

/** A game with her first unicorn at this many hearts (wearing all it's earned), in the stable. */
function inStable(hearts = 0): GameState {
  const s = newGame(data);
  return insideStable({ ...s, unicorns: [withHearts(first(s), hearts, data)] });
}

describe('the stable', () => {
  it('goes in when she gets to its door (a tap on the barn), her first unicorn at the mirror', () => {
    let s = sendToSpot(newGame(data), 'stable', data);
    for (let i = 0; i < 30 * 30 && !s.stable; i++) s = step(s, frame, data);
    expect(s.stable).toEqual({ ...justIn, way: 'in', s: 0 });
    expect(s.hero.goal).toBeNull();
    // Nothing to pulse: the door button isn't a ✓ for a job.
    expect(jobDone(s)).toBe(false);
  });

  it('swings the doors in with a creak, steps her into the doorway, then she is inside', () => {
    let s = sendToSpot(newGame(data), 'stable', data);
    for (let i = 0; i < 30 * 30 && !s.stable; i++) s = step(s, frame, data);
    const door = standPoint('stable', data);
    const { swingS, stepS, stepM } = data.stable.door;
    const sounds: string[] = [];
    let opened = 0;
    let before = s;
    for (let t = 0; t < swingS + stepS + 1 && s.stable?.way !== 'inside'; t += frame) {
      s = step(s, frame, data);
      sounds.push(...doorSounds(before, s, data));
      before = s;
      // She stays at the doors till they're all the way open.
      if (doorsOpen(s, data) < 1)
        expect(Math.hypot(s.hero.at[0] - door[0], s.hero.at[1] - door[1])).toBeLessThan(1e-6);
      opened = Math.max(opened, doorsOpen(s, data));
    }
    expect(sounds).toEqual(['open']);
    expect(opened).toBe(1);
    expect(s.stable).toEqual({ ...justIn, way: 'inside', s: 0 });
    // A step or two in: into the dark doorway, toward the barn.
    expect(Math.hypot(s.hero.at[0] - door[0], s.hero.at[1] - door[1])).toBeCloseTo(stepM, 5);
    expect(s.hero.at[1]).toBeLessThan(door[1]);
  });

  it('steps her out and swings the doors shut behind her, a softer creak and a bump', () => {
    let s = stepOut(inStable());
    expect(s.stable?.way).toBe('out');
    // Taps on the mirror do nothing on her way out.
    expect(touchMirror(s)).toBe(s);
    const sounds: string[] = [];
    let before = s;
    for (let i = 0; i < 30 * 5 && s.stable; i++) {
      s = step(s, frame, data);
      sounds.push(...doorSounds(before, s, data));
      before = s;
    }
    expect(s.stable).toBeNull();
    expect(sounds).toEqual(['shut', 'bump']);
    expect(doorsOpen(s, data)).toBe(0);
    const door = standPoint('stable', data);
    expect(Math.hypot(s.hero.at[0] - door[0], s.hero.at[1] - door[1])).toBeLessThan(1e-6);
  });

  it('goes up to the mirror with a tap on it, and the door button steps out one at a time', () => {
    const s = touchMirror(inStable());
    expect(s.stable).toEqual({ ...justIn, mirror: true, way: 'inside', s: 0 });
    const room = stepOut(s);
    expect(room.stable).toEqual({ ...justIn, way: 'inside', s: 0 });
    expect(stepOut(room).stable).toMatchObject({ way: 'out' });
  });

  it('brings another of her unicorns to the mirror', () => {
    const two = join(comeToFence(newGame(data), data), data);
    const s = insideStable(two);
    expect(chooseAtMirror(s, 1).stable?.who).toBe(data.wild.look);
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

  it('saved inside (she went in by the doors, so she is in the doorway), loads back out at them', () => {
    let s = sendToSpot(newGame(data), 'stable', data);
    for (let i = 0; i < 30 * 30 && s.stable?.way !== 'inside'; i++) s = step(s, frame, data);
    expect(s.stable?.way).toBe('inside');
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    const door = standPoint('stable', data);
    expect(loaded.state.hero.at[0]).toBeCloseTo(door[0], 6);
    expect(loaded.state.hero.at[1]).toBeCloseTo(door[1], 6);
  });

  it('leaves the stable when she is sent off somewhere else', () => {
    expect(sendToSpot(inStable(), 'trough', data).stable).toBeNull();
  });

  it('holds a wild unicorn’s arrival till she comes out', () => {
    const due = { ...inStable(), wildDue: data.wild.look };
    expect(arrivesNow(due, data)).toBe(false);
    let out = stepOut(due);
    expect(arrivesNow(out, data)).toBe(false);
    for (let i = 0; i < 30 * 5 && out.stable; i++) out = step(out, frame, data);
    expect(out.stable).toBeNull();
    expect(arrivesNow({ ...out, wildDue: data.wild.look }, data)).toBe(true);
  });
});
