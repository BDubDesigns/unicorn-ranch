import { z } from 'zod';
import { guideIds, subjects, type GameData } from '../data';
import type { GameState, UnicornState } from './state';
import { earned, levelOf, topLevel } from './levels';
import { bookProblem, withStarters } from './stickers';
import { bareHand, isTreat } from './treats';
import { buildings, doorOf, doorwayPoint } from './door';
import { seedPlots } from './orchard';
import { noInvites } from './invites';
import { photoProblem } from './photos';
import { isDateKey } from './today';
import { onGround, spotAt, standPoint, type Point } from './walk';
import { arrivalOf, befriendOf, join, wildFacing, wildStand } from './wild';

/**
 * The save: the game state as plain JSON, written to this device. Before launch there are no save
 * migrations: a save that doesn't fit the current shape or data is thrown away (and the reason
 * logged), and the game starts fresh.
 */
// 28: the day it was last opened (queue 53, Brandon, Dec 17), so the holidays since then give her
// their shirts (a game saved before has no day to go from); and her umbrellas (the closet's third
// kind and the one she's chosen, ahead of the umbrella feature so the save changes once). 27: crop seeds earned at school (queue 41, Brandon, Dec 14): the crops whose seed baskets she's
// won for the greenhouse's bench (a game saved before had them from the start, and none of the
// sticker book's rows past the first in their new order). 26: first-time guides (queue 39,
// Brandon, Dec 13): the needs she's been taught. 25: the opening
// (queue 31, Brandon, Dec 12): whether she's played it through. 24: strawberries (queue 35, Brandon,
// Dec 12): two strawberry jars beside the carrot bed, how many berries each bush has had picked, and
// when each crop was watered (once a growing). 23: the greenhouse (queue 34, Brandon, Dec 12): its
// beds and what grows in them; a basket holds any treat. 22 is the naming card's new names
// (Brandon, Dec 12: Moontwinkle and the rest), so a name kept before is no longer in the list. 21
// is family photos (Brandon, Dec 11), one per wedding (20 is growing up: each foal's age; 19 is
// foals: their own looks, parents and the parent each is with).
const version = 28;
/** The save's version now (the playtest log names it in `session.start`). */
export const saveVersion = version;

