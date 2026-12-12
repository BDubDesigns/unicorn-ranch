import type { Door, GameData } from '../data';
import { headingTo, spotPoint, standPoint, type Point } from './walk';

/**
 * Going in and out of a building by its door, the same for every building with one (the stable's
 * barn doors, the schoolhouse's door, Lara's front door; Brandon, Dec 9: "the door opening and fade
 * we reuse"). In:
 * at the door it swings in (`door.swingS`) with a creak, she steps `door.stepM` into the dark
 * doorway (`door.stepS`), and then she's inside (the view fades through, `door.fadeS` out and
 * back in, and cuts inside at the darkest). Out: the view fades back out to the ranch, and from
 * the fade's darkest she steps back out of the doorway, and the door swings shut behind her (a
 * softer creak, and a bump as it meets its frame); only then is she out. The rules only: the
 * view draws the door swinging and the fade.
 */

/** The buildings she can go into by their doors. */
export const buildings = ['stable', 'school', 'house', 'greenhouse'] as const;
export type Building = (typeof buildings)[number];

/** A building's door, in the data. */
export function doorOf(building: Building, data: GameData): Door {
  if (building === 'stable') return data.stable.door;
  if (building === 'house') return data.home.door;
  if (building === 'greenhouse') return data.greenhouse.door;
  return data.school.door;
}

/** Where she is in going through a door: going in, inside, or going out, and how long (s) since she began going that way (0 inside). */
export interface Passage {
  way: 'in' | 'inside' | 'out';
  s: number;
}

/** A sound a door makes: a creak as it opens, a softer one as it shuts, and a bump. */
export type DoorSound = 'open' | 'shut' | 'bump';

/** When, going out, she starts her step out: from the fade's darkest, as the ranch comes back. */
function outStepAtS(door: Door): number {
  return door.fadeS;
}

/** How long going in takes: the door swinging open, then her step into the doorway. */
export function inS(door: Door): number {
  return door.swingS + door.stepS;
}

/** How long going out takes in all: the fade's first half, her step out, then the door shutting. */
export function outS(door: Door): number {
  return outStepAtS(door) + door.stepS + door.swingS;
}

/** A share of the way through `lengthS` at `s` (0 to 1). */
function through(s: number, lengthS: number): number {
  return Math.min(1, Math.max(0, s / lengthS));
}

/** Smooth in and out (0 to 1). */
function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * How far open a door is (0 shut, 1 swung all the way in): opening as she goes in, open while
 * she's inside and stepping out, shutting behind her. Shut when she isn't going through it.
 */
export function doorOpen(passage: Passage | null, door: Door): number {
  if (!passage) return 0;
  if (passage.way === 'in') return through(passage.s, door.swingS);
  if (passage.way === 'inside') return 1;
  return 1 - through(passage.s - outStepAtS(door) - door.stepS, door.swingS);
}

/** Where she stands in a building's doorway, `door.stepM` in from its stand point. */
export function doorwayPoint(building: Building, door: Door, data: GameData): Point {
  const spot = data.ranch.spots[building];
  const [, , depth] = spot.size;
  return spotPoint(spot, 0, depth / 2 + data.walk.standGap - door.stepM);
}

/**
 * Where she is going through a door, and which way she faces: at the door's stand point while it
 * swings open, stepping into the doorway, inside it; going out, still in it till the fade's
 * darkest, then stepping back out, facing out, as it shuts behind her.
 */
export function passagePlace(
  passage: Passage,
  building: Building,
  door: Door,
  data: GameData,
): { at: Point; heading: number } {
  const outside = standPoint(building, data);
  const inside = doorwayPoint(building, door, data);
  const into =
    passage.way === 'in'
      ? ease(through(passage.s - door.swingS, door.stepS))
      : passage.way === 'inside'
        ? 1
        : 1 - ease(through(passage.s - outStepAtS(door), door.stepS));
  const at: Point = [
    outside[0] + (inside[0] - outside[0]) * into,
    outside[1] + (inside[1] - outside[1]) * into,
  ];
  const heading = passage.way === 'out' ? headingTo(inside, outside) : headingTo(outside, inside);
  return { at, heading };
}

/**
 * A passage moved on by `dt`: in, once she's stepped into the doorway, she's inside (s from 0);
 * out, once the door's shut behind her, she's out (null). Inside, it stays as it is.
 */
export function stepPassage(passage: Passage, dt: number, door: Door): Passage | null {
  if (passage.way === 'inside') return passage;
  const s = passage.s + dt;
  if (passage.way === 'in' && s >= inS(door)) return { way: 'inside', s: 0 };
  if (passage.way === 'out' && s >= outS(door)) return null;
  return { way: passage.way, s };
}

/**
 * The sounds a door makes from how far open it was to how far open it is now: a creak as it
 * starts to open, a softer one as it starts to shut, and a bump as it meets its frame.
 */
export function doorSoundsBetween(was: number, now: number): DoorSound[] {
  const sounds: DoorSound[] = [];
  if (was === 0 && now > 0) sounds.push('open');
  if (was === 1 && now < 1) sounds.push('shut');
  if (was > 0 && now === 0) sounds.push('bump');
  return sounds;
}
