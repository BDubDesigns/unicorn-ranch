import { describe, expect, it } from 'vitest';
import {
  chooseSeason,
  inWindow,
  seasonFor,
  seasonOn,
  snowfall,
  withSeason,
} from '../src/core/seasons';
import { newGame, sendToGround, sendToSpot, step } from '../src/core/state';
import { obstacles, onGround, pushOut, spotAt, standPoint, type Point } from '../src/core/walk';
import { stringBulbs } from '../src/view/fairyLights';
import { GameDataError, loadGameData, parseGameData, rawGameData, spotNames } from '../src/data';

const data = loadGameData();
const christmas = data.seasons.list.find((s) => s.id === 'christmas');
if (!christmas) throw new Error('No Christmas in the data');

describe('a season window', () => {
  it('runs over New Year: Dec 15 to Jan 2, both days counted', () => {
    const [from, to] = [christmas.from, christmas.to];
    expect(inWindow('2026-12-14', from, to)).toBe(false);
    expect(inWindow('2026-12-15', from, to)).toBe(true);
    expect(inWindow('2026-12-25', from, to)).toBe(true);
    expect(inWindow('2026-12-31', from, to)).toBe(true);
    expect(inWindow('2027-01-01', from, to)).toBe(true);
    expect(inWindow('2027-01-02', from, to)).toBe(true);
    expect(inWindow('2027-01-03', from, to)).toBe(false);
    expect(inWindow('2027-06-15', from, to)).toBe(false);
  });

  it('is the same every year, leap or not', () => {
    for (const year of [2024, 2025, 2026, 2100]) {
      expect(inWindow(`${String(year)}-12-15`, [12, 15], [1, 2])).toBe(true);
      expect(inWindow(`${String(year)}-02-29`, [12, 15], [1, 2])).toBe(false);
    }
    // A window inside one year, with a leap day in it.
    expect(inWindow('2028-02-29', [2, 20], [3, 5])).toBe(true);
    expect(inWindow('2028-03-06', [2, 20], [3, 5])).toBe(false);
  });

  it('is a single day when it starts and ends on the same one', () => {
    expect(inWindow('2026-10-31', [10, 31], [10, 31])).toBe(true);
    expect(inWindow('2026-11-01', [10, 31], [10, 31])).toBe(false);
  });
});

describe('which season the calendar is in', () => {
  it('Christmas from Dec 15 to Jan 2, none the day before or after', () => {
    expect(seasonOn('2026-12-14', data)).toBeNull();
    expect(seasonOn('2026-12-15', data)?.id).toBe('christmas');
    expect(seasonOn('2026-12-25', data)?.id).toBe('christmas');
    expect(seasonOn('2027-01-02', data)?.id).toBe('christmas');
    expect(seasonOn('2027-01-03', data)).toBeNull();
  });

  it('the link forces it on or off, whatever the date', () => {
    const quiet = { dated: false, quiet: false };
    expect(chooseSeason({ link: 'christmas', ...quiet }, '2026-07-04', data)?.id).toBe('christmas');
    expect(chooseSeason({ link: 'off', ...quiet }, '2026-12-25', data)).toBeNull();
    // A name that isn't a season is ignored: the date decides.
    expect(chooseSeason({ link: 'nonsense', ...quiet }, '2026-12-25', data)?.id).toBe('christmas');
    expect(chooseSeason({ link: null, ...quiet }, '2026-07-04', data)).toBeNull();
  });

  it('a quiet run (a test, the perf tour, a sandbox) has none unless a day or the link asks', () => {
    const today = '2026-12-25';
    expect(chooseSeason({ link: null, dated: false, quiet: true }, today, data)).toBeNull();
    expect(chooseSeason({ link: null, dated: true, quiet: true }, today, data)?.id).toBe(
      'christmas',
    );
    expect(
      chooseSeason({ link: 'christmas', dated: false, quiet: true }, '2026-07-04', data)?.id,
    ).toBe('christmas');
    expect(chooseSeason({ link: 'off', dated: true, quiet: true }, today, data)).toBeNull();
  });

  it("reads the page's ?season and ?today", () => {
    const at = (query: string, quiet = false) => seasonFor(new URLSearchParams(query), quiet, data);
    expect(at('today=2026-12-20')?.id).toBe('christmas');
    expect(at('today=2026-12-20&season=off')).toBeNull();
    expect(at('season=christmas', true)?.id).toBe('christmas');
    expect(at('today=2026-12-20', true)?.id).toBe('christmas');
    expect(at('today=2026-07-04')).toBeNull();
  });
});

