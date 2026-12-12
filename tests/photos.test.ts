import { describe, expect, it } from 'vitest';
import { insideHome, lookInMirror, stepOutOfHome } from '../src/core/home';
import { keepName, pickName } from '../src/core/naming';
import {
  closePhoto,
  openPhoto,
  sitterLine,
  sitterName,
  sittersOf,
  takePhoto,
} from '../src/core/photos';
import { fromSave, toSave } from '../src/core/save';
import { newGame, step, type GameState } from '../src/core/state';
import { standPoint } from '../src/core/walk';
import {
  archChoices,
  brides,
  openArch,
  partnerOf,
  pickBride,
  placeGarland,
  quickWedding,
  weddingLine,
} from '../src/core/wedding';
import { comeToFence, join } from '../src/core/wild';
import { guestLook, guestUnicorn, withGuests } from '../src/core/guests';
import { loadGameData } from '../src/data';

const data = withGuests(loadGameData(), 2);
const frame = 1 / 30;
const first = data.unicorn.start;
const midnight = data.wild.arrivals[0]?.look ?? '';

/** Plays on until `until` holds (or `most` seconds), frame by frame. */
function playUntil(s: GameState, until: (s: GameState) => boolean, most = 40): GameState {
  let now = s;
  for (let i = 0; i < most / frame && !until(now); i++) now = step(now, frame, data);
  return now;
}

/** Her first (named Moontwinkle) and Midnight out, and two stand-ins resting in the barn. */
function hers(): GameState {
  const s = join(comeToFence(newGame(data), midnight, data), data);
  const named = s.unicorns.map((u) => (u.look === first ? { ...u, name: 'moontwinkle' } : u));
  const resting = [0, 1].map((i) => guestUnicorn(i, [0, 0], 0, data));
  return { ...s, unicorns: named, barn: resting };
}

/** At the arch, the picker up. */
function atArch(s: GameState): GameState {
  return openArch({ ...s, hero: { ...s.hero, at: standPoint('arch', data), goal: null } });
}

/** A whole wedding of `a` and `b`, the foal named Jellybean, through the photo. */
function wed(s: GameState, a: string, b: string): GameState {
  let now = pickBride(pickBride(atArch(s), a, data), b, data);
  now = playUntil(now, (x) => x.wedding?.phase === 'garland');
  now = playUntil(placeGarland(now), (x) => x.wedding?.phase === 'naming');
  now = step(keepName(pickName(now, 'jellybean', data)), frame, data);
  return playUntil(now, (x) => x.wedding === null);
}

describe('the family photo', () => {
  it('is snapped at the end of each wedding: both parents and their foal, named, in a pose', () => {
    const s = wed(hers(), first, midnight);
    expect(s.photos).toHaveLength(1);
    const photo = s.photos[0];
    if (!photo) throw new Error('no photo');
    const foal = s.foals[0]?.look ?? '';
    expect(sittersOf(photo).map((p) => p.look)).toEqual([first, midnight, foal]);
    expect(sittersOf(photo).map((p) => sitterName(p, data))).toEqual([
      'Moontwinkle',
      'Midnight',
      'Jellybean',
    ]);
    expect(data.photos.poses.map((p) => p.id)).toContain(photo.pose);
    // The foal as it looked: its own mixed looks.
    expect(photo.foal.looks).toEqual(s.foals[0]?.looks);
  });

  it('is the same photo for the same game (seeded)', () => {
    expect(wed(hers(), first, midnight).photos).toEqual(wed(hers(), first, midnight).photos);
  });

  it('keeps the horn each wore that day', () => {
    const s = hers();
    const gold = { ...s, unicorns: s.unicorns.map((u) => ({ ...u, horn: 'gold' })) };
    const photo = wed(gold, first, midnight).photos[0];
    expect(photo?.parents.map((p) => p.looks.horn)).toEqual(['gold', 'gold']);
  });

  it('never changes after: the foal grows up, a horn changes, and it is as it was', () => {
    const s = wed(hers(), first, midnight);
    const before = structuredClone(s.photos);
    const after: GameState = {
      ...s,
      unicorns: s.unicorns.map((u) => ({ ...u, horn: 'rainbow', name: 'peppermint' })),
      foals: s.foals.map((f) => ({ ...f, grown: true, ageS: data.foals.growth.grownS })),
    };
    expect(step(after, frame, data).photos).toEqual(before);
  });

  it('adds one a wedding, each its own family', () => {
    let s = wed(hers(), first, midnight);
    s = wed(s, guestLook(0), guestLook(1));
    expect(s.photos.map((p) => p.parents.map((x) => x.look))).toEqual([
      [first, midnight],
      [guestLook(0), guestLook(1)],
    ]);
  });

  it('says each name with its own line: a name she picked, or one it came with', () => {
    const photo = wed(hers(), first, midnight).photos[0];
    if (!photo) throw new Error('no photo');
    expect(sittersOf(photo).map((p) => sitterLine(p, data))).toEqual([
      'name-moontwinkle',
      'name-midnight',
      'name-jellybean',
    ]);
  });

  it('keeps its steps in order when a wedding is quick (?quick): the flash, then the photo shown', () => {
    const { snap } = quickWedding(data).wedding;
    expect(snap.flashS).toBeLessThan(snap.showS);
    expect(snap.flashS / snap.showS).toBeCloseTo(
      data.wedding.snap.flashS / data.wedding.snap.showS,
    );
  });

  it('needs all three: no photo without the foal', () => {
    const s = hers();
    expect(takePhoto(s, first, midnight, 'nobody', data)).toBe(s);
  });
});

