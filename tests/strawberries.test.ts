import { describe, expect, it } from 'vitest';
import { EventWatcher } from '../src/core/events';
import {
  cropStage,
  growBeds,
  growWatered,
  harvest,
  insideGreenhouse,
  picksLeft,
  plantSeed,
  quickCrops,
  readyBeds,
  readyCount,
  readyCrops,
  spotIn,
  spotNear,
  waterSpot,
  type CropState,
} from '../src/core/greenhouse';
import { thoughts, wildThoughts } from '../src/core/mood';
import { fromSave, toSave } from '../src/core/save';
import { giveCropSeeds, newGame, step, type GameState } from '../src/core/state';
import { feedTreat, holdTreat } from '../src/core/treats';
import { moments, newVoice, pickLine } from '../src/core/voice';
import { arrive, callToFence, comeToFence, feedWild, join } from '../src/core/wild';
import { loadGameData, parseGameData, rawGameData } from '../src/data';
import { growS } from '../src/data/growing';
import { isMarkShape, markOutline } from '../src/view/markShape';

// Strawberries and Berrybelle (queue 35): two strawberry jars beside the carrot bed, the same
// planting, watering (once a growing) and growing, bushes that flower and fruit, berries tapped
// off one at a time into her basket, the bush staying to fruit again on another watering
// (Brandon, Dec 12), and Berrybelle at the fence for them.

const data = loadGameData();
const frame = 1 / 30;
const strawberry = data.crops['strawberry'];
if (!strawberry) throw new Error('No strawberry crop');
/** The strawberry jars' bed (by its crop: the data's order may change). */
const bed = data.greenhouse.beds.findIndex((b) => b.crop === 'strawberry');
const carrotBed = data.greenhouse.beds.findIndex((b) => b.crop === 'carrot');
const spots = (data.greenhouse.beds[bed]?.cols ?? 0) * (data.greenhouse.beds[bed]?.rows ?? 0);

/** A new game with both crops' seeds won (queue 41), inside the greenhouse. */
function inside(base: GameState = newGame(data)): GameState {
  const won = giveCropSeeds(giveCropSeeds(base, 'carrot', data), 'strawberry', data);
  return insideGreenhouse(won);
}

/** Inside with every bush in the strawberry bed ripe. */
function ripe(base?: GameState): GameState {
  const s = inside(base);
  return { ...s, beds: readyBeds(data, 'strawberry', s.beds) };
}

/** Runs the rules for `seconds`, a frame at a time. */
function run(state: GameState, seconds: number): GameState {
  let s = state;
  for (let t = 0; t < seconds; t += frame) s = step(s, frame, data);
  return s;
}

