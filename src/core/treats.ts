import type { Looks } from './mixing';
import { looksOf } from './wedding';
import type { GameData } from '../data';
import type { GameState } from './state';

/**
 * What's in her hand up close, from the tool tray: just her hand (to pet), the brush (to brush
 * it), a treat from her basket (an apple's colour or a crop: a name in the apples or the crops), or
 * at a seed plot the shovel (to dig). More tools are more kinds here.
 */
export type Held =
  { kind: 'hand' } | { kind: 'brush' } | { kind: 'treat'; treat: string } | { kind: 'shovel' };

/** Her bare hand: what she holds whenever she isn't holding anything else. */
export const bareHand: Held = { kind: 'hand' };

/** A point in the world (m): x, y up, z. */
export type Point3 = readonly [number, number, number];

/**
 * Every treat there is, in the order the tray shows them: the apples' colours, then the crops
 * (queue 34). A new crop is a new treat with nothing more.
 */
export function treatNames(data: GameData): string[] {
  return [...Object.keys(data.apples), ...Object.keys(data.crops)];
}

/** Whether a name is a treat: an apple's colour or a crop. */
export function isTreat(name: string, data: GameData): boolean {
  return name in data.apples || name in data.crops;
}

/**
 * She takes a treat (an apple of a colour, a carrot) from her basket into her hand, caring for a
 * unicorn (or at the fence, feeding the wild one). Not one she hasn't got (or away from the care
 * view): nothing changes.
 */
export function holdTreat(state: GameState, treat: string): GameState {
  const close = state.caring !== null || state.befriending;
  if (!close || (state.basket[treat] ?? 0) <= 0) return state;
  return { ...state, held: { kind: 'treat', treat } };
}

/** She puts down whatever she holds: her bare hand again, to pet. */
export function holdHand(state: GameState): GameState {
  return state.held.kind === 'hand' ? state : { ...state, held: bareHand };
}

/** Whether a unicorn that looks like this (a name in the herd) loves this treat best. */
export function loves(
  look: string,
  apple: string,
  data: GameData,
  looks: Looks | undefined = data.herd[look],
): boolean {
  return looks?.favourite === apple;
}

/** How many hearts a treat gives a unicorn that looks like this: its favourite, the most. */
export function treatHearts(
  look: string,
  apple: string,
  data: GameData,
  looks: Looks | undefined = data.herd[look],
): number {
  const { hearts } = data.treats;
  return loves(look, apple, data, looks) ? hearts.favourite : hearts.other;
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
 * Whether a unicorn has just had a treat (within `treats.cooldownS` of play), so it politely
 * declines another: one treat at a time, so apples saved up can't be heaped on it for hearts.
 */
export function justHadTreat(state: GameState, index: number): boolean {
  const unicorn = state.unicorns[index];
  return unicorn !== undefined && state.elapsedS < unicorn.treatUntilS;
}

/**
 * Whether the unicorn she's caring for would decline the apple in her hand now (it's just had a
 * treat). The view asks, to show a polite shake of its head rather than a gulp.
 */
export function declines(state: GameState): boolean {
  return state.caring !== null && state.held.kind === 'treat' && justHadTreat(state, state.caring);
}

/**
 * She feeds the apple in her hand to the unicorn she's caring for: it's used up (one fewer in her
 * basket), it gives hearts (its favourite colour the most) and fills a little of its belly (hay is
 * what fills it), and her hand's empty again; it's had its treat for `treats.cooldownS`. Just had
 * one, it declines: the apple stays in her hand, not used up, and no hearts. Nothing in her hand,
 * or nobody to feed: nothing changes. (Full of love or not: an apple she gives always counts.)
 */
export function feedTreat(state: GameState, data: GameData): GameState {
  const index = state.caring;
  const unicorn = index === null ? undefined : state.unicorns[index];
  if (index === null || !unicorn || state.held.kind !== 'treat') return state;
  if (declines(state)) return state;
  const { treat: apple } = state.held;
  const have = state.basket[apple] ?? 0;
  if (have <= 0) return { ...state, held: bareHand };
  const fed = {
    ...unicorn,
    hearts:
      unicorn.hearts + treatHearts(unicorn.look, apple, data, looksOf(state, unicorn.look, data)),
    hunger: Math.max(0, unicorn.hunger - data.treats.food),
    treatUntilS: state.elapsedS + data.treats.cooldownS,
  };
  return {
    ...state,
    held: bareHand,
    basket: { ...state.basket, [apple]: have - 1 },
    unicorns: state.unicorns.map((u, i) => (i === index ? fed : u)),
  };
}

/** How many treats she has in her basket, of every kind (apples, carrots). */
export function treatsInBasket(state: GameState): number {
  return Object.values(state.basket).reduce((sum, n) => sum + n, 0);
}

/**
 * Treats into her basket, by name (the ?basket= link, for trying apples she can't grow yet, or
 * carrots: red:3,carrot:2). Names that aren't treats in the data are left out, and listed in
 * `unknown`.
 */
export function fillBasket(
  state: GameState,
  apples: Record<string, number>,
  data: GameData,
): { state: GameState; unknown: string[] } {
  const unknown: string[] = [];
  const basket = { ...state.basket };
  for (const [apple, count] of Object.entries(apples)) {
    if (!isTreat(apple, data)) unknown.push(apple);
    else basket[apple] = Math.max(0, Math.floor(count));
  }
  return { state: { ...state, basket }, unknown };
}
