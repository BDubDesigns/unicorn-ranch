import { describe, expect, it } from 'vitest';
import { foalOf, grownOut, intoBarn, isFoal } from '../src/core/barn';
import { guestLook, guestUnicorn, withGuests } from '../src/core/guests';
import { keepName, pickName } from '../src/core/naming';
import { fromSave, toSave } from '../src/core/save';
import { newGame, step, touchUnicorn, type GameState } from '../src/core/state';
import { obstacles, onGround, pushOut, spotAt, standPoint } from '../src/core/walk';
import {
  archPoint,
  brides,
  closeArch,
  couplePlaces,
  followParent,
  isMarried,
  kinOf,
  newFoal,
  openArch,
  pickBride,
  placeGarland,
  weddingLine,
  type FoalState,
} from '../src/core/wedding';
import { comeToFence, join } from '../src/core/wild';
import { loadGameData, type GameData } from '../src/data';

const data = withGuests(loadGameData(), 7);
const frame = 1 / 30;
const first = data.unicorn.start;
const midnight = data.wild.arrivals[0]?.look ?? '';

/** Steps the game on `seconds` of play (frame by frame). */
function play(s: GameState, seconds: number, d: GameData = data): GameState {
  let now = s;
  for (let i = 0; i < seconds / frame; i++) now = step(now, frame, d);
  return now;
}

/** Plays on until `until` holds (or `most` seconds), frame by frame. */
function playUntil(s: GameState, until: (s: GameState) => boolean, most = 30): GameState {
  let now = s;
  for (let i = 0; i < most / frame && !until(now); i++) now = step(now, frame, data);
  return now;
}

/** Her first and Midnight out (Midnight befriended), as after M2, with her first named. */
function twoOut(): GameState {
  const s = join(comeToFence(newGame(data), midnight, data), data);
  return { ...s, unicorns: s.unicorns.map((u) => ({ ...u, name: 'twinkle' })) };
}

/** Two out, and stand-ins resting in the barn. */
function withResting(count: number): GameState {
  let s = twoOut();
  for (let i = 0; i < count; i++) {
    s = { ...s, barn: [...s.barn, guestUnicorn(i, [0, 0], 0, data)] };
  }
  return s;
}

/** She's at the arch, the picker up. */
function atArch(s: GameState): GameState {
  const at = standPoint('arch', data);
  return openArch({ ...s, hero: { ...s.hero, at, goal: null } });
}

/** A family made by hand: `parent` (and `other`) had `child`, grown or not. */
function family(s: GameState, child: string, parents: [string, string], grown: boolean): GameState {
  const looks = data.herd[child];
  if (!looks) throw new Error(`no ${child}`);
  const foal = newFoal(child, looks, parents, data.foals.switchS.min, data, grown);
  return { ...s, foals: [...s.foals, foal] };
}

/** A whole wedding of `a` and `b`, from the picker to the naming card's ✓ (naming the foal). */
function wed(s: GameState, a: string, b: string): GameState {
  let now = pickBride(pickBride(atArch(s), a, data), b, data);
  now = playUntil(now, (x) => x.wedding?.phase === 'garland');
  now = placeGarland(now);
  now = playUntil(now, (x) => x.wedding?.phase === 'naming');
  return step(keepName(pickName(now, 'clover', data)), frame, data);
}

describe('who may marry', () => {
  it('offers every grown, unmarried one of hers, out or resting', () => {
    const s = withResting(2);
    expect(brides(s).map((u) => u.look)).toEqual([first, midnight, guestLook(0), guestLook(1)]);
  });

  it('never offers a foal, a married one, or one walking into the barn', () => {
    let s = withResting(2);
    s = family(
      { ...s, unicorns: [...s.unicorns, guestUnicorn(3, [1, 1], 0, data)] },
      guestLook(3),
      [first, midnight],
      false,
    );
    s = { ...s, toBarn: guestLook(0) };
    // Her first and Midnight are married (they're its parents); it's a foal; guest 1 is walking in.
    expect(brides(s).map((u) => u.look)).toEqual([guestLook(1)]);
    expect(isMarried(s, first)).toBe(true);
    expect(isMarried(s, guestLook(1))).toBe(false);
  });

  it('knows family: a parent and its child, brothers and sisters', () => {
    let s = withResting(4);
    // Seeded families: her first and Midnight had guests 0 and 1 (grown), guest 2 had guest 3.
    s = family(s, guestLook(0), [first, midnight], true);
    s = family(s, guestLook(1), [first, midnight], true);
    s = family(s, guestLook(3), [guestLook(2), first], true);
    expect(kinOf(s, first, guestLook(0))).toBe('parent');
    expect(kinOf(s, guestLook(0), midnight)).toBe('parent');
    expect(kinOf(s, guestLook(0), guestLook(1))).toBe('sibling');
    // Half-sisters share her first.
    expect(kinOf(s, guestLook(0), guestLook(3))).toBe('sibling');
    expect(kinOf(s, guestLook(1), guestLook(2))).toBeNull();
    expect(kinOf(s, first, midnight)).toBeNull();
  });
});

