import { wordOf, type LessonState, type WordTask } from '../core/lesson';
import type { GameData } from '../data';
import { wordPicture } from './wordArt';

/** What happened to a tile she let go of on a slot: it went in, it was wrong, or neither. */
export type Drop = 'in' | 'wrong' | 'back';

/** What the words lesson hands back: her taps and drops. */
export interface WordLessonInput {
  /** She tapped a picture (its place in the row), answering a first sound or reading question. */
  pick: (index: number) => void;
  /** She touched a letter tile (its place in the row): say its sound. */
  touch: (tile: number) => void;
  /** She let go of a tile over one of the word's slots: what came of it. */
  drop: (tile: number, slot: number) => Drop;
  /** She tapped the card: the owl asks again (first sounds and spelling: never reading's word). */
  again: () => void;
}

/** Her finger carrying a tile: its pointer, the tile drawn under it, which, and where it was. */
interface Carry {
  pointer: number;
  held: HTMLElement;
  tile: number;
  home: DOMRect;
}

/**
 * A words lesson's question, over the classroom (queue item 19): a card on her desk, and what she
 * chooses from along the bottom. First sounds: the letter, big (tap it to hear its sound again),
 * and three pictures to tap. Reading: the word in big plain lower case, and three pictures.
 * Spelling: the word's picture with a slot for each letter under it, and the letter tiles; she
 * drags a tile into a slot (touching one says its sound): the right letter drops in with a tock,
 * a wrong one wobbles where she let go and slides back, and let go anywhere else it slides back.
 * A wrong picture wobbles; the right one glows and the others fade. The card pops in as the owl
 * asks; the pictures or tiles come up as he finishes (`pace.showS`).
 *
 * Plain DOM over the canvas, its sizes from the data in the page's px (`calc(N * var(--u))`): it
 * shows the state and hands her taps back, never changing the state itself. Test hooks: <body>'s
 * data-words is the kind of question showing ('sound', 'read', 'spell') and data-word its word,
 * data-filled how many of spelling's slots are filled, each from the frame it changes; each
 * picture button has data-index and data-word, each tile data-tile and data-letter (and
 * data-used once it's in a slot), each slot data-slot.
 */
export class WordLesson {
  readonly #data: GameData;
  readonly #input: WordLessonInput;
  readonly #root: HTMLElement;
  readonly #card: HTMLElement;
  readonly #pictures: HTMLElement;
  readonly #tiles: HTMLElement;
  readonly #probe: HTMLElement;
  /** What's drawn now (to redraw only what's changed). */
  #shown = '';
  #task: WordTask | null = null;
  #wobbled = 0;
  #carry: Carry | null = null;

