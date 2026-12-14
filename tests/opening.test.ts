import { describe, expect, it } from 'vitest';
import { keepName, pickName, unnamed } from '../src/core/naming';
import {
  comingIn,
  firstIndex,
  gateOpen,
  gateSounds,
  openingBusy,
  openingCue,
  openingLines,
  openingSurprise,
  quickOpening,
  startOpening,
  type OpeningStep,
} from '../src/core/opening';
import { fromSave, toSave } from '../src/core/save';
import { gateSwing } from '../src/data';
import {
  isThirsty,
  newGame,
  pour,
  sendToSpot,
  step,
  stroke,
  touchUnicorn,
  turnValve,
  type GameState,
} from '../src/core/state';
import { troughPoint } from '../src/core/water';
import { areaAt, clearSpot, onGround } from '../src/core/walk';
import { loadGameData } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;
const { opening } = data;

/** Steps on till `until` holds (or `most` seconds pass); every line Dad said on the way. */
function run(
  state: GameState,
  until: (s: GameState) => boolean,
  most = 60,
): { state: GameState; said: string[]; sounds: string[]; seconds: number } {
  let s = state;
  const said: string[] = [];
  const sounds: string[] = [];
  let t = 0;
  for (; t < most && !until(s); t += frame) {
    const next = step(s, frame, data);
    said.push(...openingLines(s, next, data));
    sounds.push(...gateSounds(s, next, data));
    s = next;
  }
  return { state: s, said, sounds, seconds: t };
}

const at = (step: OpeningStep) => (s: GameState) => s.opening?.step === step;

/** A new game, its opening started (as after Play). */
function begun(): GameState {
  return startOpening(newGame(data), data);
}

/** On to the pet: she's walked in and been greeted. */
function toPet(): GameState {
  return run(begun(), at('pet')).state;
}

/** She pets her first unicorn till it's full of love (tapped, walked over, stroked). */
function pet(state: GameState): GameState {
  const index = firstIndex(state, data);
  let s = run(touchUnicorn(state, index, data), (x) => x.caring === index, 20).state;
  for (let i = 0; i < 20 && s.opening?.step === 'pet'; i++)
    s = step(stroke(s, 1, data), frame, data);
  return s;
}

