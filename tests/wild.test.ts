import { describe, expect, it } from 'vitest';
import { fits } from '../src/core/care';
import { eatSpots } from '../src/core/hay';
import { mood, needs, thoughts, wildThoughts } from '../src/core/mood';
import { fromSave, toSave } from '../src/core/save';
import { isFoal } from '../src/core/barn';
import { keepReward, offering } from '../src/core/levels';
import {
  leave,
  newGame,
  pickApple,
  ripeTree,
  sendToGround,
  startCare,
  step,
  stroke,
  touchUnicorn,
  touchWild,
  type GameState,
  type UnicornState,
} from '../src/core/state';
import { holdTreat, justHadTreat } from '../src/core/treats';
import { moments, newVoice, pickLine } from '../src/core/voice';
import { areaAt, onGround, spotAt, standPoint, type Point } from '../src/core/walk';
import { drinkSpots } from '../src/core/water';
import {
  befriendOf,
  canCome,
  comeToFence,
  feedWild,
  fenceSpot,
  join,
  landing,
  wildPose,
  wildStand,
  callToFence,
} from '../src/core/wild';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 30;

/** Runs the rules for `seconds`, a frame at a time. */
function run(state: GameState, seconds: number): GameState {
  let s = state;
  for (let t = 0; t < seconds; t += frame) s = step(s, frame, data);
  return s;
}

/** A new game with the wild one waiting at the fence and her apples in her basket. */
function atFence(basket: Record<string, number> = { red: 3, green: 1 }): GameState {
  return { ...comeToFence(newGame(data), 'midnight', data), basket };
}

/** She walks to the fence (a tap on the wild one) and starts feeding it. */
function walkToFence(state: GameState): GameState {
  let s = touchWild(state, data);
  for (let t = 0; t < 20 && !s.befriending; t += frame) s = step(s, frame, data);
  return s;
}

/** She feeds the wild one an apple of this colour from her hand. */
function feed(state: GameState, apple: string): GameState {
  return feedWild(holdTreat(state, apple), data);
}

