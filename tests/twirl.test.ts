import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import {
  pickPose,
  poseNamed,
  poseWeight,
  restJoints,
  twirlJoints,
  twirlLengthS,
  twirlTurn,
} from '../src/core/twirl';
import { GameDataError, loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();

/** The shipped data with her room's poses (or their timing) changed. */
function withHome(home: Partial<typeof rawGameData.home>): typeof rawGameData {
  return { ...rawGameData, home: { ...rawGameData.home, ...home } };
}

/** Every pose's id, as a twirl after twirl picks them. */
function picks(seed: string, count: number): string[] {
  const rng = new Rng(seed);
  const out: string[] = [];
  let last: string | null = null;
  for (let i = 0; i < count; i++) {
    last = pickPose(rng, data, last).id;
    out.push(last);
  }
  return out;
}

describe('her dance poses at the mirror', () => {
  it('are valid as shipped: the four from Brandon and Cassie, each its own name', () => {
    expect(data.home.poses.map((pose) => pose.id)).toEqual(['tree', 'crown', 'swirl', 'bowed']);
  });

  it('fails loudly on a joint bent too far, two poses with one name, or too few to take turns', () => {
    const [tree, crown] = rawGameData.home.poses;
    if (!tree || !crown) throw new Error('No poses');
    const bent = { ...tree, arms: { ...tree.arms, left: { ...tree.arms.left, bend: 200 } } };
    expect(() => parseGameData(withHome({ poses: [bent, crown] }))).toThrow(
      /home\.poses\[0\]\.arms\.left\.bend/,
    );
    expect(() => parseGameData(withHome({ poses: [tree, { ...crown, id: 'tree' }] }))).toThrow(
      /Two poses called "tree"/,
    );
    expect(() => parseGameData(withHome({ poses: [tree] }))).toThrow(GameDataError);
    const late = { ...rawGameData.home.pose, inS: rawGameData.home.twirlS + 0.1 };
    expect(() => parseGameData(withHome({ pose: late }))).toThrow(/before her turn ends/);
  });

  it('picks one at random through the seeded randomness, the same for the same seed', () => {
    expect(picks('twirl', 12)).toEqual(picks('twirl', 12));
    expect(picks('twirl', 12)).not.toEqual(picks('another', 12));
    // Every pose turns up.
    expect(new Set(picks('twirl', 40))).toEqual(new Set(data.home.poses.map((p) => p.id)));
  });

  it('never picks the same pose twice in a row', () => {
    const run = picks('twirl', 200);
    for (let i = 1; i < run.length; i++) expect(run[i]).not.toBe(run[i - 1]);
  });

  it('finds a pose by its name for ?pose= links, and none for a name there is not', () => {
    expect(poseNamed('crown', data)?.id).toBe('crown');
    expect(poseNamed('cartwheel', data)).toBeNull();
  });

  it('eases into the pose as she starts to turn, holds it through the turn, then eases out', () => {
    const { twirlS, pose } = data.home;
    expect(poseWeight(0, data)).toBe(0);
    expect(poseWeight(pose.inS / 2, data)).toBeGreaterThan(0);
    expect(poseWeight(pose.inS / 2, data)).toBeLessThan(1);
    expect(poseWeight(pose.inS, data)).toBe(1);
    expect(poseWeight(twirlS, data)).toBe(1);
    expect(poseWeight(twirlS + pose.holdS, data)).toBe(1);
    expect(poseWeight(twirlS + pose.holdS + pose.outS / 2, data)).toBeLessThan(1);
    expect(poseWeight(twirlLengthS(data), data)).toBe(0);
    // A whole turn, facing her mirror again before the pose eases out.
    expect(twirlTurn(0, data)).toBe(0);
    expect(twirlTurn(twirlS, data)).toBe(1);
  });

  it('has her arms and legs back as they hang once the twirl is over', () => {
    const rest = restJoints(data);
    for (const pose of data.home.poses) {
      expect(twirlJoints(0, pose, data)).toEqual(rest);
      const held = twirlJoints(data.home.twirlS, pose, data);
      expect(held.arms).toEqual(pose.arms);
      expect(held.legs).toEqual(pose.legs);
      expect(twirlJoints(twirlLengthS(data), pose, data)).toEqual(rest);
      expect(twirlJoints(twirlLengthS(data) + 5, pose, data)).toEqual(rest);
    }
  });

  it('hangs her arms as they always have (0.38 radians out), so the walk looks the same', () => {
    const { arm, leg } = data.hero.doll.rest;
    expect(arm.out * (Math.PI / 180)).toBeCloseTo(0.38, 4);
    expect([arm.forward, arm.twist, arm.bend]).toEqual([0, 0, 0]);
    expect([leg.out, leg.forward, leg.twist, leg.bend]).toEqual([0, 0, 0, 0]);
  });
});
