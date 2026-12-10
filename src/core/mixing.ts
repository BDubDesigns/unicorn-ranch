import { bodyParts, type BodyPart, type GameData, type Palette, type Traits } from '../data';
import { blend } from './colour';
import type { Rng } from './rng';

/**
 * A foal's looks, from its two parents (queue 25; Brandon, Dec 9: "Yes to both" to the Dec 6
 * mixing on Unicorns & Foals), so it looks like both and never a straight copy of one:
 * - its coat blends (pink + blue = lilac), with its shades (`foals.mixing.blend`);
 * - its mane takes stripes from both parents, in turn;
 * - its horn, mark, favourite apple, sparkle and any body colour that doesn't blend each come from
 *   one parent at random;
 * - if that makes it a straight copy of a parent, a trait is switched to the other parent's (or
 *   its mane mixed again, if switching would just copy the other parent).
 * There's no magic surprise (cut Dec 9). Plain rules, seeded: the same parents and seed always
 * make the same foal. The wedding (queue 24) calls `mixFoal`; nothing else does.
 */

/** A colour: a palette name, or a blended colour of a foal's own (0xRRGGBB, sRGB). */
export type Colour = string | number;

/**
 * How a unicorn looks: its traits without its name. A foal's blended body colours are its own
 * colours rather than palette names; its mane, sparkle and mark are its parents' palette names.
 * Any unicorn's traits are looks, so a grown foal can be a parent too.
 */
export type Looks = Omit<Traits, 'name' | BodyPart> & Record<BodyPart, Colour>;

/** The traits a foal takes whole from one parent or the other. */
type Picked = BodyPart | 'horn' | 'sparkle' | 'mark' | 'favourite';
const wholeTraits = ['horn', 'sparkle', 'mark', 'favourite'] as const satisfies readonly Picked[];

/** A colour's value (0xRRGGBB), from the palette if it's a palette name. */
export function colourValue(colour: Colour, palette: Palette): number {
  if (typeof colour === 'number') return colour;
  const value = palette[colour];
  if (value === undefined) throw new Error(`No palette colour called "${colour}"`);
  return value;
}

/** What one trait looks like, so two can be compared: colours by value, not name. */
function seen(looks: Looks, trait: Picked | 'mane', palette: Palette): string {
  const value = (colour: Colour): number => colourValue(colour, palette);
  switch (trait) {
    case 'mane':
      return looks.mane.map(value).join(',');
    case 'mark':
      return `${looks.mark.shape}:${String(value(looks.mark.colour))}`;
    case 'sparkle':
      return String(value(looks.sparkle));
    case 'horn':
    case 'favourite':
      return looks[trait];
    default:
      return String(value(looks[trait]));
  }
}

/** Whether two unicorns look just the same (every trait but their names). */
export function sameLooks(x: Looks, y: Looks, palette: Palette): boolean {
  return ([...bodyParts, ...wholeTraits, 'mane'] as const).every(
    (trait) => seen(x, trait, palette) === seen(y, trait, palette),
  );
}

/** `length` stripes in a row from a mane, starting at a random one and going round past its end. */
function stripesFrom(mane: readonly string[], length: number, rng: Rng): string[] {
  const start = rng.int(0, mane.length - 1);
  return Array.from({ length }, (_, i) => mane[(start + i) % mane.length] as string);
}

/**
 * A mane with stripes from both parents: `foals.mixing.stripes` of them from the forehead back,
 * taking turns, a random parent first. Each parent's run of stripes keeps their order in its mane,
 * so a piece of a rainbow still reads as a rainbow.
 */
function mixMane(x: Looks, y: Looks, rng: Rng, data: GameData): string[] {
  const { min, max } = data.foals.mixing.stripes;
  const count = rng.int(min, max);
  const [first, second] = rng.chance(0.5) ? [x, y] : [y, x];
  const fromFirst = stripesFrom(first.mane, Math.ceil(count / 2), rng);
  const fromSecond = stripesFrom(second.mane, Math.floor(count / 2), rng);
  return Array.from(
    { length: count },
    (_, i) => (i % 2 === 0 ? fromFirst[i / 2] : fromSecond[(i - 1) / 2]) as string,
  );
}

/** The foal with one trait taken from a parent. */
function take(foal: Looks, trait: Picked, from: Looks): Looks {
  return { ...foal, [trait]: from[trait] };
}

/**
 * A foal's looks from its parents' (see the top of this file). The random draws come in a fixed
 * order (the blend's lean, the picked traits, the mane, then any switches), so a seed replays.
 * Parents that look just the same can only differ from their foal in its mane: if it comes out
 * like theirs after `rerolls` tries, it stays a copy.
 */
export function mixFoal(x: Looks, y: Looks, rng: Rng, data: GameData): Looks {
  const { palette } = data;
  const mixing = data.foals.mixing;
  // How much of the first parent goes into its colours: leaning toward a random one of the two.
  const lean = rng.range(mixing.share.min, mixing.share.max);
  const share = rng.chance(0.5) ? lean : 1 - lean;
  const body = (part: BodyPart): Colour =>
    mixing.blend.includes(part)
      ? blend(colourValue(x[part], palette), colourValue(y[part], palette), share, mixing.space)
      : rng.pick([x, y])[part];
  const parent = (): Looks => rng.pick([x, y]);

  // Built a trait at a time, in this order (an object's fields are worked out top to bottom).
  let foal: Looks = {
    coat: body('coat'),
    coatLight: body('coatLight'),
    muzzle: body('muzzle'),
    hooves: body('hooves'),
    horn: parent().horn,
    sparkle: parent().sparkle,
    mark: parent().mark,
    favourite: parent().favourite,
    mane: mixMane(x, y, rng, data),
  };

  // Never a straight copy: switch a trait the parents differ in to the other parent's. If they
  // differ in none, or in just that one (so the switch would make a copy of the other parent),
  // mix the mane again instead.
  const picked: Picked[] = [
    ...bodyParts.filter((part) => !mixing.blend.includes(part)),
    ...wholeTraits,
  ];
  for (let i = 0; i < mixing.rerolls; i++) {
    const copied = [x, y].find((parent) => sameLooks(foal, parent, palette));
    if (copied === undefined) break;
    const other = copied === x ? y : x;
    const differ = picked.filter((trait) => seen(x, trait, palette) !== seen(y, trait, palette));
    const switched = differ.length > 0 ? take(foal, rng.pick(differ), other) : null;
    foal =
      switched && !sameLooks(switched, other, palette)
        ? switched
        : { ...foal, mane: mixMane(x, y, rng, data) };
  }
  return foal;
}
