import type { GameData } from '../data';
import { outS, passagePlace, stepPassage, type Passage } from './door';
import type { GameState } from './state';
import { callToFence } from './wild';

/**
 * The greenhouse (queue 34; Brandon, Dec 12: "Drag and drop the seed to the place you wanna grow it
 * works"): on the orchard's lawn, she walks to its glass door and goes in (as her house's: door.ts),
 * to its beds. She drags a seed from the basket on the bench to an empty spot in a bed (endless
 * seeds: crops repeat, so planting is quick; trees keep the full dig and cover), waters it once
 * with the can, and it grows through its stages (`crops`) while she plays; ready, she picks it
 * into her basket, a treat like an apple: carrots are tugged up by their leaves, strawberries
 * tapped off the bush a berry at a time (queue 35), till it's picked bare. A carrot's spot is
 * empty again; a strawberry bush, in its jar, stays, back to its leaves, waiting for water. The
 * first of a treat that brings a wild unicorn calls it to the fence (wild.ts). The beds are saved;
 * being inside never is (a game always starts on the ranch).
 */

/**
 * A crop growing in a bed: which (a name in the crops), how long it's grown (s), and how far it
 * had grown when she watered it this time round (s), or null while it's thirsty: one watering
 * grows it all the way to ready (Brandon, Dec 12: "only require watering once per growth cycle").
 * Ready, `picked` is how many of its `picks` she's taken (a strawberry bush's berries, one a tap).
 */
export interface CropState {
  crop: string;
  grownS: number;
  wateredS: number | null;
  picked: number;
}

/** A bed's spots, in rows from the back (each `cols` long): a crop growing, or empty (null). */
export type BedState = (CropState | null)[];

/** Going in, inside, or going out through its door (see door.ts). Never saved. */
export type GreenhouseVisit = Passage;

/**
 * The beds at a new game, as many spots each as the data's beds have: empty, or (a `planted` bed)
 * its crop in each, at the stage it grows back from, thirsty.
 */
export function newBeds(data: GameData): BedState[] {
  return data.greenhouse.beds.map((bed) =>
    Array.from({ length: bed.cols * bed.rows }, () =>
      bed.planted ? regrown(bed.crop, data) : null,
    ),
  );
}

/** A crop that stays, back at the stage it grows back from (`regrows`), thirsty; else null. */
function regrown(crop: string, data: GameData): CropState | null {
  const look = data.crops[crop];
  const from = look?.stages.find((stage) => stage.id === look.regrows);
  if (!look || !from) return null;
  return { crop, grownS: from.at * look.growS, wateredS: null, picked: 0 };
}

/**
 * Where a spot in a bed is, in the greenhouse's own frame (x across, z toward the camera, from the
 * middle of its floor): its rows from the back, each spot `apart` from the next.
 */
export function spotIn(bedIndex: number, spot: number, data: GameData): [number, number] | null {
  const bed = data.greenhouse.beds[bedIndex];
  if (!bed || spot < 0 || spot >= bed.cols * bed.rows) return null;
  const col = spot % bed.cols;
  const row = Math.floor(spot / bed.cols);
  // (Each row further forward stands `stagger` m further right: strawberry jars, so the front one
  // hides none of the back one's pockets.)
  return [
    bed.at[0] + (col - (bed.cols - 1) / 2) * bed.apart + (row - (bed.rows - 1) / 2) * bed.stagger,
    bed.at[1] + (row - (bed.rows - 1) / 2) * bed.apart,
  ];
}

/**
 * The spot in any bed nearest a point (in the greenhouse's frame), within `reach` m; or null. With
 * `crop`, only in that crop's beds (where a seed of it can go).
 */
export function spotNear(
  at: readonly [number, number],
  reach: number,
  data: GameData,
  crop?: string,
): { bed: number; spot: number } | null {
  let best: { bed: number; spot: number; off: number } | null = null;
  for (const [bedIndex, bed] of data.greenhouse.beds.entries()) {
    if (crop !== undefined && bed.crop !== crop) continue;
    for (let spot = 0; spot < bed.cols * bed.rows; spot++) {
      const p = spotIn(bedIndex, spot, data);
      if (!p) continue;
      const off = Math.hypot(p[0] - at[0], p[1] - at[1]);
      if (off <= reach && (!best || off < best.off)) best = { bed: bedIndex, spot, off };
    }
  }
  return best && { bed: best.bed, spot: best.spot };
}

/** Whether a crop is grown all the way: ready to pick. */
export function isReady(crop: CropState, data: GameData): boolean {
  const look = data.crops[crop.crop];
  return look !== undefined && crop.grownS >= look.growS;
}

/**
 * What a crop looks like now: `seed` (planted, not grown yet), one of its stages (the last it's
 * grown past), or `ready`.
 */
export function cropStage(crop: CropState, data: GameData): string {
  const look = data.crops[crop.crop];
  if (!look) return 'seed';
  if (crop.grownS >= look.growS) return 'ready';
  let stage = 'seed';
  for (const { id, at } of look.stages) {
    if (crop.grownS > 0 && crop.grownS >= at * look.growS) stage = id;
  }
  return stage;
}

