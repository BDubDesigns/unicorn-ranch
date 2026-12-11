import type { GameData } from '../data';
import type { Looks } from './mixing';
import { nameChoice } from './naming';
import { Rng } from './rng';
import type { GameState, UnicornState } from './state';
import { looksOf } from './wedding';

/**
 * The family photo (Brandon, Dec 11: "Your picks"; Idea Inbox, "Show who's married: a wedding
 * photo"). At the end of each wedding, after the foal's named, the new family's snapped under the
 * arch, and the photo hangs on the photo wall in her room, one frame per wedding. A tap on one
 * opens it big with their three names under it, each said; a tap again puts it back.
 *
 * It's frozen at that moment: the save keeps a copy of how the three looked (each one's looks, with
 * the horn it wore that day; the foal at its newborn size), their names and how they stood, not a
 * picture, and nothing here ever reads the live unicorns again. So it never changes when the foal
 * grows up, or when she gives one a new horn at the mirror. The view draws it once from this copy
 * into a small picture when it comes on screen.
 */

/** One of the three in a family photo, as they were: who, how they looked, and their name. */
export interface Sitter {
  /** Who it is among her unicorns (a name in the herd, or a foal's). */
  look: string;
  /** How it looked: its looks, with the horn it wore. */
  looks: Looks;
  /** The name she'd given it (an id in `naming.names`), or null: its name in the herd, if any. */
  name: string | null;
}

/** A family photo: both parents and their foal, as they were at the wedding, and how they stood. */
export interface FamilyPhoto {
  parents: [Sitter, Sitter];
  foal: Sitter;
  /** How they stood (an id in `photos.poses`). */
  pose: string;
}

/** One of her unicorns as it looks now, for a photo (its looks, with the horn it has on). */
function sitter(state: GameState, unicorn: UnicornState, data: GameData): Sitter | null {
  const own = looksOf(state, unicorn.look, data);
  if (!own) return null;
  // Its looks alone (a herd unicorn's traits carry its name too: that's kept apart, as `name`).
  const { coat, coatLight, muzzle, hooves, mane, sparkle, mark, favourite } = own;
  const looks = { coat, coatLight, muzzle, hooves, mane, sparkle, mark, favourite };
  return { look: unicorn.look, looks: { ...looks, horn: unicorn.horn }, name: unicorn.name };
}

/**
 * The snap: a photo of the couple `a` and `b` and their `foal`, as they look now, standing in one of
 * the poses (picked from the seeded randomness), hung on the wall. Nothing if any of them isn't hers.
 */
export function takePhoto(
  state: GameState,
  a: string,
  b: string,
  foal: string,
  data: GameData,
): GameState {
  const hers = [...state.unicorns, ...state.barn];
  const [pa, pb, pf] = [a, b, foal].map((look) => hers.find((u) => u.look === look));
  if (!pa || !pb || !pf) return state;
  const [sa, sb, sf] = [pa, pb, pf].map((u) => sitter(state, u, data));
  if (!sa || !sb || !sf) return state;
  const rng = new Rng(state.rng);
  const pose = rng.pick(data.photos.poses).id;
  const photo: FamilyPhoto = { parents: [sa, sb], foal: sf, pose };
  return { ...state, rng: rng.state, photos: [...state.photos, photo] };
}

/** The three in a photo, in order: the first parent, the second, their foal. */
export function sittersOf(photo: FamilyPhoto): [Sitter, Sitter, Sitter] {
  return [photo.parents[0], photo.parents[1], photo.foal];
}

/** A sitter's name as shown under the photo: the one she gave it, or its name in the herd. */
export function sitterName(sitter: Sitter, data: GameData): string {
  return nameChoice(sitter.name, data)?.name ?? data.herd[sitter.look]?.name ?? '';
}

/** The line that says a sitter's name (its name card line, or its herd name's), or null. */
export function sitterLine(sitter: Sitter, data: GameData): string | null {
  return nameChoice(sitter.name, data)?.line ?? data.photos.names[sitter.look] ?? null;
}

/** A tap on a photo on her wall, looking round her room (not at her mirror): it opens big. */
export function openPhoto(state: GameState, index: number): GameState {
  const home = state.home;
  if (home?.way !== 'inside' || home.mirror || !state.photos[index]) return state;
  return { ...state, home: { ...home, photo: index } };
}

/** A tap on the photo opened big: it goes back on the wall. */
export function closePhoto(state: GameState): GameState {
  const home = state.home;
  return home && home.photo !== null ? { ...state, home: { ...home, photo: null } } : state;
}

/**
 * What's wrong with a saved photo (a pose, colour, horn, mark, apple or name that isn't in the
 * data), or null.
 */
export function photoProblem(photo: FamilyPhoto, data: GameData): string | null {
  if (!data.photos.poses.some((p) => p.id === photo.pose)) return `no photo pose ${photo.pose}`;
  for (const { look, looks, name } of sittersOf(photo)) {
    const colours = [looks.coat, looks.coatLight, looks.muzzle, looks.hooves, ...looks.mane];
    for (const c of [...colours, looks.sparkle, looks.mark.colour]) {
      if (typeof c === 'string' && !(c in data.palette)) return `${look}'s photo: no colour ${c}`;
    }
    if (!(looks.horn in data.wardrobe.horns)) return `${look}'s photo: no horn ${looks.horn}`;
    if (!data.marks.includes(looks.mark.shape)) return `${look}'s photo: no mark`;
    if (!(looks.favourite in data.apples)) return `${look}'s photo: no apple`;
    if (name !== null && !nameChoice(name, data)) return `${look}'s photo: no name ${name}`;
  }
  return null;
}
