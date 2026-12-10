import { describe, expect, it } from 'vitest';
import {
  canKeep,
  keepName,
  nameAll,
  nameOf,
  openNaming,
  pickName,
  unnamed,
} from '../src/core/naming';
import { fromSave, toSave } from '../src/core/save';
import { newGame, step, type GameState } from '../src/core/state';
import { asks, newVoice, pickLine, sayNow } from '../src/core/voice';
import { comeToFence, join } from '../src/core/wild';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const [first, second] = data.naming.names.map((choice) => choice.id);
if (first === undefined || second === undefined) throw new Error('At least two names');

/** The thing, which must be there. */
function need<T>(thing: T | undefined): T {
  if (thing === undefined) throw new Error('Missing from the data or state');
  return thing;
}

/** A save written and read back (or why it wasn't). */
function reload(state: GameState): GameState {
  const loaded = fromSave(toSave(state), data);
  if (!('state' in loaded)) throw new Error(loaded.problem);
  return loaded.state;
}

describe('naming her first unicorn', () => {
  it('starts a new game with her first unicorn hers to name, and no card up till her first tap', () => {
    const state = newGame(data);
    expect(unnamed(state, data)).toBe(0);
    expect(state.naming).toBeNull();
    expect(nameOf(need(state.unicorns[0]), data)).toBe('');
    expect(openNaming(state, data).naming).toEqual({ index: 0, picked: null });
  });

  it('chooses the last name she taps, and ✓ does nothing till she has tapped one', () => {
    const open = openNaming(newGame(data), data);
    expect(canKeep(open)).toBe(false);
    expect(keepName(open)).toBe(open);
    const once = pickName(open, first, data);
    expect(once.naming?.picked).toBe(first);
    expect(canKeep(once)).toBe(true);
    const twice = pickName(once, second, data);
    expect(twice.naming?.picked).toBe(second);
    // A name that isn't in the list does nothing.
    expect(pickName(twice, 'rumpelstiltskin', data)).toBe(twice);
    const kept = keepName(twice);
    expect(kept.naming).toBeNull();
    expect(kept.unicorns[0]?.name).toBe(second);
    expect(nameOf(need(kept.unicorns[0]), data)).toBe(data.naming.names[1]?.name);
  });

  it('never brings the card up again once she has named it', () => {
    const kept = keepName(pickName(openNaming(newGame(data), data), first, data));
    expect(unnamed(kept, data)).toBeNull();
    expect(openNaming(kept, data)).toBe(kept);
    // Nor a tap on a name with no card up.
    expect(pickName(kept, second, data)).toBe(kept);
  });

  it('leaves a wild unicorn its own name: only hers are hers to name', () => {
    const named = nameAll(newGame(data), first, data);
    const friends = join(comeToFence(named, 'midnight', data), data);
    expect(friends.unicorns).toHaveLength(2);
    expect(unnamed(friends, data)).toBeNull();
    expect(nameOf(need(friends.unicorns[1]), data)).toBe(data.herd['midnight']?.name);
  });

  it('names her first straight away with ?named (the list’s first name, or the one given)', () => {
    expect(nameAll(newGame(data), null, data).unicorns[0]?.name).toBe(first);
    expect(nameAll(newGame(data), second, data).unicorns[0]?.name).toBe(second);
    expect(nameAll(newGame(data), 'nobody', data).unicorns[0]?.name).toBe(first);
  });

  it('keeps going while the card is up (it is no pause), and the unicorns ask for nothing', () => {
    const open = openNaming({ ...newGame(data), unicorns: [] }, data);
    expect(open.naming).toBeNull();
    const thirsty = openNaming(newGame(data), data);
    const parched = {
      ...thirsty,
      unicorns: thirsty.unicorns.map((u) => ({ ...u, thirst: 1 })),
    };
    expect(step(parched, 0.1, data).elapsedS).toBeGreaterThan(0);
    const seen = new Set([need(parched.unicorns[0]).look]);
    expect(asks(parched, newVoice(), 100, seen, data)).toEqual([]);
    expect(asks({ ...parched, naming: null }, newVoice(), 100, seen, data)).not.toEqual([]);
  });

  it('a name said straight away holds the next line off for the gap', () => {
    const line = need(data.voice.lines.find((l) => l.id === data.naming.names[0]?.line));
    const voice = sayNow(newVoice(), line, 10);
    expect(voice.lastS).toBe(10);
    const soon = pickLine(voice, [{ on: 'jobDone', by: null }], 10.1, data);
    expect(soon.line).toBeNull();
    const later = pickLine(voice, [{ on: 'jobDone', by: null }], 10 + data.voice.gapS, data);
    expect(later.line?.on).toBe('jobDone');
  });
});