describe('the strawberry jars', () => {
  // Brandon, Dec 12: "keep just the 1 6 spot carrot planter and then on the right for the
  // strawberry bushes they should be in a raised pot ... its just 2 strawberry planters".
  it('are one more crop: two raised jars right of the one six-spot carrot bed, a bush that stays', () => {
    expect(bed).toBeGreaterThanOrEqual(0);
    expect(data.greenhouse.beds).toHaveLength(2);
    expect(strawberry).toMatchObject({
      model: 'strawberry',
      pick: 'tap',
      picks: 3,
      regrows: 'leaves',
    });
    expect(data.crops['carrot']).toMatchObject({ pick: 'tug', picks: 1 });
    expect(data.crops['carrot']?.regrows).toBeUndefined();
    expect(strawberry.stages.map((s) => s.id)).toEqual(['sprout', 'leaves', 'flowers']);
    const [a, b] = [data.greenhouse.beds[carrotBed], data.greenhouse.beds[bed]];
    expect(a && a.look === 'bed' && a.cols * a.rows).toBe(6);
    expect(b && b.look === 'jar' && spots).toBe(2);
    // Raised: their soil higher than the bed's. On the right, each with its seed basket.
    expect(a && b && b.height > a.height && a.at[0] < b.at[0]).toBe(true);
    expect(a?.seeds).not.toBe(b?.seeds);
  });

  // Brandon, Dec 13: "the side pockets would have strawberries? One on each side and one on top",
  // "don't put the pockets straight on and parallel with each other".
  it('have two pockets, up on one side and low on the other, each turned three-quarters on', () => {
    const { jar } = data.greenhouse;
    expect(jar.pockets).toHaveLength(2);
    const [left, right] = jar.pockets;
    if (!left || !right) throw new Error('Two pockets expected');
    // One off each side, neither facing straight on nor side-on, at different heights.
    expect(Math.sign(left.deg)).toBe(-Math.sign(right.deg));
    for (const { deg } of jar.pockets) {
      expect(Math.abs(deg)).toBeGreaterThan(25);
      expect(Math.abs(deg)).toBeLessThan(65);
    }
    expect(Math.abs(left.up - right.up)).toBeGreaterThan(0.15);
    // A berry from its top plant and one from each pocket's.
    expect(strawberry.picks).toBe(jar.pockets.length + 1);
  });

  it('stand one behind and left of the other, bigger than the carrot bed is tall', () => {
    const back = spotIn(bed, 0, data);
    const front = spotIn(bed, 1, data);
    if (!back || !front) throw new Error('Two jars expected');
    expect(front[1]).toBeGreaterThan(back[1]);
    expect(front[0]).toBeGreaterThan(back[0]);
    // Every carrot spot left of both jars.
    for (let s = 0; s < 6; s++) {
      expect(spotIn(carrotBed, s, data)?.[0] ?? Infinity).toBeLessThan(back[0]);
    }
  });

  it('start empty, a seed planted once in each (or, as a data flag, a bush in each)', () => {
    expect(newGame(data).beds[bed]).toEqual([null, null]);
    const planted = {
      ...data,
      greenhouse: {
        ...data.greenhouse,
        beds: data.greenhouse.beds.map((b, i) => (i === bed ? { ...b, planted: true } : b)),
      },
    };
    const leaves = (strawberry.stages.find((s) => s.id === 'leaves')?.at ?? 0) * strawberry.growS;
    const bush = { crop: 'strawberry', grownS: leaves, wateredS: null, picked: 0 };
    expect(newGame(planted).beds[bed]).toEqual([bush, bush]);
    expect(newGame(planted).beds[carrotBed]?.every((c) => c === null)).toBe(true);
  });

  it('takes a seed in a jar of its own, a strawberry, thirsty', () => {
    const s = plantSeed(inside(), bed, 1, data);
    expect(s.beds[bed]?.[1]).toEqual({ crop: 'strawberry', grownS: 0, wateredS: null, picked: 0 });
    expect(s.beds[carrotBed]?.every((c) => c === null)).toBe(true);
    // A seed of strawberries only finds its own bed's spots; any seed finds the nearest.
    const carrotSpot = spotIn(carrotBed, 0, data);
    if (!carrotSpot) throw new Error('No carrot spot');
    expect(spotNear(carrotSpot, 0.2, data)).toEqual({ bed: carrotBed, spot: 0 });
    expect(spotNear(carrotSpot, 0.2, data, 'strawberry')).toBeNull();
    const berrySpot = spotIn(bed, 1, data);
    if (!berrySpot) throw new Error('No strawberry spot');
    expect(spotNear(berrySpot, 0.2, data, 'strawberry')).toEqual({ bed, spot: 1 });
  });

  it('grows on one watering: a sprout, then leaves, then flowers, then ripe berries', () => {
    let s = waterSpot(plantSeed(inside(), bed, 0, data), bed, 0, data);
    const seen: string[] = [];
    let last = '';
    for (let t = 0; t < strawberry.growS + 5; t += frame) {
      const c = s.beds[bed]?.[0];
      if (!c) break;
      const stage = cropStage(c, data);
      if (stage !== last) seen.push(stage);
      last = stage;
      if (waterSpot(s, bed, 0, data) !== s) seen.push('thirsty');
      s = waterSpot(s, bed, 0, data);
      s = { ...s, beds: growBeds(s.beds, frame, data) };
    }
    expect(seen).toEqual(['seed', 'sprout', 'leaves', 'flowers', 'ready']);
    expect(readyCount(s, data, 'strawberry')).toBe(1);
    expect(readyCount(s, data, 'carrot')).toBe(0);
  });

  it('grows at the quick test pace as at the normal one, scaled', () => {
    const quick = quickCrops(data);
    const seed: CropState = { crop: 'strawberry', grownS: 0, wateredS: null, picked: 0 };
    const share = data.greenhouse.quick;
    expect(cropStage(growWatered(seed, strawberry.growS * share, quick), quick)).toBe('ready');
    expect(cropStage(growWatered(seed, strawberry.growS * share * 0.9, quick), quick)).toBe(
      'flowers',
    );
  });
});