const point = z.tuple([z.number(), z.number()]);
const treeSchema = z.object({
  water: z.number().min(0).max(1),
  grownS: z.number().min(0),
  apples: z.int().min(0),
  harvests: z.int().min(0),
});
/** A seed plot, step by step (see core/farm), or the tree grown in it. */
const plotSchema = z.discriminatedUnion('stage', [
  z.object({ stage: z.literal('bare') }),
  z.object({ stage: z.literal('digging'), dug: z.number().min(0).max(1) }),
  z.object({ stage: z.literal('dug') }),
  z.object({
    stage: z.literal('sown'),
    seed: z.string(),
    heaps: z.array(z.number().min(0).max(1)),
  }),
  z.object({
    stage: z.literal('planted'),
    seed: z.string(),
    water: z.number().min(0).max(1),
    grownS: z.number().min(0),
  }),
  z.object({ stage: z.literal('grown'), seed: z.string() }),
  z.object({ stage: z.literal('tree'), seed: z.string(), tree: treeSchema }),
]);
const walker = {
  at: point,
  heading: z.number(),
};
const unicornSchema = z.object({
  ...walker,
  look: z.string(),
  // The name she gave it (Brandon, Dec 9: the one she picks sticks).
  name: z.string().nullable(),
  horn: z.string(),
  restS: z.number(),
  hearts: z.int().min(0),
  // Its level, and which of its rewards it has on (Brandon, Dec 8: levels and choices saved).
  level: z.int().min(1),
  sparkles: z.boolean(),
  shimmer: z.boolean(),
  given: z.int().min(0),
  thirst: z.number().min(0).max(1),
  hunger: z.number().min(0).max(1),
  loneliness: z.number().min(0).max(1),
  tangles: z.number().min(0).max(1),
  fullUntilS: z.number(),
  treatUntilS: z.number(),
});
/** A colour: a palette name, or a foal's blended colour of its own (0xRRGGBB). */
const colour = z.union([z.string(), z.int().min(0).max(0xffffff)]);
/** One of her foals (see core/wedding.ts): its looks, its parents, the one it's with, grown. */
const looksSchema = z.object({
  coat: colour,
  coatLight: colour,
  muzzle: colour,
  hooves: colour,
  mane: z.array(z.string()).min(1),
  horn: z.string(),
  sparkle: z.string(),
  mark: z.object({ shape: z.string(), colour: z.string() }),
  favourite: z.string(),
});
const foalSchema = z.object({
  look: z.string(),
  looks: looksSchema,
  parents: z.tuple([z.string(), z.string()]),
  follows: z.string(),
  grown: z.boolean(),
  ageS: z.number().min(0),
});
/** One of the three in a family photo, as they were (see core/photos.ts). */
const sitterSchema = z.object({
  look: z.string(),
  looks: looksSchema,
  name: z.string().nullable(),
});
const photoSchema = z.object({
  parents: z.tuple([sitterSchema, sitterSchema]),
  foal: sitterSchema,
  pose: z.string(),
});
const savedSchema = z.object({
  version: z.literal(version),
  state: z.object({
    elapsedS: z.number().min(0),
    rng: z.int().min(0),
    trough: z.number().min(0).max(1),
    manger: z.number().min(0).max(1),
    tree: treeSchema,
    // The seed plots and her seeds to plant (Brandon, Dec 9: plots and growth saved).
    plots: z.array(plotSchema),
    seeds: z.record(z.string(), z.int().min(0)),
    basket: z.record(z.string(), z.int().min(0)),
    // The crops whose seeds she's won (queue 41): each one's basket on the greenhouse's bench.
    cropSeeds: z.array(z.string()),
    // The greenhouse's beds (queue 34): each spot's crop and how it's growing, or empty.
    beds: z.array(
      z.array(
        z
          .object({
            crop: z.string(),
            grownS: z.number().min(0),
            wateredS: z.number().min(0).nullable(),
            picked: z.int().min(0),
          })
          .nullable(),
      ),
    ),
    hero: z.object({ ...walker, hair: z.string(), shirt: z.string(), umbrella: z.string() }),
    frame: z.string(),
    unicorns: z.array(unicornSchema).min(1),
    // Resting in the barn, in stall order (queue 10); one walking there for a rest; and the "who
    // goes to rest?" card, when a new friend's arrival brought it up.
    barn: z.array(unicornSchema),
    toBarn: z.string().nullable(),
    resting: z.object({ coming: z.string() }).nullable(),
    // Her foals, each with its looks and parents: the married couples (Brandon, Dec 9: each
    // marries once, forever, and has one foal).
    foals: z.array(foalSchema),
    // Her family photos, one per wedding (Brandon, Dec 11): frozen copies of how each new family
    // looked, never the live unicorns.
    photos: z.array(photoSchema),
    // A wild unicorn at the fence: who, and how far she's got befriending it (Brandon, Dec 8:
    // over several visits if need be).
    wild: z.object({ look: z.string(), fed: z.int().min(0), hearts: z.int().min(0) }).nullable(),
    // Who's due at the fence (she's picked apples; it comes when she's next on the ranch).
    wildDue: z.string().nullable(),
    // Her school: where she is on each subject's ladder (saved per subject, Dec 6), whose turn
    // is next (Brandon, Dec 10: maths and words take turns, "the turn is saved"), and her gold
    // stars; and the unicorn she last cared for (it comes to class with her).
    school: z.object({
      progress: z.object({
        maths: z.object({ rung: z.int().min(0), streak: z.int().min(0) }),
        words: z.object({ rung: z.int().min(0), streak: z.int().min(0) }),
      }),
      turn: z.int().min(0),
      stars: z.int().min(0),
    }),
    lastCared: z.string(),
    // Whether she's played the opening through (queue 31: first game only).
    opened: z.boolean(),
    taught: z.array(z.enum(guideIds)),
    // Her sticker book, each sticker where she put it (Brandon, Dec 9: positions saved per
    // sticker); what she's unlocked to wear (its seed prizes are in `seeds`, planting's).
    stickers: z.array(
      z.object({
        sticker: z.string(),
        at: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]),
        tilt: z.number(),
      }),
    ),
    closet: z.object({
      hair: z.array(z.string()),
      shirts: z.array(z.string()),
      umbrellas: z.array(z.string()),
    }),
    // The day it was last opened ('YYYY-MM-DD', her phone's calendar), or null before the first
    // (core/holidays.ts): the holidays since then are new to her.
    lastOpened: z.string().refine(isDateKey, 'a date as YYYY-MM-DD').nullable(),
  }),
});