const apart = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('a wild unicorn at the fence', () => {
  it('is due the first time she picks an apple, and arrives introduced once she is home', () => {
    // Picking, in the orchard: due, not there yet.
    const game = newGame(data);
    const orchard = { ...game, hero: { ...game.hero, at: standPoint('tree', data) } };
    const picked = pickApple({ ...orchard, picking: true }, data);
    expect(picked.wildDue).toBe('midnight');
    expect(picked.wild).toBeNull();
    expect(run(picked, 1).wild).toBeNull();
    // Home on the ranch, and free: it arrives, with its introduction, and she stops to watch.
    let s = sendToGround({ ...picked, picking: false }, [0, 3], data);
    let before = s;
    for (let t = 0; t < 30 && !s.wild; t += frame) {
      before = s;
      s = step(s, frame, data);
    }
    expect(s.wild).toMatchObject({ look: 'midnight', fed: 0, hopS: null });
    expect(s.intro).toEqual({ look: 'midnight', s: 0 });
    expect(s.wildDue).toBeNull();
    expect(s.hero.goal).toBeNull();
    expect(moments(before, s, data)).toContainEqual({ on: 'wildArrives', by: 'midnight' });
    expect(areaAt(s.hero.at, data)).toBe('ranch');
    // Taps on her do nothing meanwhile; it's over after `intro.seconds`.
    expect(touchWild(s, data)).toBe(s);
    s = run(s, data.wild.intro.seconds + frame);
    expect(s.intro).toBeNull();
    // Out in the field (beyond the fence), facing the yard; it waits there.
    expect(spotAt(s.wild?.at ?? [0, 0], data)).toBe('field');
    const later = run(s, 60);
    expect(later.wild?.at).toEqual(s.wild?.at);
    // Picking again doesn't send another.
    expect(pickApple({ ...later, picking: true }, data).wildDue).toBeNull();
  });

  it('thinks of the apple it loves while it waits, not while introduced or hopping over', () => {
    const waiting = comeToFence(newGame(data), 'midnight', data);
    expect(wildThoughts(waiting)).toEqual(['treat']);
    const intro = { look: 'midnight', s: 0 };
    expect(wildThoughts({ ...waiting, intro })).toEqual([]);
    const wild = waiting.wild ? { ...waiting.wild, hopS: 0 } : null;
    expect(wildThoughts({ ...waiting, wild })).toEqual([]);
  });

  it('waits to arrive while she is up close at something on the ranch', () => {
    const due = { ...newGame(data), wildDue: 'midnight', watering: true };
    expect(step(due, frame, data).wild).toBeNull();
    expect(step({ ...due, watering: false }, frame, data).wild?.look).toBe('midnight');
  });

  it('is saved as due', () => {
    const due = { ...newGame(data), wildDue: 'midnight' };
    const loaded = fromSave(toSave(due), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.wildDue).toBe('midnight');
  });

  it('the field is the front of the ranch beyond one fence: a tap there walks her to the fence', () => {
    const { field } = data.ranch.spots;
    const line = field.at[1] - field.size[1] / 2;
    const ranch = data.walk.areas.ranch;
    // The front quarter to third of the ranch, across its whole width.
    const front = (ranch.at[1] + ranch.radius - line) / (ranch.radius * 2);
    expect(front).toBeGreaterThan(0.2);
    expect(front).toBeLessThan(0.35);
    expect(field.size[0]).toBeGreaterThanOrEqual(ranch.radius * 2);
    // A tap out in the field: she walks up to the fence in front of it, on the yard side.
    let s = sendToGround(newGame(data), [3, 8.5], data);
    for (let t = 0; t < 20 && s.hero.goal; t += frame) s = step(s, frame, data);
    expect(s.hero.at[1]).toBeLessThan(line);
    expect(Math.abs(s.hero.at[0] - 3)).toBeLessThan(0.3);
    expect(line - s.hero.at[1]).toBeLessThan(data.walk.standGap + 0.3);
    // Nobody walks into it.
    const out: Point[] = [
      [-5, 8],
      [0, 7],
      [5, 10],
    ];
    for (const p of out) expect(spotAt(p, data)).toBe('field');
  });

  it("doesn't come once she's one of hers (out, or resting in the barn), nor with the barn full", () => {
    const s = newGame(data);
    const joined = { ...s, unicorns: [...s.unicorns, { ...first(s), look: 'midnight' }] };
    expect(canCome(joined, 'midnight', data)).toBe(false);
    const resting = { ...s, barn: [{ ...first(s), look: 'midnight' }] };
    expect(canCome(resting, 'midnight', data)).toBe(false);
    // Two out is fine now (the card asks who rests when it joins: queue 10); a full barn isn't.
    const two = { ...s, unicorns: [first(s), { ...first(s), look: 'other' }] };
    expect(canCome(two, 'midnight', data)).toBe(true);
    const stalls = Array.from({ length: data.stable.stalls.most }, (_, i) => ({
      ...first(s),
      look: `other${String(i)}`,
    }));
    expect(canCome({ ...two, barn: stalls }, 'midnight', data)).toBe(false);
    expect(canCome(s, 'midnight', data)).toBe(true);
  });

  it('a tap on it walks her to the rail in front of it, into the care view there', () => {
    const s = walkToFence(atFence());
    expect(s.befriending).toBe(true);
    expect(s.caring).toBeNull();
    expect(apart(s.hero.at, fenceSpot(data))).toBeLessThan(0.3);
    expect(spotAt(fenceSpot(data), data)).toBeNull();
    expect(fits(fenceSpot(data), data.walk.hero.radius, data)).toBe(true);
    // ✓ takes her back to the ranch.
    expect(leave(s, data).befriending).toBe(false);
  });

  it('shakes its head at an apple it does not love: it stays in her hand, the basket keeps it', () => {
    const s = walkToFence(atFence());
    const sniffed = feed(s, 'green');
    expect(sniffed.held).toEqual({ kind: 'treat', treat: 'green' });
    expect(sniffed.basket).toEqual(s.basket);
    expect(sniffed.wild?.fed).toBe(0);
    expect(moments(s, sniffed, data).map((m) => m.on)).not.toContain('treat');
  });

  it('takes its favourite: one fewer in her basket, hearts, and a step closer each', () => {
    let s = walkToFence(atFence());
    const backs: number[] = [];
    const rail = wildStand('midnight', 0, data);
    for (let n = 1; n < befriendOf('midnight', data); n++) {
      const before = s;
      s = feed(s, 'red');
      expect(s.wild?.fed).toBe(n);
      expect(s.basket['red']).toBe((before.basket['red'] ?? 0) - 1);
      expect(s.held.kind).toBe('hand');
      expect(moments(before, s, data)).toContainEqual({ on: 'treat', by: 'midnight' });
      s = run(s, 2);
      // It walked its step closer and stands there.
      expect(apart(s.wild?.at ?? [0, 0], wildStand('midnight', n, data))).toBeLessThan(1e-6);
      backs.push(apart(s.wild?.at ?? [0, 0], rail));
    }
    expect(backs[1] ?? 0).toBeGreaterThan(backs[0] ?? 0);
    expect(s.wild?.hearts).toBe(data.treats.hearts.favourite * (befriendOf('midnight', data) - 1));
  });

  it('with the last one it hops the fence, lands in the yard and joins her, saved', () => {
    let s = walkToFence(atFence({ red: befriendOf('midnight', data) }));
    for (let n = 0; n < befriendOf('midnight', data); n++) s = feed(s, 'red');
    const { waitS, watchS, seconds } = data.wild.hop;
    expect(s.wild?.hopS).toBe(-waitS);
    // A moment eating it up close; then she's back on the ranch to watch, before it hops.
    s = run(s, waitS - watchS - 0.1);
    expect(s.befriending).toBe(true);
    s = run(s, 0.2);
    expect(s.befriending).toBe(false);
    expect(s.wild ? wildPose(s.wild, data).lift : -1).toBe(0);
    // Mid-hop: off the ground, partway over.
    s = run(s, watchS + seconds / 2 - 0.1);
    const pose = s.wild ? wildPose(s.wild, data) : null;
    expect(pose?.lift).toBeGreaterThan(data.wild.hop.height * 0.8);
    expect(s.unicorns).toHaveLength(1);
    // Feeding it more, or tapping it, does nothing mid-hop.
    expect(touchWild(s, data)).toBe(s);
    const before = s;
    s = run(s, seconds);
    expect(s.wild).toBeNull();
    expect(s.befriending).toBe(false);
    expect(s.unicorns).toHaveLength(2);
    const friend = s.unicorns[1];
    expect(friend?.look).toBe('midnight');
    expect(friend?.hearts).toBe(data.treats.hearts.favourite * befriendOf('midnight', data));
    // Three in a row befriended her (no one-at-a-time at the fence); one of hers now, she's just
    // had a treat (her last apple) like any of them.
    expect(justHadTreat(s, 1)).toBe(true);
    expect(justHadTreat(run(s, data.treats.cooldownS), 1)).toBe(false);
    expect(moments(before, s, data)).toContainEqual({ on: 'joins', by: 'midnight' });
    // Landed in the yard, clear of everything.
    expect(onGround(landing(data), data)).toBe(true);
    expect(fits(landing(data), data.walk.unicorn.radius, data)).toBe(true);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.unicorns.map((u) => u.look)).toEqual([data.unicorn.start, 'midnight']);
    expect(loaded.state.wild).toBeNull();
  });

  it('keeps how far she got befriending it across a reload', () => {
    let s = walkToFence(atFence());
    s = run(feed(s, 'red'), 2);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.wild).toMatchObject({ look: 'midnight', fed: 1 });
    expect(loaded.state.wild?.at).toEqual(wildStand('midnight', 1, data));
    expect(loaded.state.befriending).toBe(false);
  });

  it('saved mid-hop, it has landed when the game loads', () => {
    let s = walkToFence(atFence({ red: befriendOf('midnight', data) }));
    for (let n = 0; n < befriendOf('midnight', data); n++) s = feed(s, 'red');
    const loaded = fromSave(toSave(run(s, 0.2)), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.wild).toBeNull();
    expect(loaded.state.unicorns).toHaveLength(2);
  });
});

