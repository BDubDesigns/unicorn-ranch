import { describe, expect, it } from 'vitest';
import { foalOf, grownOut, intoBarn, isFoal } from '../src/core/barn';
import { guestLook, guestUnicorn, withGuests } from '../src/core/guests';
import { keepName, pickName } from '../src/core/naming';
import { fromSave, toSave } from '../src/core/save';
import { newGame, step, touchUnicorn, type GameState } from '../src/core/state';
import { bodyOf, fits, inFrame } from '../src/core/care';
import {
  obstacles,
  onGround,
  pushOut,
  spotAt,
  standPoint,
  type Obstacle,
  type Point,
} from '../src/core/walk';
import {
  archPoint,
  brides,
  byBuilding,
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
import {
  GameDataError,
  loadGameData,
  parseGameData,
  rawGameData,
  type GameData,
} from '../src/data';

const data = withGuests(loadGameData(), 7);
const frame = 1 / 30;
const first = data.unicorn.start;
const midnight = data.wild.arrivals[0]?.look ?? '';

/** A point in a unicorn's frame (m: across it, its left +; along it, ahead +). */
function local(pose: { at: Point; heading: number }, p: Point): [number, number] {
  const dx = p[0] - pose.at[0];
  const dz = p[1] - pose.at[1];
  const c = Math.cos(pose.heading);
  const s = Math.sin(pose.heading);
  return [dx * c - dz * s, dx * s + dz * c];
}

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
  return { ...s, unicorns: s.unicorns.map((u) => ({ ...u, name: 'moontwinkle' })) };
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

/**
 * A whole wedding of `a` and `b`, from the picker to the naming card's ✓ (naming the foal) and the
 * family photo, till they set off home.
 */
function wed(s: GameState, a: string, b: string): GameState {
  let now = pickBride(pickBride(atArch(s), a, data), b, data);
  now = playUntil(now, (x) => x.wedding?.phase === 'garland');
  now = placeGarland(now);
  now = playUntil(now, (x) => x.wedding?.phase === 'naming');
  now = step(keepName(pickName(now, 'jellybean', data)), frame, data);
  return playUntil(now, (x) => x.wedding === null);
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
    s = keepName(pickName(s, 'jellybean', data));
    s = step(s, frame, data);
    // Then the family photo: the owl calls them together, they line up facing her, and the flash.
    expect(s.wedding?.phase).toBe('snap');
    expect(s.photos).toEqual([]);
    s = playUntil(s, (x) => x.photos.length > 0);
    expect(s.wedding?.phase).toBe('snap');
    s = playUntil(s, (x) => x.wedding === null);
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
      wedding: { phase: 'vows', picked: [], kin: null, s: 0, foal: null, married: null },
    });
    const walking = {
      ...before,
      wedding: { phase: 'walk' as const, picked: [], kin: null, s: 0, foal: null, married: null },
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

  it('stays where it popped till the wedding’s over', () => {
    let s = pickBride(pickBride(atArch(twoOut()), first, data), midnight, data);
    s = playUntil(s, (x) => x.wedding?.phase === 'garland');
    s = playUntil(placeGarland(s), (x) => x.wedding?.phase === 'reveal');
    const look = s.foals[0]?.look ?? '';
    const popped = s.unicorns.find((u) => u.look === look)?.at;
    s = playUntil(s, (x) => x.wedding?.phase === 'naming');
    expect(s.unicorns.find((u) => u.look === look)?.at).toEqual(popped);
  });

  it('walks home beside its parent, never in it or behind it, clear of the greenhouse’s wall, and is never left behind', () => {
    let s = wed(twoOut(), first, midnight);
    const look = s.foals[0]?.look ?? '';
    const radius = data.foals.follow.footprint * data.foals.small;
    const { side, ahead } = data.foals.follow;
    let most = 0;
    let longest = 0;
    let roundingS = 0;
    // Each time it falls in behind: how long for, and whether it was by a building's wall then.
    let run = { s: 0, byWall: false };
    const ended = (): void => {
      if (run.byWall) roundingS = Math.max(roundingS, run.s);
      else longest = Math.max(longest, run.s);
      run = { s: 0, byWall: false };
    };
    let inside = 0;
    // (Queue 46: with the arch moved, it fits beside its parent between the arch and the
    // greenhouse, so it's never squeezed against the greenhouse's wall.)
    let byGreenhouseS = 0;
    const greenhouse = obstacles(data).find((o) => o.spot === 'greenhouse');
    if (!greenhouse) throw new Error('no greenhouse');
    for (let i = 0; i < 40 / frame; i++) {
      s = step(s, frame, data);
      const foal = s.unicorns.find((u) => u.look === look);
      const parent = s.unicorns.find((u) => u.look === s.foals[0]?.follows);
      if (!foal || !parent) continue;
      most = Math.max(most, Math.hypot(...sub(foal.at, parent.at)));
      if (pushOut(bodyOf(parent, data), foal.at, radius)) inside += frame;
      if (pushOut(greenhouse, foal.at, data.foals.follow.corner.near)) byGreenhouseS += frame;
      // Never following right behind it, its head at its rump (only passing round its back to its
      // other side, where there's no room on this one), but where a building (or the arch) leaves
      // no room either side (Brandon, Dec 13: "Let it trail"), by that wall on the way, for less
      // than `corner.maxS`.
      const [x, z] = local(parent, foal.at);
      // (Within `arrive` of its tight spot it's at its side, as it stands at the end: catching up
      // along its parent's flank there isn't at its heel.)
      if (z < 0 && Math.abs(x) < data.foals.follow.tight - data.walk.arrive) {
        run = { s: run.s + frame, byWall: run.byWall || byBuilding(foal.at, data) };
      } else ended();
    }
    ended();
    expect(most).toBeLessThan(side * 3);
    expect(longest).toBeLessThan(1.5);
    expect(roundingS).toBeLessThan(data.foals.follow.corner.maxS);
    expect(byGreenhouseS).toBe(0);
    expect(inside).toBe(0);
    // Home on the ranch, standing at its parent's shoulder, facing its way.
    const foal = s.unicorns.find((u) => u.look === look);
    const parent = s.unicorns.find((u) => u.look === s.foals[0]?.follows);
    if (!foal || !parent) throw new Error('no foal or parent');
    expect(onGround(foal.at, data)).toBe(true);
    const [x, z] = local(parent, foal.at);
    expect(Math.abs(x)).toBeGreaterThan(data.foals.follow.tight - data.walk.arrive);
    expect(Math.abs(x)).toBeLessThan(side + data.walk.arrive);
    expect(Math.abs(z - ahead)).toBeLessThan(data.walk.arrive);
  });

  it('keeps to the side away from her when she comes to its parent', () => {
    const parent = guestUnicorn(0, [0, 3], 0, data);
    // On its parent's left, and she comes up on that side: it goes round to the right.
    let foal = guestUnicorn(1, inFrame(parent, data.foals.follow.side, 0.3), 0, data);
    const her = inFrame(parent, 1.5, 0);
    let way: Point[] = [];
    for (let i = 0; i < 6 / frame; i++) {
      const moved = followParent(foal, parent, way, frame, data, her);
      foal = moved.foal;
      way = moved.way;
      expect(fits(foal.at, 0.25, data, [bodyOf(parent, data)])).toBe(true);
    }
    expect(local(parent, foal.at)[0]).toBeCloseTo(-data.foals.follow.side, 1);
  });

  it('trots to catch up, the way its parent went when it can’t go straight', () => {
    const parent = guestUnicorn(0, [0, 0], 0, data);
    const foal = guestUnicorn(1, [-3, 0], 0, data);
    const { foal: moved } = followParent(foal, parent, [], 0.1, data, [50, 50]);
    expect(moved.pace).toBe(data.foals.follow.catchUp);
    // With the barn between it and its parent, along its parent's way round.
    const barn = data.ranch.spots.stable;
    const behindBarn = guestUnicorn(1, [barn.at[0], barn.at[1] - barn.size[2]], 0, data);
    const out = guestUnicorn(0, [barn.at[0], barn.at[1] + barn.size[2]], 0, data);
    const round: [number, number] = [barn.at[0] + barn.size[0], barn.at[1]];
    const { foal: going } = followParent(behindBarn, out, [round], 0.1, data, [50, 50]);
    const toward = sub(round, behindBarn.at);
    const went = sub(going.at, behindBarn.at);
    expect(toward[0] * went[0] + toward[1] * went[1]).toBeGreaterThan(0);
  });

  it('sets off home with the parent with the shorter way home, whichever she picked first', () => {
    // (Queue 46: the first she picks stands at the arch's right, further from the lane, so it's
    // the other, either way round; from between them, the foal is then on its side away from the
    // greenhouse.)
    expect(wed(twoOut(), first, midnight).foals[0]?.follows).toBe(midnight);
    expect(wed(twoOut(), midnight, first).foals[0]?.follows).toBe(first);
  });

  it('goes into the barn with its parent, or stays out with the other', () => {
    const s = wed(twoOut(), first, midnight);
    const look = s.foals[0]?.look ?? '';
    // (It's with the one it set off home with: Midnight, nearer the lane.)
    const lead = s.foals[0]?.follows;
    expect(lead).toBe(midnight);
    const other = first;
    expect(foalOf(s, midnight)).toBe(look);
    expect(isFoal(s, look)).toBe(true);
    // The one it's with goes in: her first's still out, so it stays out, with her first.
    const oneIn = intoBarn(
      s,
      s.unicorns.findIndex((u) => u.look === lead),
      data,
    );
    expect(oneIn.unicorns.some((u) => u.look === look)).toBe(true);
    expect(foalOf(oneIn, other)).toBe(look);
    // Then her first: in it goes too.
    const bothIn = intoBarn(
      oneIn,
      oneIn.unicorns.findIndex((u) => u.look === other),
      data,
    );
    expect(bothIn.barn.some((u) => u.look === look)).toBe(true);
  });

  it('is saved with its looks and parents', () => {
    const s = wed(twoOut(), first, midnight);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    const kept = (f: FoalState): Omit<FoalState, 'way' | 'keep' | 'switchS' | 'reactS'> => ({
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
  it('leaves a unicorn and its foal room to walk side by side past the greenhouse', () => {
    // (Queue 46: at 1.25 m apart, the foal was squeezed in behind its parent there.) Side by side
    // they're the parent's half-width, the foal's place out from it, and the foal's half-width
    // across; each box grown by half of that, as walking pushes out of things, mustn't meet.
    const foal = data.foals.follow.footprint * data.foals.small;
    const across = data.walk.unicorn.radius + data.foals.follow.side + foal;
    const box = (spot: string): Obstacle => {
      const o = obstacles(data).find((b) => b.spot === spot);
      if (!o) throw new Error(`no ${spot}`);
      return { ...o, half: [o.half[0] + across / 2, o.half[1] + across / 2] };
    };
    expect(boxesMeet(box('arch'), box('greenhouse'))).toBe(false);
  });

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

/** Whether two boxes on the ground meet: no side of either separates them (exact for two boxes). */
function boxesMeet(a: Obstacle, b: Obstacle): boolean {
  const corners = (o: Obstacle): Point[] =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([sx = 0, sz = 0]): Point => {
      const x = sx * o.half[0];
      const z = sz * o.half[1];
      return [
        o.at[0] + x * Math.cos(o.yaw) + z * Math.sin(o.yaw),
        o.at[1] - x * Math.sin(o.yaw) + z * Math.cos(o.yaw),
      ];
    });
  const axes = [a.yaw, b.yaw].flatMap((yaw): Point[] => [
    [Math.cos(yaw), -Math.sin(yaw)],
    [Math.sin(yaw), Math.cos(yaw)],
  ]);
  return axes.every(([ax, az]) => {
    const span = (o: Obstacle): [number, number] => {
      const dots = corners(o).map(([x, z]) => x * ax + z * az);
      return [Math.min(...dots), Math.max(...dots)];
    };
    const [a0, a1] = span(a);
    const [b0, b1] = span(b);
    return a0 < b1 && b0 < a1;
  });
}

function sub(a: readonly number[] | undefined, b: readonly number[]): [number, number] {
  return [(a?.[0] ?? Infinity) - (b[0] ?? 0), (a?.[1] ?? Infinity) - (b[1] ?? 0)];
}

describe('the data', () => {
  it('fails loudly when a foal may trail round a building the ranch doesn’t have', () => {
    const follow = rawGameData.foals.follow;
    const corner = { ...follow.corner, buildings: ['stable', 'castle'] };
    const bad = { ...rawGameData, foals: { ...rawGameData.foals, follow: { ...follow, corner } } };
    expect(() => parseGameData(bad)).toThrow(GameDataError);
    expect(() => parseGameData(bad)).toThrow(/foals\.follow\.corner\.buildings/);
  });
});