describe('the name in the save', () => {
  it('keeps the name she chose, and an unnamed one stays hers to name', () => {
    const kept = keepName(pickName(openNaming(newGame(data), data), second, data));
    expect(reload(kept).unicorns[0]?.name).toBe(second);
    const fresh = reload(openNaming(newGame(data), data));
    expect(fresh.unicorns[0]?.name).toBeNull();
    // The card isn't saved up: it comes up again after her first tap.
    expect(fresh.naming).toBeNull();
    expect(unnamed(fresh, data)).toBe(0);
  });

  it('throws away a save with a name that is not in the list, or from before names', () => {
    const kept = nameAll(newGame(data), first, data);
    const text = toSave({
      ...kept,
      unicorns: kept.unicorns.map((u) => ({ ...u, name: 'rumpelstiltskin' })),
    });
    expect(fromSave(text, data)).toEqual({ problem: 'no name rumpelstiltskin' });
    const old = JSON.parse(toSave(kept)) as { version: number };
    expect(fromSave(JSON.stringify({ ...old, version: 12 }), data)).toHaveProperty('problem');
  });
});

describe('the names as data', () => {
  const names = rawGameData.naming.names;
  const withNames = (list: unknown[]): unknown => ({
    ...rawGameData,
    naming: { ...rawGameData.naming, names: list },
  });

  it('needs every name its own id, name, picture and line', () => {
    const [a, b] = names;
    expect(() => parseGameData(withNames([a, { ...b, id: a?.id }]))).toThrow(
      /Two names with the id/,
    );
    expect(() => parseGameData(withNames([a, { ...b, name: a?.name }]))).toThrow(
      /Two names with the name/,
    );
    expect(() => parseGameData(withNames([a, { ...b, icon: a?.icon }]))).toThrow(
      /Two names with the icon/,
    );
    expect(() => parseGameData(withNames([a, { ...b, name: ' ' }]))).toThrow(/naming\.names\[1\]/);
  });

  it('says each name with a line of its own, said on a name, in a palette colour', () => {
    const [a, ...rest] = names;
    expect(() => parseGameData(withNames([{ ...a, line: 'nope' }, ...rest]))).toThrow(
      /No voice line called "nope"/,
    );
    expect(() => parseGameData(withNames([{ ...a, line: 'good-job' }, ...rest]))).toThrow(
      /isn't said on a name/,
    );
    expect(() => parseGameData(withNames([{ ...a, colour: 'plaid' }, ...rest]))).toThrow(
      /naming\.names\[0\]\.colour/,
    );
    // And every name line is some name's.
    expect(() => parseGameData(withNames(rest))).toThrow(/No name is said with/);
  });

  it('asks with a line said as the card comes up', () => {
    const bad = { ...rawGameData, naming: { ...rawGameData.naming, ask: 'good-job' } };
    expect(() => parseGameData(bad)).toThrow(/isn't said as the card comes up/);
  });

  it('brings a wild unicorn with its own name', () => {
    const nameless = { ...need(rawGameData.herd['midnight']), name: undefined };
    const bad = { ...rawGameData, herd: { ...rawGameData.herd, midnight: nameless } };
    expect(() => parseGameData(bad)).toThrow(/A wild unicorn comes with its name/);
  });
});
