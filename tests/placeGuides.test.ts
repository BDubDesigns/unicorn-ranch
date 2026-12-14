import { describe, expect, it } from 'vitest';
import { heapAngle, type PlotPoint } from '@qcfailed/kit/dig';
import {
  insideGreenhouse,
  harvest,
  plantSeed,
  readyBeds,
  stepOutOfGreenhouse,
  waterSpot,
} from '../src/core/greenhouse';
import {
  guideCue,
  guideLines,
  lessonRunning,
  linesOf,
  needBuilds,
  seeing,
} from '../src/core/guides';
import { placeWaits } from '../src/core/placeGuides';
import { insideHome, lookInMirror, stepOutOfHome, wearAtHome } from '../src/core/home';
import { inviteCue, inviteLines } from '../src/core/invites';
import { treeThirsty } from '../src/core/orchard';
import {
  chooseSticker,
  closePrize,
  coverPlot,
  digPlot,
  giveCropSeeds,
  giveSeed,
  holdShovel,
  newGame,
  openBook,
  pickApple,
  placeSticker,
  sendToPlot,
  sendToSpot,
  sowSeed,
  startLesson,
  step,
  stopPicking,
  turnValve,
  untiePrize,
  waterTree,
  type GameState,
} from '../src/core/state';
import { standPoint } from '../src/core/walk';
import {
  guideIds,
  loadGameData,
  parseGameData,
  placeIds,
  rawGameData,
  type GuideId,
  type InviteId,
  type PlaceId,
} from '../src/data';

const data = loadGameData();
const frame = 1 / 60;
const { guides } = data;

/** A first game past its opening, every guide taught but `place`'s; she's standing at `at`. */
function firstGame(place: PlaceId, at: Parameters<typeof standPoint>[0] = 'trough'): GameState {
  const game = newGame(data);
  const taught: GuideId[] = guideIds.filter((id) => id !== place);
  const hero = { ...game.hero, at: standPoint(at, data), goal: null };
  return { ...game, hero, taught, opened: true };
}

/** Steps on till `until` holds (or `most` seconds); every guide line said on the way. */
function run(
  state: GameState,
  until: (s: GameState) => boolean,
  most = 60,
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

/** A frame on after something she did between frames (a tap, a stroke): the lines it brings. */
function then(state: GameState, did: GameState): { state: GameState; said: string[] } {
  const next = step(did, frame, data);
  return { state: next, said: guideLines(state, next, data) };
}

/** Steps on a moment (past a part's first line). */
const settle = (s: GameState) => run(s, () => false, 2);

const line = (place: PlaceId, part: string): string | undefined =>
  (guides.places[place].lines as Record<string, { say: string; nudge?: string }>)[part]?.say;

/** A finger's moves (2 cm each) on a plot (m from its middle). */
function moves(from: PlotPoint, to: PlotPoint): [PlotPoint, PlotPoint][] {
  const steps = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z) / 0.02));
  const at = (i: number): PlotPoint => ({
    x: from.x + ((to.x - from.x) * i) / steps,
    z: from.z + ((to.z - from.z) * i) / steps,
  });
  return Array.from({ length: steps }, (_, i) => [at(i), at(i + 1)]);
}

