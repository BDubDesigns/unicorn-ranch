import { describe, expect, it } from 'vitest';
import {
  GameDataError,
  loadGameData,
  parseGameData,
  rawGameData,
  type HairStyle,
} from '../src/data';
import { hairLayout } from '../src/view/hairLayout';

// Hair styles' colours (`ribbon`, `tint`) and the pair of braids (a braid off her middle).

const data = loadGameData();
const { hair } = data.wardrobe;
const styleOf = (name: string): HairStyle => {
  const style = hair[name];
  if (!style) throw new Error(`No ${name} hairstyle`);
  return style;
};

describe('a tinted hair style', () => {
  it('colours its puffs in turn along each strand: the rainbow tail, a colour a puff, its tie apart', () => {
    const [tail] = hairLayout(styleOf('rainbow-tail'));
    const puffs = tail?.puffs ?? [];
    expect(puffs.filter((p) => p.tie)).toHaveLength(1);
    expect(puffs.find((p) => p.tie)?.tint).toBeNull();
    expect(puffs.filter((p) => !p.tie).map((p) => p.tint)).toEqual([
      'rainbowRed',
      'rainbowOrange',
      'rainbowYellow',
      'rainbowGreen',
      'rainbowBlue',
      'rainbowPurple',
    ]);
  });

  it('colours a whole strand at a time with by: strand, her own hair where the key says hair', () => {
    const columns = hairLayout(styleOf('streaks'));
    expect(columns).toHaveLength(6);
    const tints = columns.map((c) => new Set(c.puffs.map((p) => p.tint)));
    for (const set of tints) expect(set.size).toBe(1);
    expect(tints.map((set) => [...set][0])).toEqual([
      'hair',
      'rainbowRed',
      'hair',
      'rainbowPurple',
      'hair',
      'rainbowBlue',
    ]);
  });

  it('leaves a style with no tint in her own hair colour', () => {
    for (const strand of hairLayout(styleOf('loose'))) {
      expect(strand.puffs.every((p) => p.tint === null)).toBe(true);
    }
  });

  it('wants its ribbon and tint colours in the palette', () => {
    const odd = (style: object): unknown => ({
      ...rawGameData,
      wardrobe: {
        ...rawGameData.wardrobe,
        hair: {
          ...rawGameData.wardrobe.hair,
          odd: { ...rawGameData.wardrobe.hair.loose, ...style },
        },
      },
    });
    expect(() => parseGameData(odd({ ribbon: 'plaid' }))).toThrow(
      /No palette colour called "plaid"/,
    );
    expect(() => parseGameData(odd({ tint: { keys: ['plaid'], by: 'puff' } }))).toThrow(
      GameDataError,
    );
  });
});

describe('twin braids', () => {
  it('are two mirrored braids, one each side, where a braid on her middle is one', () => {
    const [left, right] = hairLayout(styleOf('twin-braids'));
    expect(hairLayout(styleOf('twin-braids'))).toHaveLength(2);
    expect(hairLayout(styleOf('braid'))).toHaveLength(1);
    if (!left || !right) throw new Error('Two braids');
    expect(left.from[0]).toBeCloseTo(-right.from[0]);
    expect(left.from[1]).toBeCloseTo(right.from[1]);
    expect(left.puffs).toHaveLength(right.puffs.length);
    left.puffs.forEach((p, i) => {
      expect(p.x).toBeCloseTo(-(right.puffs[i]?.x ?? NaN));
      expect(p.tilt).toBeCloseTo(-(right.puffs[i]?.tilt ?? NaN));
    });
  });
});