describe('the snow', () => {
  const snow = christmas.snow;
  if (!snow) throw new Error('Christmas has no snow');

  it('falls lightly most of the time, thicker in its flurry', () => {
    expect(snowfall(christmas, 10, 0)).toBeCloseTo(snow.light);
    const flurry = snow.cycleS - snow.heavyS / 2;
    expect(snowfall(christmas, flurry, 0)).toBeCloseTo(snow.heavy);
    // The same flurry again a cycle later.
    expect(snowfall(christmas, flurry + snow.cycleS * 3, 0)).toBeCloseTo(snow.heavy);
  });

  it('eases into the flurry and out of it', () => {
    const start = snow.cycleS - snow.heavyS;
    expect(snowfall(christmas, start - 1, 0)).toBeCloseTo(snow.light);
    const mid = snowfall(christmas, start + snow.easeS / 2, 0);
    expect(mid).toBeGreaterThan(snow.light);
    expect(mid).toBeLessThan(snow.heavy);
    // It never steps: neighbouring frames differ by a little.
    let last = snowfall(christmas, 0, 0);
    for (let t = 0.1; t < snow.cycleS * 2; t += 0.1) {
      const now = snowfall(christmas, t, 0);
      expect(Math.abs(now - last)).toBeLessThan(0.05);
      last = now;
    }
  });

  it('never falls during rain, and eases out as it comes in', () => {
    expect(snowfall(christmas, 10, 1)).toBe(0);
    expect(snowfall(christmas, 10, 0.5)).toBeCloseTo(snow.light * 0.5);
    expect(snowfall(christmas, 10, 2)).toBe(0);
  });

  it('is none for a season without snow', () => {
    expect(snowfall({ ...christmas, snow: null }, 10, 0)).toBe(0);
  });
});

describe('the data', () => {
  it('Christmas is Dec 15 to Jan 2 with decor, snow and a greeting', () => {
    expect(christmas.from).toEqual([12, 15]);
    expect(christmas.to).toEqual([1, 2]);
    expect(christmas.decor.length).toBeGreaterThan(0);
    expect(christmas.greeting?.line).toBeTruthy();
  });

  /** Parses the data with one change, to see it refused. */
  function refused(change: (copy: typeof rawGameData) => void): string {
    const copy = structuredClone(rawGameData);
    change(copy);
    try {
      parseGameData(copy);
    } catch (error) {
      expect(error).toBeInstanceOf(GameDataError);
      return (error as Error).message;
    }
    throw new Error('The data was accepted');
  }

  /** The first season in a copy of the data. */
  function first(d: typeof rawGameData): (typeof rawGameData)['seasons']['list'][number] {
    const season = d.seasons.list[0];
    if (!season) throw new Error('No season');
    return season;
  }

  it('refuses a day the month does not have', () => {
    expect(
      refused((d) => {
        first(d).from = [2, 30];
      }),
    ).toContain('no day 30');
  });

  it('refuses a colour that is not in the palette', () => {
    expect(
      refused((d) => {
        const tree = first(d).decor.find((p) => p.kind === 'tree');
        if (tree?.kind === 'tree') tree.colours.leaf = 'nope';
      }),
    ).toContain('nope');
  });

  it('refuses a flurry too short to ease in and out, and two seasons with one name', () => {
    expect(
      refused((d) => {
        const snow = first(d).snow;
        if (snow) snow.easeS = snow.heavyS;
      }),
    ).toContain('half a flurry');
    expect(
      refused((d) => {
        d.seasons.list.push(structuredClone(first(d)));
      }),
    ).toContain('Two seasons');
  });
});

/** The distance from a point to a segment. */
function toSegment(p: readonly number[], a: readonly number[], b: readonly number[]): number {
  const [px, pz] = [p[0] ?? 0, p[1] ?? 0];
  const [ax, az, bx, bz] = [a[0] ?? 0, a[1] ?? 0, b[0] ?? 0, b[1] ?? 0];
  const length2 = (bx - ax) ** 2 + (bz - az) ** 2;
  const t =
    length2 === 0
      ? 0
      : Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (pz - az) * (bz - az)) / length2));
  return Math.hypot(px - (ax + t * (bx - ax)), pz - (az + t * (bz - az)));
}