describe('tapping strawberries off the bush', () => {
  it('picks one berry a tap into her basket; picked bare, the bush stays, back to its leaves', () => {
    let s = ripe();
    const bush = s.beds[bed]?.[1];
    if (!bush) throw new Error('No bush');
    expect(picksLeft(bush, data)).toBe(strawberry.picks);
    for (let i = 1; i <= strawberry.picks; i++) {
      s = harvest(s, bed, 1, data);
      expect(s.basket['strawberry']).toBe(i);
      const left = s.beds[bed]?.[1];
      if (i < strawberry.picks) {
        expect(left?.picked).toBe(i);
        // Still ripe, with fewer on it.
        expect(left && cropStage(left, data)).toBe('ready');
        expect(left && picksLeft(left, data)).toBe(strawberry.picks - i);
      } else {
        // Its leaves, thirsty, none picked: no replanting.
        expect(left && cropStage(left, data)).toBe('leaves');
        expect(left?.wateredS).toBeNull();
        expect(left?.picked).toBe(0);
      }
    }
    // Nothing ripe on it now: a tap changes nothing.
    expect(harvest(s, bed, 1, data)).toBe(s);
    // Not ripe yet: nothing to pick.
    const growing = waterSpot(plantSeed(inside(), bed, 0, data), bed, 0, data);
    expect(harvest(growing, bed, 0, data)).toBe(growing);
    // Only inside.
    const out = { ...s, greenhouse: null, beds: readyBeds(data, 'strawberry') };
    expect(harvest(out, bed, 0, data)).toBe(out);
  });

  it('fruits again on one more watering: flowers, then ripe berries, never replanted', () => {
    let s = ripe();
    for (let i = 0; i < strawberry.picks; i++) s = harvest(s, bed, 0, data);
    // Thirsty: it waits, its seed basket's no use (the jar's taken).
    const bare = run(s, 30);
    expect(bare.beds[bed]?.[0]).toEqual(s.beds[bed]?.[0]);
    expect(plantSeed(bare, bed, 0, data)).toBe(bare);
    const again = waterSpot(bare, bed, 0, data);
    const seen: string[] = [];
    let g = again;
    for (let t = 0; t < strawberry.growS + frame; t += frame) {
      g = { ...g, beds: growBeds(g.beds, frame, data) };
      const stage = cropStage(
        g.beds[bed]?.[0] ?? { crop: '', grownS: 0, wateredS: null, picked: 0 },
        data,
      );
      if (seen.at(-1) !== stage) seen.push(stage);
    }
    expect(seen).toEqual(['leaves', 'flowers', 'ready']);
    // Ready a whole growing after its watering, from its leaves as from a seed (Brandon, Dec 13:
    // "1 minute grow times everywhere").
    const nearly = { ...again, beds: growBeds(again.beds, strawberry.growS - 0.5, data) };
    expect(readyCount(nearly, data, 'strawberry')).toBe(1);
    expect(
      readyCount({ ...nearly, beds: growBeds(nearly.beds, 0.6, data) }, data, 'strawberry'),
    ).toBe(2);
  });

  it('a carrot still comes up whole with one tug, its spot empty to plant again', () => {
    const s = { ...inside(), beds: readyBeds(data) };
    const tugged = harvest(s, carrotBed, 0, data);
    expect(tugged.beds[carrotBed]?.[0]).toBeNull();
    expect(tugged.basket['carrot']).toBe(1);
  });

  it('readies only the beds it names (the try-links), keeping the others', () => {
    const planted = plantSeed(inside(), carrotBed, 1, data);
    const beds = readyBeds(data, 'strawberry', planted.beds);
    expect(beds[carrotBed]).toBe(planted.beds[carrotBed]);
    expect(
      beds[bed]?.every((c) => c?.crop === 'strawberry' && cropStage(c, data) === 'ready'),
    ).toBe(true);
    expect(beds[bed]).toHaveLength(spots);
  });

  it('lists the crops with something ready, in the beds’ order (the roof bubble’s pictures)', () => {
    expect(readyCrops(ripe(), data)).toEqual(['strawberry']);
    const both = { ...inside(), beds: readyBeds(data) };
    const order = data.greenhouse.beds.map((b) => b.crop);
    expect(readyCrops(both, data)).toEqual(order);
    expect(readyCrops(inside(), data)).toEqual([]);
  });

  it('logs each berry picked, then the bush picked bare', () => {
    const logged: { type: string; details: Record<string, unknown> }[] = [];
    const watcher = new EventWatcher(
      { log: (type, details) => logged.push({ type, details: { ...details } }) },
      data,
    );
    let s = ripe();
    for (let i = 0; i < strawberry.picks; i++) {
      const next = harvest(s, bed, 1, data);
      watcher.watch(s, next);
      s = next;
    }
    const types = logged.map((l) => l.type);
    expect(types).toEqual([
      ...Array.from({ length: strawberry.picks - 1 }, () => 'crop.picked'),
      'crop.harvested',
    ]);
    expect(logged[0]?.details).toMatchObject({ crop: 'strawberry', bed, spot: 1, picked: 1 });
    expect(logged.at(-1)?.details).toMatchObject({ basket: strawberry.picks, back: 'leaves' });
  });

  it('keeps how many are picked in the save', () => {
    const s = harvest(ripe(), bed, 1, data);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.beds).toEqual(s.beds);
    expect(loaded.state.beds[bed]?.[1]?.picked).toBe(1);
  });

  it('has Dad say the strawberries are ready (not the carrots) as the first ripen', () => {
    const growing = waterSpot(plantSeed(inside(), bed, 0, data), bed, 0, data);
    const almost = {
      ...growing,
      beds: growing.beds.map((b, i) =>
        i === bed ? b.map((c) => c && growWatered(c, strawberry.growS - 0.5, data)) : b,
      ),
    };
    const done = { ...almost, beds: growBeds(almost.beds, 1, data) };
    const said = moments(almost, done, data);
    expect(said.find((m) => m.on === 'cropReady')?.crop).toBe('strawberry');
    expect(pickLine(newVoice(), said, done.elapsedS, data).line?.id).toBe('strawberries-ready');
    // Carrots ready already don't stop it: it's the strawberries' first.
    const withCarrots = {
      ...almost,
      beds: readyBeds(data, 'carrot', almost.beds),
    };
    const doneToo = { ...withCarrots, beds: growBeds(withCarrots.beds, 1, data) };
    expect(moments(withCarrots, doneToo, data).find((m) => m.on === 'cropReady')?.crop).toBe(
      'strawberry',
    );
  });
});

