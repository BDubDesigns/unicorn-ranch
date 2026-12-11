import { describe, expect, it } from 'vitest';
import { blend, chroma, hue, toOklab } from '../src/core/colour';
import { colourValue, mixFoal, sameLooks, type Looks } from '../src/core/mixing';
import { Rng } from '../src/core/rng';
import {
  bodyParts,
  loadGameData,
  parseGameData,
  rawGameData,
  type GameData,
  type Traits,
} from '../src/data';

const data = loadGameData();
const { palette } = data;
const seeds = Array.from({ length: 500 }, (_, i) => `foal-${String(i)}`);

/** The thing, which must be there. */
function need<T>(thing: T | undefined): T {
  if (thing === undefined) throw new Error('Missing from the data');
  return thing;
}

const first = need(data.herd.first);
const midnight = need(data.herd.midnight);
/** Cotton Candy's sort of colours: a pink coat and a baby blue one, otherwise unlike each other. */
const pink: Traits = {
  coat: 'shirtPink',
  coatLight: 'coatLight',
  muzzle: 'muzzle',
  hooves: 'hooves',
  mane: ['rainbowRed', 'rainbowOrange', 'rainbowYellow'],
  horn: 'classic',
  sparkle: 'sparkle',
  mark: { shape: 'heart', colour: 'heart' },
  favourite: 'red',
};
const blue: Traits = {
  name: 'Bluebell',
  coat: 'rainbowBlue',
  coatLight: 'shirtIce',
  muzzle: 'window',
  hooves: 'silver',
  mane: ['rainbowGreen', 'rainbowBlue', 'rainbowPurple'],
  horn: 'gold',
  sparkle: 'silver',
  mark: { shape: 'star', colour: 'silver' },
  favourite: 'green',
};

const couples: [string, Traits, Traits][] = [
  ['her first and Midnight', first, midnight],
  ['a pink and a blue', pink, blue],
];

const lab = (colour: string | number): ReturnType<typeof toOklab> =>
  toOklab(colourValue(colour, palette));
/** How far apart two hues are, the short way round (degrees). */
const turn = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};

describe('mixing a foal: the coat', () => {
  it('blends pink and blue to a lilac, not a grey', () => {
    const [p, b] = [colourValue('shirtPink', palette), colourValue('rainbowBlue', palette)];
    const lilac = toOklab(blend(p, b, 0.5, 'oklch'));
    // Purple, between pink (about 350°) and blue (about 240°) the short way round.
    expect(hue(lilac)).toBeGreaterThan(270);
    expect(hue(lilac)).toBeLessThan(320);
    // As colourful as its parents are between them, where a straight-line mix greys out.
    const [cp, cb] = [chroma(toOklab(p)), chroma(toOklab(b))];
    expect(chroma(lilac)).toBeGreaterThan(Math.min(cp, cb));
    expect(chroma(lilac)).toBeGreaterThan(chroma(toOklab(blend(p, b, 0.5, 'oklab'))) * 1.4);
  });

  it('lets the more colourful parent set the hue, so white and blue make a paler blue', () => {
    const [white, deep] = [colourValue('coat', palette), colourValue('midnightCoat', palette)];
    const mix = toOklab(blend(white, deep, 0.5, 'oklch'));
    expect(turn(hue(mix), hue(toOklab(deep)))).toBeLessThan(10);
    expect(mix.l).toBeGreaterThan(toOklab(deep).l);
  });

  it('sits between its parents’ colours, for every seed', () => {
    for (const [couple, x, y] of couples) {
      for (const seed of seeds) {
        const foal = mixFoal(x, y, new Rng(seed), data);
        for (const part of data.foals.mixing.blend) {
          const [a, b, f] = [lab(x[part]), lab(y[part]), lab(foal[part])];
          const at = `${couple}, ${part}, ${seed}`;
          // Rounding to 8-bit channels moves a colour a hair.
          const slack = 0.006;
          expect(f.l, at).toBeGreaterThanOrEqual(Math.min(a.l, b.l) - slack);
          expect(f.l, at).toBeLessThanOrEqual(Math.max(a.l, b.l) + slack);
          expect(chroma(f), at).toBeGreaterThanOrEqual(Math.min(chroma(a), chroma(b)) - slack);
          expect(chroma(f), at).toBeLessThanOrEqual(Math.max(chroma(a), chroma(b)) + slack);
          // A hue only means something on a colour with some colour to it.
          if (Math.min(chroma(a), chroma(b)) > 0.03) {
            const [ha, hb, hf] = [hue(a), hue(b), hue(f)];
            expect(turn(ha, hf) + turn(hf, hb), at).toBeLessThan(turn(ha, hb) + 2);
          }
        }
      }
    }
  });

  it('gives a foal colours of its own (not palette names) where they blend', () => {
    const foal = mixFoal(pink, blue, new Rng('own'), data);
    for (const part of data.foals.mixing.blend) expect(typeof foal[part], part).toBe('number');
  });
});