describe('the decor stands clear', () => {
  const { paths, nature } = data.ranch;
  const footprints = christmas.decor.flatMap((piece) => {
    switch (piece.kind) {
      case 'tree':
        return [{ what: 'tree', at: piece.at, radius: piece.radius }];
      case 'snowman':
        return [{ what: 'snowman', at: piece.at, radius: piece.height * 0.3 }];
      case 'presents':
        return piece.boxes.map((box) => ({
          what: 'present',
          at: [piece.at[0] + box.at[0], piece.at[1] + box.at[1]] as const,
          radius: Math.hypot(box.size[0], box.size[2]) / 2,
        }));
      default:
        return [];
    }
  });

  it('has things on the ground to check', () => {
    expect(footprints.length).toBeGreaterThanOrEqual(3);
  });

  it('is clear of every path, by a unicorn and a little more', () => {
    for (const { what, at, radius } of footprints) {
      for (const route of paths.routes) {
        expect(
          toSegment(at, route.from, route.to) - radius,
          `${what} at ${at.join()}`,
        ).toBeGreaterThan(paths.radius + 0.4);
      }
    }
  });

  it('is clear of the spots she and the unicorns wander to and stand at', () => {
    for (const { what, at, radius } of footprints) {
      for (const spot of data.walk.wander) {
        expect(
          Math.hypot(at[0] - spot[0], at[1] - spot[1]) - radius,
          `${what} at ${at.join()}`,
        ).toBeGreaterThan(0.6);
      }
      for (const start of [data.ranch.hero.position, data.ranch.unicorn.position]) {
        expect(Math.hypot(at[0] - start[0], at[1] - start[2]) - radius).toBeGreaterThan(0.6);
      }
    }
  });

  it('is clear of every building, tree and fence', () => {
    for (const { what, at, radius } of footprints) {
      for (const o of obstacles(data)) {
        expect(
          pushOut(o, [at[0], at[1]], radius),
          `${what} at ${at.join()} by ${o.spot ?? 'scenery'}`,
        ).toBeNull();
      }
    }
    expect(Object.keys(nature.solid).length).toBeGreaterThan(0);
  });

  it('is on the ranch: its ground is inside its circle', () => {
    for (const { at, radius } of footprints) {
      const { at: middle, radius: round } = data.walk.areas.ranch;
      expect(Math.hypot(at[0] - middle[0], at[1] - middle[1]) + radius).toBeLessThan(round);
    }
  });

  it('keeps every drift off the paths too', () => {
    for (const piece of christmas.decor) {
      if (piece.kind !== 'drift') continue;
      const radius = Math.max(...piece.radius);
      for (const route of paths.routes) {
        expect(toSegment(piece.at, route.from, route.to) - radius).toBeGreaterThan(paths.radius);
      }
    }
  });
});

describe('a string of fairy lights', () => {
  const along = [
    [0, 1, 0],
    [4, 1, 0],
  ] as const;

  it('has a bulb at the start and the end, about every bulbM between', () => {
    const bulbs = stringBulbs(along, 0.25, 1, 0);
    expect(bulbs[0]).toEqual([0, 1, 0]);
    expect(bulbs[bulbs.length - 1]).toEqual([4, 1, 0]);
    expect(bulbs).toHaveLength(17);
    for (let i = 1; i < bulbs.length; i++) {
      expect((bulbs[i]?.[0] ?? 0) - (bulbs[i - 1]?.[0] ?? 0)).toBeCloseTo(0.25, 5);
    }
  });

  it('hangs each scallop sag below the line: most in its middle, none at its ends', () => {
    const bulbs = stringBulbs(along, 0.25, 2, 0.2);
    // Two scallops of 2 m: ends at x = 0, 2 and 4 stay on the line; the middles (x = 1, 3) hang 0.2.
    const at = (x: number) => bulbs.find((b) => Math.abs(b[0] - x) < 1e-9)?.[1];
    expect(at(0)).toBeCloseTo(1);
    expect(at(2)).toBeCloseTo(1);
    expect(at(4)).toBeCloseTo(1);
    expect(at(1)).toBeCloseTo(0.8);
    expect(at(3)).toBeCloseTo(0.8);
  });

  it('follows a bent path (a gable): the peak is a bulb too', () => {
    const bulbs = stringBulbs(
      [
        [-2, 2, 0],
        [0, 3.5, 0],
        [2, 2, 0],
      ],
      0.3,
      0.6,
      0.05,
    );
    expect(bulbs.some((b) => b[0] === 0 && b[1] === 3.5)).toBe(true);
    expect(Math.max(...bulbs.map((b) => b[1]))).toBeCloseTo(3.5);
  });

  it('is the data: every string in the data has bulbs, and the season has plenty', () => {
    let total = 0;
    for (const piece of christmas.decor) {
      if (piece.kind !== 'lights') continue;
      const bulbs = stringBulbs(piece.path, piece.bulbM, piece.scallopM, piece.sag);
      expect(bulbs.length).toBeGreaterThanOrEqual(piece.path.length);
      total += bulbs.length;
    }
    expect(total).toBeGreaterThan(100);
  });
});

