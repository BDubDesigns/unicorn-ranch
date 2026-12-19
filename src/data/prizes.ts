import type { GameData, Prize } from './schema';

/**
 * Every clothes prize a random sticker book row could ever give (`stickers.prizesAfter`), in the
 * wardrobe's order: of the kinds it lists, each everyday one (a hair style, or a shirt or umbrella
 * in the first set: the holidays' drawers are the rest) that's none of: a starter, a holiday's
 * present, or one a fixed row gives (`stickers.prizes`). So a design added to wardrobe.ts or
 * umbrellas.ts joins the list with nothing else to change. Core's `prizePool` takes out what she
 * has already; the data's checks use this list to know which prize lines can ever play.
 */
export function everydayPrizes(data: GameData): Prize[] {
  const { wardrobe, holidays, stickers } = data;
  const fixed = new Set(stickers.prizes.map(({ prize }) => prizeKey(prize)));
  const given = (kind: 'shirts' | 'umbrellas'): Set<string> =>
    new Set(holidays.flatMap((h) => h[kind]));
  const everyday = (kind: 'shirts' | 'umbrellas'): string | undefined => wardrobe.sets[kind][0]?.id;
  const all: Prize[] = [];
  for (const kind of stickers.prizesAfter.random) {
    if (kind === 'hair') {
      for (const hair of Object.keys(wardrobe.hair)) {
        if (!wardrobe.starters.hair.includes(hair)) all.push({ kind, hair });
      }
    } else if (kind === 'shirt') {
      const holiday = given('shirts');
      for (const [shirt, look] of Object.entries(wardrobe.shirts)) {
        const free =
          look.set === everyday('shirts') &&
          !wardrobe.starters.shirts.includes(shirt) &&
          !holiday.has(shirt);
        if (free) all.push({ kind, shirt });
      }
    } else {
      const holiday = given('umbrellas');
      for (const [umbrella, look] of Object.entries(wardrobe.umbrellas)) {
        const free =
          look.set === everyday('umbrellas') &&
          !wardrobe.starters.umbrellas.includes(umbrella) &&
          !holiday.has(umbrella);
        if (free) all.push({ kind, umbrella });
      }
    }
  }
  return all.filter((prize) => !fixed.has(prizeKey(prize)));
}

/** A prize as 'kind:name' ('seed:green', 'crop:carrot', 'hair:loose'): what its line names. */
export function prizeKey(prize: Prize): string {
  switch (prize.kind) {
    case 'seed':
      return `seed:${prize.apple}`;
    case 'crop':
      return `crop:${prize.crop}`;
    case 'hair':
      return `hair:${prize.hair}`;
    case 'shirt':
      return `shirt:${prize.shirt}`;
    case 'umbrella':
      return `umbrella:${prize.umbrella}`;
  }
}