/**
 * The state as a save. Where anyone was walking to isn't kept, nor the care view (nor
 * what she's brushed toward a unicorn's next heart), nor a lesson: they start standing, on the
 * ranch.
 */
export function toSave(state: GameState): string {
  const still = { goal: null, stuckS: 0, slide: 0 };
  const kept = (unicorn: UnicornState): object => ({
    ...unicorn,
    ...still,
    strokeS: 0,
    brushS: undefined,
  });
  return JSON.stringify({
    version,
    state: {
      elapsedS: state.elapsedS,
      rng: state.rng,
      trough: state.trough,
      manger: state.manger,
      tree: state.tree,
      plots: state.plots,
      seeds: state.seeds,
      basket: state.basket,
      beds: state.beds,
      cropSeeds: state.cropSeeds,
      hero: { ...state.hero, ...still, held: undefined },
      frame: state.frame,
      // (Left undefined, what she's brushed toward its next heart isn't written.)
      unicorns: state.unicorns.map(kept),
      barn: state.barn.map(kept),
      toBarn: state.toBarn,
      // Only a new friend's card is kept: sending one outside is in the barn, which isn't saved.
      resting:
        state.resting && !state.barn.some((u) => u.look === state.resting?.coming)
          ? state.resting
          : null,
      foals: state.foals.map(({ look, looks, parents, follows, grown, ageS }) => ({
        look,
        looks,
        parents,
        follows,
        grown,
        ageS,
      })),
      photos: state.photos,
      wildDue: state.wildDue,
      school: state.school,
      lastCared: state.lastCared,
      opened: state.opened,
      taught: state.taught,
      stickers: state.stickers,
      closet: state.closet,
      lastOpened: state.lastOpened,
      wild: state.wild && {
        look: state.wild.look,
        fed: state.wild.fed,
        hearts: state.wild.hearts,
      },
    },
  });
}

/**
 * A saved game, if it fits: the right shape, clothes, horns, frame and unicorns that are in the data, and
 * everyone on the ground (the ranch, the orchard or the lane) and out of every footprint (the layout may have changed since). Otherwise
 * why not.
 */
