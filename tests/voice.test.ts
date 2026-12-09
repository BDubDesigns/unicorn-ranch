import { describe, expect, it } from 'vitest';
import { petSpots } from '../src/core/care';
import {
  leave,
  newGame,
  pour,
  sendToSpot,
  startCare,
  step,
  stroke,
  type GameState,
  type UnicornState,
} from '../src/core/state';
import { moments, newVoice, pickLine, recordingUrl, type Moment } from '../src/core/voice';
import { troughPoint } from '../src/core/water';
import { feedApple, holdApple } from '../src/core/treats';
import {
  askTriggers,
  loadGameData,
  parseGameData,
  rawGameData,
  type VoiceTrigger,
} from '../src/data';

const data = loadGameData();
const frame = 1 / 60;

/** A game with Lara caring for the unicorn. */
function caring(): GameState {
  const start = newGame(data);
  const unicorn = start.unicorns[0];
  if (!unicorn) throw new Error('No unicorn');
  return startCare({ ...start, hero: { ...start.hero, at: petSpots(unicorn, data)[0] } }, 0, data);
}

/** The first unicorn changed. */
function withUnicorn(state: GameState, change: Partial<UnicornState>): GameState {
  return { ...state, unicorns: state.unicorns.map((u, i) => (i === 0 ? { ...u, ...change } : u)) };
}

/** The moments between two states, by what they are. */
const on = (before: GameState, after: GameState, game = data): VoiceTrigger[] =>
  moments(before, after, game).map((m) => m.on);

/** Moments of these kinds, no unicorn's in particular. */
const said = (...list: VoiceTrigger[]): Moment[] => list.map((m) => ({ on: m, by: null }));

/** Runs the rules for up to `seconds`, collecting every moment along the way. */
function hear(
  state: GameState,
  seconds: number,
  until?: (s: GameState) => boolean,
): VoiceTrigger[] {
  const heard: VoiceTrigger[] = [];
  let s = state;
  for (let t = 0; t < seconds; t += frame) {
    const next = step(s, frame, data);
    heard.push(...on(s, next, data));
    s = next;
    if (until?.(s)) break;
  }
  return heard;
}

/** The unicorns' lines asking for what they need, as shipped (the data must have some). */
const askLines = rawGameData.voice.lines.filter((line) =>
  (askTriggers as readonly string[]).includes(line.on),
);

/** The data with these voice lines, then the asking lines (and the rest of the voice as shipped). */
function withLines(lines: unknown[]): ReturnType<typeof loadGameData> {
  const all = [...lines, ...askLines];
  return parseGameData({ ...rawGameData, voice: { ...rawGameData.voice, lines: all } });
}

describe('the voice lines as data', () => {
  const line = rawGameData.voice.lines[0];

  it('checks every line: unique ids, a known speaker and moment, a cooldown of 0 or more', () => {
    expect(() => withLines([line, line])).toThrow(/Two lines called "full-of-love"/);
    expect(() => withLines([{ ...line, who: 'dragon' }])).toThrow(/voice\.lines\[0\]\.who/);
    expect(() => withLines([{ ...line, on: 'sneeze' }])).toThrow(/voice\.lines\[0\]\.on/);
    expect(() => withLines([{ ...line, cooldownS: -1 }])).toThrow(/voice\.lines\[0\]\.cooldownS/);
    expect(() => withLines([{ ...line, id: 'Good Job!' }])).toThrow(/voice\.lines\[0\]\.id/);
    expect(() => withLines([{ ...line, words: ' ' }])).toThrow(/voice\.lines\[0\]\.words/);
  });

  it('has a placeholder for every speaker', () => {
    const placeholders = Object.fromEntries(
      Object.entries(rawGameData.voice.placeholders).filter(([who]) => who !== 'owl'),
    );
    const bad = { ...rawGameData, voice: { ...rawGameData.voice, placeholders } };
    expect(() => parseGameData(bad)).toThrow(/voice\.placeholders\.owl/);
  });

  it('loads recordings from the one base setting, and none while it is empty', () => {
    const first = data.voice.lines[0];
    if (!first) throw new Error('No lines');
    expect(recordingUrl(first, data)).toBeNull();
    const recordings = { base: 'https://voices.example/lara/', ext: 'mp3' };
    const set = parseGameData({ ...rawGameData, voice: { ...rawGameData.voice, recordings } });
    expect(recordingUrl(first, set)).toBe(`https://voices.example/lara/${first.id}.mp3`);
  });
});