/** Whether a crop needs watering (its water drop over it): not ready, and not watered yet. */
export function cropThirsty(crop: CropState, data: GameData): boolean {
  return !isReady(crop, data) && crop.wateredS === null;
}

/**
 * How much of the wait to ready is left since she watered it, from 1 (just watered) to 0 (ready):
 * the countdown ring round its spot (Brandon, Dec 12: "Emptying ring"), and how wet its soil looks.
 * Null when there's nothing to wait for (thirsty, or ready: its cue's showing instead).
 */
export function cropTimer(crop: CropState, data: GameData): number | null {
  const look = data.crops[crop.crop];
  if (!look || crop.wateredS === null || isReady(crop, data)) return null;
  const lengthS = look.growS - crop.wateredS;
  return lengthS > 0 ? Math.min(1, Math.max(0, (look.growS - crop.grownS) / lengthS)) : null;
}

/** How wet a crop's soil looks, from 1 (just watered) to 0 (thirsty, or grown on it to ready). */
export function cropWater(crop: CropState, data: GameData): number {
  return cropTimer(crop, data) ?? 0;
}

/**
 * A crop grown on `seconds` as play would, watered the moment it's thirsty (a test hook's and the
 * screenshots' quick way to a crop partway grown).
 */
export function growWatered(crop: CropState, seconds: number, data: GameData): CropState {
  const watered = cropThirsty(crop, data) ? { ...crop, wateredS: crop.grownS } : crop;
  return growCrop(watered, seconds, data);
}

/**
 * A moment of a crop's life: watered, it grows on to ready; thirsty, or ready, it waits. From its
 * watering it's ready `growS` later, wherever it was watered (Brandon, Dec 13: "1 minute grow times
 * everywhere"): a bush back at its leaves goes through the rest of its stages in the same minute a
 * seed takes for all of them.
 */
export function growCrop(crop: CropState, dtS: number, data: GameData): CropState {
  const look = data.crops[crop.crop];
  if (!look || crop.wateredS === null || crop.grownS >= look.growS) return crop;
  const pace = (look.growS - crop.wateredS) / look.growS;
  return { ...crop, grownS: Math.min(look.growS, crop.grownS + dtS * pace) };
}

/** A moment of play for every bed (time passes only while she plays, wherever she is). */
export function growBeds(beds: BedState[], dtS: number, data: GameData): BedState[] {
  const grown = beds.map((bed) => bed.map((crop) => crop && growCrop(crop, dtS, data)));
  const same = grown.every((bed, i) => bed.every((crop, j) => crop === beds[i]?.[j]));
  return same ? beds : grown;
}

/** How many crops are ready, in every bed (or of one crop, by its name). */
export function readyCount(state: GameState, data: GameData, of?: string): number {
  return state.beds
    .flat()
    .filter(
      (crop) => crop !== null && isReady(crop, data) && (of === undefined || crop.crop === of),
    ).length;
}

/** The crops with something ready, in the order of the beds that grow them (for the roof bubble). */
export function readyCrops(state: GameState, data: GameData): string[] {
  const names = data.greenhouse.beds.map((bed) => bed.crop);
  return [...new Set(names)].filter((name) => readyCount(state, data, name) > 0);
}

/** The crop in a bed's spot, if there is one. */
export function cropAt(state: GameState, bed: number, spot: number): CropState | null {
  return state.beds[bed]?.[spot] ?? null;
}

/** A bed's spot changed. */
function withCrop(state: GameState, bed: number, spot: number, crop: CropState | null): GameState {
  const beds = state.beds.map((b, i) => (i === bed ? b.map((c, j) => (j === spot ? crop : c)) : b));
  return { ...state, beds };
}

/**
 * Whether she's won a crop's seeds in the sticker book (its basket's on the bench: queue 41), or
 * with no crop named, any crop's. Till then the greenhouse is only a room: nothing to plant, so it
 * neither invites her nor guides her.
 */
export function hasCropSeeds(state: GameState, crop?: string): boolean {
  return crop === undefined ? state.cropSeeds.length > 0 : state.cropSeeds.includes(crop);
}

/**
 * She lets go of a seed over an empty spot in a bed: it's planted there (the bed's crop), thirsty.
 * Not inside, the spot's taken, or she hasn't won that crop's seeds: nothing changes.
 */
export function plantSeed(state: GameState, bed: number, spot: number, data: GameData): GameState {
  const crop = data.greenhouse.beds[bed]?.crop;
  if (!isInGreenhouse(state) || crop === undefined || spotIn(bed, spot, data) === null) {
    return state;
  }
  if (!hasCropSeeds(state, crop)) return state;
  if (cropAt(state, bed, spot) !== null) return state;
  return withCrop(state, bed, spot, { crop, grownS: 0, wateredS: null, picked: 0 });
}

