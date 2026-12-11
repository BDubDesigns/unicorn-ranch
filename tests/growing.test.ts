import { describe, expect, it } from 'vitest';
import { foalOf, grownOut, intoBarn, isFoal } from '../src/core/barn';
import { closeGrownUp, foalSize, foalsOut, quickGrowth, sizeStep } from '../src/core/growing';
import { guestLook, guestUnicorn, withGuests } from '../src/core/guests';
import { fromSave, toSave } from '../src/core/save';
import { newGame, startCare, step, touchUnicorn, type GameState } from '../src/core/state';
import { addFoal, brides } from '../src/core/wedding';
import { comeToFence, join } from '../src/core/wild';
import { loadGameData, type GameData } from '../src/data';

const base = withGuests(loadGameData(), 4);
// Growing up in 30 s of play, as ?grow=30 does.
const data = quickGrowth(base, 30);
const frame = 1 / 30;
const first = data.unicorn.start;
const midnight = data.wild.arrivals[0]?.look ?? '';

function play(s: GameState, seconds: number, d: GameData = data): GameState {
  let now = s;
  for (let i = 0; i < seconds / frame; i++) now = step(now, frame, d);
  return now;
}

/** Her first and Midnight out, married, their foal following her first (as ?foal). */
function withFoal(d: GameData = data): GameState {
  const s = join(comeToFence(newGame(d), midnight, d), d);
  const at = s.unicorns[0]?.at ?? [0, 0];
  const added = addFoal(s, first, midnight, [at[0] - 0.8, at[1]], 0, d);
  if (!added) throw new Error('no foal');
  return added.state;
}

const foalOfState = (s: GameState): GameState['foals'][number] | undefined => s.foals[0];

describe('growing up', () => {
  it('grows in three sizes over its play time, the first its small size', () => {
    const { grownS, sizes } = data.foals.growth;
    expect(sizes).toHaveLength(3);
    expect(foalSize({ ageS: 0 }, data)).toBe(data.foals.small);
    expect(foalSize({ ageS: grownS * 0.4 }, data)).toBe(sizes[1]);
    expect(foalSize({ ageS: grownS * 0.9 }, data)).toBe(sizes[2]);
    expect(sizeStep({ ageS: grownS * 0.9 }, data)).toBe(2);
  });

  it('grows only while it’s out with her, and its age is saved', () => {
    let s = withFoal();
    s = play(s, 10);
    const age = foalOfState(s)?.ageS ?? 0;
    expect(age).toBeGreaterThan(9.5);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.foals[0]?.ageS).toBeCloseTo(age, 5);
    // In the barn with its parent (Midnight in too): it waits, as everything in the barn does.
    const look = foalOfState(s)?.look ?? '';
    s = intoBarn(
      s,
      s.unicorns.findIndex((u) => u.look === midnight),
      data,
    );
    s = intoBarn(
      s,
      s.unicorns.findIndex((u) => u.look === first),
      data,
    );
    expect(s.barn.some((u) => u.look === look)).toBe(true);
    s = play(s, 5);
    expect(foalOfState(s)?.ageS).toBeCloseTo(age, 5);
  });

  it('grows up once: the card, its needs start, level 1, and it can marry', () => {
    let s = withFoal();
    const look = foalOfState(s)?.look ?? '';
    s = play(s, 31);
    expect(s.grownUp).toBe(look);
    expect(isFoal(s, look)).toBe(false);
    const grown = s.unicorns.find((u) => u.look === look);
    expect(grown?.level).toBe(1);
    expect(grown?.hearts).toBe(0);
    expect(grown?.thirst).toBeCloseTo(data.water.start.thirst, 1);
    // Its needs tick now.
    s = play(closeGrownUp(s), 5);
    expect(s.grownUp).toBeNull();
    expect(s.unicorns.find((u) => u.look === look)?.thirst).toBeGreaterThan(
      data.water.start.thirst,
    );
    // The card never comes again.
    s = play(s, 10);
    expect(s.grownUp).toBeNull();
    // It's one of the grown ones out now, and in the wedding's picker (its parents aren't:
    // they're married).
    expect(grownOut(s).some((u) => u.look === look)).toBe(true);
    expect(brides(s).map((u) => u.look)).toEqual([look]);
    // And she can care for it.
    const index = s.unicorns.findIndex((u) => u.look === look);
    const near = {
      ...s,
      hero: {
        ...s.hero,
        at: [s.unicorns[index]?.at[0] ?? 0, (s.unicorns[index]?.at[1] ?? 0) + 0.9] as [
          number,
          number,
        ],
      },
    };
    expect(startCare(near, index, data).caring).toBe(index);
  });

  it('with the ✓ up, the "who goes to rest?" card waits (three grown out now)', () => {
    let s = play(withFoal(), 31);
    expect(s.grownUp).not.toBeNull();
    expect(s.resting).toBeNull();
    s = play(closeGrownUp(s), 0.1);
    expect(s.resting).not.toBeNull();
  });

  it('a tap: it hops (no care view), and only while it’s a foal', () => {
    const s = withFoal();
    const index = s.unicorns.findIndex((u) => isFoal(s, u.look));
    const tapped = touchUnicorn(s, index, data);
    expect(tapped.caring).toBeNull();
    expect(foalOfState(tapped)?.reactS).toBe(0);
    const later = play(tapped, data.foals.hop.seconds + 0.1);
    expect(foalOfState(later)?.reactS).toBeNull();
  });
});

describe('a foal and its parents', () => {
  it('switches to its other parent every 30 to 60 s, both out', () => {
    let s = withFoal(base);
    const look = foalOfState(s)?.look ?? '';
    const { min, max } = base.foals.switchS;
    const switches: number[] = [];
    let follows = foalOfState(s)?.follows;
    for (let t = 0; t < 200; t += frame) {
      s = step(s, frame, base);
      const now = foalOfState(s)?.follows;
      if (now !== follows) switches.push(s.elapsedS);
      follows = now;
    }
    expect(switches.length).toBeGreaterThanOrEqual(3);
    for (const [i, at] of switches.entries()) {
      const gap = at - (switches[i - 1] ?? 0);
      if (i > 0) {
        expect(gap).toBeGreaterThanOrEqual(min - 0.1);
        expect(gap).toBeLessThanOrEqual(max + 0.1);
      }
    }
    expect(foalOf(s, follows ?? '')).toBe(look);
  });

  it('stays with the one parent that’s out', () => {
    let s = withFoal(base);
    s = intoBarn(
      s,
      s.unicorns.findIndex((u) => u.look === first),
      base,
    );
    expect(foalOfState(s)?.follows).toBe(midnight);
    s = play(s, 120, base);
    expect(foalOfState(s)?.follows).toBe(midnight);
  });

  it('only one foal is out: another waits in the barn', () => {
    let s = withFoal(base);
    // A second couple (two stand-ins, resting) has a foal; it comes out with its parent only if
    // none is out.
    s = { ...s, barn: [guestUnicorn(0, [0, 0], 0, base), guestUnicorn(1, [0, 0], 0, base)] };
    const second = addFoal(s, guestLook(0), guestLook(1), [0, 0], 0, base);
    if (!second) throw new Error('no second foal');
    // (Born out, as at a wedding: the older one goes in to rest with its parent.)
    s = play(second.state, 0.1, base);
    expect(foalsOut(s).map((f) => f.look)).toEqual([second.look]);
  });
});