describe('the picker', () => {
  it('picks one, unpicks it on a second tap, and closes with ✗', () => {
    let s = atArch(twoOut());
    s = pickBride(s, first, data);
    expect(s.wedding?.picked).toEqual([first]);
    s = pickBride(s, first, data);
    expect(s.wedding?.picked).toEqual([]);
    expect(closeArch(s).wedding).toBeNull();
  });

  it('refuses family: the owl explains, the second pick clears, and they never wed', () => {
    let s = family(withResting(2), guestLook(1), [guestLook(5), guestLook(6)], true);
    s = family(s, guestLook(0), [guestLook(5), guestLook(6)], true);
    s = pickBride(pickBride(atArch(s), guestLook(0), data), guestLook(1), data);
    expect(s.wedding?.phase).toBe('family');
    expect(s.wedding?.kin).toBe('sibling');
    expect(weddingLine(atArch(twoOut()), s, data)).toBe(data.wedding.lines.sibling);
    s = play(s, data.wedding.card.familyS + 0.1);
    expect(s.wedding?.phase).toBe('pick');
    expect(s.wedding?.picked).toEqual([guestLook(0)]);
    expect(s.foals.length).toBe(2);
  });

  it('says it needs two when there are fewer to pick from', () => {
    const one = newGame(data);
    expect(weddingLine(one, atArch(one), data)).toBe(data.wedding.lines.few);
    const two = twoOut();
    expect(weddingLine(two, atArch(two), data)).toBe(data.wedding.lines.ask);
  });
});

describe('a wedding', () => {
  it('plays through: the couple walk to the arch, the garland waits for her, and a foal comes', () => {
    let s = pickBride(pickBride(atArch(twoOut()), first, data), midnight, data);
    expect(s.wedding?.phase).toBe('walk');
    s = playUntil(s, (x) => x.wedding?.phase === 'vows');
    // There, facing each other.
    const [a, b] = couplePlaces(data);
    const at = (look: string): readonly [number, number] | undefined =>
      s.unicorns.find((u) => u.look === look)?.at;
    expect(Math.hypot(...sub(at(first), a))).toBeLessThan(0.3);
    expect(Math.hypot(...sub(at(midnight), b))).toBeLessThan(0.3);
    s = play(s, 30);
    expect(s.wedding?.phase).toBe('garland');
    s = placeGarland(s);
    s = playUntil(s, (x) => x.wedding?.phase === 'reveal');
    const foal = s.foals[0];
    expect(foal?.parents).toEqual([first, midnight]);
    expect(s.intro?.look).toBe(foal?.look);
    expect(s.unicorns.some((u) => u.look === foal?.look)).toBe(true);
    // Then the naming card, for the foal.
    s = playUntil(s, (x) => x.wedding?.phase === 'naming');
    expect(s.unicorns[s.naming?.index ?? -1]?.look).toBe(foal?.look);
    s = keepName(pickName(s, 'clover', data));
    s = step(s, frame, data);
    expect(s.wedding).toBeNull();
    // And home they go, up the lane.
    expect(s.unicorns.find((u) => u.look === first)?.goal?.at).toEqual(data.walk.lane.points[0]);
  });

  it('makes a foal that looks like both parents (from the mixing rules)', () => {
    const s = wed(twoOut(), first, midnight);
    const foal = s.foals[0];
    if (!foal) throw new Error('no foal');
    expect(typeof foal.looks.coat).toBe('number');
    const mane = new Set(foal.looks.mane);
    const parents = [data.herd[first], data.herd[midnight]];
    for (const parent of parents) {
      expect(parent?.mane.some((c) => mane.has(c))).toBe(true);
    }
  });

  it('is the same foal for the same game (seeded)', () => {
    expect(wed(twoOut(), first, midnight).foals[0]?.looks).toEqual(
      wed(twoOut(), first, midnight).foals[0]?.looks,
    );
  });

  it('marries each once: a couple never weds again', () => {
    const s = wed(twoOut(), first, midnight);
    const again = pickBride(atArch(s), first, data);
    expect(again.wedding?.picked).toEqual([]);
    expect(brides(s).map((u) => u.look)).toEqual([]);
  });

  it('brings a resting one out, and then the "who goes to rest?" card asks', () => {
    let s = withResting(1);
    s = wed(s, first, guestLook(0));
    expect(s.barn.map((u) => u.look)).toEqual([]);
    s = play(s, 0.1);
    expect(s.resting).not.toBeNull();
    // The foal never counts as one out.
    expect(grownOut(s).length).toBe(3);
  });

  it('uses the joke at every wedding, or only her first', () => {
    const before = withResting(2);
    const vows = (s: GameState): GameState => ({
      ...s,
      wedding: { phase: 'vows', picked: [], kin: null, s: 0, foal: null },
    });
    const walking = {
      ...before,
      wedding: { phase: 'walk' as const, picked: [], kin: null, s: 0, foal: null },
    };
    const once = { ...data, wedding: { ...data.wedding, joke: 'first' as const } };
    const married = family(before, guestLook(1), [first, midnight], true);
    expect(weddingLine(walking, vows(married), data)).toBe(data.wedding.lines.joke);
    expect(weddingLine(walking, vows(before), once)).toBe(data.wedding.lines.joke);
    expect(weddingLine(walking, vows(married), once)).toBe(data.wedding.lines.plain);
  });
});