/** At a ripe tree of this colour (the red one, or a green grown in a plot), picking. */
function atTree(apple: string, base: GameState = newGame(data)): GameState {
  const grown = apple === data.ranch.spots.tree.apple ? base : ripeTree(base, apple, data);
  const plot = grown.plots.findIndex((p) => p.stage === 'tree' && p.seed === apple);
  const hero = { ...grown.hero, at: standPoint('tree', data) };
  return { ...grown, hero, picking: true, plot: plot < 0 ? null : plot };
}

/** Cotton Candy waiting at the fence, Lara up close at the rail, with these apples. */
function cottonAtFence(basket: Record<string, number>, base = newGame(data)): GameState {
  return walkToFence({ ...comeToFence(base, 'cottonCandy', data), basket });
}

describe('Cotton Candy', () => {
  const cotton = 'cottonCandy';

  it('is one data entry: pink and baby blue, a green apple brings her and greens befriend her', () => {
    const arrival = data.wild.arrivals.find((a) => a.look === cotton);
    expect(arrival).toMatchObject({ brings: 'green' });
    const traits = data.herd[cotton];
    expect(traits?.name).toBe('Cotton Candy');
    expect(traits?.favourite).toBe('green');
    expect(befriendOf(cotton, data)).toBe(3);
    // Dad's lines are hers, by name.
    const about = data.voice.lines.filter((l) => l.about === cotton).map((l) => l.words);
    expect(about).toContain('Look! It’s Cotton Candy!');
  });

  it('comes with the first green apple picked, not a red; Midnight with a red', () => {
    const green = pickApple(atTree('green'), data);
    expect(green.wildDue).toBe(cotton);
    expect(green.basket['green']).toBe(1);
    const red = pickApple(atTree('red'), data);
    expect(red.wildDue).toBe('midnight');
    // Midnight hers already: a red brings nobody, a green still brings Cotton Candy.
    const friends = join(comeToFence(newGame(data), 'midnight', data), data);
    expect(pickApple(atTree('red', friends), data).wildDue).toBeNull();
    expect(pickApple(atTree('green', friends), data).wildDue).toBe(cotton);
    // A golden brings Honeydrop (her own tests are below).
    expect(callToFence(newGame(data), 'golden', data).wildDue).toBe('honeydrop');
  });

  it('arrives introduced once Lara is home, and Dad says her name, not Midnight’s', () => {
    let s = sendToGround(
      { ...pickApple(atTree('green'), data), picking: false, plot: null },
      [0, 3],
      data,
    );
    let before = s;
    for (let t = 0; t < 30 && !s.wild; t += frame) {
      before = s;
      s = step(s, frame, data);
    }
    expect(s.wild).toMatchObject({ look: cotton, fed: 0 });
    expect(s.intro).toEqual({ look: cotton, s: 0 });
    const said = moments(before, s, data);
    expect(said).toContainEqual({ on: 'wildArrives', by: cotton });
    const line = pickLine(newVoice(), said, s.elapsedS, data).line;
    expect(line?.id).toBe('cotton-candy-arrives');
    expect(wildThoughts(run(s, data.wild.intro.seconds + frame))).toEqual(['treat']);
  });

  it('waits her turn while Midnight is at the fence, and comes with a green picked after', () => {
    const waiting = comeToFence(newGame(data), 'midnight', data);
    expect(pickApple(atTree('green', waiting), data).wildDue).toBeNull();
    const joined = join(waiting, data);
    expect(pickApple(atTree('green', joined), data).wildDue).toBe(cotton);
  });

  it('shakes her head at a red: it stays in Lara’s hand', () => {
    const s = cottonAtFence({ red: 1, green: 1 });
    const sniffed = feed(s, 'red');
    expect(sniffed.held).toEqual({ kind: 'treat', treat: 'red' });
    expect(sniffed.basket).toEqual(s.basket);
    expect(sniffed.wild?.fed).toBe(0);
  });

  it('three greens befriend her, saved across visits; she joins grown, a step closer each', () => {
    let s = cottonAtFence({ green: 3 });
    s = run(feed(s, 'green'), 2);
    expect(s.wild).toMatchObject({ look: cotton, fed: 1 });
    expect(apart(s.wild?.at ?? [0, 0], wildStand(cotton, 1, data))).toBeLessThan(1e-6);
    // Another visit: saved, she's still one green nearer.
    const loaded = fromSave(toSave(leave(s, data)), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.wild).toMatchObject({ look: cotton, fed: 1 });
    s = walkToFence(loaded.state);
    s = feed(s, 'green');
    s = feed(run(s, 2), 'green');
    expect(s.wild?.hopS).toBe(-data.wild.hop.waitS);
    const before = run(s, data.wild.hop.waitS + data.wild.hop.seconds - 0.05);
    s = run(before, 0.1);
    expect(s.wild).toBeNull();
    const friend = s.unicorns.find((u) => u.look === cotton);
    // Grown, in her own horn; her apples' hearts take her up a level as she joins (as Midnight's do).
    expect(friend?.horn).toBe(data.herd[cotton]?.horn);
    expect(s.levelUp).toMatchObject({ index: s.unicorns.indexOf(friend ?? first(s)), level: 2 });
    expect(friend?.hearts).toBe(data.treats.hearts.favourite * 3);
    expect(isFoal(s, cotton)).toBe(false);
    // She lands and goes up a level at once: Dad's "your friend now!" wins over the whinny.
    const landed = moments(before, s, data);
    expect(landed).toContainEqual({ on: 'joins', by: cotton });
    expect(landed.map((m) => m.on)).toContain('levelUp');
    expect(pickLine(newVoice(), landed, s.elapsedS, data).line?.id).toBe('cotton-candy-friend');
    const saved = fromSave(toSave(s), data);
    if (!('state' in saved)) throw new Error(saved.problem);
    expect(saved.state.unicorns.map((u) => u.look)).toContain(cotton);
  });

  it('joining with two out, the “who goes to rest?” card follows on its own', () => {
    const two = join(comeToFence(newGame(data), 'midnight', data), data);
    let s = cottonAtFence({ green: 3 }, two);
    for (let n = 0; n < 3; n++) s = feed(s, 'green');
    s = run(s, data.wild.hop.waitS + data.wild.hop.seconds + 0.1);
    expect(s.unicorns.map((u) => u.look)).toContain(cotton);
    // Her level-up plays first (nothing cuts in on it); once Lara's answered, the card comes up.
    expect(s.levelUp).not.toBeNull();
    expect(s.resting).toBeNull();
    for (let t = 0; t < 30 && !offering(s, data); t += frame) s = step(s, frame, data);
    s = run(keepReward(s, data), 1);
    expect(s.resting).toEqual({ coming: cotton });
  });

  it('landing with two out, Dad says she is a friend before the card asks who rests', () => {
    const two = join(comeToFence(newGame(data), 'midnight', data), data);
    // Two greens fed on earlier visits (no hearts from them here, so no level-up as she lands).
    const fence = cottonAtFence({ green: 1 }, two);
    let s = fence.wild
      ? { ...fence, wild: { ...fence.wild, fed: befriendOf(cotton, data) - 1 } }
      : fence;
    s = feed(s, 'green');
    let before = s;
    for (let t = 0; t < 10 && s.wild; t += frame) {
      before = s;
      s = step(s, frame, data);
    }
    expect(s.levelUp).toBeNull();
    const landed = moments(before, s, data);
    expect(pickLine(newVoice(), landed, s.elapsedS, data).line?.id).toBe('cotton-candy-friend');
    // The card waits for that, then comes up by itself.
    expect(s.resting).toBeNull();
    s = run(s, data.rest.welcomeS - 0.2);
    expect(s.resting).toBeNull();
    s = run(s, 0.3);
    expect(s.resting).toEqual({ coming: cotton });
  });

  it('a unicorn brought out of the barn isn’t a new friend: no “your friend now!”', () => {
    const s = join(comeToFence(newGame(data), 'midnight', data), data);
    const [mine, midnight] = s.unicorns;
    if (!mine || !midnight) throw new Error('Two unicorns');
    const resting = { ...s, unicorns: [mine], barn: [midnight] };
    const out = { ...s, unicorns: [mine, midnight], barn: [] };
    expect(moments(resting, out, data).map((m) => m.on)).not.toContain('joins');
  });

  it('checks each wild one is in the herd, brought by an apple, named, with its lines', () => {
    const arrivals = (extra: unknown): unknown => ({
      ...rawGameData,
      wild: { ...rawGameData.wild, arrivals: [...rawGameData.wild.arrivals, extra] },
    });
    // (The one added goes after every wild one there is.)
    const added = String(rawGameData.wild.arrivals.length);
    expect(() => parseGameData(arrivals({ look: 'dragon', brings: 'red', befriend: 3 }))).toThrow(
      `wild.arrivals[${added}].look`,
    );
    expect(() => parseGameData(arrivals({ look: 'first', brings: 'plum', befriend: 3 }))).toThrow(
      `wild.arrivals[${added}].brings`,
    );
    expect(() =>
      parseGameData(arrivals({ look: 'midnight', brings: 'golden', befriend: 3 })),
    ).toThrow(/midnight comes to the fence twice/);
    const lines = rawGameData.voice.lines.filter((l) => l.id !== 'cotton-candy-arrives');
    expect(() => parseGameData({ ...rawGameData, voice: { ...rawGameData.voice, lines } })).toThrow(
      /No wildArrives line for cottonCandy/,
    );
    expect(() =>
      parseGameData({
        ...rawGameData,
        voice: {
          ...rawGameData.voice,
          lines: [{ ...rawGameData.voice.lines[0], about: 'dragon' }, ...lines.slice(1)],
        },
      }),
    ).toThrow(/voice\.lines\[0\]\.about/);
  });
});

