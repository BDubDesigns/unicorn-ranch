import { describe, expect, it } from 'vitest';
import { EventWatcher } from '../src/core/events';
import {
  cropStage,
  cropThirsty,
  cropTimer,
  cropWater,
  enterGreenhouse,
  growBeds,
  growCrop,
  growWatered,
  harvest,
  insideGreenhouse,
  isInGreenhouse,
  isReady,
  newBeds,
  plantSeed,
  quickCrops,
  readyBeds,
  readyCount,
  spotIn,
  spotNear,
  stepOutOfGreenhouse,
  waterSpot,
  type CropState,
} from '../src/core/greenhouse';
import { thoughts, wildThoughts } from '../src/core/mood';
import { fromSave, toSave } from '../src/core/save';
import { leave, newGame, sendToSpot, step, type GameState } from '../src/core/state';
import { feedTreat, fillBasket, holdTreat, isTreat, treatNames } from '../src/core/treats';
import { moments, newVoice, pickLine } from '../src/core/voice';
import { standPoint } from '../src/core/walk';
import { arrive, callToFence, comeToFence, feedWild, join } from '../src/core/wild';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 30;
const carrot = data.crops['carrot'];
if (!carrot) throw new Error('No carrot crop');
const { growS, drinkS } = carrot;

/** Runs the rules for `seconds`, a frame at a time. */
function run(state: GameState, seconds: number): GameState {
  let s = state;
  for (let t = 0; t < seconds; t += frame) s = step(s, frame, data);
  return s;
}

/** A new game, inside the greenhouse. */
function inside(): GameState {
  return insideGreenhouse(newGame(data));
}

/** A carrot planted, grown this long, its water lasting till it's grown this far. */
function crop(grownS: number, wateredToS: number): CropState {
  return { crop: 'carrot', grownS, wateredToS, picked: 0 };
}

/**
 * A carrot grown from a seed to ready, `frames` (s) a frame in turn, watered the moment it's
 * thirsty (as a quick player would): what happened, in order, and when (s of play).
 */
function playThrough(crops: typeof data, frames: number[]): { what: string; atS: number }[] {
  let s = plantSeed(inside(), 0, 0, crops);
  const seen: { what: string; atS: number }[] = [];
  let stage = 'seed';
  let t = 0;
  for (let i = 0; t < 1000; i++) {
    const c = s.beds[0]?.[0];
    if (!c || isReady(c, crops)) break;
    if (cropThirsty(c, crops)) {
      seen.push({ what: 'watered', atS: t });
      s = waterSpot(s, 0, 0, crops);
    }
    const dt = frames[i % frames.length] ?? frame;
    s = { ...s, beds: growBeds(s.beds, dt, crops) };
    t += dt;
    const now = s.beds[0]?.[0];
    if (now && cropStage(now, crops) !== stage) {
      stage = cropStage(now, crops);
      seen.push({ what: stage, atS: t });
    }
  }
  return seen;
}