describe('mixing a foal: the mane', () => {
  it('has stripes from both parents, taking turns, as many as the data says', () => {
    const { min, max } = data.foals.mixing.stripes;
    const counts = new Set<number>();
    for (const [couple, x, y] of couples) {
      for (const seed of seeds) {
        const { mane } = mixFoal(x, y, new Rng(seed), data);
        const at = `${couple}, ${seed}`;
        counts.add(mane.length);
        expect(mane.length, at).toBeGreaterThanOrEqual(min);
        expect(mane.length, at).toBeLessThanOrEqual(max);
        // These parents' manes share no colour, so each stripe says whose it is.
        const whose = mane.map((stripe) => (x.mane.includes(stripe) ? 'x' : 'y'));
        expect(
          mane.every((s) => x.mane.includes(s) || y.mane.includes(s)),
          at,
        ).toBe(true);
        expect(whose, at).toContain('x');
        expect(whose, at).toContain('y');
        for (let i = 1; i < whose.length; i++) expect(whose[i], at).not.toBe(whose[i - 1]);
      }
    }
    expect([...counts].sort()).toEqual(Array.from({ length: max - min + 1 }, (_, i) => min + i));
  });

  it('keeps each parent’s stripes in their order, so a bit of a rainbow is still a rainbow', () => {
    for (const seed of seeds) {
      const { mane } = mixFoal(first, midnight, new Rng(seed), data);
      const rainbow = mane.filter((stripe) => first.mane.includes(stripe));
      for (let i = 1; i < rainbow.length; i++) {
        const step =
          first.mane.indexOf(need(rainbow[i])) - first.mane.indexOf(need(rainbow[i - 1]));
        expect((step + first.mane.length) % first.mane.length, seed).toBe(1);
      }
    }
  });
});

describe('mixing a foal: traits from one parent', () => {
  const picked = ['horn', 'sparkle', 'mark', 'favourite'] as const;
  const fromOne = [
    ...picked,
    ...bodyParts.filter((part) => !data.foals.mixing.blend.includes(part)),
  ] as const;

  it('takes its horn, mark, favourite apple and sparkle each from one parent, either one', () => {
    for (const trait of fromOne) {
      const from = { x: 0, y: 0 };
      for (const seed of seeds) {
        const foal = mixFoal(pink, blue, new Rng(seed), data);
        const value = JSON.stringify(foal[trait]);
        const which = value === JSON.stringify(pink[trait]) ? 'x' : 'y';
        expect([JSON.stringify(pink[trait]), JSON.stringify(blue[trait])], trait).toContain(value);
        from[which] += 1;
      }
      // Each parent about half the time (a fair coin over 500 seeds stays well inside this).
      expect(from.x, trait).toBeGreaterThan(seeds.length * 0.35);
      expect(from.y, trait).toBeGreaterThan(seeds.length * 0.35);
    }
  });

  it('takes the whole mark from one parent (its shape and colour together)', () => {
    for (const seed of seeds) {
      const { mark } = mixFoal(pink, blue, new Rng(seed), data);
      expect([pink.mark, blue.mark]).toContainEqual(mark);
    }
  });

  it('has no name: she names it', () => {
    expect('name' in mixFoal(pink, blue, new Rng('nameless'), data)).toBe(false);
  });
});

