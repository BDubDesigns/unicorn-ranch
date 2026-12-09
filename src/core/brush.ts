import type { GameData } from '../data';
import type { GameState, UnicornState } from './state';

/**
 * Brushing, a need (Brandon, Dec 8): tangles build slowly, and at `brush.tangles.messy` a unicorn
 * wants brushing. In the care view, with the brush from the tray, she brushes its mane and coat.
 * It's the least urgent need: it shows in the bubble and on the card, and it asks, but it never
 * makes a unicorn droop, walk anywhere or follow her.
 */

/** Which part of a unicorn her brush is on: its mane (its hair), or its coat. */
export type BrushPart = 'mane' | 'coat';

/** Whether a unicorn is tangled enough to want brushing. */
export function isMessy(unicorn: UnicornState, data: GameData): boolean {
  return unicorn.tangles >= data.brush.tangles.messy;
}

/** A moment away from her brush: a unicorn gets a little more tangled. */
export function tangle(unicorn: UnicornState, dt: number, data: GameData): UnicornState {
  const { perS } = data.brush.tangles;
  return { ...unicorn, tangles: Math.min(1, unicorn.tangles + perS * dt) };
}

/** No zone brushed yet, this visit: as she comes up to it. */
export function unbrushed(data: GameData): number[] {
  return data.brush.zones.map(() => 0);
}

/**
 * Which of its zones (an index in `brush.zones`) her brush is on: on this part, this far along its
 * length (m in its own frame, toward its head +). Null where no zone is (its tail, its back legs):
 * brushing there doesn't count.
 */
export function brushZone(part: BrushPart, along: number, data: GameData): number | null {
  const index = data.brush.zones.findIndex(
    (zone) => zone.part === part && along >= zone.along[0] && along < zone.along[1],
  );
  return index < 0 ? null : index;
}

/** Whether every zone of a unicorn has been brushed full this visit (the ✓ pulses). */
export function brushedFull(unicorn: UnicornState): boolean {
  return unicorn.brushed.length > 0 && unicorn.brushed.every((zone) => zone >= 1);
}

/** She takes the brush in her hand, caring for one of her unicorns (not a wild one at the fence). */
export function holdBrush(state: GameState): GameState {
  if (state.caring === null || state.held.kind === 'brush') return state;
  return { ...state, held: { kind: 'brush' } };
}

/**
 * She brushes the unicorn she's caring for: her brush travelled `metres` over zone `zone` (see
 * `brushZone`). The zone fills by that over `brush.strokeM` (a zone that's full takes no more), and
 * the tangles go down by the same share of what's left to brush, so it's untangled exactly as the
 * last zone fills. Then, if she brushed away `brush.worth` or more this visit, it gives
 * `brush.hearts`. Without the brush in her hand, nothing changes.
 */
export function brush(state: GameState, zone: number, metres: number, data: GameData): GameState {
  const index = state.caring;
  const unicorn = index === null ? undefined : state.unicorns[index];
  if (index === null || !unicorn || state.held.kind !== 'brush') return state;
  const was = unicorn.brushed[zone];
  if (was === undefined || was >= 1 || metres <= 0) return state;
  const added = Math.min(1 - was, metres / data.brush.strokeM);
  const left = unicorn.brushed.reduce((sum, z) => sum + (1 - Math.min(1, z)), 0);
  const brushed = unicorn.brushed.map((z, i) => (i === zone ? was + added : z));
  const full = brushed.every((z) => z >= 1 - 1e-9);
  // Brushing away its share of what's left: all of it, as the last zone fills.
  const away = full ? unicorn.tangles : (unicorn.tangles * added) / left;
  const combed = unicorn.combed + away;
  const good = full && combed >= data.brush.worth;
  const after: UnicornState = {
    ...unicorn,
    brushed: full ? brushed.map(() => 1) : brushed,
    tangles: unicorn.tangles - away,
    combed,
    hearts: unicorn.hearts + (good ? data.brush.hearts : 0),
  };
  return { ...state, unicorns: state.unicorns.map((u, i) => (i === index ? after : u)) };
}
