import type { GameData } from '../data';
import { outS, passagePlace, stepPassage, type Passage } from './door';
import type { GameState } from './state';
import { callToFence } from './wild';

/**
 * The greenhouse (queue 34; Brandon, Dec 12: "Drag and drop the seed to the place you wanna grow it
 * works"): on the orchard's lawn, she walks to its glass door and goes in (as her house's: door.ts),
 * to its beds. She drags a seed from the basket on the bench to an empty spot in a bed (endless
 * seeds: crops repeat, so planting is quick; trees keep the full dig and cover), waters it with the
 * can, and it grows through its stages (`crops`) while she plays, thirsty again partway; ready,
 * she picks it into her basket, a treat like an apple: carrots are tugged up by their leaves,
 * strawberries tapped off the bush a berry at a time (queue 35), till it's picked bare. The
 * first of a treat that brings a wild unicorn calls it to the fence (wild.ts). The beds are saved;
 * being inside never is (a game always starts on the ranch).
 */

/**
 * A crop growing in a bed: which (a name in the crops), how long it's grown (s), how far it can
 * grow on the water it has (s grown): once `grownS` reaches `wateredToS` it's thirsty and waits.
 * (Kept as a point on its growing, not a level that drains, so a watering lasts exactly `drinkS`
 * however the frames fall: a level drained by `dt / drinkS` a frame runs out a hair early, owing
 * an extra watering for a sliver of growth.) Ready, `picked` is how many of its `picks` she's
 * taken (a strawberry bush's berries, one a tap).
 */
export interface CropState {
  crop: string;
  grownS: number;
  wateredToS: number;
  picked: number;
}

/** A bed's spots, in rows from the back (each `cols` long): a crop growing, or empty (null). */
export type BedState = (CropState | null)[];

/** Going in, inside, or going out through its door (see door.ts). Never saved. */
export type GreenhouseVisit = Passage;

/** Every bed empty, as many spots each as the data's beds have. */
export function newBeds(data: GameData): BedState[] {
  return data.greenhouse.beds.map((bed) => Array.from({ length: bed.cols * bed.rows }, () => null));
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
  return [
    bed.at[0] + (col - (bed.cols - 1) / 2) * bed.apart,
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

/** Whether a crop needs watering (its water drop over it): not ready, and its water's run out. */
export function cropThirsty(crop: CropState, data: GameData): boolean {
  return !isReady(crop, data) && crop.grownS >= crop.wateredToS;
}

/** How much water a crop has left, from 1 (just watered) to 0 (thirsty): how wet its soil looks. */
export function cropWater(crop: CropState, data: GameData): number {
  const look = data.crops[crop.crop];
  if (!look) return 0;
  return Math.min(1, Math.max(0, (crop.wateredToS - crop.grownS) / look.drinkS));
}

/**
 * How much of the wait to a crop's next job is left, from 1 (just watered) to 0 (its job's due):
 * the next watering, or ready to pick. Null when there's nothing to wait for (thirsty, or ready:
 * its cue's showing instead). The countdown ring round its spot (Brandon, Dec 12: "Emptying ring").
 */
export function cropTimer(crop: CropState, data: GameData): number | null {
  const look = data.crops[crop.crop];
  if (!look || cropThirsty(crop, data) || isReady(crop, data)) return null;
  // This watering began `drinkS` before it runs out, or at the last watering before ready (each
  // comes due `drinkS` after the one before, from planting).
  const fromS =
    crop.wateredToS < look.growS
      ? crop.wateredToS - look.drinkS
      : Math.floor((look.growS - 1e-6) / look.drinkS) * look.drinkS;
  const lengthS = crop.wateredToS - fromS;
  return Math.min(1, Math.max(0, (crop.wateredToS - crop.grownS) / lengthS));
}

/**
 * A crop grown on `seconds` as play would, watered the moment it's thirsty (a test hook's and the
 * screenshots' quick way to a crop partway grown).
 */
export function growWatered(crop: CropState, seconds: number, data: GameData): CropState {
  const look = data.crops[crop.crop];
  if (!look) return crop;
  let c = crop;
  let left = seconds;
  while (left > 0 && !isReady(c, data)) {
    if (cropThirsty(c, data))
      c = { ...c, wateredToS: Math.min(look.growS, c.grownS + look.drinkS) };
    const step = Math.min(left, c.wateredToS - c.grownS);
    c = growCrop(c, step, data);
    left -= step;
  }
  return c;
}

/**
 * A moment of a crop's life: watered, it grows, up to where its water lasts (one watering lasts
 * `drinkS` of growing); out of water, or ready, it waits.
 */
export function growCrop(crop: CropState, dtS: number, data: GameData): CropState {
  const look = data.crops[crop.crop];
  if (!look || crop.grownS >= crop.wateredToS || crop.grownS >= look.growS) return crop;
  return { ...crop, grownS: Math.min(look.growS, crop.wateredToS, crop.grownS + dtS) };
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
 * She lets go of a seed over an empty spot in a bed: it's planted there (the bed's crop), thirsty.
 * Not inside, or the spot's taken: nothing changes.
 */
export function plantSeed(state: GameState, bed: number, spot: number, data: GameData): GameState {
  const crop = data.greenhouse.beds[bed]?.crop;
  if (!isInGreenhouse(state) || crop === undefined || spotIn(bed, spot, data) === null) {
    return state;
  }
  if (cropAt(state, bed, spot) !== null) return state;
  return withCrop(state, bed, spot, { crop, grownS: 0, wateredToS: 0, picked: 0 });
}

/**
 * The can's water reaches a spot: a thirsty crop there is watered all the way at once, for
 * `drinkS` more of growing (Brandon, Dec 12: "fully water once any water at all hits it"). One
 * that still has water, a ready one, an empty spot, or not inside: nothing changes.
 */
export function waterSpot(state: GameState, bed: number, spot: number, data: GameData): GameState {
  const crop = cropAt(state, bed, spot);
  const look = crop ? data.crops[crop.crop] : undefined;
  if (!isInGreenhouse(state) || !crop || !look || !cropThirsty(crop, data)) return state;
  const wateredToS = Math.min(look.growS, crop.grownS + look.drinkS);
  return withCrop(state, bed, spot, { ...crop, wateredToS });
}

/** How many picks a ready crop has left on it (a bush's berries; a carrot's one), or 0. */
export function picksLeft(crop: CropState, data: GameData): number {
  const look = data.crops[crop.crop];
  if (!look || !isReady(crop, data)) return 0;
  return Math.max(0, look.picks - crop.picked);
}

/**
 * She's picked one off a ready crop (a carrot tugged up, a strawberry tapped off its bush): it's in
 * her basket, a treat, and once the last is picked the spot's empty again. The first of a treat
 * that brings a wild unicorn calls it to the fence (see wild.ts). Not ready, or not inside: nothing
 * changes.
 */
export function harvest(state: GameState, bed: number, spot: number, data: GameData): GameState {
  const crop = cropAt(state, bed, spot);
  if (!isInGreenhouse(state) || !crop || picksLeft(crop, data) === 0) return state;
  const left = picksLeft(crop, data) - 1;
  const picked = withCrop(state, bed, spot, left > 0 ? { ...crop, picked: crop.picked + 1 } : null);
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
      { ...crop, growS: crop.growS * share, drinkS: crop.drinkS * share },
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
      wateredToS: growS,
      picked: 0,
    }));
  });
}
