import { describe, expect, it } from 'vitest';
import {
  grantCloset,
  insideHome,
  lookInMirror,
  offered,
  stepOutOfHome,
  wearAtHome,
} from '../src/core/home';
import { fromSave, toSave } from '../src/core/save';
import { award } from '../src/core/stickers';
import {
  doorOpenNow,
  doorSoundsOf,
  jobDone,
  newGame,
  sendToSpot,
  step,
  type GameState,
} from '../src/core/state';
import { standPoint } from '../src/core/walk';
import { arrivesNow } from '../src/core/wild';
import {
  everydayPrizes,
  loadGameData,
  parseGameData,
  rawGameData,
  type GameData,
} from '../src/data';

const data = loadGameData();
const frame = 1 / 30;

/** A game with these put in her closet (as full sticker rows would), in her room. */
function atHome(...names: string[]): GameState {
  const s = newGame(data);
  return insideHome({ ...s, closet: grantCloset(s.closet, names, data).closet });
}

/** Walks her to her front door, till she's in (or going in, with `way`). */
function walkIn(until: 'in' | 'inside'): GameState {
  let s = sendToSpot(newGame(data), 'house', data);
  for (let i = 0; i < 30 * 30 && s.home?.way !== until; i++) s = step(s, frame, data);
  return s;
}

const { starters } = data.wardrobe;

describe('her closet at the mirror', () => {
  it('offers only what she has: her starters to begin with, her own first', () => {
    // (Brandon, Dec 13: "so she can actually change between outfits if she walks in the house at
    // the beginning of the game".)
    expect(offered(newGame(data).closet, data)).toEqual({
      hair: data.wardrobe.starters.hair,
      shirts: data.wardrobe.starters.shirts,
      umbrellas: data.wardrobe.starters.umbrellas,
    });
    expect(data.wardrobe.starters.hair[0]).toBe(data.hero.hair);
    expect(data.wardrobe.starters.shirts[0]).toBe(data.hero.shirt);
    expect(data.wardrobe.starters.hair.length).toBeGreaterThanOrEqual(2);
    expect(data.wardrobe.starters.shirts.length).toBeGreaterThanOrEqual(3);
  });

  it('offers each prize the sticker book gives, in the order she got them, once each', () => {
    let closet = newGame(data).closet;
    closet = award(closet, { kind: 'shirt', shirt: 'sunny' });
    closet = award(closet, { kind: 'hair', hair: 'loose' });
    expect(offered(closet, data)).toEqual({
      hair: [...starters.hair, 'loose'],
      shirts: [...starters.shirts, 'sunny'],
      umbrellas: [...starters.umbrellas],
    });
    // A doubled name (an old save) shows once; a name the wardrobe hasn't got, not at all.
    const odd = {
      hair: ['loose', 'loose', 'mohawk'],
      shirts: [data.hero.shirt],
      umbrellas: [],
    };
    expect(offered(odd, data).hair).toEqual(['loose']);
  });

  it('offers new wardrobe items with nothing more to add (data only)', () => {
    const pigtails = data.wardrobe.hair[data.hero.hair];
    if (!pigtails) throw new Error('No first hair');
    const more: GameData = {
      ...data,
      wardrobe: {
        ...data.wardrobe,
        hair: { ...data.wardrobe.hair, bob: pigtails },
        shirts: {
          ...data.wardrobe.shirts,
          dots: { set: 'everyday', colour: 'shirt', patch: 'rainbow' },
        },
      },
    };
    const closet = grantCloset(newGame(more).closet, ['bob', 'dots'], more).closet;
    expect(offered(closet, more)).toEqual({
      hair: [...starters.hair, 'bob'],
      shirts: [...starters.shirts, 'dots'],
      umbrellas: [...starters.umbrellas],
    });
  });

  it('grants a closet from a test link, by name or kind:name, and lists what is not there', () => {
    const start = newGame(data).closet;
    const { closet, unknown } = grantCloset(
      start,
      ['loose', 'shirt:sunny', 'cape', 'hair:sunny'],
      data,
    );
    expect(closet).toEqual({
      hair: [...starters.hair, 'loose'],
      shirts: [...starters.shirts, 'sunny'],
      umbrellas: [...starters.umbrellas],
    });
    expect(unknown).toEqual(['cape', 'hair:sunny']);
    // Granting what she has already changes nothing.
    expect(grantCloset(closet, ['loose'], data).closet).toEqual(closet);
  });

  it('grants every hair style and shirt there is for ?closet=all, the starters first', () => {
    const { closet, unknown } = grantCloset(newGame(data).closet, ['all'], data);
    expect(unknown).toEqual([]);
    expect([...closet.shirts].sort()).toEqual(Object.keys(data.wardrobe.shirts).sort());
    expect([...closet.hair].sort()).toEqual(Object.keys(data.wardrobe.hair).sort());
    expect(closet.shirts.slice(0, starters.shirts.length)).toEqual(starters.shirts);
  });

  it('keeps every holiday shirt out of the starters and the prizes (her first session stays uncluttered)', () => {
    const holiday = Object.keys(data.wardrobe.shirts).filter((name) => /-\d+$/.test(name));
    expect(holiday.length).toBeGreaterThan(0);
    const prizes = everydayPrizes(data)
      .concat(data.stickers.prizes.map((p) => p.prize))
      .map((p) => (p.kind === 'shirt' ? p.shirt : ''));
    for (const name of holiday) {
      expect(starters.shirts).not.toContain(name);
      expect(prizes).not.toContain(name);
    }
  });
});

