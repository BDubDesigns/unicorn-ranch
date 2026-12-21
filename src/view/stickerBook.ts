import type { GameState } from '../core/state';
import { inRowNow, prizeName, rowsOf, type GiftItem, type OpenGift } from '../core/stickers';
import type { GameData, Prize, Sticker } from '../data';
import { cssColour } from './frameArt';
import { hairPicture } from './hairArt';
import { isMarkShape, markDetailPath, markPath } from './markShape';
import { umbrellaPicture } from './umbrellaPicture';
import { treatTexture } from './thought';

/** What the sticker book hands back: her taps and drags, and the sounds they make. */
export interface StickerBookInput {
  /** She took one of the three (her finger's on it). */
  choose: (sticker: string) => void;
  /** She put her finger on one in the row she's filling (its index in the book), to move it. */
  lift: (index: number) => void;
  /** She let go of it in the row she's filling, here (shares of the row's room, 0 to 1). */
  stick: (at: [number, number]) => void;
  /** She let go of one she was moving away from the row: it goes back where it was. */
  putBack: () => void;
  /** She's pulled the prize box's ribbon loose (queue 42): it falls open. */
  untie: () => void;
  /** She tapped ✓ on the prize box (it's hers already). */
  closePrize: () => void;
  /** She tapped ✓ to shut the book. */
  close: () => void;
  /** A sound to play: the peel as she takes one, the squish as it sticks, the prize box's chime. */
  sound: (sound: 'peel' | 'squish' | 'prize') => void;
}

/**
 * Her finger carrying a sticker: its pointer, the sticker drawn under it, and which (one of the
 * three, or one from her row picked up again: its index in the book).
 */
interface Carry {
  pointer: number;
  held: HTMLElement;
  /** Where it came from (its place among the three, or in the row), to float back to. */
  home: DOMRect;
  index: number | null;
}

/**
 * The sticker book, over the classroom: a cream page with her rows on it, oldest at the top, every
 * row so far (the page scrolls past a few) and the one she's filling glowing; below it (beside it
 * on a wide screen) the three stickers to pick from, floating up one after another and bobbing.
 * She puts her finger on one (it peels off, the others float away) and drags it: let go in the
 * glowing row it presses down with a squish, slightly tilted, and stays where she put it; let go
 * anywhere else it floats back to be taken again. A sticker already in the glowing row she can
 * pick up again the same way (it peels up) and press down somewhere else in it, or let go away
 * from the row and it floats back where it was; a full row stays as it is. The row's last one brings
 * the prize box, a moment after its squish (queue 42): a present, tied with a bow, one ribbon tail
 * hanging down its front, glowing (and wiggling now and then while she waits). She drags the tail:
 * the bow shrinks as she pulls, and pulled far enough it comes loose (let go sooner, it springs
 * back). The ribbon slides off, the lid pops, the four sides fall open flat, and the prize rises
 * out with a sparkle and a chime; Dad names it (the rules' `prize` moment), then ✓ to take it. A
 * big ✓ shuts the book.
 *
 * Plain DOM over the canvas, its sizes from the data in the page's px (`calc(N * var(--u))`): it
 * shows the state and hands her taps back, never changing the state itself. Test hooks: <body>'s
 * data-book is what the book's doing ('pick': three to pick from, 'hold': she's taken one, 'move':
 * she's picked one in her row up again, 'look':
 * nothing to place, 'prize': the prize box is showing), data-unbox where the box is ('tied',
 * 'pulling', 'open', 'shown': its ✓ in), data-placed how many stickers are in it, data-offer the
 * ids offered, data-prize the prize in the box ('seed:green', 'hair:loose'…) and data-rows how
 * many rows the page shows, each from the frame it changes; each sticker on the page
 * has data-sticker (its id), each in the row she's filling data-index (its place in the book),
 * and each offered one data-pick (its id).
 */
export class StickerBook {
  readonly #data: GameData;
  readonly #input: StickerBookInput;
  readonly #root: HTMLElement;
  readonly #rows: HTMLElement;
  readonly #picks: HTMLElement;
  readonly #shut: HTMLButtonElement;
  readonly #prize: HTMLElement;
  readonly #gift: HTMLElement;
  /** 100 of the page's px across, unseen: to measure `--u` in screen px. */
  readonly #probe: HTMLElement;
  readonly #stand = new Map<string, Sticker>();
  /** What's drawn, to redraw only when it changes. */
  #shown = '';
  #placedShown = -1;
  /** The rows as drawn (how many stickers, and where those in her row are), to redraw on a move. */
  #rowsShown = '';
  /** Whether she can pick a sticker in her row up again just now (no new one held, no prize). */
  #canMove = false;
  /** The sticker she's just moved (its index in the book), to squish as it's drawn. */
  #moved: number | null = null;
  /**
   * The prize box: the prize it holds, when (s of play) it comes, whether it's showing, and how far
   * its unboxing has got (as drawn: the chime rung once).
   */
  #prizeFor: Prize | null = null;
  #prizeAtS = 0;
  #prizeShown = false;
  #unbox: 'tied' | 'pulling' | 'open' | 'shown' = 'tied';
  /** How many of the box's items have risen with their chime, and how many it holds. */
  #chimes = 0;
  #items = 1;
  readonly #bow: HTMLElement;
  readonly #tail: HTMLButtonElement;
  /** Her finger on the ribbon's tail: its pointer and where it went down (screen px). */
  #pull: { pointer: number; x: number; y: number } | null = null;
  #carry: Carry | null = null;
  /** The sticker she's just stuck (its index in the book), to squish as it's drawn. */
  #squish = -1;

