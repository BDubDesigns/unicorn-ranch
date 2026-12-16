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
import {
  asks,
  moments,
  newVoice,
  pickLine,
  voiceOf,
  wordsOf,
  type Moment,
  type VoiceState,
} from '../src/core/voice';
import { comeToFence, join } from '../src/core/wild';
import { troughPoint } from '../src/core/water';
import { feedTreat, holdTreat } from '../src/core/treats';
import {
  askTriggers,
  lessonTriggers,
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

/** The owl's lesson lines, as shipped (every moment of a lesson must have one). */
const lessonLines = rawGameData.voice.lines.filter(
  (line) => (lessonTriggers as readonly string[]).includes(line.on) || line.on === 'letterSound',
);

/** The lines offering each level's reward, as shipped (each level names its own). */
const offerLines = rawGameData.voice.lines.filter((line) => line.on === 'offer');

/**
 * The naming card's lines, as shipped (the card asks with one, and each name has its own), and the
 * names of unicorns that came with theirs (said under a family photo).
 */
const namingLines = rawGameData.voice.lines.filter(
  (line) => line.on === 'name' || line.on === 'nameAsk' || line.on === 'photoName',
);
// The "who goes to rest?" card's line (queue 10).
const restLines = rawGameData.voice.lines.filter((l) => l.on === 'restAsk');
// The wedding's lines (queue 24), and growing up's (26).
const weddingLines = rawGameData.voice.lines.filter(
  (l) => l.on === 'weddingAsk' || l.on === 'wedding' || l.on === 'grownUp',
);
// Each wild unicorn's lines (Dad says who's come, and that it's her friend now: each by name).
const wildLines = rawGameData.voice.lines.filter((l) => l.about !== undefined);
// Dad's lines through the opening (queue 31: each step names its own).
const openingLines = rawGameData.voice.lines.filter((l) => l.on === 'opening');
// The first-time guides' (queue 39).
const guideLines = rawGameData.voice.lines.filter((l) => l.on === 'guide');
// Dad naming each sticker book prize as it comes out of its box (queues 41 and 42).
const prizeLines = rawGameData.voice.lines.filter((l) => l.on === 'prize');
// Dad pointing out the rainbow after a shower (weather.rainbow.line).
const weatherLines = rawGameData.voice.lines.filter((l) => l.on === 'rainbow');

/**
 * The data with these voice lines, then the asking, offering, lesson, naming, rest, wild
 * unicorns' and opening's lines (and the rest of the voice as shipped).
 */
function withLines(lines: unknown[]): ReturnType<typeof loadGameData> {
  const all = [
    ...lines,
    ...askLines,
    ...offerLines,
    ...lessonLines,
    ...namingLines,
    ...restLines,
    ...weddingLines,
    ...wildLines,
    ...openingLines,
    ...guideLines,
    ...prizeLines,
    ...weatherLines,
  ];
  return parseGameData({ ...rawGameData, voice: { ...rawGameData.voice, lines: all } });
}

describe('the voice lines as data', () => {
  const line = rawGameData.voice.lines.find((l) => l.on === 'levelUp');

  it('checks every line: unique ids, a known speaker and moment, a cooldown of 0 or more', () => {
    expect(() => withLines([line, line])).toThrow(
      new RegExp(`Two lines called "${line?.id ?? ''}"`),
    );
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
    const holding = holdTreat(start, 'red');
    expect(on(start, holding, data)).toEqual([]);
    const fed = feedTreat(holding, data);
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
      rawGameData.voice.lines
        .filter(
          (l) =>
            !askLines.includes(l) &&
            !lessonLines.includes(l) &&
            !namingLines.includes(l) &&
            !restLines.includes(l) &&
            !weddingLines.includes(l) &&
            !wildLines.includes(l) &&
            !openingLines.includes(l) &&
            !guideLines.includes(l) &&
            !prizeLines.includes(l) &&
            !weatherLines.includes(l) &&
            l.on !== 'offer',
        )
        .reverse(),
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

/** The voice's data with these changes (and the rest as shipped). */
function withVoice(change: Record<string, unknown>): ReturnType<typeof loadGameData> {
  return parseGameData({ ...rawGameData, voice: { ...rawGameData.voice, ...change } });
}

/**
 * Her unicorns with these needs (by index: a second is Midnight, joined), the rest all right;
 * Lara far off by the stable, so they're heard only when `seen`.
 */
function needing(...needs: Partial<UnicornState>[]): GameState {
  let s = newGame(data);
  if (needs.length > 1) s = join(comeToFence(s, 'midnight', data), data);
  const calm = { thirst: 0, hunger: 0, loneliness: 0 };
  const unicorns = s.unicorns.map((u, i) => ({ ...u, ...calm, ...needs[i] }));
  return { ...s, unicorns, hero: { ...s.hero, at: [0, -6] } };
}

/** A line said: which, by whom, and when (s of play). */
interface Heard {
  id: string;
  by: string | null;
  atS: number;
}

/**
 * What the unicorns ask for from 0 to `toS` (s of play), each tenth of a second, with the game as
 * `at` says then and `seen` naming those on the screen.
 */
function talk(
  at: (nowS: number) => GameState,
  toS: number,
  seen: ReadonlySet<string> = new Set(['first', 'midnight']),
): Heard[] {
  const heard: Heard[] = [];
  let voice: VoiceState = newVoice();
  for (let i = 0; i <= Math.round(toS * 10); i += 1) {
    const nowS = i / 10;
    const picked = pickLine(voice, asks(at(nowS), voice, nowS, seen, data), nowS, data);
    voice = picked.voice;
    if (picked.line) heard.push({ id: picked.line.id, by: picked.by, atS: nowS });
  }
  return heard;
}

describe('a unicorn asking for what it needs', () => {
  const { againS, quietS, nearM } = data.voice.asking;

  it('asks as a need starts, then again no sooner than its cooldown, its lines taking turns', () => {
    const thirsty = needing({ thirst: 1 });
    const heard = talk(() => thirsty, againS * 3 - 0.1);
    expect(heard.map((h) => h.atS)).toEqual([0, againS, againS * 2]);
    expect(heard.map((h) => h.id)).toEqual(['thirsty', 'thirsty-water', 'thirsty-drink']);
    expect(heard.every((h) => h.by === 'first')).toBe(true);
    // Each need has its own lines, taking turns too.
    const hungry = talk(() => needing({ hunger: 1 }), againS * 2);
    expect(hungry.map((h) => h.id)).toEqual(['hungry', 'hungry-tummy', 'hungry-hay']);
    const lonely = talk(() => needing({ loneliness: 1 }), againS);
    expect(lonely.map((h) => h.id)).toEqual(['lonely', 'lonely-missed']);
  });

  it('says nothing while it is all right, and asks the moment a need starts', () => {
    const fine = needing({});
    const thirsty = needing({ thirst: 1 });
    expect(talk((t) => (t < 7 ? fine : thirsty), 20)).toEqual([
      { id: 'thirsty', by: 'first', atS: 7 },
    ]);
  });

  it('waits out its cooldown when a need goes and comes back', () => {
    const fine = needing({});
    const thirsty = needing({ thirst: 1 });
    const heard = talk((t) => (t < 5 || t >= 10 ? thirsty : fine), againS + 1);
    expect(heard.map((h) => h.atS)).toEqual([0, againS]);
  });

  it('asks for one thing at a time: the most urgent, then the next once it has been quiet', () => {
    const both = needing({ thirst: 1, hunger: 0.6 });
    expect(talk(() => both, quietS + 1).map((h) => [h.id, h.atS])).toEqual([
      ['thirsty', 0],
      ['hungry', quietS],
    ]);
  });

  it('is quiet far off the screen, and heard near her or on the screen', () => {
    const thirsty = needing({ thirst: 1 });
    const unicorn = thirsty.unicorns[0];
    if (!unicorn) throw new Error('No unicorn');
    const beside = (by: number): GameState => ({
      ...thirsty,
      hero: { ...thirsty.hero, at: [unicorn.at[0] + by, unicorn.at[1]] },
    });
    const none = new Set<string>();
    expect(talk(() => thirsty, 5, none)).toEqual([]);
    expect(talk(() => beside(nearM + 0.1), 5, none)).toEqual([]);
    expect(talk(() => beside(nearM - 0.1), 5, none).map((h) => h.id)).toEqual(['thirsty']);
    expect(talk(() => thirsty, 5, new Set(['first'])).map((h) => h.id)).toEqual(['thirsty']);
    // Out of earshot, it hasn't asked: it does as soon as she's near.
    expect(talk((t) => (t < 3 ? thirsty : beside(1)), 5, none).map((h) => h.atS)).toEqual([3]);
  });

  it('two unicorns take turns, each in its own voice: Midnight lower and calmer', () => {
    const heard = talk(() => needing({ thirst: 1 }, { thirst: 1 }), 5);
    expect(heard.map((h) => [h.by, h.atS])).toEqual([
      ['first', 0],
      ['midnight', data.voice.gapS],
    ]);
    const line = data.voice.lines.find((l) => l.on === 'thirsty');
    if (!line) throw new Error('No thirsty line');
    const first = voiceOf(line, 'first', data);
    const midnight = voiceOf(line, 'midnight', data);
    expect(first).toEqual(data.voice.speech.speakers.unicorn);
    expect(midnight.pitch).toBeLessThan(first.pitch);
    expect(midnight.rate).toBeLessThan(first.rate);
    // The narrator is the narrator, whoever the moment is about.
    const narrator = data.voice.lines.find((l) => l.who === 'narrator');
    if (!narrator) throw new Error('No narrator line');
    expect(voiceOf(narrator, 'midnight', data)).toEqual(data.voice.speech.speakers.narrator);
  });

  it('a wild one at the fence asks for its favourite apple, and nothing while it is introduced', () => {
    const atFence = comeToFence(needing({}), 'midnight', data);
    expect(talk(() => atFence, againS).map((h) => [h.id, h.by])).toEqual([
      ['wants-red', 'midnight'],
      ['wants-red-favourite', 'midnight'],
    ]);
    const thirsty = comeToFence(needing({ thirst: 1 }), 'midnight', data);
    expect(talk(() => ({ ...thirsty, intro: { look: 'midnight', s: 0 } }), 5)).toEqual([]);
  });

  it('a moment that has just happened wins over asking', () => {
    const thirsty = needing({ thirst: 1 });
    const said = asks(thirsty, newVoice(), 0, new Set(['first']), data);
    expect(said).toEqual([{ on: 'thirsty', by: 'first' }]);
    said.push({ on: 'petHeart', by: 'first' });
    expect(pickLine(newVoice(), said, 0, data).line?.on).toBe('petHeart');
  });

  it('a moment may cut off a unicorn asking, but not another line, nor asking another', () => {
    const thirsty = needing({ thirst: 1 }, { thirst: 1 });
    const seen = new Set(['first', 'midnight']);
    const asked = pickLine(newVoice(), asks(thirsty, newVoice(), 0, seen, data), 0, data);
    expect(asked.line?.on).toBe('thirsty');
    const soon = data.voice.gapS / 2;
    // Midnight's turn waits for the gap; her joining doesn't.
    const next = asks(thirsty, asked.voice, soon, seen, data);
    expect(next).toEqual([{ on: 'thirsty', by: 'midnight' }]);
    expect(pickLine(asked.voice, next, soon, data).line).toBeNull();
    const joined = pickLine(asked.voice, [{ on: 'joins', by: 'midnight' }], soon, data);
    expect(joined.line?.id).toBe('new-friend');
    expect(pickLine(joined.voice, said('orchard'), soon * 1.5, data).line).toBeNull();
  });

  it('fills in the hero’s name from the data', () => {
    const line = data.voice.lines.find((l) => l.id === 'thirsty');
    if (!line) throw new Error('No thirsty line');
    expect(wordsOf(line, data)).toBe(`${data.hero.name}, I’m thirsty!`);
    const sam = parseGameData({ ...rawGameData, hero: { ...rawGameData.hero, name: 'Sam' } });
    expect(wordsOf(line, sam)).toBe('Sam, I’m thirsty!');
    // Her name is never written into the words themselves.
    for (const l of data.voice.lines) expect(l.words).not.toContain(data.hero.name);
  });
});

describe('the asking lines as data', () => {
  const line = { id: 'x', who: 'unicorn', on: 'thirsty', cooldownS: 0 };

  it('puts the name only first or last, set off by a comma', () => {
    for (const words of ['{name}, hello!', 'Hello, {name}!', 'Hello, {name}', 'Hello!']) {
      expect(() => withLines([{ ...line, words }])).not.toThrow();
    }
    for (const words of ['Hello {name}!', 'Hi, {name}, hello', '{name} hello', 'Hi {pal}!']) {
      expect(() => withLines([{ ...line, words }])).toThrow(/voice\.lines\[0\]\.words/);
    }
  });

  it('has a unicorn say them, and lines for every need and every favourite apple', () => {
    expect(() => withLines([{ ...line, who: 'owl', words: 'Hoo!' }])).toThrow(
      /voice\.lines\[0\]\.who/,
    );
    const noHay = rawGameData.voice.lines.filter((l) => l.on !== 'hungry');
    expect(() => withVoice({ lines: noHay })).toThrow(/when it's hungry/);
    const noGolden = rawGameData.voice.lines.filter((l) => l.likes !== 'golden');
    expect(() => withVoice({ lines: noGolden })).toThrow(
      /No line for honeydrop to ask for its favourite, golden/,
    );
    expect(() => withLines([{ ...line, words: 'Hi!', likes: 'purple' }])).toThrow(
      /voice\.lines\[0\]\.likes/,
    );
  });

  it('gives every unicorn in the herd its own voice, no two the same', () => {
    const speech = rawGameData.voice.speech;
    expect(() => withVoice({ speech: { ...speech, unicorns: { first: {} } } })).toThrow(
      /No voice for midnight/,
    );
    const same = { first: {}, midnight: {} };
    expect(() => withVoice({ speech: { ...speech, unicorns: same } })).toThrow(
      /Sounds just like first/,
    );
    const stranger = { ...speech.unicorns, dragon: {} };
    expect(() => withVoice({ speech: { ...speech, unicorns: stranger } })).toThrow(
      /No unicorn in the herd called "dragon"/,
    );
  });
});