export function fromSave(text: string, data: GameData): { state: GameState } | { problem: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { problem: "it isn't JSON" };
  }
  const parsed = savedSchema.safeParse(raw);
  if (!parsed.success) return { problem: z.prettifyError(parsed.error) };
  const saved = parsed.data.state;
  const { wardrobe } = data;
  if (!(saved.hero.hair in wardrobe.hair)) return { problem: `no hairstyle ${saved.hero.hair}` };
  if (!(saved.hero.shirt in wardrobe.shirts)) return { problem: `no shirt ${saved.hero.shirt}` };
  if (!withStarters(saved.closet, data).umbrellas.includes(saved.hero.umbrella)) {
    return { problem: `umbrella ${saved.hero.umbrella} isn't in her closet` };
  }
  if (!(saved.frame in data.frames)) return { problem: `no frame ${saved.frame}` };
  for (const treat of Object.keys(saved.basket)) {
    if (!isTreat(treat, data)) return { problem: `no treat ${treat}` };
  }
  // A bed each for the greenhouse's beds as they are now, each as many spots, of its own crop.
  const beds = data.greenhouse.beds;
  if (saved.beds.length !== beds.length) {
    return { problem: `${String(saved.beds.length)} greenhouse beds saved` };
  }
  for (const [index, spots] of saved.beds.entries()) {
    const bed = beds[index];
    if (!bed || spots.length !== bed.cols * bed.rows) {
      return { problem: `${String(spots.length)} spots in greenhouse bed ${String(index)}` };
    }
    const wrong = spots.find((crop) => crop !== null && crop.crop !== bed.crop);
    if (wrong) return { problem: `${wrong.crop} in the ${bed.crop} bed` };
  }
  // Crop seeds she's won: each once, of a bed she plants from a basket.
  for (const [index, crop] of saved.cropSeeds.entries()) {
    if (!beds.some((bed) => bed.crop === crop && bed.seeds !== undefined)) {
      return { problem: `no seed basket of ${crop}` };
    }
    if (saved.cropSeeds.indexOf(crop) !== index) return { problem: `${crop} seeds won twice` };
  }
  // One plot each for the orchard's seed plots as they are now, and seeds there are.
  if (saved.plots.length !== seedPlots(data).length) {
    return { problem: `${String(saved.plots.length)} seed plots saved` };
  }
  const { seeds } = data.planting;
  for (const seed of Object.keys(saved.seeds)) {
    if (!seeds.includes(seed)) return { problem: `no seed ${seed}` };
  }
  const { sectors } = data.planting.cover;
  for (const plot of saved.plots) {
    if ('seed' in plot && !seeds.includes(plot.seed)) return { problem: `no seed ${plot.seed}` };
    // The dug dirt round a sown seed's hole, in as many heaps as the data has.
    if (plot.stage === 'sown' && plot.heaps.length !== sectors) {
      return { problem: `${String(plot.heaps.length)} heaps round a hole (${String(sectors)})` };
    }
  }
  // Her foals: each well made (see `foalProblem`), with parents of hers, following one of them.
  const small = new Set(saved.foals.filter((f) => !f.grown).map((f) => f.look));
  const hers = new Set([...saved.unicorns, ...saved.barn].map((u) => u.look));
  const foalLooks = saved.foals.map((f) => f.look);
  if (new Set(foalLooks).size !== foalLooks.length) return { problem: 'a foal saved twice' };
  for (const foal of saved.foals) {
    const problem = foalProblem(foal, data);
    if (problem) return { problem };
    if (!hers.has(foal.look)) return { problem: `foal ${foal.look} isn't hers` };
    if (foal.look in data.herd) return { problem: `foal ${foal.look} is in the herd` };
    const [a, b] = foal.parents;
    if (a === b || !hers.has(a) || !hers.has(b)) return { problem: `${foal.look}'s parents` };
    if (!foal.parents.includes(foal.follows)) return { problem: `${foal.look} follows a stranger` };
  }
  const married = saved.foals.flatMap((f) => f.parents);
  if (new Set(married).size !== married.length) return { problem: 'one married twice' };
  // Her family photos: no more than she's had weddings, each of what's in the data.
  if (saved.photos.length > saved.foals.length) {
    return {
      problem: `${String(saved.photos.length)} photos from ${String(saved.foals.length)} weddings`,
    };
  }
  for (const photo of saved.photos) {
    const problem = photoProblem(photo, data);
    if (problem) return { problem };
  }
  // Who's out and who's resting (queue 10): at most `rest.out` grown out, or one more while the
  // card asks who goes in or one walks there, and foals; a stall each for the grown ones resting;
  // nobody twice.
  const { out } = data.rest;
  const waiting = saved.toBarn !== null || saved.resting !== null;
  const grownOut = saved.unicorns.filter((u) => !small.has(u.look)).length;
  if (grownOut > out + (waiting ? 1 : 0)) {
    return { problem: `${String(grownOut)} unicorns out (at most ${String(out)})` };
  }
  const resting = saved.barn.filter((u) => !small.has(u.look)).length;
  if (resting > data.stable.stalls.most) {
    return {
      problem: `${String(resting)} resting (${String(data.stable.stalls.most)} stalls)`,
    };
  }
  const looks = [...saved.unicorns, ...saved.barn].map((u) => u.look);
  if (new Set(looks).size !== looks.length) return { problem: 'a unicorn out and resting at once' };
  for (const who of [saved.toBarn, saved.resting?.coming ?? null]) {
    if (who !== null && !saved.unicorns.some((u) => u.look === who)) {
      return { problem: `${who} isn't out on the ranch` };
    }
  }
  const { wild } = saved;
  if (wild) {
    if (!arrivalOf(wild.look, data)) return { problem: `no wild unicorn ${wild.look}` };
    if (looks.includes(wild.look)) return { problem: `${wild.look} is at the fence and hers` };
    if (looks.length - small.size >= out + data.stable.stalls.most) {
      return { problem: 'no room for the wild one' };
    }
  }
  for (const unicorn of [...saved.unicorns, ...saved.barn]) {
    if (!(unicorn.look in data.herd) && !foalLooks.includes(unicorn.look)) {
      return { problem: `no unicorn ${unicorn.look} in the herd` };
    }
    if (!(unicorn.horn in wardrobe.horns)) return { problem: `no horn ${unicorn.horn}` };
    const { name } = unicorn;
    if (name !== null && !data.naming.names.some((choice) => choice.id === name)) {
      return { problem: `no name ${name}` };
    }
  }
  // Saved going through a door, or inside (the stable, a lesson: neither's saved), she's back out
  // at the door, not in its doorway.
  const door = buildings.find((b) => inDoorway(saved.hero.at, b, data));
  if (door) {
    const [x, z] = standPoint(door, data);
    saved.hero.at = [x, z];
  }
  for (const who of [saved.hero, ...saved.unicorns]) {
    const [x, z] = who.at;
    if (!onGround(who.at, data)) return { problem: `(${x}, ${z}) is off the ground` };
    if (spotAt(who.at, data)) return { problem: `(${x}, ${z}) is inside a spot` };
  }
  for (const subject of subjects) {
    const { rung, streak } = saved.school.progress[subject];
    if (rung >= data.school[subject].ladder.length) {
      return { problem: `${subject} rung ${String(rung)} isn't on the ladder` };
    }
    if (streak >= data.school.upAfter) return { problem: `${String(streak)} right in a row` };
  }
  if (saved.school.turn >= data.school.turns.length) {
    return { problem: `turn ${String(saved.school.turn)} of ${String(data.school.turns.length)}` };
  }
  // Stickers in the pool, none twice in a row, and no more than she has stars.
  const book = bookProblem(saved.stickers, data);
  if (book) return { problem: book };
  if (saved.stickers.length > saved.school.stars) {
    return {
      problem: `${String(saved.stickers.length)} stickers from ${String(saved.school.stars)} stars`,
    };
  }
  for (const hair of saved.closet.hair) {
    if (!(hair in wardrobe.hair)) return { problem: `no hairstyle ${hair}` };
  }
  for (const shirt of saved.closet.shirts) {
    if (!(shirt in wardrobe.shirts)) return { problem: `no shirt ${shirt}` };
  }
  const still = { goal: null, stuckS: 0, slide: 0 };
  for (const unicorn of [...saved.unicorns, ...saved.barn]) {
    if (unicorn.given >= data.care.pet.fill) return { problem: `${unicorn.given} hearts given` };
    // A level its hearts reach (one they've reached and it hasn't been given yet plays as it loads),
    // and only rewards it's earned on.
    const { level, hearts } = unicorn;
    if (level > Math.min(levelOf(hearts, data), topLevel(data))) {
      return { problem: `level ${String(level)} with ${String(hearts)} hearts` };
    }
    const own = saved.foals.find((f) => f.look === unicorn.look)?.looks;
    const has = earned(unicorn, data, own ?? data.herd[unicorn.look]);
    if ((unicorn.sparkles && !has.sparkles) || (unicorn.shimmer && !has.shimmer)) {
      return { problem: `${unicorn.look} wears what level ${String(level)} hasn't given it` };
    }
  }
  const standing = (unicorn: (typeof saved.unicorns)[number]): UnicornState => ({
    ...unicorn,
    ...still,
    pace: 1,
    strokeS: 0,
    drinking: false,
    drunk: 0,
    eating: false,
    eaten: 0,
    brushS: 0,
  });
  const loaded: GameState = {
    elapsedS: saved.elapsedS,
    rng: saved.rng,
    caring: null,
    held: bareHand,
    watering: false,
    hosing: false,
    haying: false,
    picking: false,
    valve: 0,
    trough: saved.trough,
    manger: saved.manger,
    tree: saved.tree,
    plots: saved.plots,
    beds: saved.beds,
    cropSeeds: saved.cropSeeds,
    greenhouse: null,
    seeds: saved.seeds,
    planting: false,
    plot: null,
    basket: saved.basket,
    hero: { ...saved.hero, ...still },
    frame: saved.frame,
    unicorns: saved.unicorns.map(standing),
    barn: saved.barn.map(standing),
    toBarn: saved.toBarn,
    barnDoorS: null,
    resting: saved.resting,
    foals: saved.foals.map((foal) => ({
      ...foal,
      ageS: Math.min(foal.ageS, data.foals.growth.grownS),
      way: [],
      switchS: data.foals.switchS.min,
      reactS: null,
    })),
    photos: saved.photos,
    wedding: null,
    grownUp: null,
    // It waits where its apples brought it; saved part way over the fence, it's landed.
    wild: wild && {
      ...wild,
      at: wildStand(wild.look, wild.fed, data),
      heading: wildFacing(data),
      hopS: null,
    },
    wildDue: saved.wildDue !== null && arrivalOf(saved.wildDue, data) ? saved.wildDue : null,
    intro: null,
    landedS: null,
    levelUp: null,
    naming: null,
    // Saved part way through the opening, it plays again from the start.
    opening: null,
    opened: saved.opened,
    // Saved part way through a guide, it comes again in its turn.
    taught: saved.taught,
    guide: null,
    freeS: 0,
    sees: { looks: [], forked: false, spots: [], quiet: true },
    invites: noInvites,
    stable: null,
    home: null,
    befriending: false,
    // Saved mid-lesson, she's back outside the schoolhouse (as anywhere else up close).
    lesson: null,
    school: saved.school,
    // One that's not out on the ranch any more: her first goes to class instead.
    lastCared: saved.lastCared,
    stickers: saved.stickers,
    // Saved with the book open, it opens shut (a star not placed yet is still hers).
    book: null,
    closet: withStarters(saved.closet, data),
    lastOpened: saved.lastOpened,
    gifts: [],
    giftSaid: false,
    paused: false,
  };
  const befriended = wild !== null && wild.fed >= befriendOf(wild.look, data);
  return { state: befriended ? join(loaded, data) : loaded };
}