describe('her house', () => {
  it('goes in when she gets to her front door (a tap on her house)', () => {
    const s = walkIn('in');
    expect(s.home).toEqual({ mirror: false, photo: null, way: 'in', s: 0 });
    expect(s.hero.goal).toBeNull();
    // Nothing to pulse: the door button isn't a ✓ for a job.
    expect(jobDone(s)).toBe(false);
  });

  it('swings her door in with a creak, steps her into the doorway, then she is in her room', () => {
    let s = walkIn('in');
    const door = standPoint('house', data);
    const sounds: string[] = [];
    let before = s;
    for (let i = 0; i < 30 * 5 && s.home?.way !== 'inside'; i++) {
      s = step(s, frame, data);
      sounds.push(...doorSoundsOf(before, s, 'house', data));
      before = s;
    }
    expect(sounds).toEqual(['open']);
    expect(s.home).toEqual({ mirror: false, photo: null, way: 'inside', s: 0 });
    expect(doorOpenNow(s, 'house', data)).toBe(1);
    const into = Math.hypot(s.hero.at[0] - door[0], s.hero.at[1] - door[1]);
    expect(into).toBeCloseTo(data.home.door.stepM, 5);
  });

  it('looks in the mirror with a tap, and the door button steps out one at a time', () => {
    const s = lookInMirror(atHome());
    expect(s.home).toEqual({ mirror: true, photo: null, way: 'inside', s: 0 });
    const room = stepOutOfHome(s);
    expect(room.home).toEqual({ mirror: false, photo: null, way: 'inside', s: 0 });
    let out = stepOutOfHome(room);
    expect(out.home).toMatchObject({ way: 'out' });
    // Taps on the mirror do nothing on her way out.
    expect(lookInMirror(out)).toBe(out);
    const sounds: string[] = [];
    let before = out;
    for (let i = 0; i < 30 * 5 && out.home; i++) {
      out = step(out, frame, data);
      sounds.push(...doorSoundsOf(before, out, 'house', data));
      before = out;
    }
    expect(out.home).toBeNull();
    expect(sounds).toEqual(['shut', 'bump']);
    const door = standPoint('house', data);
    expect(Math.hypot(out.hero.at[0] - door[0], out.hero.at[1] - door[1])).toBeLessThan(1e-6);
  });

  it('puts on only what is in her closet, and only at the mirror', () => {
    const room = atHome('loose', 'sunny');
    expect(wearAtHome(room, { kind: 'shirt', shirt: 'sunny' }, data)).toBe(room);
    const mirror = lookInMirror(room);
    let s = wearAtHome(mirror, { kind: 'shirt', shirt: 'sunny' }, data);
    s = wearAtHome(s, { kind: 'hair', hair: 'loose' }, data);
    expect(s.hero).toMatchObject({ hair: 'loose', shirt: 'sunny' });
    // Back into her first ones.
    s = wearAtHome(s, { kind: 'hair', hair: data.hero.hair }, data);
    expect(s.hero.hair).toBe(data.hero.hair);
    // Not earned: nothing changes.
    const none = lookInMirror(atHome());
    expect(wearAtHome(none, { kind: 'shirt', shirt: 'sunny' }, data)).toBe(none);
    expect(wearAtHome(none, { kind: 'hair', hair: 'loose' }, data)).toBe(none);
  });

  it('keeps what she put on in the save, and wears it out on the ranch (her room is not saved)', () => {
    let s = lookInMirror(atHome('sunny'));
    s = wearAtHome(s, { kind: 'shirt', shirt: 'sunny' }, data);
    s = stepOutOfHome(stepOutOfHome(s));
    for (let i = 0; i < 30 * 5 && s.home; i++) s = step(s, frame, data);
    expect(s.hero.shirt).toBe('sunny');
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.hero.shirt).toBe('sunny');
    expect(loaded.state.closet.shirts).toContain('sunny');
    expect(loaded.state.home).toBeNull();
  });

  it('gives a game saved before a starter was added that starter too, as it loads', () => {
    const s = newGame(data);
    const old = {
      ...s,
      closet: { hair: [data.hero.hair], shirts: [data.hero.shirt, 'sunny'], umbrellas: [] },
    };
    const loaded = fromSave(toSave(old), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.closet).toEqual({
      hair: [...starters.hair],
      shirts: [data.hero.shirt, 'sunny', ...starters.shirts.slice(1)],
      umbrellas: [...starters.umbrellas],
    });
  });

  it('saved in her room (she is in the doorway), loads back out at her door', () => {
    const s = walkIn('inside');
    expect(s.home?.way).toBe('inside');
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    const door = standPoint('house', data);
    expect(loaded.state.hero.at[0]).toBeCloseTo(door[0], 6);
    expect(loaded.state.hero.at[1]).toBeCloseTo(door[1], 6);
  });

  it('leaves her house when she is sent off somewhere else', () => {
    expect(sendToSpot(atHome(), 'trough', data).home).toBeNull();
  });

  it('holds a wild unicorn’s arrival till she comes out', () => {
    const due = { ...atHome(), wildDue: 'midnight' };
    expect(arrivesNow(due, data)).toBe(false);
    let out = stepOutOfHome(due);
    for (let i = 0; i < 30 * 5 && out.home; i++) out = step(out, frame, data);
    expect(arrivesNow({ ...out, wildDue: 'midnight' }, data)).toBe(true);
  });
});

