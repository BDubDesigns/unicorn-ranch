import { describe, expect, it } from 'vitest';
import { bodyOf, fits, inFrame, neckOf } from '../src/core/care';
import { newUnicorn } from '../src/core/herd';
import { Rng } from '../src/core/rng';
import {
  newGame,
  sendToGround,
  sendToSpot,
  sendToUnicorn,
  step,
  type GameState,
} from '../src/core/state';
import {
  aimFor,
  clearSpot,
  goToGround,
  headingTo,
  obstacles,
  onGround,
  pushOut,
  spotAt,
  standPoint,
  walkStep,
  type Obstacle,
  type Point,
  type Walker,
} from '../src/core/walk';
import { loadGameData, spotNames } from '../src/data';

const data = loadGameData();
const frame = 1 / 60;

/** Runs the rules for a while, a frame at a time. */
function run(state: GameState, seconds: number): GameState {
  let s = state;
  for (let t = 0; t < seconds; t += frame) s = step(s, frame, data);
  return s;
}

const apart = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

const near = (a: readonly number[], b: readonly number[], within = 0.2): boolean =>
  Math.hypot((a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0)) <= within;

describe('walking', () => {
  it('stands in front of every spot, outside its footprint', () => {
    for (const spot of spotNames) {
      expect(spotAt(standPoint(spot, data), data)).toBeNull();
    }
  });

  it('walks Lara to a spot she is sent to, and turns her to face it', () => {
    const sent = sendToSpot(newGame(data), 'trough', data);
    const after = run(sent, 10);
    expect(after.hero.goal).toBeNull();
    expect(near(after.hero.at, standPoint('trough', data))).toBe(true);
    const trough = data.ranch.spots.trough.at;
    expect(after.hero.heading).toBeCloseTo(headingTo(after.hero.at, trough), 5);
  });

  it('gets her to every spot from the yard, round anything in the way', () => {
    for (const spot of spotNames) {
      // (At the stable she then goes in through its doors: stop her the moment she gets there.)
      let s = sendToSpot(newGame(data), spot, data);
      for (let i = 0; i < 20 * 30 && s.hero.goal && !s.stable; i++) s = step(s, 1 / 30, data);
      expect(near(s.hero.at, standPoint(spot, data)), spot).toBe(true);
    }
  });

  it('never walks her through the stable, even to behind it', () => {
    const behind = [0, data.ranch.spots.stable.at[1] - 2.5] as const;
    let s = sendToGround(newGame(data), behind, data);
    for (let t = 0; t < 20 && s.hero.goal; t += frame) {
      s = step(s, frame, data);
      expect(spotAt(s.hero.at, data)).toBeNull();
    }
    expect(near(s.hero.at, behind)).toBe(true);
  });

  it('counts a tap on a building as the building', () => {
    const goal = goToGround(data.ranch.spots.school.at, data.walk.hero.radius, data);
    expect(goal?.spot).toBe('school');
  });

  it("keeps a tap past the ranch's edge on the ranch", () => {
    const goal = goToGround([-100, 0], data.walk.hero.radius, data);
    expect(Math.hypot(...(goal?.at ?? [0, 0]))).toBeCloseTo(data.walk.areas.ranch.radius, 5);
  });

  it('walks her up to the unicorn, beside it', () => {
    const start = newGame(data);
    const unicorn = start.unicorns[0];
    if (!unicorn) throw new Error('No unicorn');
    const after = run(sendToUnicorn(start, 0, data), 0.1);
    const goal = after.hero.goal;
    expect(goal?.face).toEqual(neckOf(unicorn, data));
  });

  // Its fallback stopped her 1.1 m from its middle, give or take `arrive`: up to 1.22 m, past
  // startCare's 1.06 m reach, so she stood there and nothing happened (and from in front, its
  // body kept her farther off still).
  it('sent to a unicorn by the fallback, from any side, she ends up caring for it', () => {
    const fresh = newGame(data);
    const was = fresh.unicorns[0];
    if (!was) throw new Error('No unicorn');
    const unicorn = { ...was, at: [-1, 1] as Point, heading: 0.5, goal: null, restS: 1e6 };
    for (const [x, z] of [
      [3, 0],
      [-3, 0],
      [0, 3],
      [0, -3],
      [2, 2],
    ] as const) {
      const from = inFrame(unicorn, x, z);
      const hero = { ...fresh.hero, at: from, goal: null };
      let s = sendToUnicorn({ ...fresh, hero, unicorns: [unicorn] }, 0, data);
      for (let t = 0; t < 8 && s.caring === null; t += frame) s = step(s, frame, data);
      expect({ from: [x, z], caring: s.caring }).toEqual({ from: [x, z], caring: 0 });
    }
  });
});

