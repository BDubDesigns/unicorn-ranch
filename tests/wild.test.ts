import { describe, expect, it } from 'vitest';
import { fits } from '../src/core/care';
import { eatSpots } from '../src/core/hay';
import { mood, needs, thoughts, wildThoughts } from '../src/core/mood';
import { fromSave, toSave } from '../src/core/save';
import {
  leave,
  newGame,
  pickApple,
  sendToGround,
  startCare,
  step,
  stroke,
  touchUnicorn,
  touchWild,
  type GameState,
  type UnicornState,
} from '../src/core/state';
import { holdApple, justHadTreat } from '../src/core/treats';
import { moments } from '../src/core/voice';
import { areaAt, onGround, spotAt, standPoint, type Point } from '../src/core/walk';
import { drinkSpots } from '../src/core/water';
import {
  canCome,
  comeToFence,
  feedWild,
  fenceSpot,
  landing,
  wildPose,
  wildStand,
} from '../src/core/wild';
import { loadGameData } from '../src/data';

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
  return { ...comeToFence(newGame(data), data), basket };
}

/** She walks to the fence (a tap on the wild one) and starts feeding it. */
function walkToFence(state: GameState): GameState {
  let s = touchWild(state, data);
  for (let t = 0; t < 20 && !s.befriending; t += frame) s = step(s, frame, data);
  return s;
}

/** She feeds the wild one an apple of this colour from her hand. */
function feed(state: GameState, apple: string): GameState {
  return feedWild(holdApple(state, apple), data);
}

const apart = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('a wild unicorn at the fence', () => {
  it('is due the first time she picks an apple, and arrives introduced once she is home', () => {
    // Picking, in the orchard: due, not there yet.
    const game = newGame(data);
    const orchard = { ...game, hero: { ...game.hero, at: standPoint('tree', data) } };
    const picked = pickApple({ ...orchard, picking: true }, data);
    expect(picked.wildDue).toBe(data.wild.look);
    expect(picked.wild).toBeNull();
    expect(run(picked, 1).wild).toBeNull();
    // Home on the ranch, and free: it arrives, with its introduction, and she stops to watch.
    let s = sendToGround({ ...picked, picking: false }, [0, 3], data);
    let before = s;
    for (let t = 0; t < 30 && !s.wild; t += frame) {
      before = s;
      s = step(s, frame, data);
    }
    expect(s.wild).toMatchObject({ look: data.wild.look, fed: 0, hopS: null });
    expect(s.intro).toEqual({ look: data.wild.look, s: 0 });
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
    const waiting = comeToFence(newGame(data), data);
    expect(wildThoughts(waiting)).toEqual(['apple']);
    const intro = { look: data.wild.look, s: 0 };
    expect(wildThoughts({ ...waiting, intro })).toEqual([]);
    const wild = waiting.wild ? { ...waiting.wild, hopS: 0 } : null;
    expect(wildThoughts({ ...waiting, wild })).toEqual([]);
  });

  it('waits to arrive while she is up close at something on the ranch', () => {
    const due = { ...newGame(data), wildDue: data.wild.look, watering: true };
    expect(step(due, frame, data).wild).toBeNull();
    expect(step({ ...due, watering: false }, frame, data).wild?.look).toBe(data.wild.look);
  });

  it('is saved as due', () => {
    const due = { ...newGame(data), wildDue: data.wild.look };
    const loaded = fromSave(toSave(due), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.wildDue).toBe(data.wild.look);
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
    const joined = { ...s, unicorns: [...s.unicorns, { ...first(s), look: data.wild.look }] };
    expect(canCome(joined, data)).toBe(false);
    const resting = { ...s, barn: [{ ...first(s), look: data.wild.look }] };
    expect(canCome(resting, data)).toBe(false);
    // Two out is fine now (the card asks who rests when it joins: queue 10); a full barn isn't.
    const two = { ...s, unicorns: [first(s), { ...first(s), look: 'other' }] };
    expect(canCome(two, data)).toBe(true);
    const stalls = Array.from({ length: data.stable.stalls.most }, (_, i) => ({
      ...first(s),
      look: `other${String(i)}`,
    }));
    expect(canCome({ ...two, barn: stalls }, data)).toBe(false);
    expect(canCome(s, data)).toBe(true);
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

  it('sniffs an apple it does not love and turns away: it stays in her hand, the basket keeps it', () => {
    const s = walkToFence(atFence());
    const sniffed = feed(s, 'green');
    expect(sniffed.held).toEqual({ kind: 'apple', apple: 'green' });
    expect(sniffed.basket).toEqual(s.basket);
    expect(sniffed.wild?.fed).toBe(0);
    expect(moments(s, sniffed, data).map((m) => m.on)).not.toContain('treat');
  });

  it('takes its favourite: one fewer in her basket, hearts, and a step closer each', () => {
    let s = walkToFence(atFence());
    const backs: number[] = [];
    const rail = wildStand(0, data);
    for (let n = 1; n < data.wild.befriend; n++) {
      const before = s;
      s = feed(s, 'red');
      expect(s.wild?.fed).toBe(n);
      expect(s.basket['red']).toBe((before.basket['red'] ?? 0) - 1);
      expect(s.held.kind).toBe('hand');
      expect(moments(before, s, data)).toContainEqual({ on: 'treat', by: 'midnight' });
      s = run(s, 2);
      // It walked its step closer and stands there.
      expect(apart(s.wild?.at ?? [0, 0], wildStand(n, data))).toBeLessThan(1e-6);
      backs.push(apart(s.wild?.at ?? [0, 0], rail));
    }
    expect(backs[1] ?? 0).toBeGreaterThan(backs[0] ?? 0);
    expect(s.wild?.hearts).toBe(data.treats.hearts.favourite * (data.wild.befriend - 1));
  });

  it('with the last one it hops the fence, lands in the yard and joins her, saved', () => {
    let s = walkToFence(atFence({ red: data.wild.befriend }));
    for (let n = 0; n < data.wild.befriend; n++) s = feed(s, 'red');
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
    expect(friend?.look).toBe(data.wild.look);
    expect(friend?.hearts).toBe(data.treats.hearts.favourite * data.wild.befriend);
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
    expect(loaded.state.unicorns.map((u) => u.look)).toEqual([data.unicorn.start, data.wild.look]);
    expect(loaded.state.wild).toBeNull();
  });

  it('keeps how far she got befriending it across a reload', () => {
    let s = walkToFence(atFence());
    s = run(feed(s, 'red'), 2);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.wild).toMatchObject({ look: data.wild.look, fed: 1 });
    expect(loaded.state.wild?.at).toEqual(wildStand(1, data));
    expect(loaded.state.befriending).toBe(false);
  });

  it('saved mid-hop, it has landed when the game loads', () => {
    let s = walkToFence(atFence({ red: data.wild.befriend }));
    for (let n = 0; n < data.wild.befriend; n++) s = feed(s, 'red');
    const loaded = fromSave(toSave(run(s, 0.2)), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.wild).toBeNull();
    expect(loaded.state.unicorns).toHaveLength(2);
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
  const friend: UnicornState = { ...one, look: data.wild.look, at: landing(data), ...b };
  return { ...base, unicorns: [{ ...one, ...a }, friend] };
}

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
