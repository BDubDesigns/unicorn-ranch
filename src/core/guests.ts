import type { GameData, Traits } from '../data';
import { newUnicorn } from './herd';
import type { GameState, UnicornState } from './state';
import type { Point } from './walk';

/**
 * Stand-in unicorns for tests and try-out links only (queue 10: today she can only have two, so
 * this gives her a third and more, to see the barn's stalls and the swap). Never in the game's own
 * data: `withGuests` adds them to a copy of it. Each is a friend with its own name and a coat of
 * its own (from the palette, so nothing new needs drawing), so screenshots tell them apart.
 */
const looks: { name: string; coat: string; light: string; mane: string[]; mark: string }[] = [
  {
    name: 'Clover',
    coat: 'shirtPink',
    light: 'stickerPink',
    mane: ['rainbowBlue', 'cloud'],
    mark: 'heart',
  },
  {
    name: 'Biscuit',
    coat: 'shirtSunny',
    light: 'stickerLemon',
    mane: ['rainbowOrange', 'cloud'],
    mark: 'star',
  },
  {
    name: 'Daisy',
    coat: 'stickerMint',
    light: 'cloud',
    mane: ['rainbowGreen', 'rainbowYellow'],
    mark: 'heart',
  },
  {
    name: 'Pebble',
    coat: 'shirtLilac',
    light: 'stickerLilac',
    mane: ['rainbowPurple', 'cloud'],
    mark: 'star',
  },
  {
    name: 'Maple',
    coat: 'stickerPeach',
    light: 'cloud',
    mane: ['rainbowRed', 'rainbowOrange'],
    mark: 'heart',
  },
  {
    name: 'Willow',
    coat: 'shirtIce',
    light: 'stickerSky',
    mane: ['rainbowBlue', 'rainbowPurple'],
    mark: 'star',
  },
  {
    name: 'Honey',
    coat: 'rainbowYellow',
    light: 'stickerLemon',
    mane: ['wood', 'cloud'],
    mark: 'heart',
  },
];

/** The most stand-ins there are. */
export const mostGuests = looks.length;

/** The herd name of the `index`th stand-in. */
export function guestLook(index: number): string {
  return `guest${String(index + 1)}`;
}

/** The game's data with `count` stand-in unicorns in its herd (at most `mostGuests`). */
export function withGuests(data: GameData, count: number): GameData {
  const herd: Record<string, Traits> = { ...data.herd };
  const names: Record<string, string> = { ...data.photos.names };
  const first = data.herd[data.unicorn.start];
  if (!first) return data;
  for (const [index, look] of looks.slice(0, Math.max(0, count)).entries()) {
    // Its name said under a family photo: the naming card's line for the same name.
    const line = data.naming.names.find((choice) => choice.name === look.name)?.line;
    if (line !== undefined) names[guestLook(index)] = line;
    herd[guestLook(index)] = {
      ...first,
      name: look.name,
      coat: look.coat,
      coatLight: look.light,
      mane: look.mane,
      mark: { shape: look.mark, colour: 'heart' },
    };
  }
  return { ...data, herd, photos: { ...data.photos, names } };
}

/** A stand-in (by its index) as a unicorn of hers, at `at` facing `heading`, its needs half met. */
export function guestUnicorn(
  index: number,
  at: Point,
  heading: number,
  data: GameData,
): UnicornState {
  const needs = { thirst: 0.3, hunger: 0.3, loneliness: 0.3, tangles: 0.1 };
  return newUnicorn(guestLook(index), at, heading, needs, data);
}

/** Her stand-ins not yet hers, in order (the next to give her first). */
export function guestsToCome(state: GameState, data: GameData): number[] {
  const hers = new Set([...state.unicorns, ...state.barn].map((u) => u.look));
  const left: number[] = [];
  for (let i = 0; i < mostGuests; i++) {
    if (guestLook(i) in data.herd && !hers.has(guestLook(i))) left.push(i);
  }
  return left;
}
