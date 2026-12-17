import { describe, expect, it } from 'vitest';
import { chooseSeason, inWindow, seasonFor, seasonOn, snowfall } from '../src/core/seasons';
import { obstacles, pushOut } from '../src/core/walk';
import { stringBulbs } from '../src/view/fairyLights';
import { GameDataError, loadGameData, parseGameData, rawGameData } from '../src/data';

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