/**
 * The can's water reaches a spot: a thirsty crop there is watered all the way at once (Brandon,
 * Dec 12: "fully water once any water at all hits it"), enough to grow it to ready. One already
 * watered, a ready one, an empty spot, or not inside: nothing changes.
 */
export function waterSpot(state: GameState, bed: number, spot: number, data: GameData): GameState {
  const crop = cropAt(state, bed, spot);
  if (!isInGreenhouse(state) || !crop || !cropThirsty(crop, data)) return state;
  return withCrop(state, bed, spot, { ...crop, wateredS: crop.grownS });
}

/** How many picks a ready crop has left on it (a bush's berries; a carrot's one), or 0. */
export function picksLeft(crop: CropState, data: GameData): number {
  const look = data.crops[crop.crop];
  if (!look || !isReady(crop, data)) return 0;
  return Math.max(0, look.picks - crop.picked);
}

/**
 * She's picked one off a ready crop (a carrot tugged up, a strawberry tapped off its bush): it's in
 * her basket, a treat. Once the last is picked the spot's empty again, or a crop that stays (a
 * strawberry bush) is back to the stage it grows back from, thirsty. The first of a treat that
 * brings a wild unicorn calls it to the fence (see wild.ts). Not ready, or not inside: nothing
 * changes.
 */
export function harvest(state: GameState, bed: number, spot: number, data: GameData): GameState {
  const crop = cropAt(state, bed, spot);
  if (!isInGreenhouse(state) || !crop || picksLeft(crop, data) === 0) return state;
  const left = picksLeft(crop, data) - 1;
  const after = left > 0 ? { ...crop, picked: crop.picked + 1 } : regrown(crop.crop, data);
  const picked = withCrop(state, bed, spot, after);
  const basket = { ...picked.basket, [crop.crop]: (picked.basket[crop.crop] ?? 0) + 1 };
  return callToFence({ ...picked, basket }, crop.crop, data);
}

/** She's at its door: it swings open and she goes in. */
export function enterGreenhouse(state: GameState): GameState {
  return { ...state, greenhouse: { way: 'in', s: 0 } };
}

/** Straight inside, the door already behind her (for tests, and a quick way in). */
export function insideGreenhouse(state: GameState): GameState {
  return { ...state, greenhouse: { way: 'inside', s: 0 } };
}

/** Whether she's inside it now (not on her way in or out). */
export function isInGreenhouse(state: GameState): boolean {
  return state.greenhouse?.way === 'inside';
}

/** The door button: out of the greenhouse (she steps out, and the door shuts behind her). */
export function stepOutOfGreenhouse(state: GameState): GameState {
  const visit = state.greenhouse;
  if (!visit || visit.way !== 'inside') return state;
  return { ...state, greenhouse: { way: 'out', s: 0 } };
}

/** Out of it altogether (she's off to do something else). */
export function stopGreenhouse(state: GameState): GameState {
  return state.greenhouse ? { ...state, greenhouse: null } : state;
}

/**
 * Moves going in or out on by `dt`: the door swings and she steps in or out of the doorway (as her
 * house's). In, once she's in the doorway she's inside; out, once the door's shut she's out.
 */
export function stepGreenhouse(state: GameState, dt: number, data: GameData): GameState {
  const visit = state.greenhouse;
  if (!visit || visit.way === 'inside') return state;
  const { door } = data.greenhouse;
  const passage = stepPassage(visit, dt, door);
  const place = passagePlace(passage ?? { way: 'out', s: outS(door) }, 'greenhouse', door, data);
  const hero = { ...state.hero, ...place, goal: null };
  return { ...state, hero, greenhouse: passage ?? null };
}

/**
 * The data with every crop growing at `greenhouse.quick` of its pace (the ?quickgrow test hook), so
 * a test of what happens isn't mostly waiting. Never in the game itself.
 */
export function quickCrops(data: GameData): GameData {
  const share = data.greenhouse.quick;
  const crops = Object.fromEntries(
    Object.entries(data.crops).map(([name, crop]) => [
      name,
      { ...crop, growS: crop.growS * share },
    ]),
  );
  return { ...data, crops };
}

/**
 * Every spot in the beds planted with its crop and grown ready to pick (the ?carrots and
 * ?strawberries try-links, to try picking and the fence without growing them first): every bed, or
 * only those of one crop (the rest as they were in `beds`).
 */
export function readyBeds(data: GameData, of?: string, beds?: BedState[]): BedState[] {
  return data.greenhouse.beds.map((bed, index) => {
    const kept = beds?.[index];
    if (of !== undefined && bed.crop !== of && kept) return kept;
    if (of !== undefined && bed.crop !== of) {
      return Array.from({ length: bed.cols * bed.rows }, () => null);
    }
    const growS = data.crops[bed.crop]?.growS ?? 0;
    return Array.from({ length: bed.cols * bed.rows }, () => ({
      crop: bed.crop,
      grownS: growS,
      wateredS: 0,
      picked: 0,
    }));
  });
}