describe('finding her way round the scenery', () => {
  const { speed, radius } = data.walk.hero;
  // A frame at a time as a slow phone draws them.
  const slow = 1 / 30;

  /** Whether she stands clear of every footprint, on the ground (as walking keeps her). */
  const clear = (p: Point): boolean =>
    onGround(p, data) && obstacles(data).every((o) => pushOut(o, p, radius - 1e-6) === null);

  /** The length of the shortest way round the scenery, corner to corner (m). */
  function wayLength(from: Point, to: Point): number {
    let at = from;
    let length = 0;
    for (let i = 0; i < 50 && apart(at, to) > 1e-9; i++) {
      const next = aimFor(at, to, radius, data);
      length += apart(at, next);
      at = next;
    }
    return length;
  }

  /**
   * She taps `tap` from `from` and walks there (no unicorns about): how long it took, where she
   * stopped, and whether she ever stood somewhere she doesn't fit.
   */
  function walk(from: Point, tap: Point): { s: number; left: number; snug: boolean; goal: Point } {
    const goal = goToGround(tap, radius, data, from);
    if (!goal) throw new Error(`no goal at ${tap.join(', ')}`);
    let w: Walker = { at: from, heading: 0, goal, stuckS: 0, slide: 0, held: null };
    let s = 0;
    let snug = true;
    for (; s < 30 && w.goal; s += slow) {
      w = walkStep(w, speed, radius, slow, data, [], data.walk.ghost);
      snug &&= clear(w.at);
    }
    return { s, left: apart(w.at, goal.at), snug, goal: goal.at };
  }

  /** She gets there, standing clear all the way, in the time the shortest way takes (and a bit). */
  function expectGetsThere(from: Point, tap: Point): void {
    const { s, left, snug, goal } = walk(from, tap);
    const most = wayLength(from, goal) / speed + 0.5;
    const got = { from, tap, there: left <= data.walk.arrive + 1e-6, snug, late: s > most };
    expect(got).toEqual({ from, tap, there: true, snug: true, late: false });
  }

  // The school and the manger's hay pile stand closer than she's wide: she slid along one into
  // the other and back, shaking there and never giving up (Dec 11).
  it('never traps her in the notch between the school and the hay pile', () => {
    const notch: Point = [3.6, -3.3];
    // A tap in it sends her to the nearest place she fits, just outside it.
    const goal = goToGround(notch, radius, data, [0, 0]);
    expect(goal && clear(goal.at)).toBe(true);
    // To it from all round, and from just outside it all over the yard.
    for (const from of [
      [0, 0],
      [5, -2],
      [2, -4.5],
      [6.5, -4.5],
      [-2, -9.5],
    ] as Point[]) {
      expectGetsThere(from, notch);
    }
    const mouth = goal?.at ?? notch;
    for (const tap of [
      [0, 0],
      [5, -2],
      [2, -4.5],
      [4.7, 1.5],
      [-1.6, 0.8],
    ] as Point[]) {
      expectGetsThere(mouth, tap);
    }
  });

  it("walks her out of a place she doesn't fit at once, never back and forth", () => {
    // Deep in the notch (as a save or a unicorn could leave her), going to the yard.
    const goal = goToGround([0, 0], radius, data, [3.9, -3.6]);
    let w: Walker = { at: [3.9, -3.6], heading: 0, goal, stuckS: 0, slide: 0, held: null };
    w = walkStep(w, speed, radius, slow, data, [], data.walk.ghost);
    expect(clear(w.at)).toBe(true);
    expect(apart(w.at, [3.9, -3.6])).toBeLessThan(0.5);
  });

  // A big stone by the field fence at each side of the yard: she was wedged between it and the
  // fence (the one at -7.2, 5.4 for Brandon on Dec 11), and a tap away wedged her again.
  it('never wedges her between a stone and the field fence', () => {
    const cases: [Point, Point][] = [
      [
        [-9.2, 5.82],
        [5.43, 3.03],
      ],
      [
        [-7.88, 5.9],
        [-3, 5.4],
      ],
      [
        [-7.88, 5.9],
        [-4, 7.5],
      ],
      [
        [-6.4, 5.95],
        [-9.5, 5],
      ],
      [
        [9.32, 5.18],
        [-8.32, 5.86],
      ],
      [
        [7.87, 5.9],
        [3, 5],
      ],
      [
        [8.29, 5.82],
        [-1.8, 3.31],
      ],
    ];
    for (const [from, tap] of cases) expectGetsThere(clearSpot(from, radius, data), tap);
  });

  it('gets her to seeded taps all over the ranch and the orchard, by the shortest way', () => {
    const rng = new Rng('round the scenery');
    const somewhere = (area: 'ranch' | 'orchard'): Point => {
      const { at, radius: r } = data.walk.areas[area];
      for (;;) {
        const out = r * Math.sqrt(rng.next());
        const turn = rng.next() * Math.PI * 2;
        const p: Point = [at[0] + out * Math.sin(turn), at[1] + out * Math.cos(turn)];
        if (fits(p, radius, data)) return p;
      }
    };
    let walks = 0;
    for (const area of ['ranch', 'ranch', 'orchard'] as const) {
      for (let i = 0; i < 100; i++) {
        const from = somewhere(area);
        const tap = somewhere(area);
        // (Not out between the areas, where a tap goes nowhere, nor along the lane.)
        const goal = goToGround(tap, radius, data, from);
        if (!goal || goal.cross) continue;
        expectGetsThere(from, tap);
        walks += 1;
      }
    }
    expect(walks).toBeGreaterThan(250);
  });

  // She walked through the greenhouse's glass to its door, then turned round and went in
  // (Brandon's Dec 12 playtest): it wasn't one of the footprints she walks round.
  it('walks her round the greenhouse to its door, never through it', () => {
    const spot = data.ranch.spots.greenhouse;
    const walls: Obstacle = {
      spot: 'greenhouse',
      at: spot.at,
      yaw: spot.yaw,
      half: [spot.size[0] / 2, spot.size[2] / 2],
    };
    const rng = new Rng('round the greenhouse');
    const { at, radius: r } = data.walk.areas.orchard;
    const froms: Point[] = [
      // Behind it, beside it, from the lane's end, the tap, the arch, and from the ranch.
      ...[
        [17.6, 1.4],
        [15.4, 3.6],
        [16.2, 1.6],
        [18.4, 3.4],
        [15.0, 1.2],
        [16.6, 0.6],
        [19.8, 3.2],
        [0, 0],
      ].map((p) => clearSpot(p as unknown as Point, radius, data)),
    ];
    while (froms.length < 40) {
      const out = r * Math.sqrt(rng.next());
      const turn = rng.next() * Math.PI * 2;
      const p: Point = [at[0] + out * Math.sin(turn), at[1] + out * Math.cos(turn)];
      if (fits(p, radius, data)) froms.push(p);
    }
    for (const from of froms) {
      const fresh = newGame(data);
      let s = sendToSpot(
        { ...fresh, hero: { ...fresh.hero, at: from, goal: null } },
        'greenhouse',
        data,
      );
      let through = false;
      for (let t = 0; t < 40 && !s.greenhouse; t += slow) {
        s = step(s, slow, data);
        if (!s.greenhouse) through ||= pushOut(walls, s.hero.at, radius - 1e-6) !== null;
      }
      expect({ from, through, inside: s.greenhouse !== null }).toEqual({
        from,
        through: false,
        inside: true,
      });
    }
  });
});