describe('the tree, the snowman and the presents are solid', () => {
  const dressed = withSeason(data, christmas);
  const tree = christmas.decor.find((p) => p.kind === 'tree');
  const snowman = christmas.decor.find((p) => p.kind === 'snowman');
  const heap = christmas.decor.find((p) => p.kind === 'presents');
  if (!tree || !snowman || !heap) throw new Error('No tree, snowman or presents in the data');
  const radius = data.walk.hero.radius;

  it('is nothing solid with no season: the data as it was', () => {
    expect(withSeason(data, null)).toBe(data);
    expect(obstacles(data).length).toBe(obstacles(dressed).length - 3);
  });

  it('stops Lara and the unicorns at each: they push out of its footprint', () => {
    for (const piece of [tree, snowman, heap]) {
      const hit = obstacles(dressed).some((o) => pushOut(o, piece.at, 0) !== null);
      const plain = obstacles(data).some((o) => pushOut(o, piece.at, 0) !== null);
      expect(hit, piece.kind).toBe(true);
      expect(plain, `${piece.kind} with no season`).toBe(false);
    }
  });

  it('keeps the hem of the tree to brush past, its footprint inside its lowest tier', () => {
    expect(Math.max(...tree.solid)).toBeLessThanOrEqual(tree.radius);
    expect(spotAt(tree.at, dressed)).toBeNull();
  });

  it('never lets her walk into any of it, even sent to its middle', () => {
    let s = sendToGround(newGame(dressed), [tree.at[0], tree.at[1] + 0.2], dressed);
    for (let t = 0; t < 20 && s.hero.goal; t += 1 / 30) {
      s = step(s, 1 / 30, dressed);
      for (const o of obstacles(dressed)) {
        expect(pushOut(o, s.hero.at, radius - 0.05), 'inside something solid').toBeNull();
      }
    }
  });

  it('still gets her to every spot from the yard', () => {
    for (const spot of spotNames) {
      let s = sendToSpot(newGame(dressed), spot, dressed);
      for (let i = 0; i < 20 * 30 && s.hero.goal && !s.stable; i++) s = step(s, 1 / 30, dressed);
      const at = standPoint(spot, dressed);
      expect(Math.hypot(s.hero.at[0] - at[0], s.hero.at[1] - at[1]), spot).toBeLessThan(0.2);
    }
  });

  const cell = 0.25;
  const key = (x: number, z: number): string => `${x},${z}`;
  /** Whether a walker this wide can't stand in a grid cell: off the ground, or in something solid. */
  function blocked(world: typeof data, width: number, x: number, z: number): boolean {
    const p: Point = [x * cell, z * cell];
    return (
      !onGround(p, world, width) || obstacles(world).some((o) => pushOut(o, p, width) !== null)
    );
  }
  /**
   * The cells a walker this wide can get to from `from`, on a grid, so what a new obstacle cuts
   * off (not just what it stands on) shows up as unreached.
   */
  function reachable(world: typeof data, width: number, from: Point): Set<string> {
    const seen = new Set<string>();
    const queue: [number, number][] = [[Math.round(from[0] / cell), Math.round(from[1] / cell)]];
    while (queue.length > 0) {
      const next = queue.pop();
      if (!next) break;
      const [x, z] = next;
      const k = key(x, z);
      if (seen.has(k) || blocked(world, width, x, z)) continue;
      seen.add(k);
      queue.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
    }
    return seen;
  }

  it('leaves every wander spot and every spot to stand at as reachable as before, for a unicorn', () => {
    const width = data.walk.unicorn.radius;
    const start: Point = [data.ranch.unicorn.position[0], data.ranch.unicorn.position[2]];
    const before = reachable(data, width, start);
    const after = reachable(dressed, width, start);
    const goals: Point[] = [...data.walk.wander, ...spotNames.map((s) => standPoint(s, data))];
    for (const [x, z] of goals) {
      const k = key(Math.round(x / cell), Math.round(z / cell));
      // (Whatever she could reach before, she still can.)
      if (before.has(k)) expect(after.has(k), `${x},${z}`).toBe(true);
    }
    // And nothing's cut off behind the tree: every cell open before is open still, bar the ones the
    // tree, snowman and presents stand on.
    const lost = [...before].filter((k) => {
      const [x, z] = k.split(',').map(Number);
      return !after.has(k) && !blocked(dressed, width, x ?? 0, z ?? 0);
    });
    expect(lost).toEqual([]);
  });
});
