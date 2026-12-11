import { describe, expect, it } from 'vitest';
import { bodyOf, fits } from '../src/core/care';
import {
  newGame,
  sendToGround,
  sendToSpot,
  sendToUnicorn,
  step,
  type GameState,
} from '../src/core/state';
import {
  goToGround,
  headingTo,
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
    expect(goal?.face).toEqual(unicorn.at);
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
  /** Walks her toward a goal round (or through) these bodies, a frame at a time. */
  function trip(from: Point, to: Point, bodies: Obstacle[], seconds: number) {
    const goal = goToGround(to, hero.radius, data, from);
    let w: Walker = { at: from, heading: 0, goal, stuckS: 0, slide: 0 };
    const headings: number[] = [];
    let ghosted = false;
    for (let t = 0; t < seconds && w.goal; t += frame) {
      w = walkStep(w, hero.speed, hero.radius, frame, data, bodies, ghost);
      headings.push(w.heading);
      ghosted ||= w.ghost === true;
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
    const { w, ghosted } = trip([-4, 3], [4, 3], [unicornAt(0, 3, 0)], 10);
    expect(ghosted).toBe(false);
    expect(near(w.at, [4, 3])).toBe(true);
  });

  it('is clear of them again once through: the next one she meets, she goes round', () => {
    const bodies = [unicornAt(12.6, 1.1, -Math.PI / 2), unicornAt(12.6, 1.9, -Math.PI / 2)];
    const { w } = trip([18, 0], [2, 2], bodies, 15);
    expect(w.ghost).toBe(false);
    expect(w.heldS).toBe(0);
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