describe('Berrybelle', () => {
  const belle = 'berrybelle';
  const befriend = data.wild.arrivals.find((a) => a.look === belle)?.befriend ?? 0;

  it('is one data entry: strawberry-red, a mane of greens, a strawberry mark; strawberries bring and befriend her', () => {
    expect(data.wild.arrivals.find((a) => a.look === belle)).toMatchObject({
      brings: 'strawberry',
      befriend: 3,
    });
    const traits = data.herd[belle];
    expect(traits).toMatchObject({
      name: 'Berrybelle',
      favourite: 'strawberry',
      mark: { shape: 'berry' },
    });
    // Her mane is only greens (as Sunnysnap's), her coat red.
    expect(traits?.mane.every((key) => key.startsWith('berryLeaf'))).toBe(true);
    expect(isMarkShape('berry')).toBe(true);
    expect(markOutline('berry', 1).length).toBeGreaterThan(1);
    const about = data.voice.lines.filter((l) => l.about === belle).map((l) => l.id);
    expect(about).toEqual(expect.arrayContaining(['berrybelle-arrives', 'berrybelle-friend']));
    expect(data.voice.speech.unicorns[belle]).toBeDefined();
    expect(data.photos.names[belle]).toBe('name-berrybelle');
  });

  it('comes with her first strawberry picked, once nobody’s waiting', () => {
    const picked = harvest(ripe(), bed, 0, data);
    expect(picked.wildDue).toBe(belle);
    const waiting = harvest(ripe(comeToFence(newGame(data), 'midnight', data)), bed, 0, data);
    expect(waiting.wildDue).toBeNull();
    const hers = join(comeToFence(newGame(data), belle, data), data);
    expect(harvest(ripe(hers), bed, 0, data).wildDue).toBeNull();
    expect(callToFence(newGame(data), 'strawberry', data).wildDue).toBe(belle);
    // Not while Lara's still in the greenhouse.
    expect(run(picked, 1).intro).toBeNull();
  });

  it('arrives introduced, and Dad says her name', () => {
    const due = { ...newGame(data), wildDue: belle };
    const came = arrive(due, data);
    expect(came.intro?.look).toBe(belle);
    const line = pickLine(newVoice(), moments(due, came, data), came.elapsedS, data).line;
    expect(line?.id).toBe('berrybelle-arrives');
  });

  it('is befriended with three strawberries, and shakes her head at a carrot or an apple', () => {
    let s: GameState = {
      ...comeToFence(newGame(data), belle, data),
      befriending: true,
      basket: { strawberry: befriend, carrot: 1, red: 1 },
    };
    expect(wildThoughts(s)).toEqual(['treat']);
    for (const other of ['carrot', 'red']) {
      const offered = holdTreat(s, other);
      expect(feedWild(offered, data)).toBe(offered);
    }
    for (let i = 0; i < befriend; i++) {
      const held = holdTreat(s, 'strawberry');
      s = feedWild(held, data);
      const line = pickLine(newVoice(), moments(held, s, data), s.elapsedS, data).line;
      if (i === 0) expect(line?.id).toBe('treat-strawberry');
    }
    expect(s.wild?.fed).toBe(befriend);
    s = run(s, data.wild.hop.waitS + data.wild.hop.seconds + 0.5);
    expect(s.wild).toBeNull();
    expect(s.unicorns.map((u) => u.look)).toContain(belle);
    expect(thoughts(s, s.unicorns.length - 1, data)).not.toContain('treat');
  });

  it('strawberries feed her own unicorns too, with Dad’s strawberry line', () => {
    let s: GameState = { ...newGame(data), basket: { strawberry: 1 }, caring: 0 };
    s = holdTreat(s, 'strawberry');
    const fed = feedTreat(s, data);
    expect(fed.basket['strawberry']).toBe(0);
    const line = pickLine(newVoice(), moments(s, fed, data), fed.elapsedS, data).line;
    expect(line?.id).toBe('treat-strawberry');
  });
});