describe('the unicorn wandering', () => {
  it('rests, then wanders to one of its points (when it is not thirsty)', () => {
    const start = newGame(data);
    const quenched = start.unicorns.map((u) => ({ ...u, thirst: 0 }));
    const after = run({ ...start, unicorns: quenched }, data.walk.unicorn.rest[0] + 0.1);
    const goal = after.unicorns[0]?.goal;
    expect(goal).not.toBeNull();
    expect(data.walk.wander).toContainEqual(goal?.at);
  });

  it('wanders the same way every time from the same seed', () => {
    const a = run(newGame(data), 30);
    const b = run(newGame(data), 30);
    expect(a.unicorns).toEqual(b.unicorns);
  });

  it('has every point it wanders to clear of every footprint (room for its body)', () => {
    for (const point of data.walk.wander) {
      expect({ point, fits: fits(point, data.walk.unicorn.radius, data) }).toEqual({
        point,
        fits: true,
      });
    }
  });

  it('never wanders into a footprint', () => {
    let s = newGame(data);
    for (let t = 0; t < 60; t += frame) {
      s = step(s, frame, data);
      const unicorn = s.unicorns[0];
      if (unicorn) expect(spotAt(unicorn.at, data)).toBeNull();
    }
  });
});

describe('walking through unicorns that hold her up', () => {
  const { hero, ghost } = data.walk;
  /** A unicorn standing at (x, z) facing `heading`, as something in her way. */
  const unicornAt = (x: number, z: number, heading: number): Obstacle =>
    bodyOf({ at: [x, z], heading }, data);
  /** Whether she (at `p`) overlaps a body. */
  const pushOutOf = (o: Obstacle, p: Point): boolean => pushOut(o, p, hero.radius) !== null;
  /** Walks her toward a goal round (or through) these bodies, a frame at a time. */
  function trip(from: Point, to: Point, bodies: Obstacle[], seconds: number) {
    const goal = goToGround(to, hero.radius, data, from);
    let w: Walker = { at: from, heading: 0, goal, stuckS: 0, slide: 0 };
    const headings: number[] = [];
    let ghosted = false;
    for (let t = 0; t < seconds && w.goal; t += frame) {
      w = walkStep(w, hero.speed, hero.radius, frame, data, bodies, ghost);
      headings.push(w.heading);
      ghosted ||= w.held?.through === true;
    }
    return { w, headings, ghosted };
  }
  /**
   * How many times her head shakes: her facing swings more than a right angle in a frame, and swings
   * again within half a second (one turn round is just a turn).
   */
  const shakes = (headings: number[]): number => {
    const swings = headings.flatMap((h, i) => {
      const before = headings[i - 1] ?? h;
      const turn = Math.abs(Math.atan2(Math.sin(h - before), Math.cos(h - before)));
      return turn > Math.PI / 2 ? [i * frame] : [];
    });
    return swings.filter((t, i) => i > 0 && t - (swings[i - 1] ?? -Infinity) < 0.5).length;
  };

  it('two unicorns across the lane: she gets through, home, without her head shaking', () => {
    // Side by side across the lane, walking home ahead of her (Brandon, Dec 11).
    const bodies = [unicornAt(12.6, 1.1, -Math.PI / 2), unicornAt(12.6, 1.9, -Math.PI / 2)];
    const { w, headings, ghosted } = trip([18, 0], [2, 2], bodies, 15);
    expect(ghosted).toBe(true);
    expect(w.goal).toBeNull();
    expect(near(w.at, [2, 2])).toBe(true);
    expect(shakes(headings)).toBe(0);
  });

  it('without ghosting she never got past them (the bug)', () => {
    const bodies = [unicornAt(12.6, 1.1, -Math.PI / 2), unicornAt(12.6, 1.9, -Math.PI / 2)];
    let w: Walker = {
      at: [18, 0],
      heading: 0,
      goal: goToGround([2, 2], hero.radius, data, [18, 0]),
      stuckS: 0,
      slide: 0,
    };
    const headings: number[] = [];
    for (let t = 0; t < 15 && w.goal; t += frame) {
      w = walkStep(w, hero.speed, hero.radius, frame, data, bodies);
      headings.push(w.heading);
    }
    expect(w.at[0]).toBeGreaterThan(11);
    expect(shakes(headings)).toBeGreaterThan(5);
  });

  it('one simply in the way out in the open: she still walks round it', () => {
    // Met toward its rump, not square in its middle: round its end is a short way.
    const { w, ghosted } = trip([-4, 2.5], [4, 2.5], [unicornAt(0, 3, 0)], 10);
    expect(ghosted).toBe(false);
    expect(near(w.at, [4, 2.5])).toBe(true);
  });

  it('stays a ghost till she gets there, then they are solid again', () => {
    // Two across the lane, and a third standing in the yard, right on her way home.
    const lane = [unicornAt(12.6, 1.1, -Math.PI / 2), unicornAt(12.6, 1.9, -Math.PI / 2)];
    const yard = unicornAt(4, 2, 0);
    const goal = goToGround([2, 2], hero.radius, data, [18, 0]);
    let w: Walker = { at: [18, 0], heading: 0, goal, stuckS: 0, slide: 0 };
    let inYard = false;
    for (let t = 0; t < 15 && w.goal; t += frame) {
      const was = w.held?.through === true;
      w = walkStep(w, hero.speed, hero.radius, frame, data, [...lane, yard], ghost);
      // Once a ghost, a ghost the whole way: straight through the one in the yard too.
      if (was) expect(w.held?.through ?? w.goal === null).toBe(true);
      inYard ||= pushOutOf(yard, w.at);
    }
    expect(w.goal).toBeNull();
    expect(inYard).toBe(true);
    expect(w.held).toBeNull();
    // Her next walk, the one in the yard is solid: she goes round it.
    // (Past its rump, a short way round.)
    const back = trip(w.at, [6, 0.8], [yard], 10);
    expect(back.ghosted).toBe(false);
    expect(near(back.w.at, [6, 0.8])).toBe(true);
  });

  it('sent somewhere else as a ghost, she is solid again, and walks out of one she is in', () => {
    const body = unicornAt(0, 3, 0);
    // In the middle of it, as a tap sends her on.
    const goal = goToGround([4, 3], hero.radius, data, [0, 3.2]);
    let w: Walker = { at: [0, 3.2], heading: 0, goal, stuckS: 0, slide: 0 };
    for (let t = 0; t < 5 && w.goal; t += frame) {
      const before = w.at;
      w = walkStep(w, hero.speed, hero.radius, frame, data, [body], ghost);
      // Walked out, never popped out: no further in a frame than a step.
      const moved = Math.hypot(w.at[0] - before[0], w.at[1] - before[1]);
      expect(moved).toBeLessThanOrEqual(hero.speed * frame + 1e-9);
      expect(w.held?.through ?? false).toBe(false);
    }
    expect(near(w.at, [4, 3])).toBe(true);
  });

  it('shuffling back and forth against them still adds up (the first fix never did)', () => {
    // One across the lane's gap that steps at her and back, frame about: she makes ground one
    // frame and loses it the next, and still walks through it within a moment.
    const goal = goToGround([2, 2], hero.radius, data, [18, 0]);
    let w: Walker = { at: [18, 0], heading: 0, goal, stuckS: 0, slide: 0 };
    let heldFor = 0;
    for (let i = 0; i < 900 && w.goal && w.held?.through !== true; i++) {
      const body = unicornAt(12.6 + (i % 2) * 0.08, 1.5, 0);
      w = walkStep(w, hero.speed, hero.radius, frame, data, [body], ghost);
      if ((w.held?.s ?? 0) > 0) heldFor += frame;
    }
    expect(w.held?.through).toBe(true);
    expect(heldFor).toBeLessThan(ghost.heldS * 2 + 0.5);
  });

  it('never walks through anything else: a building stays solid', () => {
    // Straight at the stable from in front of it, its middle behind: she gives up, still outside.
    const stable = data.ranch.spots.stable;
    const front = standPoint('stable', data);
    const behind: Point = [
      stable.at[0] - (front[0] - stable.at[0]),
      stable.at[1] - (front[1] - stable.at[1]),
    ];
    const goal = { at: behind, spot: null, face: null, pet: null };
    let w: Walker = { at: front, heading: 0, goal, stuckS: 0, slide: 0 };
    for (let t = 0; t < 10 && w.goal; t += frame) {
      w = walkStep(w, hero.speed, hero.radius, frame, data, [], ghost);
      expect(spotAt(w.at, data)).not.toBe('stable');
    }
  });
});

