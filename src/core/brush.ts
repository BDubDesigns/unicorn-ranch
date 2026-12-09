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

/**
 * What her brush throws off a unicorn as she brushes it (Brandon, Dec 9: brushing follows
 * petting's rule, "hearts while the bar fills, sparkles once it's full"): while it's tangled at all
 * (its brushed bar below full), tufts of fluff in its mane colours; smooth, its sparkles.
 */
export function brushThrows(unicorn: UnicornState): 'tufts' | 'sparkles' {
  return unicorn.tangles > 0 ? 'tufts' : 'sparkles';
}

/**
 * The colour (a palette name) of the tufts her brush flicks off a unicorn (Brandon, Dec 9: "the
 * right color depending whether it's brushing the main body or the mane"), from the part it's on,
 * never the colour under it (no pink tufts off its nose): its coat's colour on its coat; on its
 * mane, the band of its mane colours there, `share` of the way along it from its forehead (0) to
 * its withers (1), the bands running along it as its mane's puffs are coloured.
 */
export function tuftColour(look: string, part: BrushPart, share: number, data: GameData): string {
  const traits = data.herd[look];
  if (!traits) throw new Error(`No unicorn ${look} in the herd`);
  if (part === 'coat') return traits.coat;
  const { mane } = traits;
  const band = Math.min(mane.length - 1, Math.max(0, Math.floor(share * mane.length)));
  return mane[band] ?? traits.coat;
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
 * last zone fills. Like petting (Brandon, Dec 9), hearts come while its bar fills: one for every
 * `brush.heartEvery` of it she brushes, so brushing it from when it asks to full gives three. What
 * she's brushed toward its next heart carries over (in memory only: see `combed`), so hearts
 * follow the brushing she's actually done; a unicorn with no tangles left gives none. Without the
 * brush in her hand, nothing changes.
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
  // Toward its next heart: a heart for each `heartEvery` of it (a hair of rounding allowed).
  const { heartEvery } = data.brush;
  const toward = unicorn.combed + away;
  const hearts = Math.floor(toward / heartEvery + 1e-9);
  const after: UnicornState = {
    ...unicorn,
    brushed: full ? brushed.map(() => 1) : brushed,
    tangles: unicorn.tangles - away,
    combed: Math.max(0, toward - hearts * heartEvery),
    hearts: unicorn.hearts + hearts,
  };
  return { ...state, unicorns: state.unicorns.map((u, i) => (i === index ? after : u)) };
}