describe('first-time guides: the places', () => {
  it('every part of a place she can be waited on in has a nudge', () => {
    for (const id of placeIds) {
      const lines = linesOf(id, data);
      for (const part of placeWaits[id]) {
        const nudge = lines[part]?.nudge;
        expect(nudge, `${id}'s ${part}`).toBeDefined();
        expect(data.voice.lines.some((l) => l.id === nudge)).toBe(true);
      }
    }
  });

  it('the orchard: as she arrives the tree glows; at it, the apples; one picked, praise', () => {
    const arrived = run(firstGame('orchard', 'tap'), (s) => s.guide !== null, 1);
    expect(arrived.state.guide?.id).toBe('orchard');
    const asked = run(arrived.state, (s) => s.guide?.told.includes('tree') === true, 5);
    expect(asked.said).toEqual([line('orchard', 'tree')]);
    expect(guideCue(asked.state, data)?.on).toBe('tree');
    // She waits: a nudge, and it glows stronger.
    const nudged = run(asked.state, (s) => (s.guide?.nudges ?? 0) > 0, 10);
    expect(nudged.said).toEqual([guides.places.orchard.lines.tree.nudge]);
    expect(guideCue(nudged.state, data)?.strength).toBe(guides.cue.nudged);
    // On her way, no glow; at the tree, its apples.
    const going = sendToSpot(nudged.state, 'tree', data);
    expect(guideCue(step(going, frame, data), data)).toBeNull();
    const there = run(going, (s) => s.picking, 20);
    const apples = settle(there.state);
    expect([...there.said, ...apples.said]).toEqual([line('orchard', 'apples')]);
    expect(guideCue(apples.state, data)?.on).toBe('apples');
    // One picked: into her basket, and it's done.
    const picked = then(apples.state, pickApple(apples.state, data));
    expect(picked.said).toEqual([guides.places.orchard.praise]);
    const over = run(picked.state, (s) => s.guide === null, 10).state;
    expect(over.taught).toContain('orchard');
    // Never again.
    const away = { ...over, hero: { ...over.hero, at: standPoint('trough', data), goal: null } };
    const back = { ...away, hero: { ...away.hero, at: standPoint('tree', data) } };
    expect(run(stopPicking(back), (s) => s.guide !== null, 3).state.guide).toBeNull();
  });

  it('a place waits while another lesson plays, and needs stop while it plays', () => {
    const on = run(firstGame('orchard', 'tap'), (s) => s.guide !== null, 1).state;
    expect(lessonRunning(on)).toBe(true);
    expect(needBuilds(on, 'thirst')).toBe(false);
    const thirst = on.unicorns[0]?.thirst;
    expect(run(on, () => false, 5).state.unicorns[0]?.thirst).toBe(thirst);
    // Her first time in the orchard while hay's being taught: the orchard's waits for it.
    const game = firstGame('orchard');
    const unicorns = game.unicorns.map((u) => ({ ...u, thirst: 0 }));
    const looks = unicorns.map((u) => u.look);
    const hayNext = seeing(
      { ...game, unicorns, taught: game.taught.filter((id) => id !== 'hay'), freeS: guides.gapS },
      { looks, forked: false, spots: [], quiet: true },
    );
    const hay = run(hayNext, (s) => s.guide !== null, 2).state;
    expect(hay.guide?.id).toBe('hay');
    const inOrchard = { ...hay, hero: { ...hay.hero, at: standPoint('tap', data), goal: null } };
    expect(run(inOrchard, () => false, 2).state.guide?.id).toBe('hay');
  });

  it('gone part way, it drops (not taught), and starts again next time where she got to', () => {
    const on = run(firstGame('orchard', 'tree'), (s) => s.guide !== null, 1).state;
    const away = run(sendToSpot(on, 'trough', data), (s) => s.guide === null, 30).state;
    expect(away.taught).not.toContain('orchard');
    const back = { ...away, hero: { ...away.hero, at: standPoint('tree', data), goal: null } };
    expect(run(back, (s) => s.guide !== null, 1).state.guide?.id).toBe('orchard');
  });

  it("the tree's first thirst: the tap glows; at it, the roots; watered, over (no praise)", () => {
    const bare = firstGame('treeWater', 'tree');
    const thirsty = { ...bare, tree: { ...bare.tree, apples: 0, water: 0 } };
    expect(treeThirsty(thirsty.tree)).toBe(true);
    const asked = run(thirsty, (s) => s.guide?.told.includes('tap') === true, 5);
    expect(asked.said).toEqual([line('treeWater', 'tap')]);
    expect(guideCue(asked.state, data)?.on).toBe('tap');
    const there = run(sendToSpot(asked.state, 'tap', data), (s) => s.hosing, 20);
    const hose = settle(there.state);
    expect([...there.said, ...hose.said]).toEqual([line('treeWater', 'hose')]);
    expect(guideCue(hose.state, data)?.on).toBe('roots');
    let s = turnValve(hose.state, 100, data);
    for (let i = 0; i < 2000 && s.guide; i++) {
      s = step(waterTree(s, data.ranch.spots.tree.at, frame, data), frame, data);
    }
    expect(s.guide).toBeNull();
    expect(s.taught).toContain('treeWater');
  });

  it('her first seed: a plot glows; the shovel; dig; the seed; cover; the hose; praise', () => {
    const game = giveSeed(firstGame('plant', 'tap'), 'green', data);
    const asked = run(game, (s) => s.guide?.told.includes('plot') === true, 5);
    expect(asked.said).toEqual([line('plant', 'plot')]);
    expect(guideCue(asked.state, data)).toMatchObject({ on: 'plot', plot: 0 });
    const there = run(sendToPlot(asked.state, 0, data), (s) => s.planting, 20);
    const dig = settle(there.state);
    expect([...there.said, ...dig.said]).toEqual([line('plant', 'dig')]);
    expect(guideCue(dig.state, data)?.on).toBe('shovel');
    // The shovel in her hand: the plot glows for her to dig. Digging, no nudge.
    let s = holdShovel(dig.state);
    expect(guideCue(step(s, frame, data), data)?.on).toBe('plot');
    const said: string[] = [];
    const down = moves({ x: 0, z: -0.2 }, { x: 0, z: 0.2 });
    for (let i = 0; i < 40 && s.plots[0]?.stage !== 'dug'; i++) {
      for (const [from, to] of down) {
        const next = then(s, digPlot(s, from, to, data));
        said.push(...next.said);
        s = next.state;
      }
    }
    const seed = settle(s);
    expect([...said, ...seed.said]).toEqual([line('plant', 'seed')]);
    expect(guideCue(seed.state, data)?.on).toBe('seed');
    const sown = settle(sowSeed(seed.state, 'green', data));
    expect(sown.said).toEqual([line('plant', 'cover')]);
    s = sown.state;
    const { sectors, reach } = data.planting.cover;
    for (let round = 0; round < 6 && s.plots[0]?.stage === 'sown'; round++) {
      for (let k = 0; k < sectors; k++) {
        const angle = heapAngle(k, sectors);
        const r = reach - 0.05;
        for (const [from, to] of moves(
          { x: Math.cos(angle) * r, z: Math.sin(angle) * r },
          { x: 0, z: 0 },
        )) {
          s = step(coverPlot(s, from, to, data), frame, data);
        }
      }
    }
    expect(s.plots[0]?.stage).toBe('planted');
    expect(s.guide?.part).toBe('water');
    expect(guideCue(s, data)?.on).toBe('tap');
    const hosing = run(sendToSpot(s, 'tap', data), (x) => x.hosing, 20).state;
    expect(guideCue(hosing, data)?.on).toBe('plot');
    let w = turnValve(hosing, 100, data);
    const praised: string[] = [];
    const plotAt = data.ranch.plots.at.find(
      ([x, z]) =>
        Math.hypot(x - data.ranch.spots.tree.at[0], z - data.ranch.spots.tree.at[1]) > 1e-6,
    );
    for (let i = 0; i < 2000 && w.guide?.step === 'on' && plotAt; i++) {
      const next = step(waterTree(w, plotAt, frame, data), frame, data);
      praised.push(...guideLines(w, next, data));
      w = next;
    }
    expect(praised).toEqual([guides.places.plant.praise]);
  });

  it('the greenhouse, inside: the seeds, then the can; watered, praise', () => {
    const won = giveCropSeeds(firstGame('greenhouse', 'greenhouse'), 'carrot', data);
    const inside = insideGreenhouse(won);
    const asked = run(inside, (s) => s.guide?.told.includes('seeds') === true, 5);
    expect(asked.said).toEqual([line('greenhouse', 'seeds')]);
    expect(guideCue(asked.state, data)?.on).toBe('seeds');
    const sown = then(asked.state, plantSeed(asked.state, 0, 0, data));
    expect(sown.said).toEqual([line('greenhouse', 'can')]);
    expect(guideCue(sown.state, data)?.on).toBe('can');
    const watered = then(sown.state, waterSpot(sown.state, 0, 0, data));
    expect(watered.said).toEqual([guides.places.greenhouse.praise]);
    expect(run(watered.state, (s) => s.guide === null, 10).state.taught).toContain('greenhouse');
    // Out the door part way, a fresh game's guide drops.
    const out = run(stepOutOfGreenhouse(asked.state), (s) => s.guide === null, 5).state;
    expect(out.taught).not.toContain('greenhouse');
  });

  it('her first ready carrot: pull it; picked, over', () => {
    const game = firstGame('carrot', 'greenhouse');
    const inside = insideGreenhouse({ ...game, beds: readyBeds(data) });
    const asked = run(inside, (s) => s.guide?.told.includes('pull') === true, 5);
    expect(asked.said).toEqual([line('carrot', 'pull')]);
    expect(guideCue(asked.state, data)?.on).toBe('carrot');
    const picked = then(asked.state, harvest(asked.state, 0, 0, data));
    expect(picked.state.guide).toBeNull();
    expect(picked.state.taught).toContain('carrot');
  });

  it("ripe strawberries alone aren't a carrot's guide", () => {
    const game = firstGame('carrot', 'greenhouse');
    const inside = insideGreenhouse({ ...game, beds: readyBeds(data, 'strawberry') });
    expect(run(inside, (s) => s.guide !== null, 5).state.guide).toBeNull();
  });

  it("a crop's first-ready guide is about a crop the greenhouse grows", () => {
    const places = { ...rawGameData.guides.places };
    places.strawberry = { ...places.strawberry, crop: 'pumpkin' };
    const guides = { ...rawGameData.guides, places };
    expect(() => parseGameData({ ...rawGameData, guides })).toThrow(/No greenhouse bed grows/);
  });

  it('her first ripe strawberries: tap one; she waits, a nudge; picked, over', () => {
    const game = firstGame('strawberry', 'greenhouse');
    const inside = insideGreenhouse({ ...game, beds: readyBeds(data, 'strawberry') });
    const asked = run(inside, (s) => s.guide?.told.includes('berry') === true, 5);
    expect(asked.said).toEqual([line('strawberry', 'berry')]);
    expect(guideCue(asked.state, data)?.on).toBe('berry');
    const nudged = run(asked.state, (s) => (s.guide?.nudges ?? 0) > 0, 30);
    expect(nudged.said).toEqual([guides.places.strawberry.lines.berry.nudge]);
    const jar = data.greenhouse.beds.findIndex((bed) => bed.crop === guides.places.strawberry.crop);
    const picked = then(nudged.state, harvest(nudged.state, jar, 0, data));
    expect(picked.state.guide).toBeNull();
    expect(picked.state.taught).toContain('strawberry');
  });

  it('her house: the mirror; her choices; tried on and back, the door', () => {
    const home = insideHome(firstGame('house', 'house'));
    const asked = run(home, (s) => s.guide?.told.includes('mirror') === true, 5);
    expect(asked.said).toEqual([line('house', 'mirror')]);
    expect(guideCue(asked.state, data)?.on).toBe('mirror');
    const mirror = then(asked.state, lookInMirror(asked.state));
    expect(mirror.said).toEqual([line('house', 'wear')]);
    expect(guideCue(mirror.state, data)?.on).toBe('wear');
    // Tried one on: she plays (no line, nothing glows) till she's back from the mirror.
    const hair = Object.keys(data.wardrobe.hair).find((h) => h !== mirror.state.hero.hair) ?? '';
    const closet = { ...mirror.state.closet, hair: [...mirror.state.closet.hair, hair] };
    const tried = then(
      mirror.state,
      wearAtHome({ ...mirror.state, closet }, { kind: 'hair', hair }, data),
    );
    expect(tried.said).toEqual([]);
    expect(guideCue(tried.state, data)).toBeNull();
    const back = then(tried.state, stepOutOfHome(tried.state));
    expect(back.said).toEqual([guides.places.house.praise]);
    expect(guideCue(back.state, data)?.on).toBe('door');
    expect(run(back.state, (s) => s.guide === null, 10).state.taught).toContain('house');
  });

  it('the sticker book: pick one; put it on the page; the row; a full row, the prize', () => {
    const fresh = firstGame('book', 'school');
    let s = startLesson(fresh, data);
    while (s.lesson?.phase === 'in') s = step(s, 0.05, data);
    s = openBook({ ...s, school: { ...s.school, stars: data.stickers.perRow } }, data);
    s = { ...s, taught: s.taught.filter((id) => id !== 'prize') };
    const asked = run(s, (x) => x.guide?.told.includes('pick') === true, 5);
    expect(asked.said).toEqual([line('book', 'pick')]);
    expect(guideCue(asked.state, data)?.on).toBe('picks');
    const first = asked.state.book?.offer[0] ?? '';
    const chosen = then(asked.state, chooseSticker(asked.state, first));
    expect(chosen.said).toEqual([line('book', 'stick')]);
    const stuck = then(chosen.state, placeSticker(chosen.state, [0.5, 0.5], data));
    expect(stuck.said).toEqual([guides.places.book.praise]);
    let b = run(stuck.state, (x) => x.guide === null, 10).state;
    expect(b.taught).toContain('book');
    // The rest of the row: the prize's guide (queue 42), once its box has come: pull the ribbon.
    while (b.book && !b.book.prize) {
      const pick = b.book.offer[0];
      if (!pick) break;
      b = step(placeSticker(chooseSticker(b, pick), [0.5, 0.5], data), frame, data);
    }
    expect(b.guide?.id).toBe('prize');
    const ribbon = run(b, (x) => x.guide?.told.includes('ribbon') === true, 5);
    expect(ribbon.seconds).toBeGreaterThanOrEqual(guides.places.prize.sayAfterS - 0.1);
    expect(ribbon.said).toEqual([line('prize', 'ribbon')]);
    expect(guideCue(ribbon.state, data)?.on).toBe('ribbon');
    // She waits: the nudge.
    const nudged = run(ribbon.state, (x) => (x.guide?.nudges ?? 0) > 0, 30);
    expect(nudged.said).toEqual([guides.places.prize.lines.ribbon.nudge]);
    // Untied: no line of its own (Dad names the prize), its ✓ glows; kept, it's done.
    const untied = then(nudged.state, untiePrize(nudged.state));
    expect(untied.said).toEqual([]);
    expect(guideCue(untied.state, data)?.on).toBe('take');
    const kept = then(untied.state, closePrize(untied.state));
    expect(kept.state.taught).toContain('prize');
  });
});