describe('mixing a foal: never a straight copy', () => {
  // A plain silver mane as short as a foal's can be, so a foal's mane can come out just like it.
  const plain: Traits = {
    ...pink,
    mane: Array<string>(data.foals.mixing.stripes.min).fill('silver'),
  };
  /** Two parents alike but for the traits in `differ`, so a copy is easy to roll. */
  const alike = (differ: Partial<Traits>): [Traits, Traits] => [plain, { ...plain, ...differ }];
  const pairs: [string, Traits, Traits][] = [
    ...couples,
    // Same coat and mane: only the traits from one parent tell them apart.
    ['only the horn differs', ...alike({ horn: 'gold' })],
    ['the horn and apple differ', ...alike({ horn: 'gold', favourite: 'green' })],
    // Only the manes differ.
    ['only the mane differs', ...alike({ mane: [...plain.mane.slice(1), 'silverLight'] })],
  ];

  it('is never a copy of either parent, over many seeds', () => {
    for (const [couple, x, y] of pairs) {
      for (const seed of seeds) {
        const foal = mixFoal(x, y, new Rng(seed), data);
        expect(sameLooks(foal, x, palette), `${couple}, ${seed}`).toBe(false);
        expect(sameLooks(foal, y, palette), `${couple}, ${seed}`).toBe(false);
      }
    }
  });

  it('really is tested: alike parents often make a foal one trait off a copy', () => {
    // Without the switch, these would have been copies.
    for (const [couple, x, y] of pairs.slice(couples.length)) {
      const close = seeds.filter((seed) => {
        const foal = mixFoal(x, y, new Rng(seed), data);
        return [x, y].some((parent) =>
          (['horn', 'favourite', 'mane'] as const).some((trait) =>
            sameLooks({ ...foal, [trait]: parent[trait] }, parent, palette),
          ),
        );
      });
      expect(close.length, couple).toBeGreaterThan(seeds.length / 20);
    }
  });

  it('still makes a foal from parents that look just the same (it can differ only in its mane)', () => {
    const twin: Traits = { ...pink, name: 'Twin' };
    const foal = mixFoal(pink, twin, new Rng('twins'), data);
    expect(sameLooks({ ...foal, mane: pink.mane }, pink, palette)).toBe(true);
  });

  it('compares colours by what they look like, not their names', () => {
    const renamed = { ...rawGameData, palette: { ...rawGameData.palette, pinkToo: 0xffc4dc } };
    const withTwin: GameData = parseGameData(renamed);
    expect(sameLooks(pink, { ...pink, coat: 'pinkToo' }, withTwin.palette)).toBe(true);
    expect(sameLooks(pink, { ...pink, coat: 0xffc4dc }, palette)).toBe(true);
  });
});

describe('mixing a foal: seeded', () => {
  it('makes the same foal from the same parents and seed', () => {
    for (const seed of seeds.slice(0, 50)) {
      expect(mixFoal(first, midnight, new Rng(seed), data)).toEqual(
        mixFoal(first, midnight, new Rng(seed), data),
      );
    }
  });

  it('makes different foals from different seeds', () => {
    const foals = new Set(
      seeds.map((seed) => JSON.stringify(mixFoal(first, midnight, new Rng(seed), data))),
    );
    expect(foals.size).toBeGreaterThan(seeds.length / 2);
  });

  it('lets a grown foal be a parent, its own colours and all', () => {
    const foal = mixFoal(pink, blue, new Rng('grown'), data);
    const grandchild: Looks = mixFoal(foal, midnight, new Rng('next'), data);
    expect(typeof grandchild.coat).toBe('number');
    expect(sameLooks(grandchild, foal, palette)).toBe(false);
  });
});

describe('mixing data', () => {
  const withMixing = (mixing: Record<string, unknown>): unknown => ({
    ...rawGameData,
    foals: { ...rawGameData.foals, mixing: { ...rawGameData.foals.mixing, ...mixing } },
  });

  it('fails loudly if the coat would not blend', () => {
    expect(() => parseGameData(withMixing({ blend: ['muzzle'] }))).toThrow(/foals\.mixing\.blend/);
  });

  it('fails loudly on a range that runs high to low', () => {
    expect(() => parseGameData(withMixing({ stripes: { min: 5, max: 3 } }))).toThrow(
      /foals\.mixing\.stripes/,
    );
    expect(() => parseGameData(withMixing({ share: { min: 0.7, max: 0.3 } }))).toThrow(
      /foals\.mixing\.share/,
    );
  });

  it('fails loudly on a one-stripe mane or a space it can’t blend in', () => {
    expect(() => parseGameData(withMixing({ stripes: { min: 1, max: 3 } }))).toThrow();
    expect(() => parseGameData(withMixing({ space: 'rgb' }))).toThrow(/foals\.mixing\.space/);
  });
});