describe('the greenhouse’s beds', () => {
  it('has a bed of carrots, empty at first, its spots in rows from the back', () => {
    const beds = newBeds(data);
    expect(beds).toHaveLength(data.greenhouse.beds.length);
    const bed = data.greenhouse.beds[0];
    if (!bed) throw new Error('No bed');
    expect(bed.crop).toBe('carrot');
    expect(beds[0]).toEqual(Array.from({ length: bed.cols * bed.rows }, () => null));
    const first = spotIn(0, 0, data);
    const next = spotIn(0, 1, data);
    const below = spotIn(0, bed.cols, data);
    if (!first || !next || !below) throw new Error('No spots');
    expect(next[0] - first[0]).toBeCloseTo(bed.apart);
    expect(below[1] - first[1]).toBeCloseTo(bed.apart);
    expect(spotIn(0, bed.cols * bed.rows, data)).toBeNull();
    // A point near a spot finds it; one far from every spot, none.
    expect(spotNear([first[0] + 0.05, first[1]], data.greenhouse.seed.reach, data)).toEqual({
      bed: 0,
      spot: 0,
    });
    expect(spotNear([first[0] + 5, first[1]], data.greenhouse.seed.reach, data)).toBeNull();
  });

  it('plants a seed in an empty spot (its bed’s crop), thirsty, only inside', () => {
    const planted = plantSeed(inside(), 0, 2, data);
    expect(planted.beds[0]?.[2]).toEqual(crop(0, 0));
    expect(cropStage(crop(0, 0), data)).toBe('seed');
    expect(cropThirsty(crop(0, 0), data)).toBe(true);
    // Taken: nothing changes. Not inside, or no such spot: nothing either.
    expect(plantSeed(planted, 0, 2, data)).toBe(planted);
    const out = newGame(data);
    expect(plantSeed(out, 0, 2, data)).toBe(out);
    expect(plantSeed(inside(), 0, 99, data).beds).toEqual(newBeds(data));
  });

  it('waters a thirsty crop all the way at the can’s first drop, for `drinkS` of growing', () => {
    const planted = plantSeed(inside(), 0, 0, data);
    const full = waterSpot(planted, 0, 0, data);
    expect(full.beds[0]?.[0]).toEqual(crop(0, drinkS));
    expect(cropWater(crop(0, drinkS), data)).toBe(1);
    expect(cropThirsty(crop(0, drinkS), data)).toBe(false);
    // Still watered: nothing more (its watering lasts as long however much is poured).
    expect(waterSpot(full, 0, 0, data)).toBe(full);
    // An empty spot, or a ready crop: nothing to water.
    expect(waterSpot(planted, 0, 1, data)).toBe(planted);
    const ready = { ...inside(), beds: readyBeds(data) };
    expect(waterSpot(ready, 0, 0, data)).toBe(ready);
    // Its last watering lasts only to ready.
    const late = {
      ...inside(),
      beds: [[crop(growS - 5, growS - 5), null, null, null, null, null]],
    };
    expect(waterSpot(late, 0, 0, data).beds[0]?.[0]?.wateredToS).toBe(growS);
  });

  it('grows only while it has water, through its stages in order, and drinks as it grows', () => {
    // Dry: it waits.
    expect(growCrop(crop(0, 0), 10, data)).toEqual(crop(0, 0));
    const stages = [carrot.stages[0], carrot.stages[1]];
    const sprout = stages[0];
    const leaves = stages[1];
    if (!sprout || !leaves) throw new Error('Two stages');
    let c = crop(0, drinkS);
    const seen: string[] = [cropStage(c, data)];
    for (let t = 0; t < growS * 2; t += 0.5) {
      c = growCrop(cropThirsty(c, data) ? { ...c, wateredToS: c.grownS + drinkS } : c, 0.5, data);
      const stage = cropStage(c, data);
      if (seen.at(-1) !== stage) seen.push(stage);
    }
    expect(seen).toEqual(['seed', sprout.id, leaves.id, 'ready']);
    expect(isReady(c, data)).toBe(true);
    // One watering lasts `drinkS` of growing: then it's thirsty, and waits.
    const drunk = growCrop(crop(0, drinkS), drinkS + 5, data);
    expect(cropWater(drunk, data)).toBe(0);
    expect(drunk.grownS).toBe(drinkS);
    expect(cropThirsty(drunk, data)).toBe(true);
    expect(growCrop(drunk, 30, data)).toBe(drunk);
    // Ready, it doesn't drink or grow on, and isn't thirsty.
    const ripe = crop(growS, growS);
    expect(growCrop(ripe, 10, data)).toBe(ripe);
    expect(cropThirsty(ripe, data)).toBe(false);
  });

  it('grows while she plays anywhere, and only then: a couple of minutes, watered twice', () => {
    let s = waterSpot(plantSeed(inside(), 0, 0, data), 0, 0, data);
    s = leave(s, data);
    s = run(s, drinkS + 1);
    expect(cropThirsty(s.beds[0]?.[0] ?? crop(0, 1), data)).toBe(true);
    expect(s.beds[0]?.[0]?.grownS).toBe(drinkS);
    // Paused (the back button), no time passes.
    const paused = { ...s, paused: true };
    expect(step(paused, 1, data)).toBe(paused);
    // Watered again, it's ready at the end of its growing.
    const again = waterSpot(insideGreenhouse(s), 0, 0, data);
    const done = run(again, growS - drinkS + 1);
    expect(readyCount(done, data)).toBe(1);
    // Beds with nothing growing aren't changed (no new array each frame).
    const empty = newBeds(data);
    expect(growBeds(empty, 1, data)).toBe(empty);
  });

  it('counts down to its next job: full when watered, empty as it comes due, none while its cue shows', () => {
    // Just watered: full; halfway through its watering: half; thirsty or ready: no ring.
    expect(cropTimer(crop(0, drinkS), data)).toBe(1);
    expect(cropTimer(crop(drinkS / 2, drinkS), data)).toBeCloseTo(0.5);
    expect(cropTimer(crop(0, 0), data)).toBeNull();
    expect(cropTimer(crop(drinkS, drinkS), data)).toBeNull();
    expect(cropTimer(crop(growS, growS), data)).toBeNull();
    // Its last watering counts down to ready, full the moment it's watered.
    expect(cropTimer(crop(drinkS, growS), data)).toBe(1);
    expect(cropTimer(crop(growS - drinkS / 4, growS), data)).toBeCloseTo(0.25);
    // A crop whose growing isn't a whole number of waterings: its last is shorter, still full.
    const odd = { ...data, crops: { carrot: { ...carrot, growS: 100, drinkS: 40 } } };
    expect(cropTimer(crop(80, 100), odd)).toBe(1);
    expect(cropTimer(crop(90, 100), odd)).toBeCloseTo(0.5);
    // Grown on as play would (watered the moment it's thirsty): a test hook's way partway.
    expect(growWatered(crop(0, 0), drinkS * 1.5, data)).toEqual(crop(drinkS * 1.5, growS));
    expect(growWatered(crop(0, 0), growS * 3, data)).toEqual(crop(growS, growS));
  });

  it('?quickgrow grows crops at `greenhouse.quick` of their times', () => {
    const quick = quickCrops(data).crops['carrot'];
    expect(quick?.growS).toBeCloseTo(growS * data.greenhouse.quick);
    expect(quick?.drinkS).toBeCloseTo(drinkS * data.greenhouse.quick);
  });

  // Brandon, Dec 12: quick grow "kept making me water it over and over". Two causes, both real at
  // the normal pace too: the drop went at the can's first drop while a full watering took 0.7 s of
  // pouring (lift the can when the drop goes and it had a sliver: 80 waterings at the normal pace),
  // and water drained by `dt / drinkS` a frame ran out a hair early (at 60 fps, a third watering
  // for a sliver of growth). Now the first drop waters it all the way, to an exact point.
  it('grows the same way at any pace and any frame rate: watered twice, a stage at a time', () => {
    const steps = ['watered', 'sprout', 'leaves', 'watered', 'ready'];
    const share = data.greenhouse.quick;
    const quick = quickCrops(data);
    const rates = [[1 / 60], [1 / 30], [1 / 60, 1 / 30, 0.05, 1 / 60, data.timing.maxStepS]];
    for (const frames of rates) {
      const normal = playThrough(data, frames);
      // (Thirsty again the moment its leaves pop in: watered there, and ready at the end.)
      expect(normal.map((e) => e.what)).toEqual(steps);
      // (Ready at `growS`, give or take the end of the frame each watering came due in.)
      expect(Math.abs((normal.at(-1)?.atS ?? 0) - growS)).toBeLessThanOrEqual(
        2 * Math.max(...frames),
      );
      // Quick: the same, every step at `quick` of its time (to within a frame a watering).
      const fast = playThrough(
        quick,
        frames.map((f) => f * share),
      );
      expect(fast.map((e) => e.what)).toEqual(steps);
      const within = 2 * Math.max(...frames) * share + 1e-9;
      for (const [i, e] of fast.entries()) {
        expect(Math.abs(e.atS - (normal[i]?.atS ?? 0) * share)).toBeLessThanOrEqual(within);
      }
    }
  });
});

