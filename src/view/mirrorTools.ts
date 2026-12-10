import { looksOf } from '../core/wedding';
import { earned } from '../core/levels';
import { atMirror, type MirrorChoice } from '../core/stable';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { cssColour } from './frameArt';
import type { Pick, Picks } from './picker';

/**
 * What the stable's mirror offers (for the one picker every mirror shares: see `MirrorPicker`): a
 * big round button for each horn the unicorn there has earned (its own first), and its sparkles
 * and its shimmer once it's earned them. Each is a picture, no words: a horn in its colours, a
 * sparkle in the unicorn's own sparkle colour, a row of its mane's puffs. A tap puts it on (or, for
 * the sparkles and the shimmer, switches them on or off). Null while she isn't at the mirror. Test
 * hooks: each button's data-wear ("horn:gold", "sparkles", "shimmer").
 */
export function unicornPicks(
  state: GameState,
  data: GameData,
  choose: (choice: MirrorChoice) => void,
): Picks | null {
  const unicorn = state.stable?.mirror ? atMirror(state) : undefined;
  if (!unicorn) return null;
  const has = earned(unicorn, data, looksOf(state, unicorn.look, data));
  const key = [
    'stable',
    unicorn.look,
    has.horns.join(','),
    has.sparkles,
    has.shimmer,
    unicorn.horn,
    unicorn.sparkles,
    unicorn.shimmer,
  ].join(' ');
  const picks = (): Pick[] => {
    const traits = looksOf(state, unicorn.look, data);
    // Outlined in the tabs' frame's ink, with its shine (the same family of pictures).
    const frame = data.frames[state.frame];
    const ink = cssColour(data.palette, frame?.ink ?? 'trayCount');
    const shine = cssColour(data.palette, frame?.shine ?? 'cloud');
    const list: Pick[] = has.horns.map((horn) => ({
      wear: `horn:${horn}`,
      on: unicorn.horn === horn,
      label: `horn ${horn}`,
      picture: hornPicture(horn, ink, data),
      choose: () => {
        choose({ kind: 'horn', horn });
      },
    }));
    if (has.sparkles) {
      const colour = cssColour(data.palette, traits?.sparkle ?? 'sparkle');
      list.push({
        wear: 'sparkles',
        on: unicorn.sparkles,
        label: 'sparkles',
        picture: sparklePicture(colour, ink),
        choose: () => {
          choose({ kind: 'sparkles', on: !unicorn.sparkles });
        },
      });
    }
    if (has.shimmer) {
      const mane = (traits?.mane ?? []).map((k) => cssColour(data.palette, k));
      list.push({
        wear: 'shimmer',
        on: unicorn.shimmer,
        label: 'shimmer',
        picture: manePicture(mane, ink, shine),
        choose: () => {
          choose({ kind: 'shimmer', on: !unicorn.shimmer });
        },
      });
    }
    return list;
  };
  return { mirror: 'stable', key, picks };
}

/** A horn in its look's colours: one colour, or stripes of the rainbow. */
function hornPicture(name: string, ink: string, data: GameData): string {
  const look = data.wardrobe.horns[name];
  const colours =
    look?.kind === 'solid'
      ? [cssColour(data.palette, look.colour)]
      : data.levels.celebration.rainbow.map((key) => cssColour(data.palette, key));
  // Bands up the horn, from its base to its tip.
  const bands = colours
    .map((colour, i) => {
      const y0 = 54 - (i * 46) / colours.length;
      const y1 = 54 - ((i + 1) * 46) / colours.length;
      return `<rect x="0" y="${y1.toFixed(1)}" width="64" height="${(y0 - y1 + 0.5).toFixed(1)}" fill="${colour}"/>`;
    })
    .join('');
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="h-${name}"><path d="M32 6 L44 54 Q32 60 20 54 Z"/></clipPath></defs><g clip-path="url(#h-${name})">${bands}</g><path d="M32 6 L44 54 Q32 60 20 54 Z" fill="none" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M24 44 L40 38 M26 32 L38 27 M28 21 L36 18" stroke="${ink}" stroke-opacity="0.35" stroke-width="2.5" stroke-linecap="round"/></svg>`;
}

/** A plump four-pointed sparkle (two, one small) in its colour. */
function sparklePicture(colour: string, ink: string): string {
  const star = (x: number, y: number, r: number): string =>
    `<path d="M${String(x)} ${String(y - r)} Q${String(x)} ${String(y)} ${String(x + r)} ${String(y)} Q${String(x)} ${String(y)} ${String(x)} ${String(y + r)} Q${String(x)} ${String(y)} ${String(x - r)} ${String(y)} Q${String(x)} ${String(y)} ${String(x)} ${String(y - r)} Z" fill="${colour}" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>`;
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${star(28, 34, 22)}${star(48, 16, 10)}</svg>`;
}

/** A row of its mane's puffs, with a gleam on the middle one. */
function manePicture(colours: string[], ink: string, shine: string): string {
  const list = colours.length > 0 ? colours : [shine];
  const count = 4;
  const puffs = Array.from({ length: count }, (_, i) => {
    const colour = list[Math.floor((i * list.length) / count)] ?? shine;
    const x = 12 + i * 13.5;
    const r = i === 1 ? 12 : 9;
    return `<circle cx="${x.toFixed(1)}" cy="34" r="${String(r)}" fill="${colour}" stroke="${ink}" stroke-width="2.5"/>`;
  }).join('');
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${puffs}<circle cx="22" cy="28" r="3.5" fill="${shine}"/></svg>`;
}