describe('getting there among her unicorns, as a phone plays it', () => {
  // The whole game's rules (`step`), her unicorns wandering, coming to her and waiting for her by
  // the grove, on a phone's uneven frames: the first fix passed its own tidy test (one unicorn
  // parked across the lane) and still left her stuck in play (Brandon, Dec 11).
  const { hero, ghost, wander } = data.walk;
  /** The middle of the yard's open grass. */
  const yard: Point = [0, 3];
  /** How much longer than `heldS` her unicorns may cost her on a walk (s). */
  const late = 1.5;
  const looks = Object.keys(data.herd);
  /** A game with `count` unicorns out, some of them lonely (they come to her). */
  function herd(count: number, rng: Rng): GameState {
    const start = newGame(data);
    const more = Array.from({ length: count - 1 }, (_, i) => {
      const at = rng.pick(wander);
      const needs = { thirst: 0, hunger: 0, loneliness: rng.range(0, 1), tangles: 0 };
      return newUnicorn(looks[(i + 1) % looks.length] ?? '', at, rng.range(-3, 3), needs, data);
    });
    return { ...start, unicorns: [...start.unicorns, ...more] };
  }

  /** How many of the walks below her unicorns held her up on, till she walked through them. */
  let heldUp = 0;

  // Her two (the most she has out today), and a bigger herd, at three frame rates.
  for (const [count, fps, seed] of [
    [2, 60, 'a'],
    [2, 30, 'b'],
    [2, 45, 'c'],
    [3, 30, 'd'],
    [5, 60, 'e'],
    [5, 30, 'f'],
  ] as const) {
    it(`${String(count)} unicorns out at ${String(fps)} fps: every walk gets there in good time`, () => {
      const rng = new Rng(`walks ${seed}`);
      let s = herd(count, rng);
      let walks = 0;
      for (let walk = 0; walk < 40; walk++) {
        // A while between walks: they wander off, or come and stand by her.
        for (let t = 0; t < rng.range(0, 6); t += 1 / fps) s = step(s, 1 / fps, data);
        // Out to the orchard and home again every fourth walk; between, anywhere on the grass.
        const away = walk % 8 >= 4;
        if (walk % 4 === 3) s = sendToSpot(s, away ? 'sign' : 'grove', data);
        else if (away) s = sendToGround(s, [rng.range(16, 22), rng.range(-3.4, 2.6)], data);
        else s = sendToGround(s, [rng.range(-8, 8), rng.range(-5, 6)], data);
        const goal = s.hero.goal;
        if (!goal) continue;
        // (A tap on a spot is a visit to it, not just a walk: not this test's.)
        if (walk % 4 !== 3 && goal.spot !== null) {
          s = { ...s, hero: { ...s.hero, goal: null } };
          continue;
        }
        // The same walk with no unicorns about. (One that doesn't get there even so, wedged
        // behind a building or in a corner of the fence, isn't this test's: she starts the next
        // from the middle of the yard.)
        let alone: Walker = s.hero;
        let aloneS = 0;
        while (alone.goal && aloneS < 60) {
          alone = walkStep(alone, hero.speed, hero.radius, 1 / 60, data);
          aloneS += 1 / 60;
        }
        if (!near(alone.at, goal.at, data.walk.arrive * 2)) {
          s = { ...s, hero: { ...s.hero, at: yard, goal: null } };
          continue;
        }
        walks++;
        let took = 0;
        let through = false;
        while (s.hero.goal && took < 60) {
          // A phone's frames: uneven, and now and then a hitch.
          const dt = rng.range(0, 1) < 0.02 ? 0.1 : rng.range(0.7, 1.6) / fps;
          s = step(s, dt, data);
          took += dt;
          through ||= s.hero.held?.through === true;
        }
        if (through) heldUp++;
        const where = `walk ${String(walk)} to ${goal.at.join(', ')}`;
        const there = near(s.hero.at, goal.at, data.walk.arrive * 2);
        expect(there, `${where}: stopped at ${s.hero.at.join(', ')}`).toBe(true);
        // Her unicorns cost her little: going round one or two, or `heldS` held up and then
        // through them (and a moment more where they walk at her, pushing her back first).
        expect(took - aloneS, where).toBeLessThan(ghost.heldS + late);
      }
      // (Most walks are this test's.)
      expect(walks).toBeGreaterThan(30);
    });
  }

  it('and on some of those walks they did hold her up, and she walked through them', () => {
    expect(heldUp).toBeGreaterThan(5);
  });
});