describe('the photo in the save', () => {
  it('is kept, and loads as it was', () => {
    const s = wed(hers(), first, midnight);
    const loaded = fromSave(toSave(s), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.photos).toEqual(s.photos);
  });

  it('is thrown away with a pose, horn or name that is not in the data', () => {
    const s = wed(hers(), first, midnight);
    const photo = s.photos[0];
    if (!photo) throw new Error('no photo');
    const bad = [
      { ...photo, pose: 'handstand' },
      { ...photo, foal: { ...photo.foal, looks: { ...photo.foal.looks, horn: 'tinsel' } } },
      { ...photo, foal: { ...photo.foal, name: 'bob' } },
    ];
    for (const one of bad) {
      expect(fromSave(toSave({ ...s, photos: [one] }), data)).toHaveProperty('problem');
    }
  });

  it('is thrown away with more photos than weddings', () => {
    const s = wed(hers(), first, midnight);
    const twice = { ...s, photos: [...s.photos, ...s.photos] };
    expect(fromSave(toSave(twice), data)).toHaveProperty('problem');
  });
});

describe('the photo wall', () => {
  /** In her room, looking round it, with a photo on the wall. */
  function inRoom(): GameState {
    return insideHome(wed(hers(), first, midnight));
  }

  it('opens a photo big with a tap, and puts it back with another (or the door button)', () => {
    const open = openPhoto(inRoom(), 0);
    expect(open.home?.photo).toBe(0);
    expect(closePhoto(open).home?.photo).toBeNull();
    // The door button puts it back first, before going out.
    const back = stepOutOfHome(open);
    expect(back.home?.photo).toBeNull();
    expect(back.home?.way).toBe('inside');
  });

  it('opens nothing at her mirror, nor a photo that is not there', () => {
    expect(openPhoto(lookInMirror(inRoom()), 0).home?.photo).toBeNull();
    expect(openPhoto(inRoom(), 3).home?.photo).toBeNull();
    // And with one open, a tap on her mirror does nothing.
    expect(lookInMirror(openPhoto(inRoom(), 0)).home?.mirror).toBe(false);
  });
});

describe('married ones in the picker', () => {
  it('shows them, greyed, so it is never blank; only the unmarried can marry', () => {
    const s = wed(hers(), first, midnight);
    expect(archChoices(s).map((u) => u.look)).toEqual([
      first,
      midnight,
      guestLook(0),
      guestLook(1),
    ]);
    expect(brides(s).map((u) => u.look)).toEqual([guestLook(0), guestLook(1)]);
    // With everyone married, it still shows them all.
    const all = wed(s, guestLook(0), guestLook(1));
    expect(archChoices(all)).toHaveLength(4);
    expect(brides(all)).toHaveLength(0);
  });

  it('shows its partner beside one tapped, the owl says so, and then it is as it was', () => {
    const s = atArch(wed(hers(), first, midnight));
    expect(partnerOf(s, first)).toBe(midnight);
    const picked = pickBride(s, guestLook(0), data);
    const tapped = pickBride(picked, first, data);
    expect(tapped.wedding?.married?.look).toBe(first);
    // Her pick stays; nobody marries.
    expect(tapped.wedding?.picked).toEqual([guestLook(0)]);
    expect(tapped.wedding?.phase).toBe('pick');
    expect(weddingLine(picked, tapped, data)).toBe(data.wedding.lines.married);
    // Each tap, the owl says it again.
    const again = pickBride(step(tapped, 1, data), first, data);
    expect(weddingLine(step(tapped, 1, data), again, data)).toBe(data.wedding.lines.married);
    const later = playUntil(tapped, (x) => x.wedding?.married === null, 10);
    expect(later.wedding?.married).toBeNull();
    expect(later.wedding?.picked).toEqual([guestLook(0)]);
  });
});