describe('the opening', () => {
  it('starts her out on the lane, her first unicorn grazing in the yard, not thirsty yet', () => {
    const s = begun();
    const [from] = opening.walk.points;
    expect(s.hero.at).toEqual(from);
    expect(s.opening?.step).toBe('arrive');
    const first = s.unicorns[firstIndex(s, data)];
    expect(first?.at).toEqual(opening.unicorn.at);
    expect(first && isThirsty(first, data)).toBe(false);
    expect(comingIn(s)).toBe(true);
    expect(openingBusy(s)).toBe(true);
  });

  it('her way in starts off the ranch and ends standing clear on it; her unicorn grazes clear', () => {
    const points = opening.walk.points;
    const [from] = points;
    const to = points[points.length - 1];
    if (!from || !to) throw new Error('A way in');
    expect(onGround(from, data)).toBe(false);
    expect(onGround(to, data, data.walk.hero.radius)).toBe(true);
    expect(clearSpot(to, data.walk.hero.radius, data)).toEqual(to);
    expect(areaAt(to, data)).toBe('ranch');
    const grazing = opening.unicorn.at;
    expect(clearSpot(grazing, data.walk.unicorn.radius, data)).toEqual(grazing);
    // Where she walks with it for the care job: clear, on the ranch.
    const walkTo = opening.care.walkTo;
    expect(clearSpot(walkTo, data.walk.hero.radius, data)).toEqual(walkTo);
  });

  it('she walks up to the gate and waits; it opens once the camera has landed; she walks in, and it shuts behind her for good', () => {
    const start = begun();
    // Up the lane to the gate (Brandon, Dec 13), the gate shut till she's there and the camera's
    // flight down has landed.
    const there = run(start, at('gate'));
    const waitAt = opening.walk.points[opening.walk.wait];
    expect(there.state.hero.at[0]).toBeCloseTo(waitAt?.[0] ?? 0, 5);
    expect(there.state.hero.at[1]).toBeCloseTo(waitAt?.[1] ?? 0, 5);
    expect(gateOpen(there.state, data)).toBe(0);
    expect(there.sounds).toEqual([]);
    const opens = run(there.state, (s) => gateOpen(s, data) > 0);
    expect(opens.state.hero.at).toEqual(there.state.hero.at);
    expect(there.seconds + opens.seconds).toBeGreaterThanOrEqual(data.title.play.flyS);
    const walking = run(start, at('walk'));
    expect(gateOpen(walking.state, data)).toBe(1);
    expect(walking.sounds).toEqual(['open']);
    // She walks in on her own, through it.
    const inside = run(walking.state, at('look'));
    const stop = opening.walk.points[opening.walk.points.length - 1];
    expect(inside.state.hero.at[0]).toBeCloseTo(stop?.[0] ?? 0, 5);
    expect(inside.state.hero.at[1]).toBeCloseTo(stop?.[1] ?? 0, 5);
    // It starts to shut only once she's clear of its swing (Brandon, Dec 13: it shut through her).
    const shutting = run(walking.state, (s) => s.opening?.shutS != null).state;
    const { hinge, radius } = gateSwing(data.ranch.gate);
    const [hx, hz] = shutting.hero.at;
    expect(Math.hypot(hx - hinge[0], hz - hinge[1])).toBeGreaterThanOrEqual(
      radius + data.walk.hero.radius + opening.gate.clearM,
    );
    // Shut (a creak, then a bump as it meets its post), and staying shut.
    const later = run(inside.state, (s) => gateOpen(s, data) === 0, 5);
    expect([...inside.sounds, ...later.sounds]).toEqual(['shut', 'bump']);
    const done = run(later.state, at('pet')).state;
    expect(gateOpen(done, data)).toBe(0);
    expect(gateOpen({ ...done, opening: null }, data)).toBe(0);
  });

  it('her unicorn looks up and trots over to her, and once the gate is shut says hello; then Dad says to tap it', () => {
    const inside = run(begun(), at('look')).state;
    const trot = run(inside, at('trot')).state;
    const first = trot.unicorns[firstIndex(trot, data)];
    expect(first?.goal).not.toBeNull();
    expect(first?.pace).toBeGreaterThan(1);
    // She's looking the other way as it comes: she turns to it as it says hello.
    const hello = run(trot, at('greet'));
    expect(hello.said).toEqual([opening.lines.hello]);
    expect(gateOpen(hello.state, data)).toBe(0);
    const it = hello.state.unicorns[firstIndex(hello.state, data)];
    const [hx, hz] = hello.state.hero.at;
    const toIt = Math.atan2((it?.at[0] ?? 0) - hx, (it?.at[1] ?? 0) - hz);
    expect(Math.cos(hello.state.hero.heading - toIt)).toBeCloseTo(1, 5);
    const greeted = run(hello.state, at('pet'));
    expect(greeted.said).toEqual([opening.lines.ranch, opening.lines.tap]);
    const near = greeted.state.unicorns[firstIndex(greeted.state, data)];
    const [x, z] = greeted.state.hero.at;
    expect(Math.hypot((near?.at[0] ?? 99) - x, (near?.at[1] ?? 99) - z)).toBeLessThanOrEqual(
      data.attention.far,
    );
    expect(openingBusy(greeted.state)).toBe(false);
  });

  it('as it says hello she hops, startled, and a "!" pops up over her head, then both go', () => {
    const hello = run(begun(), at('greet')).state;
    const { hop, pop } = opening.surprise;
    const at0 = openingSurprise(hello, data);
    expect(at0?.lift).toBe(0);
    // Up at the top of her hop, back down after it.
    const top = run(hello, (s) => (s.opening?.s ?? 0) >= hop.s / 2).state;
    expect(openingSurprise(top, data)?.lift).toBeCloseTo(hop.height, 2);
    const held = run(hello, (s) => (s.opening?.s ?? 0) >= Math.max(hop.s, pop.inS) + 0.01).state;
    const mid = openingSurprise(held, data);
    expect(mid?.lift).toBe(0);
    expect(mid?.pop.opacity).toBe(1);
    expect(mid?.pop.scale).toBe(1);
    // Popping in, it grows past its size.
    let biggest = 0;
    run(hello, (s) => {
      biggest = Math.max(biggest, openingSurprise(s, data)?.pop.scale ?? 0);
      return (s.opening?.s ?? 0) >= pop.inS;
    });
    expect(biggest).toBeGreaterThan(1);
    const over = Math.max(hop.s, pop.inS + pop.holdS + pop.outS);
    const after = run(hello, (s) => (s.opening?.s ?? 0) >= over || s.opening?.step !== 'greet');
    expect(openingSurprise(after.state, data)).toBeNull();
    expect(openingSurprise(begun(), data)).toBeNull();
  });

  it('waits for her tap: the cue glows on her unicorn, and Dad nudges her (the cue stronger)', () => {
    const waiting = toPet();
    expect(openingCue(waiting, data)).toEqual({ on: 'unicorn', strength: opening.cue.strength });
    const nudged = run(waiting, (s) => (s.opening?.nudges ?? 0) > 0, 30);
    expect(nudged.seconds).toBeCloseTo(opening.nudge.afterS, 0);
    expect(nudged.said).toEqual([opening.lines.tapNudge]);
    expect(openingCue(nudged.state, data)?.strength).toBe(opening.cue.nudged);
    // And again, never for ever.
    const again = run(nudged.state, (s) => (s.opening?.nudges ?? 0) > 1, 60);
    expect(again.seconds).toBeCloseTo(opening.nudge.againS, 0);
    // Her unicorn waits with her all the while, its needs waiting too.
    const first = again.state.unicorns[firstIndex(again.state, data)];
    expect(first && isThirsty(first, data)).toBe(false);
  });

  it('up close, Dad says to rub it, to keep on after its first heart, and nudges her if she stops', () => {
    const waiting = toPet();
    const index = firstIndex(waiting, data);
    const up = run(touchUnicorn(waiting, index, data), (x) => x.caring === index, 20);
    expect(up.said).toEqual([opening.lines.pet]);
    expect(openingCue(up.state, data)).toBeNull();
    // Rubbing it: no nudge while she rubs, the keep-on line after its first heart.
    let s = up.state;
    const said: string[] = [];
    // (As in the game: her stroke lands between frames, and the lines go from frame to frame.)
    for (let t = 0; t < opening.nudge.afterS * 2 && s.opening?.step === 'pet'; t += frame) {
      const stroked = stroke(s, frame * 0.2, data);
      const next = step(stroked, frame, data);
      said.push(...openingLines(stroked, next, data));
      s = next;
    }
    expect(said).toEqual([opening.lines.keep]);
    expect(s.opening?.step).toBe('pet');
    // She stops: a nudge to rub it, after the same wait.
    const stopped = run(s, (x) => (x.opening?.nudges ?? 0) > 0, 30);
    expect(stopped.seconds).toBeCloseTo(opening.nudge.afterS, 0);
    expect(stopped.said).toEqual([opening.lines.petNudge]);
    expect(stopped.state.caring).toBe(index);
  });

  it('a pet full of love, then the naming card, then her unicorn thirsty for the care job', () => {
    const loved = pet(toPet());
    expect(loved.opening?.step).toBe('loved');
    // Back on the ranch for the naming card.
    const naming = run(loved, at('name')).state;
    expect(naming.caring).toBeNull();
    expect(naming.naming).not.toBeNull();
    const id = data.naming.names[0]?.id ?? '';
    const named = keepName(pickName(naming, id, data));
    expect(unnamed(named, data)).toBeNull();
    const care = run(named, at('care')).state;
    const first = care.unicorns[firstIndex(care, data)];
    expect(first && isThirsty(first, data)).toBe(true);
    // She walks along with it, to where the trough's on the screen.
    expect(care.hero.goal?.at).toEqual(opening.care.walkTo);
    // Dad says what to do once it's asked, and the trough glows.
    const asked = run(care, (s) => (s.opening?.s ?? 0) >= opening.care.sayAfterS);
    expect(asked.said).toEqual([opening.lines.care]);
    expect(openingCue(asked.state, data)?.on).toBe('trough');
  });

  it('skips the naming card for a unicorn that has its name (?opening on a named save)', () => {
    const named = { ...newGame(data), opened: true };
    const id = data.naming.names[0]?.id ?? null;
    const s = startOpening(
      { ...named, unicorns: named.unicorns.map((u) => ({ ...u, name: id })) },
      data,
    );
    const loved = pet(run(s, at('pet')).state);
    const after = run(loved, (x) => x.opening?.step !== 'loved').state;
    expect(after.opening?.step).toBe('care');
    expect(after.naming).toBeNull();
  });

  it('done once the trough is full: the wheel, then fill it to the top, then praise; over for good', () => {
    const loved = pet(toPet());
    const naming = run(loved, at('name')).state;
    const id = data.naming.names[0]?.id ?? '';
    const care = run(keepName(pickName(naming, id, data)), at('care')).state;
    // To the trough (Dad tells her of the wheel as she takes the hose), the valve open, the
    // hose's water into it.
    const there = run(sendToSpot(care, 'trough', data), (x) => x.watering, 20);
    expect(there.said).toContain(opening.lines.wheel);
    let s = there.state;
    expect(openingCue(s, data)).toBeNull();
    s = turnValve(s, Math.PI * 2 * data.water.valve.turns, data);
    const into = troughPoint(0, 0, data);
    // A little at a time, so it drinks its fill before the trough's full: Dad says to fill it up.
    const said: string[] = [];
    let filled = s;
    for (let i = 0; i < 6000 && filled.opening?.step === 'care'; i++) {
      const poured = i % 4 === 0 ? pour(filled, into, frame, data) : filled;
      const next = step(poured, frame, data);
      said.push(...openingLines(filled, next, data));
      // Not done while it drinks, nor once it's had its fill: only at a full trough.
      if (next.opening?.step === 'praise') expect(next.trough).toBeGreaterThan(0.9);
      filled = next;
    }
    expect(said).toContain(opening.lines.fill);
    expect(filled.opening?.step).toBe('praise');
    const end = run(filled, (x) => x.opening === null, 20);
    expect(end.said).toEqual([opening.lines.praise]);
    expect(end.state.opened).toBe(true);
    // Saved and loaded, it's played: no opening again.
    const loaded = fromSave(toSave(end.state), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.opened).toBe(true);
    expect(loaded.state.opening).toBeNull();
  });

  it('a new game has not played it; saved part way, it plays again from the start', () => {
    expect(newGame(data).opened).toBe(false);
    const greeted = run(begun(), at('pet')).state;
    const loaded = fromSave(toSave(greeted), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.opened).toBe(false);
    expect(loaded.state.opening).toBeNull();
  });

  it('?quick paces its waits faster, her walk as it is', () => {
    const quick = quickOpening(data);
    const share = data.timing.quickLessons;
    expect(quick.opening.gate.waitS).toBeCloseTo(opening.gate.waitS * share);
    expect(quick.opening.nudge.afterS).toBeCloseTo(opening.nudge.afterS * share);
    expect(quick.walk.hero.speed).toBe(data.walk.hero.speed);
  });
});
