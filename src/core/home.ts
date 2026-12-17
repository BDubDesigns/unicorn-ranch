import type { GameData } from '../data';
import { outS, passagePlace, stepPassage, type Passage } from './door';
import type { Closet } from './stickers';
import type { GameState } from './state';

/**
 * Lara's house (queue item 21; Brandon, Dec 9: "Definitely."): she walks to her front door and
 * goes in, as she does the barn's and the schoolhouse's (door.ts), into her room with her wardrobe
 * and a big mirror. At the mirror she puts on any hair style and shirt in her closet (her first
 * ones, and what the sticker book's rows have given her): it's on her straight away, and she wears
 * it out on the ranch (the save keeps it, and the unicorn's bubble shows her new look). A big door
 * button takes her back out. Not saved: a game always starts on the ranch.
 */
export interface HomeState extends Passage {
  /** Whether she's up at the mirror (its buttons out), or looking round her room. */
  mirror: boolean;
  /** The family photo on her wall she's opened big (its place in `photos`), or null. */
  photo: number | null;
  // And going in (her door opening, then her step in), inside, or going out (her step out, the
  // door shutting): its `way`, and how long (s) since she began going that way (0 inside).
}

/**
 * Something to put on at her mirror: a hair style, a shirt or an umbrella design from her closet
 * (names in the wardrobe; the umbrella is the one she'll open in the rain).
 */
export type OutfitChoice =
  | { kind: 'hair'; hair: string }
  | { kind: 'shirt'; shirt: string }
  | { kind: 'umbrella'; umbrella: string };

/**
 * What the mirror offers her: every hair style, shirt and umbrella design in her closet that's in
 * the wardrobe, in the order she got them (her first ones first), each once. Nothing she hasn't
 * earned.
 */
export function offered(
  closet: Closet,
  data: GameData,
): { hair: string[]; shirts: string[]; umbrellas: string[] } {
  const { wardrobe } = data;
  const once = (names: readonly string[], table: Record<string, unknown>): string[] =>
    names.filter((name, i) => name in table && names.indexOf(name) === i);
  return {
    hair: once(closet.hair, wardrobe.hair),
    shirts: once(closet.shirts, wardrobe.shirts),
    umbrellas: once(closet.umbrellas, wardrobe.umbrellas),
  };
}

/** She's at her front door: it swings open and she goes in. */
export function enterHome(state: GameState): GameState {
  return { ...state, home: { mirror: false, photo: null, way: 'in', s: 0 } };
}

/** Straight inside her room, the door already behind her (for tests, and a quick way in). */
export function insideHome(state: GameState): GameState {
  return { ...state, home: { mirror: false, photo: null, way: 'inside', s: 0 } };
}

/** Whether she's in her room now (not on her way in or out). */
export function isHome(state: GameState): boolean {
  return state.home?.way === 'inside';
}

/** A tap on her mirror (or on her, standing at it): she looks into it, its buttons out. */
export function lookInMirror(state: GameState): GameState {
  const home = state.home;
  return home && home.way === 'inside' && !home.mirror && home.photo === null
    ? { ...state, home: { ...home, mirror: true } }
    : state;
}

/**
 * At her mirror, she puts on a hair style or shirt from her closet, or chooses her umbrella
 * (anything she hasn't earned, or away from the mirror, does nothing).
 */
export function wearAtHome(state: GameState, choice: OutfitChoice, data: GameData): GameState {
  if (!state.home?.mirror) return state;
  const has = offered(state.closet, data);
  if (choice.kind === 'hair') {
    if (!has.hair.includes(choice.hair) || state.hero.hair === choice.hair) return state;
    return { ...state, hero: { ...state.hero, hair: choice.hair } };
  }
  if (choice.kind === 'umbrella') {
    if (!has.umbrellas.includes(choice.umbrella) || state.hero.umbrella === choice.umbrella) {
      return state;
    }
    return { ...state, hero: { ...state.hero, umbrella: choice.umbrella } };
  }
  if (!has.shirts.includes(choice.shirt) || state.hero.shirt === choice.shirt) return state;
  return { ...state, hero: { ...state.hero, shirt: choice.shirt } };
}

/**
 * The door button: from a photo opened big or the mirror, back to looking round her room; from
 * the room, out of her house (she steps out, and the door shuts behind her).
 */
export function stepOutOfHome(state: GameState): GameState {
  const home = state.home;
  if (!home || home.way !== 'inside') return state;
  if (home.photo !== null) return { ...state, home: { ...home, photo: null } };
  if (home.mirror) return { ...state, home: { ...home, mirror: false } };
  return { ...state, home: { ...home, way: 'out', s: 0 } };
}

/** Out of her house altogether (she's off to do something else). */
export function stopHome(state: GameState): GameState {
  return state.home ? { ...state, home: null } : state;
}

/**
 * Moves going in or out of her house on by `dt`: the door swings and she steps in or out of the
 * doorway, facing the way she's going. In, once she's in the doorway she's in her room; out, once
 * the door's shut she's out of the house.
 */
export function stepHome(state: GameState, dt: number, data: GameData): GameState {
  const home = state.home;
  if (!home || home.way === 'inside') return state;
  const { door } = data.home;
  const passage = stepPassage(home, dt, door);
  const place = passagePlace(passage ?? { way: 'out', s: outS(door) }, 'house', door, data);
  const hero = { ...state.hero, ...place, goal: null };
  return { ...state, hero, home: passage ? { ...home, ...passage } : null };
}

/**
 * Her closet with these put in it (each a name in the wardrobe's hair or shirts, or written
 * "hair:loose" or "shirt:sunny" when a name is both), as the sticker book's rows would: for tests
 * and try-on links. Names the wardrobe hasn't got are left out (and listed in `unknown`). "all" is
 * every hair style and shirt there is (to try the lot at her mirror).
 */
export function grantCloset(
  closet: Closet,
  names: readonly string[],
  data: GameData,
): { closet: Closet; unknown: string[] } {
  const { hair: styles, shirts } = data.wardrobe;
  const unknown: string[] = [];
  let hair = [...closet.hair];
  let worn = [...closet.shirts];
  for (const entry of names) {
    if (entry === 'all') {
      hair = [...hair, ...Object.keys(styles).filter((h) => !hair.includes(h))];
      worn = [...worn, ...Object.keys(shirts).filter((shirt) => !worn.includes(shirt))];
      continue;
    }
    const [kind, name] = entry.includes(':') ? entry.split(':', 2) : [null, entry];
    if (!name) continue;
    const isHair = (kind === null || kind === 'hair') && name in styles;
    const isShirt = !isHair && (kind === null || kind === 'shirt') && name in shirts;
    if (isHair && !hair.includes(name)) hair = [...hair, name];
    else if (isShirt && !worn.includes(name)) worn = [...worn, name];
    else if (!isHair && !isShirt) unknown.push(entry);
  }
  return { closet: { hair, shirts: worn, umbrellas: closet.umbrellas }, unknown };
}