describe('picking carrots', () => {
  it('tugs a ready carrot into her basket, a treat; not one that isn’t ready', () => {
    const ready = { ...inside(), beds: readyBeds(data, 'carrot') };
    expect(readyCount(ready, data)).toBe(ready.beds[0]?.length);
    const picked = harvest(ready, 0, 3, data);
    expect(picked.beds[0]?.[3]).toBeNull();
    expect(picked.basket['carrot']).toBe(1);
    expect(harvest(harvest(picked, 0, 4, data), 0, 5, data).basket['carrot']).toBe(3);
    const growing = waterSpot(plantSeed(inside(), 0, 0, data), 0, 0, data);
    expect(harvest(growing, 0, 0, data)).toBe(growing);
    expect(harvest(picked, 0, 3, data)).toBe(picked);
  });

  it('calls Sunnysnap to the fence with her first carrot, as an apple calls Midnight', () => {
    const picked = harvest({ ...inside(), beds: readyBeds(data) }, 0, 0, data);
    expect(picked.wildDue).toBe('sunnysnap');
    // Not while someone's at the fence already.
    const waiting = comeToFence({ ...inside(), beds: readyBeds(data) }, 'midnight', data);
    expect(harvest(waiting, 0, 0, data).wildDue).toBeNull();
    // Nor once she's hers.
    const hers = join(comeToFence(newGame(data), 'sunnysnap', data), data);
    const again = harvest({ ...insideGreenhouse(hers), beds: readyBeds(data) }, 0, 0, data);
    expect(again.wildDue).toBeNull();
    // She arrives once Lara's out and home on the ranch, not while she's in the greenhouse.
    expect(callToFence(newGame(data), 'carrot', data).wildDue).toBe('sunnysnap');
    expect(run(picked, 1).intro).toBeNull();
  });

  it('has Dad say the carrots are ready as the first ones ripen', () => {
    const growing = {
      ...inside(),
      beds: [[crop(growS - 0.5, growS), null, null, null, null, null]],
    };
    const ripe = { ...growing, beds: growBeds(growing.beds, 1, data) };
    const said = moments(growing, ripe, data);
    expect(said.map((m) => m.on)).toContain('cropReady');
    expect(pickLine(newVoice(), said, ripe.elapsedS, data).line?.id).toBe('carrots-ready');
    // Not again while some are still ready.
    expect(moments(ripe, { ...ripe, elapsedS: 1 }, data).map((m) => m.on)).not.toContain(
      'cropReady',
    );
  });

  it('logs planting, watering, growing and picking', () => {
    const logged: { type: string; details: Record<string, unknown> }[] = [];
    const watcher = new EventWatcher(
      { log: (type, details) => logged.push({ type, details: { ...details } }) },
      data,
    );
    const a = inside();
    const b = plantSeed(a, 0, 1, data);
    watcher.watch(a, b);
    const c = waterSpot(b, 0, 1, data);
    watcher.watch(b, c);
    const d = { ...c, beds: growBeds(c.beds, growS * 0.2, data) };
    watcher.watch(c, d);
    const e = { ...d, beds: readyBeds(data) };
    const f = harvest(e, 0, 1, data);
    watcher.watch(e, f);
    const types = logged.map((l) => l.type);
    expect(types).toEqual(['crop.planted', 'crop.watered', 'crop.grown', 'crop.harvested']);
    expect(logged[0]?.details).toMatchObject({ crop: 'carrot', bed: 0, spot: 1 });
    expect(logged[2]?.details).toMatchObject({ stage: carrot.stages[0]?.id });
    expect(logged[3]?.details).toMatchObject({ crop: 'carrot', basket: 1 });
  });

  it('keeps the beds in the save, and rejects a bed that doesn’t fit the data', () => {
    const s = waterSpot(plantSeed(inside(), 0, 2, data), 0, 2, data);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.beds).toEqual(s.beds);
    // Never saved inside: a game opens on the ranch.
    expect(loaded.state.greenhouse).toBeNull();
    const short = fromSave(toSave({ ...s, beds: [[null]] }), data);
    expect(short).toHaveProperty('problem');
    const wrong = s.beds.map((b) => b.map(() => crop(0, 0)).map((c) => ({ ...c, crop: 'red' })));
    expect(fromSave(toSave({ ...s, beds: wrong }), data)).toHaveProperty('problem');
  });
});

