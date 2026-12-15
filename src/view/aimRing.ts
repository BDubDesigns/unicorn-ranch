import type { GameData } from '../data';
import { cssColour } from './frameArt';

/**
 * With the aim off (direct tap, queue 43), a small ring round where things land: right under her
 * finger, which hides the spot itself, so the ring is a little wider than a fingertip and peeks out
 * round it. Its size, line and colour from the data (`settings.aim.ring`, CSS px). Test hook:
 * <body>'s data-aim-ring is there while it shows, from the frame it does.
 */
export class AimRing {
  readonly #el: HTMLElement;
  #at: [number, number] | null = null;

  constructor(data: GameData, parent: HTMLElement = document.body) {
    const { ring } = data.settings.aim;
    const el = document.createElement('div');
    el.id = 'aim-ring';
    el.hidden = true;
    const colour = cssColour(data.palette, ring.colour);
    Object.assign(el.style, {
      position: 'fixed',
      left: '0',
      top: '0',
      width: `${String(ring.px)}px`,
      height: `${String(ring.px)}px`,
      margin: `${String(-ring.px / 2)}px 0 0 ${String(-ring.px / 2)}px`,
      boxSizing: 'border-box',
      border: `${String(ring.linePx)}px solid color-mix(in srgb, ${colour} ${String(ring.alpha * 100)}%, transparent)`,
      borderRadius: '50%',
      boxShadow: '0 0 0 1px rgb(0 0 0 / 18%), inset 0 0 0 1px rgb(0 0 0 / 18%)',
      pointerEvents: 'none',
      zIndex: '5',
    });
    parent.append(el);
    this.#el = el;
  }

  /** Shows it round (x, y) (CSS px), or hides it (null). */
  show(at: [number, number] | null): void {
    const same =
      at === this.#at || (at && this.#at && at[0] === this.#at[0] && at[1] === this.#at[1]);
    if (same) return;
    this.#at = at;
    this.#el.hidden = at === null;
    if (at) this.#el.style.transform = `translate(${String(at[0])}px, ${String(at[1])}px)`;
    const tags = document.body.dataset;
    if (at && tags['aimRing'] === undefined) tags['aimRing'] = '';
    if (!at && tags['aimRing'] !== undefined) delete tags['aimRing'];
  }

  /** Where it's showing (CSS px), or null: for the tests. */
  get at(): [number, number] | null {
    return this.#at;
  }
}