describe('her starters', () => {
  // A plain pink tee, one with her name on, and a ponytail: never sticker prizes (Brandon, Dec 13).
  it('are a ponytail, a plain pink tee and one with her name printed on', () => {
    expect(starters.hair).toContain('ponytail');
    expect(data.wardrobe.shirts['pink']?.patch).toBe('none');
    expect(data.wardrobe.shirts['name']?.patch).toMatchObject({ text: 'name' });
    const prizes = everydayPrizes(data)
      .concat(data.stickers.prizes.map((p) => p.prize))
      .map((p) => (p.kind === 'hair' ? p.hair : p.kind === 'shirt' ? p.shirt : ''));
    for (const item of [...starters.hair, ...starters.shirts]) expect(prizes).not.toContain(item);
  });

  it('fail loudly as a sticker prize, a missing one, or without her own', () => {
    const withStarters = (change: Record<string, unknown>): unknown => ({
      ...rawGameData,
      wardrobe: {
        ...rawGameData.wardrobe,
        starters: { ...rawGameData.wardrobe.starters, ...change },
      },
    });
    // A row's fixed prize is never a starter. (A random row's can't be: the pool is worked out
    // leaving the starters out, so a starter that was in it just leaves it.)
    expect(() =>
      parseGameData({
        ...(withStarters({ hair: ['pigtails', 'loose'] }) as typeof rawGameData),
        stickers: {
          ...rawGameData.stickers,
          prizes: [
            ...rawGameData.stickers.prizes,
            { row: 3, prize: { kind: 'hair' as const, hair: 'loose' } },
          ],
        },
      }),
    ).toThrow(/"loose" is a sticker prize, not a starter/);
    const moved = parseGameData(withStarters({ hair: ['pigtails', 'loose'] }));
    expect(everydayPrizes(moved)).not.toContainEqual({ kind: 'hair', hair: 'loose' });
    expect(() => parseGameData(withStarters({ shirts: ['rainbow', 'cape'] }))).toThrow(/cape/);
    expect(() => parseGameData(withStarters({ hair: ['ponytail'] }))).toThrow(
      /Her own \(pigtails\) is one of her starters/,
    );
  });
});