/** What's wrong with a saved foal's looks (colours, horn, mark and apple not in the data), or null. */
function foalProblem(foal: z.output<typeof foalSchema>, data: GameData): string | null {
  const { looks } = foal;
  const colours = [looks.coat, looks.coatLight, looks.muzzle, looks.hooves, ...looks.mane];
  for (const c of [...colours, looks.sparkle, looks.mark.colour]) {
    if (typeof c === 'string' && !(c in data.palette)) return `${foal.look}: no colour ${c}`;
  }
  if (!(looks.horn in data.wardrobe.horns)) return `${foal.look}: no horn ${looks.horn}`;
  if (!data.marks.includes(looks.mark.shape)) return `${foal.look}: no mark ${looks.mark.shape}`;
  if (!(looks.favourite in data.apples)) return `${foal.look}: no apple ${looks.favourite}`;
  return null;
}

/** Whether `at` is on her way through a building's door: between where she stands at it and its doorway. */
function inDoorway(at: Point, building: (typeof buildings)[number], data: GameData): boolean {
  const door = doorOf(building, data);
  const [ox, oz] = standPoint(building, data);
  const [ix, iz] = doorwayPoint(building, door, data);
  const [dx, dz] = [ix - ox, iz - oz];
  const length = Math.hypot(dx, dz);
  const along = ((at[0] - ox) * dx + (at[1] - oz) * dz) / length;
  const across = Math.abs((at[0] - ox) * dz - (at[1] - oz) * dx) / length;
  return along > 0 && along <= length + 1e-6 && across < 1e-3;
}
