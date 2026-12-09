import { earned } from '../core/levels';
import type { MirrorChoice } from '../core/stable';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { cssColour } from './frameArt';

/**
 * The mirror's buttons, along the bottom while she's up at the stable's mirror: a big round button
 * for each horn the unicorn there has earned (its own first), and its sparkles and its shimmer once
 * it's earned them. Each is a picture, no words: a horn in its colours, a sparkle in the unicorn's
 * own sparkle colour, a row of its mane's puffs. What it's wearing now glows. A tap puts it on (or,
 * for the sparkles and the shimmer, switches them on or off). Test hooks: each button's data-wear
 * ("horn:gold", "sparkles", "shimmer") and data-on while it's worn.
 */
export class MirrorTools {
  readonly #root: HTMLElement;
  readonly #data: GameData;
  readonly #choose: (choice: MirrorChoice) => void;
  #shown = '';

  constructor(root: HTMLElement, data: GameData, choose: (choice: MirrorChoice) => void) {
    this.#root = root;
    this.#data = data;
    this.#choose = choose;
  }

  /** Shows the buttons for the unicorn at the mirror (or hides them), changing only what changed. */
  show(state: GameState): void {
    const stable = state.stable;
    const unicorn = stable?.mirror ? state.unicorns[stable.who] : undefined;
    const has = unicorn ? earned(unicorn, this.#data) : null;
    const now =
      unicorn && has
        ? [
            unicorn.look,
            has.horns.join(','),
            has.sparkles,
            has.shimmer,
            unicorn.horn,
            unicorn.sparkles,
            unicorn.shimmer,
          ].join(' ')
        : '';
    if (now === this.#shown) return;
    this.#shown = now;
    this.#root.hidden = !unicorn || !has;
    if (!unicorn || !has) {
      this.#root.replaceChildren();
      return;
    }
    const traits = this.#data.herd[unicorn.look];
    // Outlined in the tabs' frame's ink, with its shine (the same family of pictures).
    const frame = this.#data.frames[state.frame];
    const ink = cssColour(this.#data.palette, frame?.ink ?? 'trayCount');
    const shine = cssColour(this.#data.palette, frame?.shine ?? 'cloud');
    const buttons = has.horns.map((horn) =>
      this.#button(`horn:${horn}`, unicorn.horn === horn, this.#hornPicture(horn, ink), () => {
        this.#choose({ kind: 'horn', horn });
      }),
    );
    if (has.sparkles) {
      const colour = cssColour(this.#data.palette, traits?.sparkle ?? 'sparkle');
      buttons.push(
        this.#button('sparkles', unicorn.sparkles, sparklePicture(colour, ink), () => {
          this.#choose({ kind: 'sparkles', on: !unicorn.sparkles });
        }),
      );
    }
    if (has.shimmer) {
      const mane = (traits?.mane ?? []).map((key) => cssColour(this.#data.palette, key));
      buttons.push(
        this.#button('shimmer', unicorn.shimmer, manePicture(mane, ink, shine), () => {
          this.#choose({ kind: 'shimmer', on: !unicorn.shimmer });
        }),
      );
    }
    this.#root.replaceChildren(...buttons);
  }

  /** One of its buttons: a picture, glowing while it's what's worn. */
  #button(wear: string, on: boolean, picture: string, tap: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'wear';
    button.dataset['wear'] = wear;
    button.toggleAttribute('data-on', on);
    button.setAttribute('aria-label', wear.replace('horn:', 'horn ').replace(':', ' '));
    button.setAttribute('aria-pressed', String(on));
    button.innerHTML = picture;
    button.addEventListener('click', tap);
    return button;
  }

  /** A horn in its look's colours: one colour, or stripes of the rainbow. */
  #hornPicture(name: string, ink: string): string {
    const look = this.#data.wardrobe.horns[name];
    const colours =
      look?.kind === 'solid'
        ? [cssColour(this.#data.palette, look.colour)]
        : this.#data.levels.celebration.rainbow.map((key) => cssColour(this.#data.palette, key));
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