/** Her first unicorn. */
function first(s: GameState): UnicornState {
  const u = s.unicorns[0];
  if (!u) throw new Error('No unicorn');
  return u;
}

/** A game with her two unicorns, these as she wants them. */
function two(a: Partial<UnicornState>, b: Partial<UnicornState>, base = newGame(data)): GameState {
  const one = first(base);
  const friend: UnicornState = { ...one, look: 'midnight', at: landing(data), ...b };
  return { ...base, unicorns: [{ ...one, ...a }, friend] };
}

describe('Honeydrop', () => {
  const honey = 'honeydrop';
  /** Honeydrop waiting at the fence, Lara up close at the rail, with these apples. */
  const honeyAtFence = (basket: Record<string, number>, base = newGame(data)): GameState =>
    walkToFence({ ...comeToFence(base, honey, data), basket });

  it('is one data entry: honey-gold, a cream mane, sparkly gold hooves; goldens bring and befriend her', () => {
    expect(data.wild.arrivals.find((a) => a.look === honey)).toMatchObject({ brings: 'golden' });
    expect(befriendOf(honey, data)).toBe(3);
    const traits = data.herd[honey];
    expect(traits).toMatchObject({
      name: 'Honeydrop',
      favourite: 'golden',
      mark: { shape: 'drop' },
    });
    expect(traits?.mane).toEqual(['honeyCream', 'honeyCreamLight']);
    // Her hooves sparkle: hers alone, no other unicorn's.
    expect(traits?.hoofSparkle?.everyS).toBeGreaterThan(0);
    const sparkly = Object.entries(data.herd).filter(([, t]) => t.hoofSparkle !== undefined);
    expect(sparkly.map(([look]) => look)).toEqual([honey]);
    // Dad's lines are hers, by name; she asks for goldens in her own voice.
    const about = data.voice.lines.filter((l) => l.about === honey).map((l) => l.id);
    expect(about).toEqual(expect.arrayContaining(['honeydrop-arrives', 'honeydrop-friend']));
    expect(data.voice.lines.some((l) => l.on === 'wantsApple' && l.likes === 'golden')).toBe(true);
    expect(data.voice.speech.unicorns[honey]).toBeDefined();
    expect(data.photos.names[honey]).toBe('name-honeydrop');
  });

  it('can come in real play: the golden seed is a sticker-book prize she can plant', () => {
    expect(data.planting.seeds).toContain('golden');
    expect(data.stickers.prizes.map((p) => p.prize)).toContainEqual({
      kind: 'seed',
      apple: 'golden',
    });
  });

  it('comes with the first golden apple picked, after the others are hers', () => {
    const golden = pickApple(atTree('golden'), data);
    expect(golden.wildDue).toBe(honey);
    expect(golden.basket['golden']).toBe(1);
    // Midnight and Cotton Candy hers already: a golden still brings her, the others bring nobody.
    let friends = join(comeToFence(newGame(data), 'midnight', data), data);
    friends = join(comeToFence(friends, 'cottonCandy', data), data);
    expect(pickApple(atTree('green', friends), data).wildDue).toBeNull();
    expect(pickApple(atTree('golden', friends), data).wildDue).toBe(honey);
  });

  it('arrives introduced once Lara is home, and Dad says her name', () => {
    let s = sendToGround(
      { ...pickApple(atTree('golden'), data), picking: false, plot: null },
      [0, 3],
      data,
    );
    let before = s;
    for (let t = 0; t < 30 && !s.wild; t += frame) {
      before = s;
      s = step(s, frame, data);
    }
    expect(s.wild).toMatchObject({ look: honey, fed: 0 });
    expect(s.intro).toEqual({ look: honey, s: 0 });
    const said = moments(before, s, data);
    expect(pickLine(newVoice(), said, s.elapsedS, data).line?.id).toBe('honeydrop-arrives');
  });

  it('shakes her head at a red or a green: it stays in Lara’s hand', () => {
    const s = honeyAtFence({ red: 1, green: 1, golden: 1 });
    for (const apple of ['red', 'green']) {
      const declined = feed(s, apple);
      expect(declined.held).toEqual({ kind: 'treat', treat: apple });
      expect(declined.wild?.fed).toBe(0);
    }
  });

  it('three goldens befriend her; she hops in grown, and Dad says she is your friend', () => {
    let s = honeyAtFence({ golden: 3 });
    s = run(feed(s, 'golden'), 2);
    expect(s.wild).toMatchObject({ look: honey, fed: 1 });
    s = feed(run(feed(s, 'golden'), 2), 'golden');
    expect(s.wild?.hopS).toBe(-data.wild.hop.waitS);
    const before = run(s, data.wild.hop.waitS + data.wild.hop.seconds - 0.05);
    s = run(before, 0.1);
    expect(s.wild).toBeNull();
    const friend = s.unicorns.find((u) => u.look === honey);
    expect(friend?.horn).toBe(data.herd[honey]?.horn);
    expect(isFoal(s, honey)).toBe(false);
    const landed = moments(before, s, data);
    expect(pickLine(newVoice(), landed, s.elapsedS, data).line?.id).toBe('honeydrop-friend');
    const saved = fromSave(toSave(s), data);
    if (!('state' in saved)) throw new Error(saved.problem);
    expect(saved.state.unicorns.map((u) => u.look)).toContain(honey);
  });
});