describe("the buildings' invites", () => {
  const { invites } = guides;

  /** A first game past its opening with every lesson taught but no building visited. */
  function unvisited(spots: InviteId[] = ['school', 'house', 'greenhouse']): GameState {
    const game = newGame(data);
    const taught = guideIds.filter((id) => !id.endsWith('Visit'));
    const hero = { ...game.hero, at: standPoint('trough', data), goal: null };
    return seeing(
      { ...game, hero, taught, opened: true },
      { looks: [], forked: false, spots, quiet: true },
    );
  }

  /** Steps on, the invites' lines said on the way. */
  function wait(state: GameState, until: (s: GameState) => boolean, most = 120) {
    let s = state;
    const said: string[] = [];
    let t = 0;
    for (; t < most && !until(s); t += frame) {
      const next = step(s, frame, data);
      said.push(...inviteLines(s, next, data));
      s = next;
    }
    return { state: s, said, seconds: t };
  }

  it('the school glows and Dad calls her over; ignored, again a minute later with the nudge', () => {
    const first = wait(unvisited(), (s) => s.invites.on !== null);
    expect(first.seconds).toBeCloseTo(invites.afterS, 0);
    expect(inviteCue(first.state)).toBe('school');
    expect(first.said).toEqual([invites.lines.school.say]);
    const off = wait(first.state, (s) => s.invites.on === null);
    expect(off.seconds).toBeCloseTo(invites.showS, 0);
    const again = wait(off.state, (s) => s.invites.on !== null);
    expect(again.seconds + off.seconds).toBeCloseTo(invites.againS, 0);
    expect(again.said).toEqual([invites.lines.school.nudge]);
  });

  it('not while a lesson plays, she is busy, it is off the screen or someone is talking', () => {
    const lesson = run(firstGame('orchard', 'tap'), (s) => s.guide !== null, 1).state;
    const during = { ...lesson, taught: lesson.taught.filter((id) => !id.endsWith('Visit')) };
    const seen = seeing(during, { ...during.sees, spots: ['school'], quiet: true });
    expect(
      wait(seen, (s) => s.invites.on !== null, invites.afterS + 2).state.invites.on,
    ).toBeNull();
    const offScreen = unvisited([]);
    expect(
      wait(offScreen, (s) => s.invites.on !== null, invites.afterS + 2).state.invites.on,
    ).toBeNull();
    const talking = seeing(unvisited(), { ...unvisited().sees, quiet: false });
    expect(
      wait(talking, (s) => s.invites.on !== null, invites.afterS + 2).state.invites.on,
    ).toBeNull();
    // Her house on the screen and not the school: the school's turn still (one at a time).
    const house = unvisited(['house']);
    expect(
      wait(house, (s) => s.invites.on !== null, invites.afterS + 2).state.invites.on,
    ).toBeNull();
  });

  it("not a lesson: her unicorns' needs carry on while a building glows", () => {
    const on = wait(unvisited(), (s) => s.invites.on !== null).state;
    expect(lessonRunning(on)).toBe(false);
    const thirst = on.unicorns[0]?.thirst ?? 0;
    expect(wait(on, () => false, 3).state.unicorns[0]?.thirst).toBeGreaterThan(thirst);
  });

  it('on her way, it goes off; once she has been in, the next building takes its turn', () => {
    const on = wait(unvisited(), (s) => s.invites.on !== null).state;
    const going = step(sendToSpot(on, 'school', data), frame, data);
    expect(going.invites.on).toBeNull();
    const inClass = step(startLesson(going, data), frame, data);
    expect(inClass.taught).toContain('schoolVisit');
    const out = { ...inClass, lesson: null, hero: { ...inClass.hero, goal: null } };
    const next = wait(out, (s) => s.invites.on !== null);
    expect(inviteCue(next.state)).toBe('house');
    expect(next.said).toEqual([invites.lines.house.say]);
  });
});
