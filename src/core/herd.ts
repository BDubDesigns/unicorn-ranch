import type { GameData } from '../data';
import { unbrushed } from './brush';
import type { UnicornState } from './state';
import type { Point } from './walk';

/**
 * A unicorn new to the ranch, standing here facing this way: who it is (a name in the herd) with
 * its traits' horn, rested, and as thirsty, hungry, lonely and tangled as `needs` says.
 */
export function newUnicorn(
  look: string,
  at: Point,
  heading: number,
  needs: { thirst: number; hunger: number; loneliness: number; tangles: number },
  data: GameData,
): UnicornState {
  return {
    look,
    name: null,
    horn: data.herd[look]?.horn ?? '',
    at,
    heading,
    goal: null,
    stuckS: 0,
    slide: 0,
    restS: data.walk.unicorn.rest[0],
    hearts: 0,
    level: 1,
    sparkles: false,
    shimmer: false,
    strokeS: 0,
    given: 0,
    fullUntilS: 0,
    pace: 1,
    thirst: needs.thirst,
    drinking: false,
    drunk: 0,
    hunger: needs.hunger,
    eating: false,
    eaten: 0,
    loneliness: needs.loneliness,
    treatUntilS: 0,
    tangles: needs.tangles,
    brushed: unbrushed(data),
    combed: 0,
  };
}