describe('treats: apples and crops', () => {
  it('knows every treat (the apples’ colours, then the crops)', () => {
    expect(treatNames(data)).toEqual([...Object.keys(data.apples), ...Object.keys(data.crops)]);
    expect(isTreat('carrot', data)).toBe(true);
    expect(isTreat('red', data)).toBe(true);
    expect(isTreat('banana', data)).toBe(false);
    const { state, unknown } = fillBasket(newGame(data), { carrot: 2, banana: 1 }, data);
    expect(state.basket).toEqual({ carrot: 2 });
    expect(unknown).toEqual(['banana']);
  });

  it('feeds her own a carrot from her hand, as an apple', () => {
    let s: GameState = { ...newGame(data), basket: { carrot: 1 }, caring: 0 };
    s = holdTreat(s, 'carrot');
    expect(s.held).toEqual({ kind: 'treat', treat: 'carrot' });
    const before = s.unicorns[0]?.hearts ?? 0;
    const fed = feedTreat(s, data);
    expect(fed.basket['carrot']).toBe(0);
    expect(fed.unicorns[0]?.hearts).toBe(before + data.treats.hearts.other);
    // Dad's line for it says what she fed.
    const said = moments(s, fed, data);
    expect(said.find((m) => m.on === 'treat')?.fed).toBe('carrot');
    const line = pickLine(newVoice(), said, fed.elapsedS, data).line;
    expect(line?.id).toBe('treat-carrot');
  });

  it('befriends Sunnysnap with three carrots, and she shakes her head at an apple', () => {
    const befriend = data.wild.arrivals.find((a) => a.look === 'sunnysnap')?.befriend ?? 0;
    expect(befriend).toBe(3);
    let s: GameState = {
      ...comeToFence(newGame(data), 'sunnysnap', data),
      befriending: true,
      basket: { carrot: befriend, red: 1 },
    };
    // She thinks of a carrot while she waits.
    expect(wildThoughts(s)).toEqual(['treat']);
    const offered = holdTreat(s, 'red');
    expect(feedWild(offered, data)).toBe(offered);
    for (let i = 0; i < befriend; i++) s = feedWild(holdTreat(s, 'carrot'), data);
    expect(s.wild?.fed).toBe(befriend);
    expect(s.basket['carrot']).toBe(0);
    s = run(s, data.wild.hop.waitS + data.wild.hop.seconds + 0.5);
    expect(s.wild).toBeNull();
    expect(s.unicorns.map((u) => u.look)).toContain('sunnysnap');
    // One of hers, she wants carrots as the others want apples (no bubble for treats).
    expect(thoughts(s, s.unicorns.length - 1, data)).not.toContain('treat');
  });

  it('arrives introduced, and Dad says her name', () => {
    const due = { ...newGame(data), wildDue: 'sunnysnap' };
    const came = arrive(due, data);
    expect(came.intro?.look).toBe('sunnysnap');
    const line = pickLine(newVoice(), moments(due, came, data), came.elapsedS, data).line;
    expect(line?.id).toBe('sunnysnap-arrives');
  });

  it('checks the crops: a treat name of their own, stages in order, beds of crops there are', () => {
    const crops = (extra: Record<string, unknown>): unknown => ({
      ...rawGameData,
      crops: { ...rawGameData.crops, ...extra },
    });
    const twin = { ...rawGameData.crops.carrot };
    expect(() => parseGameData(crops({ red: twin }))).toThrow(/"red" is an apple and a crop/);
    const backwards = {
      ...twin,
      stages: [
        { id: 'leaves', at: 0.5 },
        { id: 'sprout', at: 0.1 },
      ],
    };
    expect(() => parseGameData(crops({ carrot: backwards }))).toThrow(/Stages come in order/);
    const beds = [{ ...rawGameData.greenhouse.beds[0], crop: 'turnip' }];
    expect(() =>
      parseGameData({ ...rawGameData, greenhouse: { ...rawGameData.greenhouse, beds } }),
    ).toThrow(/No crop called "turnip"/);
  });
});

describe('going in and out', () => {
  it('walks to its door, goes in, and out by the door', () => {
    let s = sendToSpot(newGame(data), 'greenhouse', data);
    for (let t = 0; t < 60 && !s.greenhouse; t += frame) s = step(s, frame, data);
    expect(s.greenhouse?.way).toBe('in');
    s = run(s, 3);
    expect(isInGreenhouse(s)).toBe(true);
    s = run(stepOutOfGreenhouse(s), 3);
    expect(s.greenhouse).toBeNull();
    const door = standPoint('greenhouse', data);
    expect(Math.hypot(s.hero.at[0] - door[0], s.hero.at[1] - door[1])).toBeLessThan(0.05);
    // Inside, a wild one that's due waits till she's out.
    const due = { ...enterGreenhouse(newGame(data)), wildDue: 'sunnysnap' };
    expect(run(due, 1).intro).toBeNull();
  });
});