describe('one grow time', () => {
  // Brandon, Dec 13: "Prolly good to have 1 minute grow times everywhere for simplicity".
  it('a minute for every crop, the red tree’s apples and a planted seed to a tree', () => {
    expect(growS).toBe(60);
    for (const crop of Object.values(data.crops)) expect(crop.growS).toBe(growS);
    expect(data.orchard.growS).toBe(growS);
    expect(data.planting.growS).toBe(growS);
  });

  it('a minute from a watering to ripe, from a seed or from a bush’s leaves', () => {
    for (const from of [0, (strawberry.stages.find((s) => s.id === 'leaves')?.at ?? 0) * growS]) {
      const watered: CropState = { crop: 'strawberry', grownS: from, wateredS: from, picked: 0 };
      const beds = (seconds: number): GameState['beds'] =>
        growBeds([[{ ...watered }]], seconds, data);
      expect(cropStage(beds(growS - 0.5)[0]?.[0] ?? watered, data)).not.toBe('ready');
      expect(cropStage(beds(growS + 0.01)[0]?.[0] ?? watered, data)).toBe('ready');
    }
  });
});

describe('the data is checked', () => {
  const withCrop = (crop: Record<string, unknown>): unknown => ({
    ...rawGameData,
    crops: { ...rawGameData.crops, strawberry: { ...rawGameData.crops.strawberry, ...crop } },
  });

  it('a strawberry flowers and has seeds; a tugged crop comes up once', () => {
    const colours = { ...rawGameData.crops.strawberry?.colours, flower: undefined };
    expect(() => parseGameData(withCrop({ colours }))).toThrow(/A strawberry bush flowers/);
    const tugged = { ...rawGameData.crops.carrot, picks: 2 };
    expect(() =>
      parseGameData({ ...rawGameData, crops: { ...rawGameData.crops, carrot: tugged } }),
    ).toThrow(/A tugged crop comes up once/);
  });

  it('beds stand apart, and their seed baskets too', () => {
    const [first, second] = rawGameData.greenhouse.beds;
    if (!first || !second) throw new Error('Two beds expected');
    const onTop = [first, { ...second, at: first.at, seeds: first.seeds }];
    const house = { ...rawGameData.greenhouse, beds: onTop };
    expect(() => parseGameData({ ...rawGameData, greenhouse: house })).toThrow(/Two beds overlap/);
    expect(() => parseGameData({ ...rawGameData, greenhouse: house })).toThrow(
      /Two seed baskets overlap/,
    );
  });

  it('a bed that comes planted grows a crop that stays, one she plants has seeds; it regrows from a stage it has', () => {
    const beds = (change: Record<string, unknown>, index: number): unknown => ({
      ...rawGameData,
      greenhouse: {
        ...rawGameData.greenhouse,
        beds: rawGameData.greenhouse.beds.map((b, i) => (i === index ? { ...b, ...change } : b)),
      },
    });
    expect(() => parseGameData(beds({ planted: true }, carrotBed))).toThrow(
      /A bed that comes planted grows a crop that stays/,
    );
    expect(() => parseGameData(beds({ seeds: undefined }, carrotBed))).toThrow(
      /Its seeds go on the bench/,
    );
    // (Planted from the start, its seeds are no prize: queue 41.)
    const noPrize = rawGameData.stickers.prizes.filter(
      (p) => !(p.prize.kind === 'crop' && p.prize.crop === 'strawberry'),
    );
    const plantedJars = beds({ planted: true, seeds: undefined }, bed) as typeof rawGameData;
    // (Nor a line naming it: queue 42.)
    const lines = rawGameData.voice.lines.filter((l) => l.id !== 'prize-strawberry-seeds');
    expect(() =>
      parseGameData({
        ...plantedJars,
        stickers: { ...rawGameData.stickers, prizes: noPrize },
        voice: { ...rawGameData.voice, lines },
      }),
    ).not.toThrow();
    expect(() => parseGameData(plantedJars)).toThrow(
      /No greenhouse bed of strawberry with a seed basket to win/,
    );
    expect(() => parseGameData(beds({ apart: 0.2 }, bed))).toThrow(/closer than they are wide/);
    expect(() => parseGameData(beds({ stagger: 0.2 }, carrotBed))).toThrow(/rows stand square/);
    expect(() => parseGameData(withCrop({ picks: 2 }))).toThrow(
      /a berry from its top and one from each pocket/,
    );
    expect(() => parseGameData(withCrop({ regrows: 'roots' }))).toThrow(/No stage "roots"/);
  });

  it('a crop-ready line names a crop there is, and only a crop-ready line does', () => {
    const lines = rawGameData.voice.lines.map((l) =>
      l.id === 'treat' ? { ...l, crop: 'strawberry' } : l,
    );
    expect(() => parseGameData({ ...rawGameData, voice: { ...rawGameData.voice, lines } })).toThrow(
      /Only a crop-ready line is about a crop/,
    );
  });
});