  constructor(host: HTMLElement, data: GameData, input: WordLessonInput) {
    this.#data = data;
    this.#input = input;
    const root = document.createElement('div');
    root.id = 'words';
    root.hidden = true;
    const { look } = data.school.words;
    const px = (n: number): string => `calc(${String(n)} * var(--u))`;
    const vars: Record<string, string> = {
      '--word-font': look.font,
      '--card-width': px(look.card.width),
      '--card-pad': px(look.card.pad),
      '--word-px': px(look.letterPx),
      '--sound-px': px(look.soundPx),
      '--picture-px': px(look.picturePx),
      '--picture-sideways-px': px(look.sidewaysPicturePx),
      '--choice-px': px(look.choicePx),
      '--choice-picture-px': px(look.choicePicturePx),
      '--slot-px': px(look.slotPx),
      '--tile-px': px(look.tilePx),
      '--tile-gap': px(look.tileGapPx),
      '--tile-letter-px': px(look.tileLetterPx),
      '--word-back-s': `${String(look.backS)}s`,
      '--word-wobble-s': `${String(look.wobbleS)}s`,
    };
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    this.#card = document.createElement('div');
    this.#card.className = 'card';
    this.#pictures = document.createElement('div');
    this.#pictures.className = 'pictures';
    this.#tiles = document.createElement('div');
    this.#tiles.className = 'tiles';
    // 100 of the page's px across, to measure them in the screen's.
    this.#probe = document.createElement('span');
    this.#probe.className = 'probe';
    root.append(this.#card, this.#pictures, this.#tiles, this.#probe);
    host.append(root);
    this.#root = root;

    this.#card.addEventListener('click', () => {
      if (this.#task && this.#task.kind !== 'read') this.#input.again();
    });
    this.#pictures.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target.closest('[data-index]') : null;
      if (!(target instanceof HTMLButtonElement) || target.disabled) return;
      this.#input.pick(Number(target.dataset['index']));
    });
    // Her finger on a tile says its sound and picks it up, to carry to a slot.
    this.#tiles.addEventListener('pointerdown', (event) => {
      const target = event.target instanceof Element ? event.target.closest('[data-tile]') : null;
      if (!(target instanceof HTMLElement) || this.#carry || target.dataset['used'] !== undefined) {
        return;
      }
      if (this.#tiles.classList.contains('off')) return;
      event.preventDefault();
      const tile = Number(target.dataset['tile']);
      this.#input.touch(tile);
      this.#take(target, tile, event);
    });
    // Her finger anywhere on the screen as she carries it (it's let go over the classroom too).
    window.addEventListener('pointermove', (event) => {
      if (this.#carry?.pointer === event.pointerId) this.#follow(event.clientX, event.clientY);
    });
    window.addEventListener('pointerup', (event) => {
      if (this.#carry?.pointer === event.pointerId) this.#letGo(event.clientX, event.clientY);
    });
    window.addEventListener('pointercancel', (event) => {
      if (this.#carry?.pointer === event.pointerId) this.#slideBack();
    });
  }

  /** Draws the question as the lesson has it (only what's changed). `inside`: the camera's in class. */
  update(lesson: LessonState | null, inside: boolean): void {
    const task = inside ? wordOf(lesson) : null;
    const phase = lesson?.phase;
    const showing = task !== null && (phase === 'show' || phase === 'ask' || phase === 'right');
    const now = [
      showing,
      lesson?.question,
      task?.word,
      task?.kind,
      phase,
      lesson?.slots.join(','),
      lesson?.wrong,
    ].join(' ');
    if (now === this.#shown) return;
    this.#shown = now;
    const tags = document.body.dataset;
    if (!showing || !lesson) {
      this.#root.hidden = true;
      this.#task = null;
      this.#wobbled = 0;
      this.#dropCarry();
      delete tags['words'];
      delete tags['word'];
      delete tags['filled'];
      return;
    }
    this.#root.hidden = false;
    if (task !== this.#task) {
      // A new question: its card, and what she chooses from.
      this.#task = task;
      this.#wobbled = 0;
      this.#dropCarry();
      this.#build(task);
    }
    tags['words'] = task.kind;
    tags['word'] = task.word;
    const asking = phase === 'ask';
    const right = phase === 'right';
    this.#pictures.classList.toggle('up', asking || right);
    this.#tiles.classList.toggle('up', asking || right);
    this.#tiles.classList.toggle('off', !asking);
    this.#root.classList.toggle('right', right);
    for (const button of this.#pictures.querySelectorAll<HTMLButtonElement>('[data-index]')) {
      const tapped = Number(button.dataset['index']) === lesson.tapped;
      button.disabled = !asking;
      button.classList.toggle('right', right && tapped);
      button.classList.toggle('dim', right && !tapped);
    }
    // Spelling: each slot shows the letter dropped into it, and its tile's place stays empty.
    const used = new Set(lesson.slots.filter((at) => at !== null));
    for (const [slot, el] of this.#card.querySelectorAll<HTMLElement>('[data-slot]').entries()) {
      const tile = lesson.slots[slot];
      const letter = tile === null || tile === undefined ? '' : (task.choices[tile] ?? '');
      if (el.textContent !== letter) {
        el.textContent = letter;
        el.classList.toggle('filled', letter !== '');
        if (letter !== '') this.#restart(el, 'pop');
      }
    }
    for (const el of this.#tiles.querySelectorAll<HTMLElement>('[data-tile]')) {
      const isUsed = used.has(Number(el.dataset['tile']));
      if (isUsed) el.dataset['used'] = '';
      else delete el.dataset['used'];
    }
    tags['filled'] = String(used.size);
    // A wrong picture wobbles (again, at each one); a wrong tile wobbles as it's let go.
    if (lesson.wrong > this.#wobbled && task.kind !== 'spell') {
      const button = this.#pictures.querySelector(`[data-index="${String(lesson.tapped)}"]`);
      if (button instanceof HTMLElement) this.#restart(button, 'wobble');
    }
    this.#wobbled = lesson.wrong;
  }

  /** Whether her finger's carrying a tile just now. */
  get carrying(): boolean {
    return this.#carry !== null;
  }

  /** A question's card, and its pictures or tiles. */
  #build(task: WordTask): void {
    this.#card.replaceChildren();
    this.#card.className = `card ${task.kind}`;
    this.#restart(this.#card, 'in');
    if (task.kind === 'read') {
      const word = document.createElement('div');
      word.className = 'word';
      word.textContent = task.word;
      this.#card.append(word);
      this.#card.setAttribute('aria-label', task.word);
    } else if (task.kind === 'sound') {
      const letter = document.createElement('div');
      letter.className = 'letter';
      letter.textContent = task.word[0] ?? '';
      this.#card.append(letter);
      this.#card.setAttribute('aria-label', `The sound of ${task.word[0] ?? ''}`);
    } else {
      this.#card.append(this.#picture(task.word));
      const slots = document.createElement('div');
      slots.className = 'slots';
      for (let i = 0; i < task.word.length; i++) {
        const slot = document.createElement('span');
        slot.className = 'slot';
        slot.dataset['slot'] = String(i);
        slots.append(slot);
      }
      this.#card.append(slots);
      this.#card.setAttribute('aria-label', 'Spell this');
    }
    this.#pictures.replaceChildren();
    this.#tiles.replaceChildren();
    if (task.kind === 'spell') {
      for (const [i, letter] of task.choices.entries()) {
        const tile = document.createElement('span');
        tile.className = 'tile';
        tile.dataset['tile'] = String(i);
        tile.dataset['letter'] = letter;
        tile.textContent = letter;
        tile.setAttribute('aria-label', letter);
        this.#tiles.append(tile);
      }
    } else {
      for (const [i, word] of task.choices.entries()) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'choice';
        button.dataset['index'] = String(i);
        button.dataset['word'] = word;
        button.setAttribute('aria-label', word);
        button.append(this.#picture(word));
        this.#pictures.append(button);
      }
    }
  }

  /** A word's picture (see `wordPicture`). */
  #picture(word: string): HTMLElement {
    const entry = this.#data.school.words.list.find((w) => w.word === word);
    return entry ? wordPicture(entry.picture, word, this.#data) : document.createElement('span');
  }

  /** Starts a class's animation over (off and on again, with a layout between). */
  #restart(el: HTMLElement, name: string): void {
    el.classList.remove(name);
    el.getBoundingClientRect();
    el.classList.add(name);
  }

  /** One of the page's px in screen px (`--u`, which shrinks on a short screen). */
  #unit(): number {
    const across = this.#probe.getBoundingClientRect().width / 100;
    return across > 0 ? across : 1;
  }

  /** Her finger takes a tile: it lifts onto her finger, its place left empty. */
  #take(from: HTMLElement, tile: number, event: PointerEvent): void {
    const home = from.getBoundingClientRect();
    const held = from.cloneNode(true) as HTMLElement;
    held.classList.add('held');
    delete held.dataset['tile'];
    this.#root.append(held);
    this.#carry = { pointer: event.pointerId, held, tile, home };
    try {
      this.#root.setPointerCapture(event.pointerId);
    } catch {
      // (A synthetic pointer can't be captured; its moves still come here.)
    }
    from.classList.add('lifted');
    this.#follow(event.clientX, event.clientY);
  }

  /** The tile she's carrying, a little above her fingertip (so she sees it). */
  #follow(x: number, y: number): void {
    const held = this.#carry?.held;
    if (!held) return;
    const above = this.#data.school.words.look.aboveFingerPx * this.#unit();
    held.style.left = `${String(x)}px`;
    held.style.top = `${String(y - above)}px`;
  }

  /**
   * She lets go: over a slot (the nearest whose box, grown by half a slot all round, holds the
   * tile's middle) it's dropped there; anywhere else it slides back.
   */
  #letGo(x: number, y: number): void {
    const carry = this.#carry;
    if (!carry) return;
    const above = this.#data.school.words.look.aboveFingerPx * this.#unit();
    const cy = y - above;
    let best: { slot: number; d: number } | null = null;
    for (const el of this.#card.querySelectorAll<HTMLElement>('[data-slot]')) {
      const box = el.getBoundingClientRect();
      const grow = box.width / 2;
      const inside =
        x >= box.left - grow &&
        x <= box.right + grow &&
        cy >= box.top - grow &&
        cy <= box.bottom + grow;
      const d = Math.hypot(x - (box.left + box.right) / 2, cy - (box.top + box.bottom) / 2);
      if (inside && (!best || d < best.d)) best = { slot: Number(el.dataset['slot']), d };
    }
    if (!best) {
      this.#slideBack();
      return;
    }
    const result = this.#input.drop(carry.tile, best.slot);
    if (result === 'in') {
      this.#dropCarry();
      return;
    }
    if (result === 'wrong') {
      // It wobbles where she let it go, then slides back.
      this.#carry = null;
      const { held } = carry;
      this.#restart(held, 'wobble');
      setTimeout(() => {
        this.#carry = carry;
        this.#slideBack();
      }, this.#data.school.words.look.wobbleS * 1000);
      return;
    }
    this.#slideBack();
  }

  /** The tile she's carrying slides back to its place in the row. */
  #slideBack(): void {
    const carry = this.#carry;
    if (!carry) return;
    this.#carry = null;
    const { held, home, tile } = carry;
    held.classList.remove('wobble');
    held.classList.add('back');
    held.style.left = `${String(home.left + home.width / 2)}px`;
    held.style.top = `${String(home.top + home.height / 2)}px`;
    let finished = false;
    const done = (): void => {
      if (finished) return;
      finished = true;
      held.remove();
      this.#tiles.querySelector(`[data-tile="${String(tile)}"]`)?.classList.remove('lifted');
    };
    held.addEventListener('transitionend', done, { once: true });
    // (And in case no transition runs: a hidden tab, or reduced motion.)
    setTimeout(done, this.#data.school.words.look.backS * 1000 + 100);
  }

  /** Drops whatever her finger's carrying (it went in, or the question's gone). */
  #dropCarry(): void {
    const carry = this.#carry;
    if (!carry) return;
    carry.held.remove();
    this.#tiles.querySelector(`[data-tile="${String(carry.tile)}"]`)?.classList.remove('lifted');
    this.#carry = null;
  }
}