describe('the moments a line plays on', () => {
  it('a stroke that gives a heart is a petHeart; the third, full of love, its job done', () => {
    const start = caring();
    const one = stroke(start, data.care.pet.everyS, data);
    expect(on(start, one, data)).toEqual(['petHeart']);
    const two = stroke(one, data.care.pet.everyS, data);
    const three = stroke(two, data.care.pet.everyS, data);
    expect(on(two, three, data)).toEqual(['petHeart', 'fullOfLove', 'jobDone']);
    // Stroking on (full of love) gives nothing to say.
    expect(on(three, stroke(three, 5, data), data)).toEqual([]);
  });

  it('an apple fed from her hand is a treat (not a petHeart), once', () => {
    const start = { ...caring(), basket: { red: 1 } };
    const holding = holdApple(start, 'red');
    expect(on(start, holding, data)).toEqual([]);
    const fed = feedApple(holding, data);
    expect(on(holding, fed, data)).toEqual(['treat']);
    expect(on(fed, fed, data)).toEqual([]);
  });

  it('starting to care for a unicorn says nothing, even if it was drinking', () => {
    const start = caring();
    const out = leave(start, data);
    const drinking = { ...withUnicorn(out, { drinking: true, drunk: 1 }), trough: 0.5 };
    expect(on(drinking, startCare(drinking, 0, data), data)).not.toContain('petHeart');
  });

  it('a thirsty unicorn that walks to a trough with water drinks, once', () => {
    const start = { ...newGame(data), trough: 1 };
    const heard = hear(start, 60);
    expect(heard.filter((m) => m === 'unicornDrinks')).toHaveLength(1);
  });

  it('one waiting by an empty trough says nothing till she pours water in', () => {
    const waiting = withUnicorn({ ...newGame(data), trough: 0 }, { drinking: true });
    const next = step(waiting, frame, data);
    expect(on(waiting, next, data)).toEqual([]);
    expect(on(next, { ...next, trough: 0.1 }, data)).toEqual(['unicornDrinks']);
  });

  it('a unicorn at a manger with hay eats', () => {
    const waiting = withUnicorn({ ...newGame(data), manger: 0 }, { eating: true });
    expect(on(waiting, { ...waiting, manger: 0.5 }, data)).toEqual(['unicornEats']);
  });

  it('filling the trough to the top is a job done; arriving at a full one is not', () => {
    const at = troughPoint(0, 0, data);
    const filling = { ...newGame(data), watering: true, valve: 1, trough: 0.99 };
    const full = pour(filling, at, 1, data);
    expect(full.trough).toBe(1);
    expect(on(filling, full, data)).toContain('jobDone');
    const away = { ...full, watering: false, valve: 0 };
    expect(on(away, full, data)).not.toContain('jobDone');
  });

  it('walking the lane to the orchard is an orchard moment when she gets there, once', () => {
    const going = sendToSpot(newGame(data), 'tap', data);
    const heard = hear(going, 60, (s) => s.hosing);
    expect(heard.filter((m) => m === 'orchard')).toHaveLength(1);
  });
});

describe('which line a moment says', () => {
  it('picks the line for the moment, and says it again only after its cooldown', () => {
    const pet = data.voice.lines.find((l) => l.on === 'petHeart');
    if (!pet) throw new Error('No petHeart line');
    const first = pickLine(newVoice(), said('petHeart'), 10, data);
    expect(first.line?.id).toBe(pet.id);
    const soon = pickLine(first.voice, said('petHeart'), 10 + pet.cooldownS - 0.1, data);
    expect(soon.line).toBeNull();
    expect(soon.voice).toBe(first.voice);
    const later = pickLine(first.voice, said('petHeart'), 10 + pet.cooldownS, data);
    expect(later.line?.id).toBe(pet.id);
  });

  it('says nothing with no moment, or for a moment with no line', () => {
    expect(pickLine(newVoice(), said(), 0, data).line).toBeNull();
    const onlyPet = withLines([data.voice.lines.find((l) => l.on === 'petHeart')]);
    expect(pickLine(newVoice(), said('orchard'), 0, onlyPet).line).toBeNull();
  });

  it('when moments come together, the line higher in the list wins', () => {
    const { line } = pickLine(newVoice(), said('jobDone', 'petHeart', 'fullOfLove'), 0, data);
    expect(line?.on).toBe('fullOfLove');
    const flipped = withLines(
      rawGameData.voice.lines.filter((l) => !askLines.includes(l)).reverse(),
    );
    expect(pickLine(newVoice(), said('petHeart', 'fullOfLove'), 0, flipped).line?.on).toBe(
      'petHeart',
    );
  });

  it('a line on cooldown lets the next moment speak', () => {
    const pet = pickLine(newVoice(), said('petHeart'), 0, data);
    const both = pickLine(pet.voice, said('petHeart', 'jobDone'), 5, data);
    expect(both.line?.on).toBe('jobDone');
  });

  it('starts no line within the gap after the last', () => {
    const { gapS } = data.voice;
    const pet = pickLine(newVoice(), said('petHeart'), 0, data);
    expect(pickLine(pet.voice, said('orchard'), gapS - 0.01, data).line).toBeNull();
    expect(pickLine(pet.voice, said('orchard'), gapS, data).line?.on).toBe('orchard');
  });

  it("takes a moment's lines in turn", () => {
    const line = { who: 'narrator', on: 'jobDone', cooldownS: 0 };
    const set = withLines([
      { ...line, id: 'yay', words: 'Yay!' },
      { ...line, id: 'well-done', words: 'Well done!' },
    ]);
    let voice = newVoice();
    const heard: string[] = [];
    for (let t = 0; t < 4; t++) {
      const picked = pickLine(voice, said('jobDone'), t * 10, set);
      voice = picked.voice;
      heard.push(picked.line?.id ?? '');
    }
    expect(heard).toEqual(['yay', 'well-done', 'yay', 'well-done']);
  });
});