describe('two unicorns', () => {
  it('drink side by side, each at its own spot at the trough', () => {
    let s = two({ thirst: 1, restS: 0 }, { thirst: 1, restS: 0 }, { ...newGame(data), trough: 1 });
    for (let t = 0; t < 40 && !s.unicorns.every((u) => u.drinking); t += frame) {
      s = step({ ...s, trough: 1 }, frame, data);
    }
    expect(s.unicorns.every((u) => u.drinking)).toBe(true);
    const [a, b] = s.unicorns.map((u) => u.at);
    const spots = drinkSpots(data).map((spot) => spot.at);
    for (const at of [a, b]) {
      expect(Math.min(...spots.map((p) => apart(p, at ?? [0, 0])))).toBeLessThan(0.3);
    }
    expect(apart(a ?? [0, 0], b ?? [0, 0])).toBeGreaterThan(data.water.drink.spread);
  });

  it('eat side by side, one at each end of the manger', () => {
    let s = two(
      { hunger: 1, thirst: 0, restS: 0 },
      { hunger: 1, thirst: 0, restS: 0 },
      { ...newGame(data), manger: 1 },
    );
    for (let t = 0; t < 60 && !s.unicorns.every((u) => u.eating); t += frame) {
      s = step({ ...s, manger: 1 }, frame, data);
    }
    expect(s.unicorns.every((u) => u.eating)).toBe(true);
    const spots = eatSpots(data).map((spot) => spot.at);
    const [a, b] = s.unicorns.map((u) => u.at);
    expect(Math.min(...spots.map((p) => apart(p, a ?? [0, 0])))).toBeLessThan(0.3);
    expect(Math.min(...spots.map((p) => apart(p, b ?? [0, 0])))).toBeLessThan(0.3);
    expect(apart(a ?? [0, 0], b ?? [0, 0])).toBeGreaterThan(1);
  });

  it('a hungry one gets to either place at the manger from anywhere it wanders', () => {
    for (const [index, spot] of eatSpots(data).entries()) {
      for (const from of data.walk.wander) {
        // The other place taken, so it goes to this one.
        const other = eatSpots(data)[1 - index]?.at ?? [0, 0];
        let s = two(
          { at: from, hunger: 1, thirst: 0, restS: 0, loneliness: 0 },
          { at: other, eating: true, hunger: 1, thirst: 0, restS: 1e6 },
          { ...newGame(data), manger: 1 },
        );
        for (let t = 0; t < 40 && !first(s).eating; t += frame) {
          s = step({ ...s, manger: 1 }, frame, data);
        }
        expect(first(s).eating, `from (${String(from)}) to spot ${String(index)}`).toBe(true);
        expect(apart(first(s).at, spot.at)).toBeLessThan(0.3);
      }
    }
  });

  it('a tap on one eating behind the manger takes her round to it, to care for it', () => {
    const back = eatSpots(data)[1];
    if (!back) throw new Error('No second place at the manger');
    const eating = { at: back.at, heading: 0, eating: true, hunger: 1, restS: 1e6 };
    let s = touchUnicorn(two({ restS: 1e6 }, eating, { ...newGame(data), manger: 1 }), 1, data);
    for (let t = 0; t < 20 && s.caring === null; t += frame) s = step(s, frame, data);
    expect(s.caring).toBe(1);
  });

  it('two lonely ones stand with her in different places', () => {
    const base = { ...newGame(data), hero: { ...newGame(data).hero, at: [0, 2] as Point } };
    let s = two(
      { at: [-4, 4], loneliness: 1, thirst: 0, hunger: 0, restS: 0 },
      { at: [-4, 4.5], loneliness: 1, thirst: 0, hunger: 0, restS: 0 },
      base,
    );
    s = run(s, 10);
    const [a, b] = s.unicorns.map((u) => u.at);
    expect(apart(a ?? [0, 0], b ?? [0, 0])).toBeGreaterThan(data.walk.unicorn.radius * 1.5);
  });

  it('each has its own needs, mood and care view', () => {
    const s = two({ thirst: 1 }, { thirst: 0, hunger: 0, loneliness: 1 });
    expect(mood(s, 0, data)).toBe('thirsty');
    expect(mood(s, 1, data)).toBe('lonely');
    expect(needs(s, 1, data).lonely).toBe(true);
    expect(thoughts(s, 1, data)).toEqual(['attention']);
    // Tapping the second takes her to it, to care for it; stroking it fills its love, not the first's.
    let cared = touchUnicorn(s, 1, data);
    for (let t = 0; t < 20 && cared.caring === null; t += frame) cared = step(cared, frame, data);
    expect(cared.caring).toBe(1);
    const stroked = stroke(cared, data.care.pet.everyS * data.care.pet.fill, data);
    expect(stroked.unicorns[1]?.hearts).toBe(data.care.pet.fill);
    expect(stroked.unicorns[0]?.hearts).toBe(0);
    expect(thoughts(stroked, 1, data)).toEqual([]);
    expect(startCare(stroked, 1, data).caring).toBe(1);
  });
});