  constructor(host: HTMLElement, data: GameData, input: StickerBookInput) {
    this.#data = data;
    this.#input = input;
    for (const sticker of data.stickers.pool) this.#stand.set(sticker.id, sticker);
    const { look, feel } = data.stickers;
    const px = (n: number): string => `calc(${String(n)} * var(--u))`;
    const colour = (key: string): string => cssColour(data.palette, key);
    const root = document.createElement('div');
    root.id = 'book';
    root.hidden = true;
    const vars: Record<string, string> = {
      '--sticker': px(look.size),
      '--pick': px(look.pickSize),
      '--row-h': px(look.rowHeight),
      '--page-w': px(look.pageWidth),
      '--rows-shown': String(look.rowsShown),
      '--lift': String(look.lift),
      '--book-page': colour(look.colours.page),
      '--book-cover': colour(look.colours.cover),
      '--book-line': colour(look.colours.line),
      '--book-edge': colour(look.colours.edge),
      '--book-glow': colour(look.colours.glow),
      '--prize-box': colour(look.colours.box),
      '--prize-ribbon': colour(look.colours.ribbon),
      '--book-dim': `color-mix(in srgb, ${colour(look.colours.dim)} ${String(look.dimShare * 100)}%, transparent)`,
      '--float': `${String(feel.floatS)}s`,
      '--bob': `${String(feel.bobS)}s`,
      '--squish': `${String(feel.squishS)}s`,
      '--squish-wide': String(feel.squish.wide),
      '--squish-flat': String(feel.squish.flat),
      '--back': `${String(feel.backS)}s`,
    };
    const { unbox } = data.stickers;
    const s = (n: number): string => `${String(n)}s`;
    Object.assign(vars, {
      '--box-across': px(unbox.size.across),
      '--box-tall': px(unbox.size.tall),
      '--box-deep': px(unbox.size.deep),
      '--box-down': `${String(unbox.tilt.down)}deg`,
      '--box-turn': `${String(unbox.tilt.turn)}deg`,
      '--tail-back': s(unbox.backS),
      '--wiggle': s(unbox.wiggleS),
      '--bow': s(unbox.bowS),
      '--bands-at': s(unbox.bandsAtS),
      '--bands': s(unbox.bandsS),
      '--end-across': px(unbox.end.across),
      // The end's run over the lid, from the knot to the lid's front edge (its lip 6 px out).
      '--end-turn': `${String((Math.atan2(unbox.end.across, unbox.size.deep / 2 + 6) * 180) / Math.PI)}deg`,
      '--end-long': px(Math.hypot(unbox.end.across, unbox.size.deep / 2 + 6)),
      '--lid-at': s(unbox.lidAtS),
      '--lid': s(unbox.lidS),
      '--sides-at': s(unbox.sidesAtS),
      '--sides': s(unbox.sidesS),
      '--rise-at': s(unbox.riseAtS),
      '--rise': s(unbox.riseS),
      '--item-gap': s(unbox.itemGapS),
      '--sparkle': s(unbox.sparkleS),
    });
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);

    const spread = document.createElement('div');
    spread.className = 'spread';
    const page = document.createElement('div');
    page.className = 'page';
    this.#rows = document.createElement('div');
    this.#rows.className = 'rows';
    page.append(this.#rows);
    this.#picks = document.createElement('div');
    this.#picks.className = 'picks';
    spread.append(page, this.#picks);

    this.#shut = document.createElement('button');
    this.#shut.type = 'button';
    this.#shut.className = 'shut';
    this.#shut.setAttribute('aria-label', 'Close the book');
    this.#shut.textContent = '✓';
    this.#shut.addEventListener('click', () => {
      input.close();
    });