describe('a foal', () => {
  it('has no needs and can’t be cared for', () => {
    let s = wed(twoOut(), first, midnight);
    const look = s.foals[0]?.look ?? '';
    s = play(s, 20);
    const foal = s.unicorns.find((u) => u.look === look);
    expect(foal?.thirst).toBe(0);
    expect(foal?.hunger).toBe(0);
    expect(foal?.loneliness).toBe(0);
    // A tap: no care view, a hop instead (queue 26).
    const index = s.unicorns.findIndex((u) => u.look === look);
    const tapped = touchUnicorn(s, index, data);
    expect(tapped.caring).toBeNull();
    expect(tapped.hero.goal).toEqual(s.hero.goal);
    expect(tapped.foals[0]?.reactS).toBe(0);
  });

  it('follows its parent home and is never left behind', () => {
    let s = wed(twoOut(), first, midnight);
    const look = s.foals[0]?.look ?? '';
    let most = 0;
    for (let i = 0; i < 20 / frame; i++) {
      s = step(s, frame, data);
      const foal = s.unicorns.find((u) => u.look === look);
      const parent = s.unicorns.find((u) => u.look === first);
      if (foal && parent) most = Math.max(most, Math.hypot(...sub(foal.at, parent.at)));
    }
    expect(most).toBeLessThan(data.foals.follow.far + 0.5);
    // Home on the ranch, by its parent.
    const foal = s.unicorns.find((u) => u.look === look);
    expect(foal && onGround(foal.at, data)).toBe(true);
  });

  it('trots to catch up, along the way its parent went', () => {
    const parent = guestUnicorn(0, [0, 0], 0, data);
    const foal = guestUnicorn(1, [-3, 0], 0, data);
    const { foal: moved, way } = followParent(foal, parent, [[-2, 1]], 0.1, data);
    // Toward the first point of its parent's way, not straight at its parent.
    expect(moved.at[1]).toBeGreaterThan(0);
    expect(moved.pace).toBe(data.foals.follow.catchUp);
    expect(way.length).toBeGreaterThan(0);
  });

  it('goes into the barn with its parent, or stays out with the other', () => {
    const s = wed(twoOut(), first, midnight);
    const look = s.foals[0]?.look ?? '';
    expect(foalOf(s, first)).toBe(look);
    expect(isFoal(s, look)).toBe(true);
    // Her first goes in: Midnight's still out, so it stays out, with Midnight.
    const oneIn = intoBarn(
      s,
      s.unicorns.findIndex((u) => u.look === first),
      data,
    );
    expect(oneIn.unicorns.some((u) => u.look === look)).toBe(true);
    expect(foalOf(oneIn, midnight)).toBe(look);
    // Then Midnight: in it goes too.
    const bothIn = intoBarn(
      oneIn,
      oneIn.unicorns.findIndex((u) => u.look === midnight),
      data,
    );
    expect(bothIn.barn.some((u) => u.look === look)).toBe(true);
  });

  it('is saved with its looks and parents', () => {
    const s = wed(twoOut(), first, midnight);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    const kept = (f: FoalState): Omit<FoalState, 'way' | 'switchS' | 'reactS'> => ({
      look: f.look,
      looks: f.looks,
      parents: f.parents,
      follows: f.follows,
      grown: f.grown,
      ageS: f.ageS,
    });
    expect(loaded.state.foals.map(kept)).toEqual(s.foals.map(kept));
  });

  it('throws away a save whose foal is made up', () => {
    const s = wed(twoOut(), first, midnight);
    const saved = JSON.parse(toSave(s)) as { state: { foals: { looks: { horn: string } }[] } };
    const foal = saved.state.foals[0];
    if (foal) foal.looks.horn = 'no-such-horn';
    expect('problem' in fromSave(JSON.stringify(saved), data)).toBe(true);
  });
});

describe('the arch', () => {
  it('has everyone standing on the ground, clear of every spot', () => {
    const { places } = data.wedding;
    for (const p of [
      ...couplePlaces(data),
      archPoint(...places.hero, data),
      standPoint('arch', data),
    ]) {
      expect(onGround(p, data), String(p)).toBe(true);
      expect(spotAt(p, data), String(p)).toBeNull();
    }
    // And nothing in the way where each stands (her, and the couple, a unicorn's width).
    const { hero, unicorn } = data.walk;
    const clear = (p: readonly [number, number], radius: number): boolean =>
      obstacles(data).every((o) => pushOut(o, p, radius) === null);
    expect(clear(standPoint('arch', data), hero.radius)).toBe(true);
    for (const p of couplePlaces(data)) expect(clear(p, unicorn.radius), String(p)).toBe(true);
  });
});

function sub(a: readonly number[] | undefined, b: readonly number[]): [number, number] {
  return [(a?.[0] ?? Infinity) - (b[0] ?? 0), (a?.[1] ?? Infinity) - (b[1] ?? 0)];
}
