import { describe, expect, it } from 'vitest';
import { GameDataError, loadGameData, parseGameData, rawGameData } from '../src/data';
import { isMarkShape, markDetail, markOutline, markPath } from '../src/view/markShape';

describe('game data', () => {
  it('is valid as shipped', () => {
    expect(() => loadGameData()).not.toThrow();
  });

  it('fails loudly on a bad field', () => {
    const bad = { ...rawGameData, unicorn: { ...rawGameData.unicorn, height: -1 } };
    expect(() => parseGameData(bad)).toThrow(GameDataError);
    expect(() => parseGameData(bad)).toThrow(/unicorn\.height/);
  });

  it('fails loudly on a missing area', () => {
    const bad = { hero: rawGameData.hero, scene: rawGameData.scene };
    expect(() => parseGameData(bad)).toThrow(GameDataError);
  });

  it('needs a hero with a name', () => {
    const bad = { ...rawGameData, hero: { ...rawGameData.hero, name: '  ' } };
    expect(() => parseGameData(bad)).toThrow(/hero\.name/);
  });

  it('has a drawing for every mark (the unicorns wear them, and her shirts have them sewn on)', () => {
    for (const mark of rawGameData.marks) {
      expect(isMarkShape(mark), mark).toBe(true);
      expect(markPath(mark, 10)).toMatch(/^M.*Z$/);
    }
  });

  it('draws the holiday marks inside their square, with a detail where a shirt gives an accent', () => {
    const size = 10;
    const accented = new Set<string>();
    for (const look of Object.values(rawGameData.wardrobe.shirts)) {
      if (typeof look.patch === 'object' && 'mark' in look.patch && look.patch.accent) {
        accented.add(look.patch.mark);
      }
    }
    for (const mark of rawGameData.marks) {
      const everything = [...markOutline(mark, size), ...markDetail(mark, size)].flat();
      for (const [x, y] of everything) {
        expect(Math.abs(x), mark).toBeLessThanOrEqual(size / 2 + 1e-6);
        expect(Math.abs(y), mark).toBeLessThanOrEqual(size / 2 + 1e-6);
      }
    }
    // An accent on a mark with nothing drawn over it would be a colour that never shows.
    for (const mark of accented) expect(markDetail(mark, size).length, mark).toBeGreaterThan(0);
  });

  it('checks the mark sewn on a shirt is one of the marks, in a palette colour', () => {
    const shirts = (patch: unknown): unknown => ({
      ...rawGameData,
      wardrobe: {
        ...rawGameData.wardrobe,
        shirts: { odd: { set: 'everyday', colour: 'shirt', patch } },
      },
    });
    expect(() => parseGameData(shirts({ mark: 'moon', colour: 'heart' }))).toThrow(
      /No mark called "moon"/,
    );
    expect(() => parseGameData(shirts({ mark: 'heart', colour: 'plaid' }))).toThrow(
      /No palette colour called "plaid"/,
    );
    expect(() =>
      parseGameData(shirts({ mark: 'heart', colour: 'heart', accent: 'plaid' })),
    ).toThrow(/No palette colour called "plaid"/);
    expect(() => parseGameData(shirts('stripes'))).toThrow(GameDataError);
  });

  it('starts her in clothes that are in the wardrobe', () => {
    const bad = { ...rawGameData, hero: { ...rawGameData.hero, hair: 'mohawk' } };
    expect(() => parseGameData(bad)).toThrow(/No hairstyle called "mohawk"/);
  });

  it('starts her first unicorn as one in the herd, and her tab in a frame there is', () => {
    const noOne = { ...rawGameData, unicorn: { ...rawGameData.unicorn, start: 'pegasus' } };
    expect(() => parseGameData(noOne)).toThrow(/No unicorn in the herd called "pegasus"/);
    const noFrame = { ...rawGameData, hero: { ...rawGameData.hero, frame: 'velvet' } };
    expect(() => parseGameData(noFrame)).toThrow(/No frame called "velvet"/);
  });

  it("checks every unicorn's horn, mark, favourite apple and colours", () => {
    const traits = rawGameData.herd['midnight'];
    if (!traits) throw new Error('Midnight is in the herd');
    const odd = {
      ...traits,
      horn: 'antler',
      mark: { shape: 'skull', colour: 'silver' },
      favourite: 'banana',
      mane: ['silver', 'plaid'],
    };
    const bad = { ...rawGameData, herd: { ...rawGameData.herd, midnight: odd } };
    expect(() => parseGameData(bad)).toThrow(/herd\.midnight\.horn/);
    expect(() => parseGameData(bad)).toThrow(/No mark called "skull"/);
    expect(() => parseGameData(bad)).toThrow(/No treat \(an apple or a crop\) called "banana"/);
    expect(() => parseGameData(bad)).toThrow(/herd\.midnight\.mane\[1\]/);
  });

  it('names only colours that are in the palette', () => {
    const shirts = {
      ...rawGameData.wardrobe.shirts,
      plaid: { set: 'everyday', colour: 'tartan', patch: 'none' },
    };
    const bad = { ...rawGameData, wardrobe: { ...rawGameData.wardrobe, shirts } };
    expect(() => parseGameData(bad)).toThrow(/wardrobe\.shirts\.plaid\.colour/);
  });

  it('sets down only nature models that are shipped', () => {
    const scenery = [{ model: 'tree_palm', at: [0, 0], yaw: 0, scale: 1 }];
    const bad = { ...rawGameData, ranch: { ...rawGameData.ranch, scenery } };
    expect(() => parseGameData(bad)).toThrow(/No model called "tree_palm"/);
  });

  it('colours every part of a building from the palette', () => {
    const { spots } = rawGameData.ranch;
    const stable = { ...spots.stable, colours: { ...spots.stable.colours, roof: 'tartan' } };
    const bad = { ...rawGameData, ranch: { ...rawGameData.ranch, spots: { ...spots, stable } } };
    expect(() => parseGameData(bad)).toThrow(/ranch\.spots\.stable\.colours\.roof/);
  });

  it('fits a whole forkful in the manger, and counts one in only once some of it is over it', () => {
    const tooFar = { ...rawGameData, hay: { ...rawGameData.hay, inside: 0.3 } };
    expect(() => parseGameData(tooFar)).toThrow(/would not fit in the manger/);
    const always = { ...rawGameData, hay: { ...rawGameData.hay, catch: 0 } };
    expect(() => parseGameData(always)).toThrow(/hay\.catch/);
  });

  it("puts a wild unicorn's card all in place before its bands slide out, in colours there are", () => {
    const intro = rawGameData.wild.intro;
    const slow = { ...intro, card: { ...intro.card, slideS: intro.seconds } };
    const tooSlow = { ...rawGameData, wild: { ...rawGameData.wild, intro: slow } };
    expect(() => parseGameData(tooSlow)).toThrow(/still sliding in when they slide out/);
    const plaid = { ...intro, card: { ...intro.card, ink: 'plaid' } };
    expect(() =>
      parseGameData({ ...rawGameData, wild: { ...rawGameData.wild, intro: plaid } }),
    ).toThrow(/plaid/);
  });

  it('has one puff size per mane bone', () => {
    const mane = { ...rawGameData.unicorn.mane, radius: [0.2] };
    const bad = { ...rawGameData, unicorn: { ...rawGameData.unicorn, mane } };
    expect(() => parseGameData(bad)).toThrow(/1 puff sizes for 5 bones/);
  });

  it('keeps each door swinging clear inside its doorway, and her step in ending in it', () => {
    const { school } = rawGameData;
    const wide = { ...rawGameData, school: { ...school, door: { ...school.door, stepM: 3 } } };
    expect(() => parseGameData(wide)).toThrow(/school\.door\.stepM/);
    const { spots } = rawGameData.ranch;
    const shallow = { ...spots.school, doorway: { ...spots.school.doorway, depth: 0.3 } };
    const bad = {
      ...rawGameData,
      ranch: { ...rawGameData.ranch, spots: { ...spots, school: shallow } },
    };
    expect(() => parseGameData(bad)).toThrow(/school\.door\.openRad/);
  });

  it('keeps the stable ladder clear of the stall partitions, and its mirror under the beams', () => {
    const { stable } = rawGameData;
    // Where the ladder first stood, cutting through a partition (Brandon, Dec 9).
    const ladder = { ...stable.loft.ladder, x: 0.12, foot: -0.75, top: -1.4 };
    const cut = { ...rawGameData, stable: { ...stable, loft: { ...stable.loft, ladder } } };
    expect(() => parseGameData(cut)).toThrow(/stall partition/);
    // The first mirror, tall with a half-circle arch, ran into a rafter.
    const mirror = {
      ...stable.mirror,
      at: [1.75, 1.35, -1.65] as const,
      size: [1.4, 2] as const,
      arch: Math.PI,
    };
    const tall = { ...rawGameData, stable: { ...stable, mirror } };
    expect(() => parseGameData(tall)).toThrow(/tie beams/);
  });
});