    // The prize box (queue 42): a present, seen from a little above, its four sides hinged at the
    // floor and its lid on top, wrapped in a ribbon both ways (a band down the middle of each side,
    // crossing on the lid), tied in a bow on top (it always faces her). One of the bow's loose ends
    // runs from the knot over the lid's front edge and down the front: the one she pulls (round 2,
    // Brandon, Dec 14: "a box with a ribbon wrapped around. They pull one end of the ribbon, the
    // ribbon unties").
    this.#prize = document.createElement('div');
    this.#prize.className = 'prize';
    this.#prize.hidden = true;
    const box = document.createElement('div');
    box.className = 'box';
    const cube = document.createElement('div');
    cube.className = 'cube';
    const part = (name: string, band = true): HTMLElement => {
      const el = document.createElement('div');
      el.className = name;
      if (band) {
        const stripe = document.createElement('span');
        stripe.className = 'band';
        el.append(stripe);
      }
      cube.append(el);
      return el;
    };
    part('floor', false);
    for (const side of ['back', 'left', 'right']) part(`side ${side}`);
    const front = part('side front');
    const lid = part('lid');
    const across = document.createElement('span');
    across.className = 'band across';
    // The loose end's run over the lid, from under the knot to the front edge.
    const overLid = document.createElement('span');
    overLid.className = 'end-top';
    lid.append(across, overLid);
    const bow = document.createElement('div');
    bow.className = 'bow';
    bow.innerHTML = bowPicture(null);
    cube.append(bow);
    this.#bow = bow;
    // The end down the front, lying on it (a button: a thing she touches, laid out and checked as
    // one, upright and sideways).
    this.#tail = document.createElement('button');
    this.#tail.type = 'button';
    this.#tail.className = 'tail';
    this.#tail.setAttribute('aria-label', 'Pull the ribbon');
    this.#tail.innerHTML = tailPicture();
    front.append(this.#tail);
    this.#gift = document.createElement('div');
    this.#gift.className = 'gift';
    box.append(cube, this.#gift);
    // Her finger on the tail takes hold of it, to pull.
    this.#tail.addEventListener('pointerdown', (event) => {
      if (this.#unbox !== 'tied' || this.#pull) return;
      event.preventDefault();
      this.#tail.setPointerCapture(event.pointerId);
      this.#pull = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
      this.#tail.classList.add('held');
      this.#unbox = 'pulling';
    });
    const take = document.createElement('button');
    take.type = 'button';
    take.className = 'take';
    take.setAttribute('aria-label', 'Yours!');
    take.textContent = '✓';
    take.hidden = true;
    take.addEventListener('click', () => {
      input.closePrize();
    });
    this.#prize.append(box, take);

    this.#probe = document.createElement('span');
    this.#probe.className = 'probe';
    root.append(spread, this.#shut, this.#prize, this.#probe);
    host.append(root);
    this.#root = root;

    // Her finger on one of the three takes it, and carries it from there.
    this.#picks.addEventListener('pointerdown', (event) => {
      const target = event.target instanceof Element ? event.target.closest('[data-pick]') : null;
      if (!(target instanceof HTMLElement) || this.#carry) return;
      const id = target.dataset['pick'];
      if (!id) return;
      event.preventDefault();
      this.#input.choose(id);
      this.#take(target, id, null, event);
    });
    // Her finger on one already in the row she's filling picks it up again, to move it.
    this.#rows.addEventListener('pointerdown', (event) => {
      const target = event.target instanceof Element ? event.target.closest('[data-index]') : null;
      if (!(target instanceof HTMLElement) || this.#carry || !this.#canMove) return;
      const index = Number(target.dataset['index']);
      const id = target.dataset['sticker'];
      if (!Number.isInteger(index) || !id) return;
      event.preventDefault();
      this.#input.lift(index);
      this.#take(target, id, index, event);
    });
    root.addEventListener('pointermove', (event) => {
      if (this.#carry?.pointer === event.pointerId) this.#follow(event.clientX, event.clientY);
      if (this.#pull?.pointer === event.pointerId) this.#pulling(event.clientX, event.clientY);
    });
    root.addEventListener('pointerup', (event) => {
      if (this.#carry?.pointer === event.pointerId) this.#letGo(event.clientX, event.clientY);
      if (this.#pull?.pointer === event.pointerId) this.#springBack();
    });
    root.addEventListener('pointercancel', (event) => {
      if (this.#carry?.pointer === event.pointerId) this.#floatBack();
      if (this.#pull?.pointer === event.pointerId) this.#springBack();
    });
  }

  /**
   * The guides' green cue (queue 40): round the stickers to pick from, on a prize box's ribbon or
   * on its ✓, pulsing at `strength`; or none.
   */
  cue(on: 'picks' | 'ribbon' | 'take' | null, strength: number): void {
    const take = this.#prize.querySelector<HTMLElement>('.take');
    for (const [el, cued] of [
      [this.#picks, on === 'picks'],
      [this.#tail, on === 'ribbon'],
      [take, on === 'take'],
    ] as const) {
      if (!el) continue;
      if (el.classList.contains('cued') !== cued) el.classList.toggle('cued', cued);
      if (cued) el.style.setProperty('--cue-strength', String(strength));
    }
  }

  /** Whether her finger's carrying a sticker just now. */
  get carrying(): boolean {
    return this.#carry !== null;
  }

  /** Draws the book as the state has it (only what's changed). */
  show(state: GameState): void {
    const book = state.book;
    const tags = document.body.dataset;
    if (!book) {
      if (!this.#root.hidden) {
        this.#root.hidden = true;
        this.#root.classList.remove('gift');
        this.#dropCarry();
        this.#prizeFor = null;
        this.#hidePrize();
        this.#shown = '';
        // Drawn afresh when it opens again (scrolled to her row, nothing squishing).
        this.#placedShown = -1;
        this.#rowsShown = '';
        this.#moved = null;
        for (const tag of ['book', 'offer', 'prize', 'rows', 'unbox', 'gift']) {
          document.body.removeAttribute(`data-${tag}`);
        }
      }
      return;
    }
    this.#root.hidden = false;
    // A present from the calendar (core/gifts.ts): only its box, none of the book's page.
    this.#root.classList.toggle('gift', book.gift !== null);
    // A new prize: its box comes a moment after the row's last sticker squishes.
    if (book.prize !== this.#prizeFor) {
      this.#prizeFor = book.prize;
      this.#prizeAtS = state.elapsedS + this.#data.stickers.feel.prizeAfterS;
      this.#hidePrize();
    }
    if (book.prize && !this.#prizeShown && state.elapsedS >= this.#prizeAtS) {
      this.#showPrize(book.prize, book.gift);
    }
    if (book.prize && this.#prizeShown) this.#unboxing(state, book.untiedS);
    this.#canMove = book.chosen === null && book.prize === null;
    const inRow = inRowNow(state.stickers, this.#data);
    const rows = `${String(state.stickers.length)} ${inRow.map((p) => `${p.at.join(',')},${String(p.tilt)}`).join(' ')}`;
    if (rows !== this.#rowsShown) {
      this.#rowsShown = rows;
      this.#drawRows(state);
    }
    const now = [book.offer.join(','), book.chosen ?? '', state.stickers.length].join(' ');
    if (now !== this.#shown) {
      this.#shown = now;
      this.#drawPicks(book.offer, book.chosen);
    }
    const doing = this.#prizeShown
      ? 'prize'
      : book.moving !== null
        ? 'move'
        : book.chosen
          ? 'hold'
          : book.offer.length > 0
            ? 'pick'
            : 'look';
    if (tags['book'] !== doing) tags['book'] = doing;
    const offer = book.offer.join(',');
    if (tags['offer'] !== offer) tags['offer'] = offer;
    // Shutting it waits while she's carrying one, or has a prize to see (its box opening).
    const shut = this.#carry !== null || book.prize !== null;
    if (this.#shut.hidden !== shut) this.#shut.hidden = shut;
    // Nothing left to place: the ✓ pulses, time to shut it (as the ranch's ✓ does, a job done).
    this.#shut.classList.toggle('ready', doing === 'look');
  }

  /** Every row so far, oldest at the top; the one she's filling glows, scrolled into view. */
  #drawRows(state: GameState): void {
    const grew = this.#placedShown >= 0 && state.stickers.length === this.#placedShown + 1;
    this.#squish = grew ? state.stickers.length - 1 : (this.#moved ?? -1);
    this.#moved = null;
    const first = this.#placedShown < 0;
    this.#placedShown = state.stickers.length;
    const rows = rowsOf(state.stickers, this.#data);
    const { perRow } = this.#data.stickers;
    const els = rows.map((row, r) => {
      const el = document.createElement('div');
      const now = r === rows.length - 1;
      el.className = now ? 'row now' : 'row';
      el.dataset['row'] = String(r);
      for (const [i, placed] of row.entries()) {
        const sticker = this.#sticker(placed.sticker);
        sticker.dataset['sticker'] = placed.sticker;
        // In the row she's filling: hers to pick up again.
        if (now) {
          sticker.dataset['index'] = String(r * perRow + i);
          sticker.classList.add('movable');
        }
        sticker.style.setProperty('--x', String(placed.at[0]));
        sticker.style.setProperty('--y', String(placed.at[1]));
        sticker.style.setProperty('--tilt', `${placed.tilt.toFixed(1)}deg`);
        if (r * perRow + i === this.#squish) sticker.classList.add('squish');
        el.append(sticker);
      }
      return el;
    });
    this.#rows.replaceChildren(...els);
    document.body.dataset['rows'] = String(rows.length);
    document.body.dataset['placed'] = String(state.stickers.length);
    // The row she's filling in view (at once as it opens; gently as a new row starts).
    els.at(-1)?.scrollIntoView({ block: 'nearest', behavior: first ? 'auto' : 'smooth' });
  }

  /** The three to pick from (floating up one after another), or the one she's taken. */
  #drawPicks(offer: string[], chosen: string | null): void {
    const { floatGapS } = this.#data.stickers.feel;
    const picks = offer.map((id, index) => {
      const el = this.#sticker(id);
      el.classList.add('pick');
      el.dataset['pick'] = id;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', id);
      el.style.animationDelay = `${String(index * floatGapS)}s, ${String(index * floatGapS)}s`;
      if (chosen !== null && id !== chosen) el.classList.add('gone');
      if (id === chosen) el.classList.add('taken');
      if (id === chosen && this.#carry) el.style.visibility = 'hidden';
      return el;
    });
    this.#picks.replaceChildren(...picks);
  }

  /** A sticker: its art, or till that lands its stand-in (an emoji on a soft pastel blob). */
  #sticker(id: string): HTMLElement {
    const el = document.createElement('span');
    el.className = 'sticker';
    const sticker = this.#stand.get(id);
    if (!sticker) return el;
    if (sticker.art !== null) {
      const img = document.createElement('img');
      img.src = `${import.meta.env.BASE_URL}${sticker.art}`;
      img.alt = '';
      img.draggable = false;
      el.append(img);
      return el;
    }
    const face = document.createElement('span');
    face.className = 'face';
    face.style.setProperty('--blob', cssColour(this.#data.palette, sticker.stand.colour));
    const emoji = document.createElement('span');
    emoji.className = 'emoji';
    emoji.textContent = sticker.stand.emoji;
    if (sticker.stand.filter) emoji.style.filter = sticker.stand.filter;
    face.append(emoji);
    el.append(face);
    return el;
  }

  /**
   * Her finger takes a sticker (from the three, or from her row: `index` in the book): it peels
   * off and lifts onto her finger.
   */
  #take(from: HTMLElement, id: string, index: number | null, event: PointerEvent): void {
    this.#input.sound('peel');
    const home = from.getBoundingClientRect();
    const held = this.#sticker(id);
    held.classList.add('held');
    this.#root.append(held);
    this.#carry = { pointer: event.pointerId, held, home, index };
    try {
      this.#root.setPointerCapture(event.pointerId);
    } catch {
      // (A synthetic pointer can't be captured; its moves still come to the book.)
    }
    from.style.visibility = 'hidden';
    this.#follow(event.clientX, event.clientY);
    this.#shut.hidden = true;
  }

  /** The sticker she's carrying, a little above her fingertip (so she sees it). */
  #follow(x: number, y: number): void {
    const held = this.#carry?.held;
    if (!held) return;
    const above = this.#data.stickers.look.aboveFingerPx * this.#unit();
    held.style.left = `${String(x)}px`;
    held.style.top = `${String(y - above)}px`;
  }

  /** She lets go: in the row she's filling it sticks; anywhere else it floats back. */
  #letGo(x: number, y: number): void {
    const carry = this.#carry;
    if (!carry) return;
    const row = this.#rows.querySelector('.row.now');
    const above = this.#data.stickers.look.aboveFingerPx * this.#unit();
    const cy = y - above;
    const box = row?.getBoundingClientRect();
    const size = this.#data.stickers.look.size * this.#unit();
    // Its middle over the row (a sticker's half either side counts: it's under her finger).
    const over =
      box !== undefined &&
      x >= box.left - size / 2 &&
      x <= box.right + size / 2 &&
      cy >= box.top - size / 2 &&
      cy <= box.bottom + size / 2;
    if (!box || !over) {
      this.#floatBack();
      return;
    }
    const room = (span: number): number => Math.max(1, span - size);
    const at: [number, number] = [
      (x - box.left - size / 2) / room(box.width),
      (cy - box.top - size / 2) / room(box.height),
    ];
    // One moved squishes in its new place as the row's drawn again.
    this.#moved = carry.index;
    this.#dropCarry();
    this.#input.sound('squish');
    this.#input.stick(at);
  }

  /**
   * Let go away from the row: it floats back to its place, to be taken again (one from her row
   * back where it was in it).
   */
  #floatBack(): void {
    const carry = this.#carry;
    if (!carry) return;
    this.#carry = null;
    const { held, home, index } = carry;
    if (index !== null) this.#input.putBack();
    held.classList.add('back');
    held.style.left = `${String(home.left + home.width / 2)}px`;
    held.style.top = `${String(home.top + home.height / 2)}px`;
    const done = (): void => {
      held.remove();
      const from =
        index === null
          ? this.#picks.querySelector('.taken')
          : this.#rows.querySelector(`[data-index="${String(index)}"]`);
      if (from instanceof HTMLElement) from.style.visibility = '';
    };
    held.addEventListener('transitionend', done, { once: true });
    // (And in case no transition runs: a hidden tab, or reduced motion.)
    setTimeout(done, this.#data.stickers.feel.backS * 1000 + 100);
  }

  /** Drops whatever her finger's carrying (stuck, or the book shut under it). */
  #dropCarry(): void {
    this.#carry?.held.remove();
    this.#carry = null;
  }

  /**
   * The prize box comes: closed and tied, its ribbon's tail glowing, the prize inside. A holiday's
   * box (`gift`) carries its mark on the bow and every one of its items, side by side, to rise out
   * one after another.
   */
  #showPrize(prize: Prize, gift: OpenGift | null): void {
    const { unbox } = this.#data.stickers;
    this.#prizeShown = true;
    const items = gift ? gift.items : [null];
    this.#items = items.length;
    // One item as big as ever; several share the width (the page's px), fanned out from the middle.
    const size = items.length === 1 ? 130 : Math.min(110, 320 / items.length);
    this.#gift.style.setProperty('--item', `calc(${String(size)} * var(--u))`);
    this.#gift.replaceChildren(
      ...items.flatMap((item, i) => {
        const x = (i - (items.length - 1) / 2) * size;
        const at = (el: HTMLElement): HTMLElement => {
          el.style.setProperty('--i', String(i));
          el.style.setProperty('--ix', `calc(${String(x)} * var(--u))`);
          return el;
        };
        const el = document.createElement('div');
        el.className = 'item';
        el.append(item ? this.#itemPicture(item) : this.#picture(prize));
        // Each item's own sparkle, a pattern fixed (nothing's random here).
        const sparkles = document.createElement('div');
        sparkles.className = 'sparkles';
        for (let k = 0; k < unbox.sparkles; k++) {
          const sparkle = document.createElement('span');
          const turn = (k / Math.max(1, unbox.sparkles)) * Math.PI * 2;
          const far = k % 2 === 0 ? 110 : 80;
          sparkle.style.setProperty('--dx', `calc(${String(Math.cos(turn) * far)} * var(--u))`);
          sparkle.style.setProperty(
            '--dy',
            `calc(${String(Math.sin(turn) * far * 0.8 - 30)} * var(--u))`,
          );
          sparkle.textContent = '✦';
          sparkles.append(sparkle);
        }
        return [at(el), at(sparkles)];
      }),
    );
    this.#bow.innerHTML = bowPicture(gift ? this.#markOf(gift.holiday) : null);
    this.#prize.hidden = false;
    document.body.dataset['prize'] = `${prize.kind}:${prizeName(prize)}`;
    if (gift) {
      document.body.dataset['gift'] = `${gift.holiday}:${gift.items.map(itemName).join(',')}`;
    }
  }

  /**
   * A holiday's mark for its box's bow: its drawing and colour, or null (a plain bow) for a holiday
   * with none, or a shape that has no drawing yet.
   */
  #markOf(holiday: string): { path: string; colour: string } | null {
    const mark = this.#data.holidays.find((h) => h.id === holiday)?.mark;
    if (!mark || !isMarkShape(mark.shape)) return null;
    return { path: markPath(mark.shape, 22), colour: cssColour(this.#data.palette, mark.colour) };
  }

  /** What's in the box, as a picture: a switch on `item.kind` (the compiler points here for a new kind). */
  #itemPicture(item: GiftItem): HTMLElement {
    switch (item.kind) {
      case 'shirt':
        return this.#picture({ kind: 'shirt', shirt: item.shirt });
      case 'umbrella':
        return this.#picture({ kind: 'umbrella', umbrella: item.umbrella });
    }
  }

  /** No box (or a fresh one coming): tied again, its ✓ hidden, the tail let go. */
  #hidePrize(): void {
    this.#prizeShown = false;
    this.#prize.hidden = true;
    this.#unbox = 'tied';
    this.#chimes = 0;
    this.#items = 1;
    this.#bow.innerHTML = bowPicture(null);
    this.#pull = null;
    this.#prize.classList.remove('untied', 'wiggle');
    this.#tail.classList.remove('held');
    this.#tail.style.removeProperty('--pull-turn');
    this.#tail.style.removeProperty('--pull-stretch');
    this.#prize.style.removeProperty('--pulled');
    const take = this.#prize.querySelector<HTMLElement>('.take');
    if (take) take.hidden = true;
    delete document.body.dataset['prize'];
    delete document.body.dataset['gift'];
  }

  /**
   * The box as the unboxing has it: tied (the tail wiggling now and then while she waits), or
   * untied (`untiedS`, s of play) and falling open, the prize rising with its chime, then its ✓.
   */
  #unboxing(state: GameState, untiedS: number | null): void {
    const { unbox } = this.#data.stickers;
    if (untiedS === null) {
      const waitS = state.elapsedS - this.#prizeAtS - unbox.wiggleAfterS;
      const wiggle =
        this.#unbox === 'tied' && waitS >= 0 && waitS % unbox.wiggleEveryS < unbox.wiggleS;
      if (this.#prize.classList.contains('wiggle') !== wiggle) {
        this.#prize.classList.toggle('wiggle', wiggle);
      }
    } else {
      if (this.#unbox === 'tied' || this.#unbox === 'pulling') {
        this.#unbox = 'open';
        this.#pull = null;
        this.#prize.classList.remove('wiggle');
        this.#prize.classList.add('untied');
      }
      const sinceS = state.elapsedS - untiedS;
      // Each item rises with its own chime, `itemGapS` after the one before.
      while (
        this.#chimes < this.#items &&
        sinceS >= unbox.riseAtS + this.#chimes * unbox.itemGapS
      ) {
        this.#chimes += 1;
        this.#input.sound('prize');
      }
      const lastS = unbox.takeAtS + (this.#items - 1) * unbox.itemGapS;
      if (this.#unbox === 'open' && sinceS >= lastS) {
        this.#unbox = 'shown';
        const take = this.#prize.querySelector<HTMLElement>('.take');
        if (take) take.hidden = false;
      }
    }
    const tags = document.body.dataset;
    if (tags['unbox'] !== this.#unbox) tags['unbox'] = this.#unbox;
  }

  /**
   * Her finger pulling the bow's loose end: still held at the lid's edge, the end swings and
   * stretches toward her finger, and the bow's loop on its side pulls through and shrinks; far
   * enough (`unbox.pullPx`, the page's px), the bow comes undone.
   */
  #pulling(x: number, y: number): void {
    const pull = this.#pull;
    if (!pull) return;
    const u = this.#unit();
    const dx = (x - pull.x) / u;
    const dy = (y - pull.y) / u;
    const share = Math.min(1, Math.hypot(dx, dy) / this.#data.stickers.unbox.pullPx);
    // Its tip (where her finger took it, about its length down from the edge) follows her finger.
    const long = this.#tail.offsetHeight / u || 80;
    const turn = (Math.atan2(dx, long + dy) * 180) / Math.PI;
    const stretch = Math.max(0.6, Math.hypot(dx, long + dy) / long);
    this.#tail.style.setProperty('--pull-turn', `${String(turn)}deg`);
    this.#tail.style.setProperty('--pull-stretch', String(stretch));
    this.#prize.style.setProperty('--pulled', String(share));
    if (share >= 1) {
      this.#pull = null;
      this.#tail.classList.remove('held');
      this.#input.untie();
    }
  }

  /** She let go of the tail before it came loose: it springs back, the bow as it was. */
  #springBack(): void {
    this.#pull = null;
    if (this.#unbox === 'pulling') this.#unbox = 'tied';
    this.#tail.classList.remove('held');
    this.#tail.style.removeProperty('--pull-turn');
    this.#tail.style.removeProperty('--pull-stretch');
    this.#prize.style.removeProperty('--pulled');
  }

  /**
   * The prize's picture: a seed in its apple's colour, a crop's seed packet, her head with the hair
   * style (as the doll wears it), the shirt itself with what's sewn on it.
   */
  #picture(prize: Prize): HTMLElement {
    const { palette, stickers, apples, crops, wardrobe, hero } = this.#data;
    const el = document.createElement('span');
    el.className = `picture ${prize.kind}`;
    if (prize.kind === 'hair') {
      const style = wardrobe.hair[prize.hair];
      const c = (key: string): string => cssColour(palette, key);
      const shirt = wardrobe.shirts[hero.shirt]?.colour ?? stickers.look.colours.page;
      if (style) {
        el.innerHTML = hairPicture(
          style,
          {
            hair: c('hair'),
            skin: c('skin'),
            tie: c('shoes'),
            eye: c('eyeBrown'),
            cheeks: c('cheeks'),
            shirt: c(shirt),
          },
          c,
        );
      }
      return el;
    }
    if (prize.kind === 'seed') {
      const apple = cssColour(palette, apples[prize.apple]?.colour ?? stickers.look.colours.seed);
      const seed = cssColour(palette, stickers.look.colours.seed);
      el.innerHTML = seedPicture(seed, apple);
      return el;
    }
    if (prize.kind === 'crop') {
      const packet = cssColour(palette, stickers.look.colours.packet);
      const seed = cssColour(palette, crops[prize.crop]?.seed ?? stickers.look.colours.seed);
      el.innerHTML = packetPicture(packet, seed, this.#cropPicture(prize.crop));
      return el;
    }
    if (prize.kind === 'umbrella') {
      // (A holiday present: the umbrella open, as her mirror shows it.)
      const look = wardrobe.umbrellas[prize.umbrella];
      if (look) el.innerHTML = umbrellaPicture(look, palette);
      return el;
    }
    const shirt = wardrobe.shirts[prize.shirt];
    const cloth = cssColour(palette, shirt?.colour ?? stickers.look.colours.page);
    const patch = shirt?.patch ?? 'none';
    const arcs =
      patch === 'rainbow' ? hero.doll.rainbow.arcs.map((k) => cssColour(palette, k)) : [];
    // (A prize shirt's patch is its rainbow, nothing or a mark: her printed name is a starter's.)
    const mark =
      typeof patch === 'object' && 'mark' in patch
        ? {
            path: markPath(patch.mark, 34),
            colour: cssColour(palette, patch.colour),
            // What's drawn over it in the accent (a unicorn's eyes, a cupcake's cup), if any.
            detail: markDetailPath(patch.mark, 34),
            accent: cssColour(palette, patch.accent ?? patch.colour),
          }
        : null;
    el.innerHTML = shirtPicture(cloth, arcs, mark);
    return el;
  }

  /**
   * A crop's picture as an image (the same drawing as the greenhouse's bubble and its seed basket's
   * stick: `treatTexture`), for the front of its seed packet.
   */
  #cropPicture(crop: string): string {
    const { palette } = this.#data;
    const colour = (key: string | number): number =>
      typeof key === 'number' ? key : (palette[key] ?? 0);
    const texture = treatTexture(crop, this.#data, { colour });
    const url = texture.image instanceof HTMLCanvasElement ? texture.image.toDataURL() : '';
    texture.dispose();
    return url;
  }

  /** One of the page's px in screen px (`--u`, which shrinks on a short screen). */
  #unit(): number {
    const across = this.#probe.getBoundingClientRect().width / 100;
    return across > 0 ? across : 1;
  }
}

/**
 * The bow's loose end down the box's front: a band with a gentle wave, its end cut in a V, glowing
 * round its edge (the guides' green, pulsing), the ribbon's colour (`currentColor`). Drawn to fill
 * its button (stretched to it).
 */
function tailPicture(): string {
  const band =
    'M23,0 C20,24 30,40 27,62 C25,76 29,86 29,98 L36,91 L43,98 C43,85 39,75 41,62 C44,40 34,24 41,0 Z';
  return `<svg viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden="true">
    <path class="glow" d="${band}" fill="none" stroke="var(--guide-glow)" stroke-width="12" stroke-linejoin="round"/>
    <path d="${band}" fill="currentColor" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M30,8 C26,32 40,52 34,78" stroke="#fff" stroke-opacity="0.45" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>`;
}

/**
 * The bow tied on the lid: two ribbon loops, a knot (a holiday's box: a tag with its mark), and its other loose end lying back over the
 * lid (the ribbon's colour, `currentColor`). Each part a group of its own, so pulling the end can
 * draw its loop through (the right one, the end's side) and untying can undo the rest.
 */
function bowPicture(mark: { path: string; colour: string } | null): string {
  const edge = 'stroke="#fff" stroke-width="4" stroke-linejoin="round"';
  // The knot, or (a holiday's box) a round tag in its place with the holiday's picture on it.
  const knot = mark
    ? `<circle r="17" fill="#fff" stroke="currentColor" stroke-width="3"/>
       <path d="${mark.path}" fill="${mark.colour}" stroke="${mark.colour}" stroke-width="1.5" stroke-linejoin="round"/>`
    : '<circle r="9" fill="currentColor" stroke="#fff" stroke-width="4"/>';
  return `<svg viewBox="-50 -30 100 60" aria-hidden="true">
    <g class="other-end"><path d="M-3,2 C-10,12 -22,16 -30,24 L-24,26 L-26,32 C-16,24 -6,18 3,6 Z" fill="currentColor" ${edge}/></g>
    <g class="loop left"><path d="M-4,0 C-30,-34 -50,-20 -44,-2 C-40,12 -18,10 -4,0 Z" fill="currentColor" ${edge}/>
      <path d="M-26,-6 C-30,-14 -36,-12 -36,-6" stroke="#fff" stroke-opacity="0.5" stroke-width="3" fill="none"/></g>
    <g class="loop right"><path d="M4,0 C30,-34 50,-20 44,-2 C40,12 18,10 4,0 Z" fill="currentColor" ${edge}/></g>
    <g class="knot">${knot}</g>
  </svg>`;
}

/** A seed: a plump brown teardrop with a little apple of its colour beside it, and a sprout. */
function seedPicture(seed: string, apple: string): string {
  return `<svg viewBox="-50 -50 100 100" aria-hidden="true">
    <path d="M0,-34 C22,-14 26,16 0,34 C-26,16 -22,-14 0,-34 Z" fill="${seed}" stroke="#fff" stroke-width="5"/>
    <ellipse cx="-8" cy="-6" rx="5" ry="11" fill="#fff" opacity="0.35"/>
    <circle cx="26" cy="22" r="15" fill="${apple}" stroke="#fff" stroke-width="4"/>
    <path d="M26,8 q2,-8 9,-10" stroke="#7a5236" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M0,-34 q-4,-12 -16,-14 q6,12 16,14 q4,-12 16,-14 q-6,12 -16,14" fill="#7fd48a"/>
  </svg>`;
}

/**
 * A crop's seed packet (queue 41): a paper packet with a crimped top, its crop's picture in a white
 * window on its front, and three of its seeds under it.
 */
function packetPicture(paper: string, seed: string, picture: string): string {
  const seeds = [-12, 0, 12]
    .map(
      (x, i) =>
        `<ellipse cx="${String(x)}" cy="31" rx="3.2" ry="4.6" transform="rotate(${String(-20 + i * 20)} ${String(x)} 31)" fill="${seed}"/>`,
    )
    .join('');
  // Its top crimped in a zigzag of 11 teeth across its 66 width.
  const crimp = Array.from({ length: 11 }, () => 'l3,-4 l3,4').join(' ');
  return `<svg viewBox="-50 -50 100 100" aria-hidden="true">
    <path d="M-33,-32 ${crimp} L33,40 Q33,44 29,44 L-29,44 Q-33,44 -33,40 Z"
      fill="${paper}" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>
    <path d="M-31,-28 L31,-28" stroke="#000" stroke-opacity="0.12" stroke-width="2"/>
    <rect x="-24" y="-23" width="48" height="44" rx="9" fill="#fff"/>
    <image href="${picture}" x="-22" y="-23" width="44" height="44"/>
    ${seeds}
  </svg>`;
}

/**
 * A shirt in its colour, with her rainbow patch if it has one, or a mark sewn on (its outline, the
 * same drawing as the doll's, centred on the shirt's chest).
 */
function shirtPicture(
  cloth: string,
  arcs: string[],
  mark: { path: string; colour: string; detail: string; accent: string } | null,
): string {
  const rings = arcs
    .map(
      (c, i) =>
        `<path d="M${String(-16 + i * 2.6)},8 a${String(16 - i * 2.6)},${String(16 - i * 2.6)} 0 0 1 ${String(32 - i * 5.2)},0" stroke="${c}" stroke-width="2.6" fill="none"/>`,
    )
    .join('');
  return `<svg viewBox="-50 -50 100 100" aria-hidden="true">
    <path d="M-18,-36 L-42,-24 L-34,-4 L-24,-8 L-24,38 L24,38 L24,-8 L34,-4 L42,-24 L18,-36 Q0,-24 -18,-36 Z"
      fill="${cloth}" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>
    ${rings}
    ${mark ? `<path d="${mark.path}" transform="translate(0,6)" fill="${mark.colour}" stroke="#fff" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/>` : ''}
    ${mark?.detail ? `<path d="${mark.detail}" transform="translate(0,6)" fill="${mark.accent}"/>` : ''}
  </svg>`;
}

/** An item's name, for the test hook. */
function itemName(item: GiftItem): string {
  return item.kind === 'shirt' ? item.shirt : item.umbrella;
}
