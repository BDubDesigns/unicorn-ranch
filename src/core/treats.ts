import type { GameData } from '../data';
import type { GameState } from './state';

/**
 * What's in her hand in the care view, from the tool tray: just her hand (to pet), or an apple from
 * her basket (a name in the apples). The tray takes more tools later (the brush) as more kinds here.
 */
export type Held = { kind: 'hand' } | { kind: 'apple'; apple: string };

/** Her bare hand: what she holds whenever she isn't holding anything else. */
export const bareHand: Held = { kind: 'hand' };

/** A point in the world (m): x, y up, z. */
export type Point3 = readonly [number, number, number];

/**
 * She takes an apple of this colour from her basket into her hand, caring for a unicorn (or at the
 * fence, feeding the wild one). Not one she hasn't got (or away from the care view): nothing
 * changes.
 */
export function holdApple(state: GameState, apple: string): GameState {
  const close = state.caring !== null || state.befriending;
  if (!close || (state.basket[apple] ?? 0) <= 0) return state;
  return { ...state, held: { kind: 'apple', apple } };
}

/** She puts down whatever she holds: her bare hand again, to pet. */
export function holdHand(state: GameState): GameState {
  return state.held.kind === 'hand' ? state : { ...state, held: bareHand };
}

/** Whether a unicorn that looks like this (a name in the herd) loves this apple best. */
export function loves(look: string, apple: string, data: GameData): boolean {
  return data.herd[look]?.favourite === apple;
}

/** How many hearts an apple gives a unicorn that looks like this: its favourite, the most. */
export function treatHearts(look: string, apple: string, data: GameData): number {
  const { hearts } = data.treats;
  return loves(look, apple, data) ? hearts.favourite : hearts.other;
}

/**
 * Whether an apple let go here (in the world) is at a unicorn's mouth (the tip of its muzzle): what
 * she sees is what counts, so it's where the apple is drawn against where its muzzle is.
 */
export function atMouth(apple: Point3, mouth: Point3, data: GameData): boolean {
  const [ax, ay, az] = apple;
  const [mx, my, mz] = mouth;
  return Math.hypot(ax - mx, ay - my, az - mz) <= data.treats.mouth;
}

/**
 * She feeds the apple in her hand to the unicorn she's caring for: it's used up (one fewer in her
 * basket), it gives hearts (its favourite colour the most) and fills a little of its belly (hay is
 * what fills it), and her hand's empty again. Nothing in her hand, or nobody to feed: nothing
 * changes. (Full of love or not: an apple she gives always counts.)
 */
export function feedApple(state: GameState, data: GameData): GameState {
  const index = state.caring;
  const unicorn = index === null ? undefined : state.unicorns[index];
  if (index === null || !unicorn || state.held.kind !== 'apple') return state;
  const { apple } = state.held;
  const have = state.basket[apple] ?? 0;
  if (have <= 0) return { ...state, held: bareHand };
  const fed = {
    ...unicorn,
    hearts: unicorn.hearts + treatHearts(unicorn.look, apple, data),
    hunger: Math.max(0, unicorn.hunger - data.treats.food),
  };
  return {
    ...state,
    held: bareHand,
    basket: { ...state.basket, [apple]: have - 1 },
    unicorns: state.unicorns.map((u, i) => (i === index ? fed : u)),
  };
}

/** How many apples she has, of every colour. */
export function applesInBasket(state: GameState): number {
  return Object.values(state.basket).reduce((sum, n) => sum + n, 0);
}

/**
 * Apples into her basket, by colour (the ?basket= link, for trying apples she can't grow yet).
 * Names that aren't apples in the data are left out, and listed in `unknown`.
 */
export function fillBasket(
  state: GameState,
  apples: Record<string, number>,
  data: GameData,
): { state: GameState; unknown: string[] } {
  const unknown: string[] = [];
  const basket = { ...state.basket };
  for (const [apple, count] of Object.entries(apples)) {
    if (!(apple in data.apples)) unknown.push(apple);
    else basket[apple] = Math.max(0, Math.floor(count));
  }
  return { state: { ...state, basket }, unknown };
}
