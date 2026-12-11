import { describe, expect, it } from 'vitest';
import { leadStep, noLead, type Lead } from '../src/core/lead';
import type { Point } from '../src/core/walk';
import { loadGameData } from '../src/data';

const data = loadGameData();
const { lead: tuning } = data.camera;
const { speed } = data.walk.hero;
const frame = 1 / 60;
const m = tuning.m;

/** Walks the lead along for `seconds` at her pace in `dir` (a unit vector; [0, 0] stands still). */
function walk(lead: Lead, dir: Point, seconds: number, each?: (l: Lead) => void): Lead {
  let l = lead;
  for (let t = 0; t < seconds; t += frame) {
    l = leadStep(l, [dir[0] * speed * frame, dir[1] * speed * frame], speed, frame, m, tuning);
    each?.(l);
  }
  return l;
}

describe('the camera leading her', () => {
  it('looks ahead the way she walks, so she sits behind the middle', () => {
    const left = walk(noLead, [-1, 0], 3);
    expect(left.at[0]).toBeCloseTo(-m, 2);
    expect(left.at[1]).toBeCloseTo(0, 5);
    const right = walk(noLead, [1, 0], 3);
    expect(right.at[0]).toBeCloseTo(m, 2);
  });

  it('leads less toward and away from the camera, where the ground is foreshortened', () => {
    const up = walk(noLead, [0, -1], 3);
    expect(up.at[1]).toBeCloseTo(-m * tuning.depth, 2);
  });

  it('eases in: no jump on the first frames, and it never overshoots', () => {
    const first = walk(noLead, [-1, 0], frame);
    expect(Math.abs(first.at[0])).toBeLessThan(0.01);
    walk(noLead, [-1, 0], 4, (l) => {
      expect(l.at[0]).toBeGreaterThanOrEqual(-m - 1e-6);
    });
  });

  it('turning round, swings smoothly back through her with no lurch', () => {
    const going = walk(noLead, [-1, 0], 3);
    let last = going;
    let biggest = 0;
    let fastest = 0;
    let lastVel = going.vel[0];
    walk(going, [1, 0], 3, (l) => {
      biggest = Math.max(biggest, Math.abs(l.at[0] - last.at[0]));
      fastest = Math.max(fastest, Math.abs(l.vel[0] - lastVel));
      last = l;
      lastVel = l.vel[0];
    });
    expect(last.at[0]).toBeCloseTo(m, 1);
    // It swings no faster than catchUp times her pace, and its speed changes gradually.
    expect(biggest).toBeLessThan(speed * tuning.catchUp * 1.05 * frame);
    expect(fastest).toBeLessThan(0.3);
  });

  it('holds a moment when she stops, then settles back onto her', () => {
    const walked = walk(noLead, [1, 0], 3);
    const paused = walk(walked, [0, 0], tuning.holdS * 0.9);
    expect(paused.at[0]).toBeGreaterThan(m * 0.9);
    const settled = walk(walked, [0, 0], tuning.holdS + tuning.settleS * 4);
    expect(Math.abs(settled.at[0])).toBeLessThan(0.02);
  });

  it('leads less at a shuffle than at a walk', () => {
    let l = noLead;
    for (let t = 0; t < 3; t += frame) {
      l = leadStep(l, [speed * 0.25 * frame, 0], speed, frame, m, tuning);
    }
    expect(l.at[0]).toBeCloseTo(m * 0.25, 2);
  });

  it('eases the same on a slow phone as on a fast one', () => {
    let slow = noLead;
    for (let t = 0; t < 1; t += 1 / 20) {
      slow = leadStep(slow, [speed / 20, 0], speed, 1 / 20, m, tuning);
    }
    const fast = walk(noLead, [1, 0], 1);
    expect(slow.at[0]).toBeCloseTo(fast.at[0], 1);
  });
});
