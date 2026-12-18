import { describe, expect, it } from 'vitest';
import { drawersOf, freshDrawers, openDrawer, type SetInfo } from '../src/core/sets';
import { loadGameData, parseGameData, rawGameData } from '../src/data';

const data = loadGameData();

const sets: SetInfo[] = [
  { id: 'a', picture: 'heart', colour: 'patchRose' },
  { id: 'b', picture: 'star', colour: 'patchGold' },
  { id: 'c', picture: 'sun', colour: 'patchGold' },
];
const setOf = (item: string): string => item.split('-')[0] ?? '';

describe('drawers', () => {
  it('shows only the sets she owns something in, in the table’s order, holding her things in the order she got them', () => {
    const drawers = drawersOf(sets, ['c-1', 'a-2', 'a-1'], setOf);
    expect(drawers.map((d) => d.set.id)).toEqual(['a', 'c']);
    expect(drawers[0]?.items).toEqual(['a-2', 'a-1']);
  });

  it('opens the one she tapped, else the one holding what she wears, else the first', () => {
    const drawers = drawersOf(sets, ['a-1', 'b-1', 'c-1'], setOf);
    expect(openDrawer(drawers, 'c', 'a-1')?.set.id).toBe('c');
    expect(openDrawer(drawers, null, 'b-1')?.set.id).toBe('b');
    expect(openDrawer(drawers, 'zzz', 'nothing')?.set.id).toBe('a');
    expect(openDrawer([], null, 'a-1')).toBeNull();
  });

  it('twinkles a closed drawer holding something she has not seen', () => {
    const drawers = drawersOf(sets, ['a-1', 'b-1', 'b-2'], setOf);
    const seen = new Map([
      ['a', new Set(['a-1'])],
      ['b', new Set(['b-1'])],
    ]);
    expect([...freshDrawers(drawers, seen, 'a')]).toEqual(['b']);
    // Open, a drawer is being looked at, so it doesn't twinkle.
    expect([...freshDrawers(drawers, seen, 'b')]).toEqual([]);
  });
});

describe('the wardrobe’s shirt sets', () => {
  it('opens a drawer for every set with exactly its shirts when she has them all (?closet=all)', () => {
    const all = Object.keys(data.wardrobe.shirts);
    const drawers = drawersOf(
      data.wardrobe.sets.shirts,
      all,
      (name) => data.wardrobe.shirts[name]?.set ?? '',
    );
    expect(drawers.map((d) => d.set.id)).toEqual(data.wardrobe.sets.shirts.map((set) => set.id));
    for (const { set, items } of drawers) {
      expect(items.sort()).toEqual(
        all.filter((name) => data.wardrobe.shirts[name]?.set === set.id).sort(),
      );
    }
  });

  it('has every shirt in exactly one set that exists, and every set holds a shirt', () => {
    const ids = data.wardrobe.sets.shirts.map((set) => set.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const look of Object.values(data.wardrobe.shirts)) expect(ids).toContain(look.set);
    for (const id of ids) {
      expect(Object.values(data.wardrobe.shirts).some((look) => look.set === id)).toBe(true);
    }
  });

  it('keeps a holiday’s shirts in the set named for it (holidays.ts ids)', () => {
    for (const [name, look] of Object.entries(data.wardrobe.shirts)) {
      const holiday = /^([a-z0-9]+)-\d+$/.exec(name)?.[1];
      expect(look.set).toBe(holiday ?? 'everyday');
    }
  });

  it('fails loudly when a shirt names a set there is not, or a set holds nothing', () => {
    const shirts = {
      ...rawGameData.wardrobe.shirts,
      rainbow: { ...rawGameData.wardrobe.shirts.rainbow, set: 'nowhere' },
    };
    const lost = { ...rawGameData, wardrobe: { ...rawGameData.wardrobe, shirts } };
    expect(() => parseGameData(lost)).toThrow(/nowhere/);
    const sets = {
      ...rawGameData.wardrobe.sets,
      shirts: [
        ...rawGameData.wardrobe.sets.shirts,
        { id: 'empty', picture: 'heart', colour: 'patchRose' },
      ],
    };
    const empty = { ...rawGameData, wardrobe: { ...rawGameData.wardrobe, sets } };
    expect(() => parseGameData(empty)).toThrow(/empty/);
  });

  it('hands every holiday shirt over in its holiday’s box, and checks a box’s mark is a real one', () => {
    for (const holiday of data.holidays) {
      const set = Object.entries(data.wardrobe.shirts)
        .filter(([, look]) => look.set === holiday.id)
        .map(([name]) => name);
      expect([...holiday.shirts].sort(), holiday.id).toEqual(set.sort());
    }
    const holidays = rawGameData.holidays.map((h, i) =>
      i === 0 && h.mark ? { ...h, mark: { ...h.mark, shape: 'moon' } } : h,
    );
    expect(() => parseGameData({ ...rawGameData, holidays })).toThrow(/No mark called "moon"/);
  });
});
