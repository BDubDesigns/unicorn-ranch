import { guideIds, type GameData, type GuideId, type SpotName } from '../data';
import { nearHer, withHer } from './attention';
import { isMessy, isSmooth, tangle } from './brush';
import {
  besideSpot,
  bodyOf,
  careBeats,
  careReach,
  comeOut,
  freeSpot,
  neckOf,
  type Pose,
} from './care';
import { eatSpots, inManger, wayRoundManger } from './hay';
import { newUnicorn } from './herd';
import type { Naming } from './naming';
import { giftDue, openGift } from './gifts';
import { needBuilds, stepGuides, type Guide, type Sees } from './guides';
import { noInvites, stepInvites, type Invites } from './invites';
import { openingHolds, stepOpening, type Opening } from './opening';
import { stepLevels, type LevelUp } from './levels';
import {
  another,
  answer,
  bookShut,
  collectStar,
  goOut,
  dropTile,
  lessonPassage,
  newLesson,
  newSchool,
  nextTurn,
  pickPicture,
  stepLesson,
  type LessonState,
  type SchoolState,
} from './lesson';
import {
  award,
  movable,
  moveSticker,
  newCloset,
  offerFor,
  stick,
  toPlace,
  type Book,
  type Closet,
  type Gift,
  type Placed,
} from './stickers';
import { askWhoRests, isFoal, walkerDoorOpen, walkToBarn, type RestCard } from './barn';
import { foalSize, reactFoal, stepGrowing } from './growing';
import {
  followParent,
  inWedding,
  openArch,
  stepWedding,
  type FoalState,
  type Wedding,
} from './wedding';
import { enterStable, stepStable, stopStable, type StableState } from './stable';
import type { FamilyPhoto } from './photos';
import { enterHome, stepHome, stopHome, type HomeState } from './home';
import {
  enterGreenhouse,
  growBeds,
  newBeds,
  stepGreenhouse,
  stopGreenhouse,
  type BedState,
  type GreenhouseVisit,
} from './greenhouse';
import { barePlot, cover, dig, sow } from './farm';
import type { PlotPoint } from '@qcfailed/kit/dig';
import {
  growPlot,
  growTree,
  needsWater,
  onPlot,
  onRoots,
  plotThirsty,
  seedPlots,
  treeThirsty,
  waterPlot,
  type PlotState,
  type TreeState,
} from './orchard';
import {
  doorOf,
  doorOpen,
  doorSoundsBetween,
  outS,
  passagePlace,
  type Building,
  type DoorSound,
  type Passage,
} from './door';
import { Rng } from './rng';
import { bareHand, type Held } from './treats';
import { drinkSpots, inTrough } from './water';
import {
  arrive,
  arrivesNow,
  callToFence,
  fenceSpot,
  stepIntro,
  stepWild,
  type Intro,
  type WildState,
} from './wild';
import {
  areaAt,
  goToGround,
  goToSpot,
  headingTo,
  reaches,
  tripVia,
  walkStep,
  type Goal,
  type Obstacle,
  type Point,
  type Walker,
} from './walk';

/** The hero: what she's wearing (names in the wardrobe), and where she's walking. */
export interface HeroState extends Walker {
  hair: string;
  shirt: string;
  /** The umbrella design she's chosen (a name in the closet's umbrellas: the umbrella feature draws it). */
  umbrella: string;
}

/** One unicorn on the ranch. */
export interface UnicornState extends Walker {
  /** Who it is: its traits (a name in the herd). */
  look: string;
  /**
   * The name she gave it (an id in `naming.names`), or null: it goes by its name in the herd, or
   * if it has none there, it's hers to name (see naming.ts).
   */
  name: string | null;
  /** Its horn (a name in the wardrobe's horns): its traits' to start with, a reward later. */
  horn: string;
  /** How much longer (s) it rests before wandering on. */
  restS: number;
  /** The hearts it's been given by being cared for (its own: they fill its level's meter). */
  hearts: number;
  /** The level it's been given (from 1): its hearts may have reached the next, about to play. */
  level: number;
  /** Whether it has its sparkles on (level 2's reward), and its mane's shimmer (level 4's). */
  sparkles: boolean;
  shimmer: boolean;
  /** How long (s) she's stroked it toward its next heart. */
  strokeS: number;
  /** The hearts it's given since it was last full of love. */
  given: number;
  /** Until when (s of play) it's full of love: no more hearts till then. */
  fullUntilS: number;
  /** How many times its usual pace it's walking at (more when it steps out to meet her). */
  pace: number;
  /** How thirsty it is (0 to 1). */
  thirst: number;
  /**
   * Whether it's at the trough to drink (drinking while there's water, waiting for some while
   * there isn't), and how much thirst it's drunk away this time.
   */
  drinking: boolean;
  drunk: number;
  /** How hungry it is (0 to 1). */
  hunger: number;
  /** Whether it's at the manger to eat (eating while there's hay, waiting while there isn't), and how much hunger it's eaten away this time. */
  eating: boolean;
  eaten: number;
  /** How much it wants her attention (0 to 1): petting fills that. */
  loneliness: number;
  /** Until when (s of play) it's just had a treat: it politely declines another till then. */
  treatUntilS: number;
  /** How tangled its mane and coat are (0 to 1): brushing smooths them. */
  tangles: number;
  /**
   * How long (s) she's brushed it toward its next heart from brushing (as `strokeS` is petting's):
   * it carries over from visit to visit, but isn't saved (so the save's shape doesn't change).
   */
  brushS: number;
}

/**
 * What a unicorn needs: water (it's thirsty), hay (it's hungry), her (it's lonely) or the brush
 * (it's messy).
 */
export type Need = 'water' | 'hay' | 'attention' | 'brush';

/**
 * The needs a unicorn goes somewhere for: all but brushing, the least urgent, which only shows in
 * its bubble and card (Brandon, Dec 8).
 */
export type Errand = Exclude<Need, 'brush'>;

/** The whole game state: plain data, no rendering, so it's easy to test, save and replay. */
export interface GameState {
  /** Time played (s). */
  elapsedS: number;
  hero: HeroState;
  /** The frame round the unicorns' portrait tabs (a name in the frames). */
  frame: string;
  /**
   * Her unicorns out on the ranch (at most `rest.out` grown, plus a foal): her first, and the
   * friends who joined (see barn.ts).
   */
  unicorns: UnicornState[];
  /** Her unicorns resting in the barn, a stall each, in stall order: their needs wait. */
  barn: UnicornState[];
  /** One of hers out on the ranch walking to the barn for a rest (a name in the herd), or null. */
  toBarn: string | null;
  /**
   * How long (s) since the one walking in for a rest got to the barn's doors, while they swing
   * open, it steps in and they swing shut behind it; null otherwise. Never saved.
   */
  barnDoorS: number | null;
  /** The "who goes to rest?" card, while it's up (see barn.ts), or null. */
  resting: RestCard | null;
  /**
   * Her foals, each with its own looks and its parents (see wedding.ts): the couples married, as
   * each couple has one foal, at its wedding.
   */
  foals: FoalState[];
  /**
   * Her family photos, one per wedding, oldest first: each a frozen copy of how the new family
   * looked at it (see photos.ts), hung on her room's wall.
   */
  photos: FamilyPhoto[];
  /** A wedding at the arch, from its picker to the family photo, or null. Never saved. */
  wedding: Wedding | null;
  /** A foal that's just grown up, on the "All grown up!" card (who it is), or null. Never saved. */
  grownUp: string | null;
  /** The unicorn she's caring for, up close in the care view (its index), or null on the ranch. */
  caring: number | null;
  /** A wild unicorn waiting at the fence to be befriended, or null. */
  wild: WildState | null;
  /** Who's due at the fence (a name in the herd: she's picked apples), once she's on the ranch. */
  wildDue: string | null;
  /** A wild unicorn's introduction, playing as it arrives (taps do nothing), or null. */
  intro: Intro | null;
  /**
   * When (s of play) a wild one she befriended last landed in the yard, one of hers: the "who goes
   * to rest?" card waits `rest.welcomeS` after it, for Dad to say it's her friend now. Never saved.
   */
  landedS: number | null;
  /** One of her unicorns going up a level (its celebration, then the offer), or null. */
  levelUp: LevelUp | null;
  /** The naming card, while it's up (she's naming one of her unicorns), or null. Never saved. */
  naming: Naming | null;
  /** The opening, first game only (see opening.ts), while it plays, or null. Never saved. */
  opening: Opening | null;
  /** Whether she's played the opening through (a new game hasn't: it plays first). */
  opened: boolean;
  /**
   * The needs a first-time guide has taught her (guides.ts; a first game starts with none, any
   * other with them all), the guide under way (never saved), free play's clock toward the next
   * need's turn (s; never saved), and what the view sees for the guides this frame.
   */
  taught: GuideId[];
  guide: Guide | null;
  freeS: number;
  sees: Sees;
  /** The buildings' invites (core/invites.ts, queue 40): one glowing, and the wait for the next. */
  invites: Invites;
  /** Whether she's inside the stable (and who's at its mirror, and whether she's at it), or null. */
  stable: StableState | null;
  /** Whether she's in her house (in her room, or at its mirror), or null. Never saved. */
  home: HomeState | null;
  /** Whether she's in the greenhouse (going in, inside, going out), or null. Never saved. */
  greenhouse: GreenhouseVisit | null;
  /** The greenhouse's beds (queue 34): each spot's crop growing, or empty. */
  beds: BedState[];
  /**
   * The crops whose seeds she's won in the sticker book (queue 41), in the order she won them:
   * each one's seed basket is on the greenhouse's bench for good.
   */
  cropSeeds: string[];
  /** Whether she's at the fence feeding the wild one, in the care view (the rail in front). */
  befriending: boolean;
  /** A lesson in the schoolhouse she's in (through its door, with her unicorn), or null. */
  lesson: LessonState | null;
  /** Her school: where she is on each subject's ladder, and her gold stars. */
  school: SchoolState;
  /** The unicorn she last cared for (a name in the herd): it comes to class with her. */
  lastCared: string;
  /** Her sticker book: every sticker she's put in it, oldest first (`stickers.perRow` a row). */
  stickers: Placed[];
  /** The sticker book open (in the schoolhouse), or null. */
  book: Book | null;
  /** What she's unlocked to wear: her first hair and shirt, sticker book prizes and holiday shirts. */
  closet: Closet;
  /**
   * The day the game was last opened ('YYYY-MM-DD', her phone's calendar; see core/today.ts), or
   * null before its first opening: the holidays since then are what's new to her (core/holidays.ts).
   */
  lastOpened: string | null;
  /**
   * The holidays' boxes waiting to be unboxed as presents (core/gifts.ts), the next first; they're
   * in her closet already. Never saved: a game closed before the box came just skips it.
   */
  gifts: Gift[];
  /** Whether Dad's line over a present has been said this game (it's said once; never saved). */
  giftSaid: boolean;
  /** What's in her hand in the care view (from the tool tray): her bare hand, or a treat. */
  held: Held;
  /** Whether she's at the trough in the water view. */
  watering: boolean;
  /** Whether she's at the orchard's tap in the hose view, watering the trees. */
  hosing: boolean;
  /** Whether she's at the manger in the hay view, forking hay into it. */
  haying: boolean;
  /** How full the manger is with hay (0 to 1). */
  manger: number;
  /** Whether she's at the apple tree, in the tree view, picking apples. */
  picking: boolean;
  /** The apple tree. */
  tree: TreeState;
  /**
   * The orchard's other plots (see `seedPlots`), in order: bare, being planted, growing, or grown
   * into a tree of their seed's colour.
   */
  plots: PlotState[];
  /** Seeds she has to plant (from the sticker book), by colour (names in the apples). */
  seeds: Record<string, number>;
  /** Whether she's at a bare plot (`plot`) in the planting view: dig, seed, cover. */
  planting: boolean;
  /**
   * The plot she's at, planting it or picking its tree (an index in `plots`), or null at the red
   * apple tree.
   */
  plot: number | null;
  /**
   * The treats she's picked and not yet given: apples by colour, and crops (names in the apples
   * or the crops).
   */
  basket: Record<string, number>;
  /**
   * How far the valve she's at (the trough's, or the orchard's tap) is open (0 to 1); it's closed
   * whenever she isn't at one.
   */
  valve: number;
  /** How full the trough is (0 to 1). */
  trough: number;
  /** The seeded random numbers' state: every random choice comes from here, so runs replay. */
  rng: number;
  /**
   * Paused (the phone's back gesture or button, see `pause`): nothing moves on, needs don't tick,
   * till she plays on. Never saved: a game opens playing.
   */
  paused: boolean;
}

/** A fresh game: the hero in her starting clothes, and her first unicorn, both in the yard. */
export function newGame(data: GameData): GameState {
  const { hero, unicorn } = data.ranch;
  const first = data.unicorn.start;
  return {
    elapsedS: 0,
    hero: {
      hair: data.hero.hair,
      shirt: data.hero.shirt,
      umbrella: data.hero.umbrella,
      at: [hero.position[0], hero.position[2]],
      heading: hero.yaw,
      goal: null,
      stuckS: 0,
      slide: 0,
    },
    frame: data.hero.frame,
    unicorns: [
      newUnicorn(
        first,
        [unicorn.position[0], unicorn.position[2]],
        unicorn.yaw,
        {
          thirst: data.water.start.thirst,
          hunger: data.hay.start.hunger,
          loneliness: data.attention.start.loneliness,
          tangles: data.brush.start.tangles,
        },
        data,
      ),
    ],
    barn: [],
    toBarn: null,
    barnDoorS: null,
    resting: null,
    foals: [],
    photos: [],
    wedding: null,
    grownUp: null,
    caring: null,
    wild: null,
    wildDue: null,
    landedS: null,
    intro: null,
    levelUp: null,
    naming: null,
    opening: null,
    opened: false,
    // (A first game's guides start untaught: main.ts, as the opening starts.)
    taught: [...guideIds],
    guide: null,
    freeS: 0,
    sees: { looks: [], forked: false, spots: [], quiet: true },
    invites: noInvites,
    stable: null,
    home: null,
    greenhouse: null,
    beds: newBeds(data),
    cropSeeds: [],
    befriending: false,
    lesson: null,
    school: newSchool(data),
    lastCared: first,
    stickers: [],
    book: null,
    closet: newCloset(data),
    lastOpened: null,
    gifts: [],
    giftSaid: false,
    held: bareHand,
    watering: false,
    hosing: false,
    haying: false,
    manger: data.hay.start.level,
    picking: false,
    tree: {
      water: data.orchard.start.water,
      grownS: 0,
      apples: data.orchard.start.apples,
      harvests: 0,
    },
    plots: seedPlots(data).map(() => barePlot),
    seeds: {},
    planting: false,
    plot: null,
    basket: {},
    valve: 0,
    trough: data.water.start.level,
    rng: new Rng(data.walk.seed).state,
    paused: false,
  };
}

/**
 * Pauses the game: game time stops (`step` does nothing), so no need ticks and nothing walks on,
 * and it carries on exactly where it was with `resume`.
 */
export function pause(state: GameState): GameState {
  return state.paused ? state : { ...state, paused: true };
}

/** Plays on from a pause, exactly where it stopped. */
export function resume(state: GameState): GameState {
  return state.paused ? { ...state, paused: false } : state;
}

/**
 * Advances the rules by one frame. The step is clamped so a long hitch can't jump the game; paused, it
 * holds still. The opening (first game only) plays on after the rest.
 */
export function step(state: GameState, dtS: number, data: GameData): GameState {
  if (state.paused) return state;
  const dt = Math.min(Math.max(dtS, 0), data.timing.maxStepS);
  const guided = stepGuides(stepOpening(stepRules(state, dt, data), dt, data), dt, data);
  const invited = stepInvites(guided, dt, data);
  // A holiday's shirt waiting to be unboxed: its box comes once she's free.
  return giftDue(invited, data) ? openGift(invited) : invited;
}

/** A frame of the rules (`dt` clamped already), all but the opening's. */
function stepRules(state: GameState, dt: number, data: GameData): GameState {
  const { walk } = data;
  const rng = new Rng(state.rng);
  const going = state.hero.goal;
  // She walks round the unicorns (but foals: they're small, and step aside), unless they hold her
  // up: then she walks through them till she gets where she's going (`walk.ghost`).
  const grown = (u: UnicornState): boolean => !isFoal(state, u.look);
  const bodies = state.unicorns.filter(grown).map((unicorn) => bodyOf(unicorn, data));
  const hero = {
    ...state.hero,
    ...walkStep(state.hero, walk.hero.speed, walk.hero.radius, dt, data, bodies, walk.ghost),
  };
  // A unicorn she's with, or coming to, stays put (or finishes stepping out to meet her, round the
  // others). What it needs is there to be had while the trough has water or the manger hay; she's
  // always there. Each sees where the others are and are going (those that moved this frame as
  // they are now), so two never pick the same spot at the trough or manger, or beside her.
  const levels: Record<Errand, number> = { water: state.trough, hay: state.manger, attention: 1 };
  const moved: UnicornState[] = [];
  for (const [index, unicorn] of state.unicorns.entries()) {
    // A foal follows its parent (below, once its parent's moved); none's in anyone's way.
    if (!grown(unicorn)) {
      moved.push(unicorn);
      continue;
    }
    const others = [...moved, ...state.unicorns.slice(index + 1)].filter(grown);
    moved.push(
      // One going in for a rest walks on to the barn's doors (see barn.ts), as one stepping out to
      // meet her walks to her, and one at a wedding to its place at the arch (and stays there).
      going?.pet === index ||
        state.caring === index ||
        openingHolds(state, index, data) ||
        inClass(state, unicorn) ||
        unicorn.look === state.toBarn ||
        inWedding(state, unicorn.look)
        ? meet(
            unicorn,
            dt,
            data,
            // (A couple at their wedding come nose to nose: never in each other's way.)
            others.filter((u) => !inWedding(state, u.look)).map((u) => bodyOf(u, data)),
          )
        : wander(unicorn, dt, rng, data, levels, hero.at, others),
    );
  }
  // Each foal walks beside the parent it's with (at their wedding, it stays where it popped).
  let foals = state.foals;
  for (const [index, unicorn] of moved.entries()) {
    const record = foals.find((f) => f.look === unicorn.look && !f.grown);
    const parent = moved.find((u) => u.look === record?.follows);
    if (!record || !parent || inWedding(state, parent.look)) continue;
    // (As big as it's grown: further out from its parent as it grows wider.)
    const size = foalSize(record, data);
    const followed = followParent(unicorn, parent, record.way, dt, data, hero.at, size);
    moved[index] = followed.foal;
    foals = foals.map((f) => (f === record ? { ...f, way: followed.way } : f));
  }
  // Thirst and hunger build; a unicorn at the trough drinks from it, at the manger eats from it.
  // Loneliness builds too, but not while she's with it or it's still full of love; and tangles,
  // but not while she's with it (she might be brushing it). A foal has no needs yet.
  let trough = state.trough;
  let manger = state.manger;
  const unicorns = moved.map((unicorn, index) => {
    // (Held by the opening, its needs wait too: one step at a time, its thirst for the care job.)
    if (!grown(unicorn) || openingHolds(state, index, data)) return unicorn;
    // (One lesson at a time: while one runs, and till a need's taught, it doesn't build. Drinking
    // and eating go on.)
    const drank =
      unicorn.drinking || needBuilds(state, 'thirst')
        ? drink(unicorn, trough, dt, data)
        : { unicorn, trough };
    trough = drank.trough;
    const ate =
      drank.unicorn.eating || needBuilds(state, 'hunger')
        ? eat(drank.unicorn, manger, dt, data)
        : { unicorn: drank.unicorn, manger };
    manger = ate.manger;
    const beside = state.caring === index;
    const content = beside || isFull(state, index) || !needBuilds(state, 'loneliness');
    const missed = content ? ate.unicorn : miss(ate.unicorn, dt, data);
    return beside || !needBuilds(state, 'tangles') ? missed : tangle(missed, dt, data);
  });
  // The wild one at the fence steps closer, or hops over and joins; its introduction plays on. A
  // unicorn whose hearts have reached its next level goes up (or the level-up playing plays on).
  // One walking to the barn goes in once it's there; with more out than room, the card asks who
  // goes in for a rest.
  const next = askWhoRests(
    stepGrowing(
      stepWedding(
        walkToBarn(
          stepLevels(
            stepIntro(
              stepWild(
                {
                  ...state,
                  elapsedS: state.elapsedS + dt,
                  hero,
                  unicorns,
                  foals,
                  trough,
                  manger,
                  tree: growTree(state.tree, dt, data),
                  plots: state.plots.map((plot) => growPlot(plot, dt, data)),
                  beds: growBeds(state.beds, dt, data),
                  rng: rng.state,
                },
                dt,
                data,
              ),
              dt,
              data,
            ),
            dt,
            data,
          ),
          dt,
          data,
        ),
        dt,
        data,
      ),
      dt,
      data,
    ),
    data,
  );
  // In the schoolhouse: the lesson goes on (and nothing else starts till she's out); it waits
  // while her sticker book's open.
  if (state.lesson) return state.book ? next : withLesson(next, dt, data);
  // The wild one that's due arrives, introduced, now she's on the ranch and free (she stops where
  // she is, so she doesn't walk into a chore mid-introduction).
  if (arrivesNow(next, data)) return arrive(next, data);
  // Going in or out of the stable: the doors swing and she steps through them.
  if (state.stable) return stepStable(next, dt, data);
  // Going in or out of her house: her door swings and she steps through it.
  if (state.home) return stepHome(next, dt, data);
  // Going in or out of the greenhouse: its glass door swings and she steps through it.
  if (state.greenhouse) return stepGreenhouse(next, dt, data);
  if (going?.spot === 'school' && !hero.goal) {
    // At the schoolhouse door: in she goes, with her unicorn, for a lesson.
    return startLesson(next, data);
  }
  if (going?.spot === 'trough' && !hero.goal) {
    // At the trough: the water view.
    return { ...next, watering: true, valve: 0 };
  }
  if (going?.spot === 'tap' && !hero.goal) {
    // At the orchard's tap: the hose view, to water the trees.
    return { ...next, hosing: true, valve: 0 };
  }
  if (going?.spot === 'feed' && !hero.goal) {
    // At the manger: the hay view.
    return { ...next, haying: true };
  }
  if (going?.spot === 'house' && !hero.goal) {
    // At her front door: it swings open and she goes in.
    return enterHome(next);
  }
  if (going?.spot === 'greenhouse' && !hero.goal) {
    // At the greenhouse's glass door: it swings open and she goes in.
    return enterGreenhouse(next);
  }
  if (going?.spot === 'arch' && !hero.goal) {
    // At the wedding arch: the picker comes up (who will marry?).
    return openArch(next);
  }
  if (going?.spot === 'stable' && !hero.goal) {
    // At the stable's doors: they swing open and she goes in.
    return enterStable(next);
  }
  if (going?.spot === 'tree' && !hero.goal) {
    // At the apple tree: the tree view, to pick.
    return { ...next, picking: true, plot: null };
  }
  if (going?.plot !== undefined && !hero.goal) {
    // At a plot: its tree's view to pick, or the planting view.
    return atPlot(next, going.plot);
  }
  if (going?.befriend && !hero.goal) {
    // At the fence: the care view, to feed the wild one over the rail.
    return startBefriending(next);
  }
  if (
    going &&
    going.pet !== null &&
    stoppedShort(state.unicorns[going.pet], unicorns[going.pet], data)
  ) {
    // The unicorn stepping out to meet her was held up and stopped: she goes to it there at once,
    // as if she'd tapped it where it stands (no waiting out walking's give-up for it).
    return touchUnicorn(next, going.pet, data);
  }
  if (going && going.pet !== null && !hero.goal) {
    // There before the unicorn (still stepping out to meet her): she waits for it.
    if (unicorns[going.pet]?.goal) return { ...next, hero: { ...hero, goal: going } };
    // At the unicorn she came to: up close to care for it.
    return startCare(next, going.pet, data);
  }
  return next;
}

/**
 * A moment of thirst and drinking for one unicorn: thirst builds while it isn't at the trough;
 * there, it drinks the trough down till it's had its fill (no thirst left). If the trough runs dry
 * first, it waits by it for more: it won't go till it's full.
 */
function drink(
  unicorn: UnicornState,
  trough: number,
  dt: number,
  data: GameData,
): { unicorn: UnicornState; trough: number } {
  const { thirst, drink: rate } = data.water;
  if (!unicorn.drinking) {
    return {
      unicorn: { ...unicorn, thirst: Math.min(1, unicorn.thirst + thirst.perS * dt) },
      trough,
    };
  }
  const sip = Math.min(unicorn.thirst, rate.perS * dt, trough / rate.troughPerThirst);
  const after = {
    ...unicorn,
    thirst: unicorn.thirst - sip,
    drunk: unicorn.drunk + sip,
  };
  const left = trough - sip * rate.troughPerThirst;
  const done = after.thirst <= 1e-6;
  return { unicorn: done ? finishDrink(after, data) : after, trough: Math.max(0, left) };
}

/** A unicorn stops drinking: a good drink gives hearts, and it rests a moment before wandering. */
function finishDrink(unicorn: UnicornState, data: GameData): UnicornState {
  if (!unicorn.drinking) return unicorn;
  const { drink: rate } = data.water;
  const good = unicorn.drunk >= rate.worth;
  return {
    ...unicorn,
    drinking: false,
    drunk: 0,
    hearts: unicorn.hearts + (good ? rate.hearts : 0),
    restS: Math.max(unicorn.restS, data.walk.unicorn.rest[0]),
  };
}

/**
 * A moment of hunger and eating for one unicorn, as `drink` is for thirst: hunger builds while it
 * isn't at the manger; there, it eats the hay down till it's full, waiting by it if it runs out.
 */
function eat(
  unicorn: UnicornState,
  manger: number,
  dt: number,
  data: GameData,
): { unicorn: UnicornState; manger: number } {
  const { hunger, eat: rate } = data.hay;
  if (!unicorn.eating) {
    return {
      unicorn: { ...unicorn, hunger: Math.min(1, unicorn.hunger + hunger.perS * dt) },
      manger,
    };
  }
  const bite = Math.min(unicorn.hunger, rate.perS * dt, manger / rate.mangerPerHunger);
  const after = { ...unicorn, hunger: unicorn.hunger - bite, eaten: unicorn.eaten + bite };
  const left = manger - bite * rate.mangerPerHunger;
  const done = after.hunger <= 1e-6;
  return { unicorn: done ? finishEat(after, data) : after, manger: Math.max(0, left) };
}

/** A unicorn stops eating: a good meal gives hearts, and it rests a moment before wandering. */
function finishEat(unicorn: UnicornState, data: GameData): UnicornState {
  if (!unicorn.eating) return unicorn;
  const { eat: rate } = data.hay;
  const good = unicorn.eaten >= rate.worth;
  return {
    ...unicorn,
    eating: false,
    eaten: 0,
    hearts: unicorn.hearts + (good ? rate.hearts : 0),
    restS: Math.max(unicorn.restS, data.walk.unicorn.rest[0]),
  };
}

/** A moment away from her: a unicorn gets a little lonelier. */
function miss(unicorn: UnicornState, dt: number, data: GameData): UnicornState {
  const { perS } = data.attention.loneliness;
  return { ...unicorn, loneliness: Math.min(1, unicorn.loneliness + perS * dt) };
}

/** Whether a unicorn is lonely enough to go and stand with her, wanting petting. */
export function isLonely(unicorn: UnicornState, data: GameData): boolean {
  return unicorn.loneliness >= data.attention.loneliness.lonely;
}

/** Whether a unicorn is hungry enough to droop and go and eat. */
export function isHungry(unicorn: UnicornState, data: GameData): boolean {
  return unicorn.hunger >= data.hay.hunger.hungry;
}

/**
 * What a unicorn needs now, most urgent first: the need it's furthest past wanting (how far over
 * its thirsty, hungry, lonely or messy mark), water, then hay, then her, then the brush when
 * they're even. Empty when it's all right.
 */
export function wants(unicorn: UnicornState, data: GameData): Need[] {
  const list: { need: Need; by: number }[] = [];
  if (isThirsty(unicorn, data)) {
    list.push({ need: 'water', by: unicorn.thirst - data.water.thirst.thirsty });
  }
  if (isHungry(unicorn, data)) {
    list.push({ need: 'hay', by: unicorn.hunger - data.hay.hunger.hungry });
  }
  if (isLonely(unicorn, data)) {
    list.push({ need: 'attention', by: unicorn.loneliness - data.attention.loneliness.lonely });
  }
  if (isMessy(unicorn, data)) {
    list.push({ need: 'brush', by: unicorn.tangles - data.brush.tangles.messy });
  }
  // A stable sort: on a tie, the one pushed first stays first.
  return list.sort((a, b) => b.by - a.by).map((w) => w.need);
}

/**
 * Which need a unicorn goes to meet: its most urgent one that has something waiting (water in the
 * trough, hay in the manger, and her, who's always there), so it never stands by an empty trough
 * while there's hay or while it wants her; if none has any, its most urgent, to wait by (drooping)
 * till she brings some. Never brushing: it doesn't go anywhere for that.
 */
export function chooseNeed(
  unicorn: UnicornState,
  levels: Record<Errand, number>,
  data: GameData,
): Errand | null {
  const list = wants(unicorn, data).filter((need): need is Errand => need !== 'brush');
  return list.find((need) => levels[need] > 0) ?? list[0] ?? null;
}

/** Gives a unicorn a salt lick (a ?debug tool for testing): it's as thirsty as can be. */
export function salt(state: GameState, index: number): GameState {
  return {
    ...state,
    unicorns: state.unicorns.map((u, i) => (i === index ? { ...u, thirst: 1 } : u)),
  };
}

/** Whether a unicorn is thirsty enough to droop and go and drink. */
export function isThirsty(unicorn: UnicornState, data: GameData): boolean {
  return unicorn.thirst >= data.water.thirst.thirsty;
}

/**
 * A unicorn she's with or on her way to: it stays put, or finishes walking out to meet her (round
 * the `others`, never through them). Held up on the way for more than `come.heldS` (its way was
 * clear when it set off, so another unicorn has wandered into it), it stops where it is: she comes
 * to it there (see `step`).
 */
function meet(
  unicorn: UnicornState,
  dt: number,
  data: GameData,
  others: readonly Obstacle[],
): UnicornState {
  if (!unicorn.goal) return { ...unicorn, restS: Math.max(unicorn.restS, 1) };
  const speed = data.walk.unicorn.speed * unicorn.pace;
  const moved = walkStep(unicorn, speed, data.walk.unicorn.radius, dt, data, others);
  const held = moved.stuckS > data.care.come.heldS;
  const done = !moved.goal || held;
  return {
    ...unicorn,
    ...moved,
    ...(held && { goal: null, stuckS: 0, slide: 0 }),
    pace: done ? 1 : unicorn.pace,
  };
}

/**
 * Whether a unicorn that was stepping out to meet her (`was`) has stopped short of where it was
 * going (`now`): held up on the way.
 */
function stoppedShort(
  was: UnicornState | undefined,
  now: UnicornState | undefined,
  data: GameData,
): boolean {
  const goal = was?.goal;
  if (!was || !now || !goal || was.pace <= 1 || now.goal) return false;
  return Math.hypot(now.at[0] - goal.at[0], now.at[1] - goal.at[1]) > data.walk.arrive;
}

/** A unicorn stopping where it is (and stopping drinking or eating, if it was). */
export function stopUnicorn(unicorn: UnicornState, data: GameData): UnicornState {
  return {
    ...finishEat(finishDrink(unicorn, data), data),
    goal: null,
    restS: Math.max(unicorn.restS, 1),
    slide: 0,
    stuckS: 0,
    pace: 1,
  };
}

/** Where a unicorn will be once it's done walking (where it's going, facing the way it went). */
function poseAfter(unicorn: UnicornState): Pose {
  if (!unicorn.goal) return unicorn;
  return { at: unicorn.goal.at, heading: headingTo(unicorn.at, unicorn.goal.at) };
}

/**
 * Lara, beside a unicorn, starts caring for it (the care view): she faces its neck, and it stops
 * and stays put while she's with it. Too far from it to reach, nothing happens.
 */
export function startCare(state: GameState, index: number, data: GameData): GameState {
  const unicorn = state.unicorns[index];
  if (!unicorn) return state;
  // Beside it: no farther than a care spot, give or take.
  const [x, z] = state.hero.at;
  if (Math.hypot(unicorn.at[0] - x, unicorn.at[1] - z) > careReach(data)) return state;
  const hero = {
    ...state.hero,
    goal: null,
    heading: headingTo(state.hero.at, neckOf(unicorn, data)),
  };
  const unicorns = state.unicorns.map((u, i) => (i === index ? stopUnicorn(u, data) : u));
  return { ...state, hero, unicorns, caring: index, held: bareHand, lastCared: unicorn.look };
}

/** Whether a unicorn is full of love just now (it gives no hearts till it's had a rest). */
export function isFull(state: GameState, index: number): boolean {
  const unicorn = state.unicorns[index];
  return unicorn !== undefined && state.elapsedS < unicorn.fullUntilS;
}

/**
 * Whether the job she's doing up close is done, so the ✓ pulses (time to go and do something
 * else): the unicorn she's caring for is full of love (which is also when it's had all the
 * attention it wants: see `stroke`), or it's brushed smooth with the brush in her hand (nothing
 * left to brush; not with her hand, or petting a smooth one would pulse it), the trough she's filling is full, no tree in the orchard
 * needs water, the manger she's forking hay into is full, she's picked the apple tree bare, or the
 * seed she's planting is in and covered (time to water it). One
 * rule for every close-up chore, so a new one only adds its own line here.
 */
export function jobDone(state: GameState): boolean {
  if (state.caring !== null) {
    const unicorn = state.unicorns[state.caring];
    const brushed = state.held.kind === 'brush' && unicorn !== undefined && isSmooth(unicorn);
    return isFull(state, state.caring) || brushed;
  }
  if (state.watering) return state.trough >= 1;
  if (state.hosing) return !needsWater([state.tree]) && !state.plots.some(plotThirsty);
  if (state.haying) return state.manger >= 1;
  if (state.picking) return (pickingTree(state)?.apples ?? 0) === 0;
  if (state.planting) {
    const stage = state.plot === null ? undefined : state.plots[state.plot]?.stage;
    return stage === 'planted' || stage === 'tree';
  }
  return false;
}

/**
 * She strokes the unicorn she's caring for, for `seconds`: every `everyS` of stroking gives hearts,
 * and after `fill` lots it's full of love for `fullS`, giving no more till then. Time, not distance:
 * frantic rubbing earns no faster than gentle strokes.
 */
export function stroke(state: GameState, seconds: number, data: GameData): GameState {
  const index = state.caring;
  const unicorn = index === null ? undefined : state.unicorns[index];
  if (index === null || !unicorn || isFull(state, index)) return state;
  const { pet } = data.care;
  let { hearts, given, loneliness } = unicorn;
  const timed = careBeats(unicorn.strokeS, seconds, pet.fill - given, data);
  let strokeS = timed.carriedS;
  let fullUntilS = unicorn.fullUntilS;
  for (let beat = 0; beat < timed.beats; beat++) {
    hearts += pet.hearts;
    // Each heart fills an equal share of the attention it's missing, so it's had all it wants the
    // moment it's full of love (its bar on the card and the ✓ agree).
    loneliness -= loneliness / (pet.fill - given);
    given += 1;
  }
  if (given >= pet.fill) {
    fullUntilS = state.elapsedS + pet.fullS;
    given = 0;
    strokeS = 0;
    loneliness = 0;
  }
  const stroked = { ...unicorn, hearts, given, strokeS, fullUntilS, loneliness };
  return { ...state, unicorns: state.unicorns.map((u, i) => (i === index ? stroked : u)) };
}

/** Back to the ranch from the care view. The unicorn stays a while longer (it enjoyed that). */
export function leaveCare(state: GameState, data: GameData): GameState {
  const index = state.caring;
  if (index === null) return state;
  const rest = (u: UnicornState): UnicornState => ({
    ...u,
    restS: Math.max(u.restS, data.care.pet.restS),
  });
  // Whatever's in her hand goes back in the basket.
  return {
    ...state,
    caring: null,
    held: bareHand,
    unicorns: state.unicorns.map((u, i) => (i === index ? rest(u) : u)),
  };
}

/**
 * A tap on a unicorn. It stops, and she goes to care for it: straight away if she's at one of its
 * sides, otherwise walking round to the nearer free side first. If neither side is free, it steps
 * out into the open to meet her, with a happy toss of its head, and she goes to its side there.
 */
export function touchUnicorn(state: GameState, index: number, data: GameData): GameState {
  const was = state.unicorns[index];
  // Not one walking to the barn for a rest: she chose that, and it's on its way.
  if (!was || state.caring === index || crossing(state) || was.look === state.toBarn) {
    return state;
  }
  // A foal can't be cared for till it's grown: it hops and squeaks instead (queue 26).
  if (isFoal(state, was.look)) return reactFoal(state, was.look);
  // Still stepping out to meet her: let it finish.
  const unicorn = was.pace > 1 && was.goal ? was : stopUnicorn(was, data);
  const pose = poseAfter(unicorn);
  const here: GameState = {
    ...stopBefriending(stopPicking(stopHaying(stopHosing(stopWatering(state))))),
    caring: null,
    held: bareHand,
    unicorns: state.unicorns.map((other, i) => (i === index ? unicorn : other)),
  };
  const from = state.hero.at;
  // The other unicorns are in the way too: she won't squeeze between two side by side.
  const others = othersThan(here, index, data);
  const spot = freeSpot(pose, data, from, others, (p) => canGetTo(here, index, p, pose, data));
  if (spot) {
    const there = Math.hypot(spot[0] - from[0], spot[1] - from[1]);
    if (there <= data.care.spots.near && !unicorn.goal) return startCare(here, index, data);
    return sendTo(here, index, spot, pose, data);
  }
  // Neither side will do (another unicorn, or something she'd have to squeeze past, is in the
  // way): it steps out to meet her, somewhere it can walk straight to and she can get to.
  const out = comeOut(unicorn, from, data, others, (p, there) =>
    canGetTo(here, index, p, there, data),
  );
  if (!out) return sendToUnicorn(here, index, data);
  const coming: UnicornState = {
    ...unicorn,
    goal: {
      at: out.there.at,
      spot: null,
      face: null,
      pet: null,
      via: wayRoundManger(unicorn.at, out.there.at, data),
    },
    pace: data.care.come.pace,
  };
  const s = { ...here, unicorns: here.unicorns.map((u, i) => (i === index ? coming : u)) };
  return sendTo(s, index, out.spot, out.there, data);
}

/** The bodies of all her unicorns but this one, as things in the way. */
function othersThan(state: GameState, index: number, data: GameData): Obstacle[] {
  return state.unicorns.filter((_, i) => i !== index).map((u) => bodyOf(u, data));
}

/** Where she goes to care for a unicorn standing as `pose`: to `spot` (at its side), facing it. */
function careGoal(from: Point, index: number, spot: Point, pose: Pose, data: GameData): Goal {
  return {
    at: spot,
    spot: null,
    face: neckOf(pose, data),
    pet: index,
    via: wayRoundManger(from, spot, data),
  };
}

/** She sets off to care for a unicorn standing as `pose`, from `spot` at its side. */
function sendTo(
  state: GameState,
  index: number,
  spot: Point,
  pose: Pose,
  data: GameData,
): GameState {
  const goal = careGoal(state.hero.at, index, spot, pose, data);
  return { ...state, hero: { ...state.hero, goal, stuckS: 0, slide: 0 } };
}

/**
 * Whether she can get to `spot` beside a unicorn standing as `pose`, walking as she'd walk there
 * (round every unicorn's body: the other unicorns where they are, this one as `pose`; out of one
 * she's standing in, having walked through it, but through none). A spot can
 * fit her and still be out of reach: the gap between two unicorns drinking side by side behind the
 * trough, with the trough in front of it and a unicorn either side.
 */
function canGetTo(
  state: GameState,
  index: number,
  spot: Point,
  pose: Pose,
  data: GameData,
): boolean {
  const { speed, radius } = data.walk.hero;
  const hero = { ...state.hero, goal: careGoal(state.hero.at, index, spot, pose, data) };
  const bodies = [...othersThan(state, index, data), bodyOf(pose, data)];
  const fresh = { ...hero, stuckS: 0, slide: 0, held: null };
  return reaches(fresh, speed, radius, data, bodies, data.care.reach, data.walk.ghost);
}

/**
 * A unicorn's own wandering: rest a while, then walk to another of its favourite points (never the
 * one it's at), rest there, and so on. A thirsty or hungry one goes to the trough or the manger
 * instead (`chooseNeed` says which), to drink or eat, or to wait there (drooping) till there's
 * some; a lonely one goes to stand with her (`her`, where she is), facing her, and follows if she
 * walks off: that's how she can tell what it needs. It finishes what it starts, unless what it
 * came for runs out while another need has something waiting. Every choice is seeded.
 */
function wander(
  unicorn: UnicornState,
  dt: number,
  rng: Rng,
  data: GameData,
  levels: Record<Errand, number>,
  her: Point,
  others: readonly UnicornState[],
): UnicornState {
  const { walk } = data;
  if (unicorn.drinking || unicorn.eating) {
    const here: Errand = unicorn.drinking ? 'water' : 'hay';
    if (levels[here] > 0) return unicorn;
    // Run dry: off to its next need, if that has something waiting; otherwise it waits here.
    const next = chooseNeed(unicorn, levels, data);
    if (!next || next === here || levels[next] <= 0) return unicorn;
    return goFor(finishEat(finishDrink(unicorn, data), data), next, data, her, others);
  }
  if (unicorn.goal) {
    const moved = walkStep(unicorn, walk.unicorn.speed, walk.unicorn.radius, dt, data);
    const arrived = moved.goal === null;
    // Only really there counts: walking gives up when it's held up, and a unicorn that gave up
    // short of the trough or manger rests, then tries again, rather than drinking or eating from
    // wherever it stopped.
    const goal = unicorn.goal;
    const there = Math.hypot(moved.at[0] - goal.at[0], moved.at[1] - goal.at[1]) <= walk.arrive * 2;
    if (arrived && there && goal.spot === 'trough') {
      return { ...unicorn, ...moved, restS: 0, drinking: true, drunk: 0 };
    }
    if (arrived && there && goal.spot === 'feed') {
      return { ...unicorn, ...moved, restS: 0, eating: true, eaten: 0 };
    }
    const restS = arrived ? rng.range(walk.unicorn.rest[0], walk.unicorn.rest[1]) : unicorn.restS;
    return { ...unicorn, ...moved, restS };
  }
  const restS = unicorn.restS - dt;
  if (restS > 0) return { ...unicorn, restS };
  const need = chooseNeed(unicorn, levels, data);
  if (need) return goFor(unicorn, need, data, her, others);
  const here = unicorn.at;
  const choices = walk.wander.filter((p) => Math.hypot(p[0] - here[0], p[1] - here[1]) > 1);
  const at = rng.pick(choices.length > 0 ? choices : walk.wander);
  const via = wayHome(here, at, data);
  return { ...unicorn, restS: 0, goal: { at, spot: null, face: null, pet: null, via } };
}

/**
 * A unicorn sets off to meet a need: to the trough to drink, the manger to eat, or to her (at
 * `her`) to be petted. Already with her, it stays, turning to face her, and looks again soon. It
 * stays on the ranch: while she's off in the orchard, it waits for her by the grove, where the lane
 * brings her home. At the trough and the manger it takes the nearer spot the `others` haven't, and
 * beside her a place clear of them.
 */
function goFor(
  unicorn: UnicornState,
  need: Errand,
  data: GameData,
  at: Point,
  others: readonly UnicornState[],
): UnicornState {
  const home = data.walk.lane.points[0] ?? data.walk.areas.ranch.at;
  const her = areaAt(at, data) === 'ranch' ? at : home;
  if (need === 'attention') {
    const taken = others.flatMap((o) => (o.goal ? [o.at, o.goal.at] : [o.at]));
    const spot = withHer(unicorn.at, her, data) ? null : nearHer(unicorn.at, her, data, taken);
    if (!spot) {
      const heading = headingTo(unicorn.at, her);
      return { ...unicorn, heading, restS: data.walk.unicorn.rest[0] };
    }
    const via = wayHome(unicorn.at, spot.at, data);
    return {
      ...unicorn,
      restS: 0,
      goal: { at: spot.at, spot: null, face: spot.face, pet: null, via },
    };
  }
  const place = need === 'water' ? 'trough' : 'feed';
  const spots = need === 'water' ? drinkSpots(data) : eatSpots(data);
  const spot = freePlace(spots, unicorn.at, others, place, data);
  return {
    ...unicorn,
    restS: 0,
    goal: {
      at: spot.at,
      spot: place,
      face: spot.face,
      pet: null,
      via: wayHome(unicorn.at, spot.at, data),
    },
  };
}

/**
 * A unicorn's way to somewhere on the ranch: round the manger if it's behind it, and first up the
 * lane if it's out in the orchard (a couple and their foal after a wedding, or loaded there).
 */
function wayHome(from: Point, to: Point, data: GameData): Point[] {
  const lane = tripVia(from, to, data);
  return [...lane, ...wayRoundManger(lane[lane.length - 1] ?? from, to, data)];
}

/**
 * Of the spots at the trough or manger (`place`), the nearest one no other unicorn is at or on its
 * way to; if every one is (more unicorns than spots), the nearest, to wait beside.
 */
function freePlace(
  spots: { at: Point; face: Point }[],
  from: Point,
  others: readonly UnicornState[],
  place: 'trough' | 'feed',
  data: GameData,
): { at: Point; face: Point } {
  const apart = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const taken = others.flatMap((o) => {
    if (o.goal?.spot === place) return [o.goal.at];
    const there = place === 'trough' ? o.drinking : o.eating;
    return there ? [o.at] : [];
  });
  const free = spots.filter((s) => taken.every((t) => apart(t, s.at) > data.walk.arrive * 4));
  const list = (free.length > 0 ? free : spots).slice();
  list.sort((a, b) => apart(a.at, from) - apart(b.at, from));
  const best = list[0];
  if (!best) throw new Error('No spots at the trough or manger');
  return best;
}

/**
 * At the trough or the orchard's tap, she turns the valve by `radians`: positive is anticlockwise
 * as she looks at it, which opens it, and clockwise closes it, as real taps do; `valve.turns` whole
 * turns go from shut to all the way open. It stops at both ends.
 */
export function turnValve(state: GameState, radians: number, data: GameData): GameState {
  if (!state.watering && !state.hosing) return state;
  const open = radians / (Math.PI * 2 * data.water.valve.turns);
  return { ...state, valve: Math.min(1, Math.max(0, state.valve + open)) };
}

/** Whether turning the valve this way (as in `turnValve`) is up against a stop. */
export function atStop(state: GameState, radians: number): boolean {
  return (radians < 0 && state.valve <= 0) || (radians > 0 && state.valve >= 1);
}

/**
 * The hose runs for `seconds`, its water landing at `at` (on the ground, or nowhere): landing in
 * the trough, it fills, as fast as the valve is open.
 */
export function pour(
  state: GameState,
  at: Point | null,
  seconds: number,
  data: GameData,
): GameState {
  if (!state.watering || state.valve <= 0 || !at || !inTrough(at, data)) return state;
  const trough = Math.min(1, state.trough + data.water.fillPerS * state.valve * seconds);
  return { ...state, trough };
}

/** What a hose's water lands on: grass, the trough's water (filling, or full), or soil. */
export type Spray = 'grass' | 'water' | 'full' | 'soil';

/**
 * What the hose's water is landing on at `at` (or nowhere: the grass), by the same tests that say
 * what it waters (Brandon, Dec 13: "It should sound like water hitting water when it's filling the
 * trough ... And then when full it sounds different"). At the trough, its water (`full` once the
 * trough is); at the orchard's tap, soil: the tree's roots, or a plot's. Anywhere else, grass.
 */
export function sprayOn(state: GameState, at: Point | null, data: GameData): Spray {
  if (!at) return 'grass';
  if (state.watering && inTrough(at, data)) return state.trough >= 1 ? 'full' : 'water';
  if (!state.hosing) return 'grass';
  const soil = onRoots(at, data) || state.plots.some((_, index) => onPlot(at, index, data));
  return soil ? 'soil' : 'grass';
}

/** Done at the trough: she closes the valve and goes back to the ranch. */
export function stopWatering(state: GameState): GameState {
  return state.watering || state.valve > 0 ? { ...state, watering: false, valve: 0 } : state;
}

/** Done at the orchard's tap: she closes it and goes back to walking round the orchard. */
export function stopHosing(state: GameState): GameState {
  return state.hosing || state.valve > 0 ? { ...state, hosing: false, valve: 0 } : state;
}

/**
 * At the manger, a forkful of hay lands at `at` (on the ground, or nowhere): landing in the
 * manger (the view drops one that counts as in onto the hay: see mangerLanding), it fills it a
 * forkful's worth.
 */
export function tossHay(state: GameState, at: Point | null, data: GameData): GameState {
  if (!state.haying || !at || !inManger(at, data)) return state;
  return { ...state, manger: Math.min(1, state.manger + data.hay.forkful) };
}

/** Done at the manger: back to the ranch. */
export function stopHaying(state: GameState): GameState {
  return state.haying ? { ...state, haying: false } : state;
}

/**
 * At the orchard's tap, its hose runs for `seconds`, its water landing at `at`: on the apple
 * tree's roots, or a plot's soil (a planted seed's, or a grown tree's), while it needs watering, it
 * waters them, as fast as the valve is open. (The trough's hose is for the unicorns: it waters no
 * tree.)
 */
export function waterTree(
  state: GameState,
  at: Point | null,
  seconds: number,
  data: GameData,
): GameState {
  if (!state.hosing || state.valve <= 0 || !at) return state;
  // A planted seed's soil, or a grown tree's roots, in another plot.
  const plots = state.plots.map((plot, index) =>
    onPlot(at, index, data) ? waterPlot(plot, seconds, state.valve, data) : plot,
  );
  const watered = plots.some((plot, index) => plot !== state.plots[index])
    ? { ...state, plots }
    : state;
  if (!onRoots(at, data) || !treeThirsty(state.tree)) return watered;
  const water = Math.min(1, state.tree.water + data.orchard.fillPerS * state.valve * seconds);
  return { ...watered, tree: { ...state.tree, water } };
}

/**
 * At the tree, she picks an apple (a tap on it), or shakes one loose (a good shake): one off the
 * tree, into her basket. The first time she picks an apple that brings a wild unicorn (Midnight
 * a red, Cotton Candy a green), it's due at the fence (Brandon, Dec 7 and 9: see `callToFence`), to
 * arrive the next time she's on the ranch.
 */
export function pickApple(state: GameState, data: GameData): GameState {
  const tree = pickingTree(state);
  if (!state.picking || !tree || tree.apples <= 0) return state;
  const colour = pickingColour(state, data);
  const picked = { ...tree, apples: tree.apples - 1 };
  const index = state.plot;
  const plots =
    index === null
      ? state.plots
      : state.plots.map((plot, i) =>
          i === index && plot.stage === 'tree' ? { ...plot, tree: picked } : plot,
        );
  return callToFence(
    {
      ...state,
      tree: index === null ? picked : state.tree,
      plots,
      basket: { ...state.basket, [colour]: (state.basket[colour] ?? 0) + 1 },
    },
    colour,
    data,
  );
}

/** The tree she's picking: the red one, or a grown one in the plot she's at. */
export function pickingTree(state: GameState): TreeState | null {
  if (state.plot === null) return state.tree;
  const plot = state.plots[state.plot];
  return plot?.stage === 'tree' ? plot.tree : null;
}

/** The colour of the apples on the tree she's picking (a name in the apples). */
export function pickingColour(state: GameState, data: GameData): string {
  const plot = state.plot === null ? undefined : state.plots[state.plot];
  return plot?.stage === 'tree' ? plot.seed : data.ranch.spots.tree.apple;
}

/** Done at the tree: back to the ranch. */
export function stopPicking(state: GameState): GameState {
  return state.picking ? { ...state, picking: false } : state;
}

/**
 * A seed for her to plant (a sticker book prize, or the ?seed= link): one of each colour in
 * `planting.seeds`, and none of a colour she has already, or has planted (one tree of each).
 */
export function giveSeed(state: GameState, seed: string, data: GameData): GameState {
  if (!data.planting.seeds.includes(seed) || (state.seeds[seed] ?? 0) > 0) return state;
  const planted = state.plots.some((plot) => 'seed' in plot && plot.seed === seed);
  return planted ? state : { ...state, seeds: { ...state.seeds, [seed]: 1 } };
}

/**
 * A crop's seeds won (a sticker book prize, or the ?carrots, ?strawberries and ?cropseeds links):
 * its seed basket's on the greenhouse's bench from now on, endless (queue 41). Once: a crop she
 * has already, or one with no basket to plant from, changes nothing.
 */
export function giveCropSeeds(state: GameState, crop: string, data: GameData): GameState {
  if (state.cropSeeds.includes(crop)) return state;
  if (!data.greenhouse.beds.some((bed) => bed.crop === crop && bed.seeds !== undefined)) {
    return state;
  }
  return { ...state, cropSeeds: [...state.cropSeeds, crop] };
}

/**
 * A tree of this colour grown in the first bare plot, its first apples ripe (the ?tree= link: to
 * try what a first pick of that colour brings without planting and waiting). Not a colour she can
 * plant, one she's planted already, or no bare plot left: nothing changes.
 */
export function ripeTree(state: GameState, seed: string, data: GameData): GameState {
  if (!data.planting.seeds.includes(seed)) return state;
  if (state.plots.some((plot) => 'seed' in plot && plot.seed === seed)) return state;
  const index = state.plots.findIndex((plot) => plot.stage === 'bare');
  if (index < 0) return state;
  const tree = { water: 0, grownS: 0, apples: data.orchard.harvest, harvests: 1 };
  const plots = state.plots.map((plot, i) =>
    i === index ? { stage: 'tree' as const, seed, tree } : plot,
  );
  return { ...state, plots };
}

/** Whether she has a seed to plant. */
export function hasSeed(state: GameState): boolean {
  return Object.values(state.seeds).some((n) => n > 0);
}

/**
 * Whether a tap on a plot is for it (her going there): its tree, to pick; one on its way to
 * planted, to carry on; a bare one while she has a seed, to plant it. A plot that's planted and
 * growing has nothing to do there (the hose waters it): a tap there is a tap on the grass.
 */
export function plotWelcomes(state: GameState, index: number): boolean {
  const plot = state.plots[index];
  if (!plot) return false;
  if (plot.stage === 'bare') return hasSeed(state);
  return plot.stage !== 'planted' && plot.stage !== 'grown';
}

/** Where she stands at a plot: in front of it, toward the path, `standGap` clear of its edge. */
export function plotStand(index: number, data: GameData): Point | null {
  const at = seedPlots(data)[index];
  if (!at) return null;
  return [at[0], at[1] + data.ranch.plots.size[1] / 2 + data.walk.standGap];
}

/** Lara heads for a plot (a tap on it), facing it: to plant it, or pick its tree. */
export function sendToPlot(state: GameState, index: number, data: GameData): GameState {
  const at = plotStand(index, data);
  const face = seedPlots(data)[index];
  if (crossing(state) || !at || !face || !plotWelcomes(state, index)) return state;
  const from = state.hero.at;
  const goal = {
    at,
    spot: null,
    face,
    pet: null,
    plot: index,
    via: tripVia(from, at, data),
    cross: areaAt(from, data) !== areaAt(at, data),
  };
  return { ...leave(state, data), hero: { ...state.hero, goal, stuckS: 0, slide: 0 } };
}

/**
 * She's at a plot: a grown tree's, the tree view to pick it; otherwise, the planting view, while
 * there's something to do there (a bare one needs a seed in her basket).
 */
export function atPlot(state: GameState, index: number): GameState {
  const plot = state.plots[index];
  if (!plot) return state;
  if (plot.stage === 'tree') return { ...state, picking: true, plot: index };
  if (!plotWelcomes(state, index)) return state;
  return { ...state, planting: true, plot: index, held: bareHand };
}

/** The plot she's planting now, if she is. */
function plantingPlot(state: GameState): PlotState | undefined {
  return state.planting && state.plot !== null ? state.plots[state.plot] : undefined;
}

/** A plot she's planting, changed: the rest stay as they are. */
function withPlot(state: GameState, plot: PlotState): GameState {
  const index = state.plot;
  if (index === null || plot === state.plots[index]) return state;
  return { ...state, plots: state.plots.map((p, i) => (i === index ? plot : p)) };
}

/**
 * She takes the shovel from the tray, at a plot she's digging (a bare one only with a seed to
 * plant): her swipes down the plot dig with it from now on.
 */
export function holdShovel(state: GameState): GameState {
  const plot = plantingPlot(state);
  if (state.held.kind === 'shovel' || !diggable(state, plot)) return state;
  return { ...state, held: { kind: 'shovel' } };
}

/** Whether a plot is one to dig: bare (with a seed to plant) or dug part way. */
function diggable(state: GameState, plot: PlotState | undefined): boolean {
  return plot?.stage === 'digging' || (plot?.stage === 'bare' && hasSeed(state));
}

/**
 * Her shovel's blade moved from `from` to `to` over the plot she's planting (m from its middle: x
 * across, z toward the path; see kit/dig): dragged toward her, it digs. Dug all the way, she puts
 * the shovel down (the tray's basket opens with her seeds).
 */
export function digPlot(
  state: GameState,
  from: PlotPoint,
  to: PlotPoint,
  data: GameData,
): GameState {
  const plot = plantingPlot(state);
  if (state.held.kind !== 'shovel' || !plot || plot.stage === 'tree') return state;
  if (!diggable(state, plot)) return state;
  const dug = withPlot(state, dig(plot, from, to, data.planting));
  return dug.plots[state.plot ?? 0]?.stage === 'dug' ? { ...dug, held: bareHand } : dug;
}

/** She drops a seed of this colour from her basket into the hole she's dug. */
export function sowSeed(state: GameState, seed: string, data: GameData): GameState {
  const plot = plantingPlot(state);
  if (!plot || plot.stage !== 'dug' || (state.seeds[seed] ?? 0) <= 0) return state;
  const sown = withPlot(state, sow(plot, seed, data.planting));
  return { ...sown, seeds: { ...state.seeds, [seed]: (state.seeds[seed] ?? 0) - 1 } };
}

/**
 * Her hand moved from `from` to `to` over the plot she's planting (as `digPlot`'s): inward over the
 * dirt round the hole, it pushes it back in over the seed.
 */
export function coverPlot(
  state: GameState,
  from: PlotPoint,
  to: PlotPoint,
  data: GameData,
): GameState {
  const plot = plantingPlot(state);
  if (!plot || plot.stage === 'tree') return state;
  return withPlot(state, cover(plot, from, to, data.planting));
}

/** Done at the plot: back to walking round the orchard (how far she got stays; the shovel's put down). */
export function stopPlanting(state: GameState): GameState {
  return state.planting ? { ...state, planting: false, held: bareHand } : state;
}

/** Done at the fence: back to the ranch (an apple in her hand goes back in the basket). */
export function stopBefriending(state: GameState): GameState {
  return state.befriending ? { ...state, befriending: false, held: bareHand } : state;
}

/**
 * She's at the fence: the care view, feeding the wild one over the rail, facing it, her hand
 * empty. No wild one there (it joined while she walked over), nothing happens.
 */
export function startBefriending(state: GameState): GameState {
  if (!state.wild) return state;
  const hero = { ...state.hero, goal: null, heading: headingTo(state.hero.at, state.wild.at) };
  return { ...state, hero, befriending: true, held: bareHand };
}

/**
 * A tap on the wild unicorn at the fence: she goes to the rail in front of it (leaving whatever
 * she was doing), to feed it. Once it's hopping over, there's nothing to go to.
 */
export function touchWild(state: GameState, data: GameData): GameState {
  const wild = state.wild;
  if (!wild || wild.hopS !== null || state.befriending || state.intro || crossing(state)) {
    return state;
  }
  const from = state.hero.at;
  const at = fenceSpot(data);
  const goal = {
    at,
    spot: null,
    face: wild.at,
    pet: null,
    befriend: true,
    via: tripVia(from, at, data),
    cross: areaAt(from, data) !== areaAt(at, data),
  };
  return { ...leave(state, data), hero: { ...state.hero, goal, stuckS: 0, slide: 0 } };
}

/**
 * Back to walking round from whatever she's doing up close (caring, befriending, watering,
 * hosing, haying, picking or planting), or from inside the stable, her house or the greenhouse.
 */
export function leave(state: GameState, data: GameData): GameState {
  return stopGreenhouse(
    stopHome(
      stopStable(
        stopPlanting(
          stopBefriending(
            stopPicking(stopHaying(stopHosing(stopWatering(leaveCare(state, data))))),
          ),
        ),
      ),
    ),
  );
}

/**
 * Whether she's crossing between the ranch and the orchard: once she sets off along the lane, she
 * walks the whole way, and no tap stops or turns her (Brandon's playtest, Dec 8: a tap part way
 * left her standing on the lane).
 */
export function crossing(state: GameState): boolean {
  return state.hero.goal?.cross === true;
}

/** Lara heads for a spot (a tap on it), by way of the lane if it's in the other area. */
export function sendToSpot(state: GameState, spot: SpotName, data: GameData): GameState {
  if (crossing(state)) return state;
  const hero = { ...state.hero, goal: goToSpot(spot, state.hero.at, data), stuckS: 0, slide: 0 };
  return { ...leave(state, data), hero };
}

/** Lara heads for a patch of grass (a tap on the ground); between the areas, she doesn't. */
export function sendToGround(state: GameState, at: Point, data: GameData): GameState {
  if (crossing(state)) return state;
  const goal = goToGround(at, data.walk.hero.radius, data, state.hero.at);
  if (!goal) return state;
  return { ...leave(state, data), hero: { ...state.hero, goal, stuckS: 0, slide: 0 } };
}

/**
 * Lara heads for a unicorn, to stand beside it facing it and care for it: the fallback when neither
 * of its shoulder spots will do and it can't step out (it's nearly never needed). She goes to its
 * side nearer her, close enough to reach it (`besideSpot`), so arriving starts caring for it.
 */
export function sendToUnicorn(state: GameState, index: number, data: GameData): GameState {
  const unicorn = state.unicorns[index];
  if (!unicorn) return state;
  const spot = besideSpot(unicorn, state.hero.at, data, othersThan(state, index, data));
  return sendTo(state, index, spot, unicorn, data);
}

/**
 * A change of clothes: any of her hair and shirt, the frame round the portrait tab, and the first
 * unicorn's horn, or who it is (its traits, and their horn unless a horn's named too).
 */
export interface Outfit {
  hair?: string | undefined;
  shirt?: string | undefined;
  frame?: string | undefined;
  look?: string | undefined;
  horn?: string | undefined;
}

/**
 * Puts on an outfit, keeping anything it doesn't name. A name that isn't in the wardrobe is left
 * out (and listed in `unknown`), so a stale link or save can't put on something that doesn't exist.
 */
export function dress(
  state: GameState,
  outfit: Outfit,
  data: GameData,
): { state: GameState; unknown: string[] } {
  const unknown: string[] = [];
  const pick = (table: Record<string, unknown>, name: string | undefined, worn: string): string => {
    if (name === undefined) return worn;
    if (name in table) return name;
    unknown.push(name);
    return worn;
  };
  const { wardrobe } = data;
  const hero: HeroState = {
    ...state.hero,
    hair: pick(wardrobe.hair, outfit.hair, state.hero.hair),
    shirt: pick(wardrobe.shirts, outfit.shirt, state.hero.shirt),
  };
  const unicorns = state.unicorns.map((unicorn, index) => {
    if (index !== 0) return unicorn;
    const look = pick(data.herd, outfit.look, unicorn.look);
    const horn = look === unicorn.look ? unicorn.horn : (data.herd[look]?.horn ?? unicorn.horn);
    return { ...unicorn, look, horn: pick(wardrobe.horns, outfit.horn, horn) };
  });
  const frame = pick(data.frames, outfit.frame, state.frame);
  return { state: { ...state, hero, frame, unicorns }, unknown };
}

/** Whether a unicorn is in class with her just now (it stays put on the ranch, out of the way). */
function inClass(state: GameState, unicorn: UnicornState): boolean {
  return state.lesson !== null && state.lesson.classmate === unicorn.look;
}

/**
 * She goes into the schoolhouse for a lesson (she's at its door), with the unicorn she last cared
 * for (her first, if that one isn't out on the ranch): it stops where it is and waits for her. The
 * lesson's in the subject whose turn it is, and the turn moves on.
 */
export function startLesson(state: GameState, data: GameData): GameState {
  const looks = state.unicorns.map((u) => u.look);
  const classmate = looks.includes(state.lastCared)
    ? state.lastCared
    : (looks[0] ?? data.unicorn.start);
  const rng = new Rng(state.rng);
  const lesson = newLesson(state.school, classmate, rng, data);
  return {
    ...leave(state, data),
    hero: { ...state.hero, goal: null, stuckS: 0, slide: 0 },
    unicorns: state.unicorns.map((u) => (u.look === classmate ? stopUnicorn(u, data) : u)),
    lesson,
    school: nextTurn(state.school, data),
    rng: rng.state,
  };
}

/**
 * The lesson goes on by `dt`. Going in or out through the schoolhouse door, she steps through it
 * as the door swings (door.ts); out, she's left standing at it, facing out. Her gold star, once
 * collected, swoops into her sticker book, and the book opens at the row she's filling to turn it
 * into a sticker (the lesson waits on it: see `closeBook`).
 */
function withLesson(state: GameState, dt: number, data: GameData): GameState {
  if (!state.lesson) return state;
  const { lesson, school, rng } = stepLesson(state.lesson, state.school, state.rng, dt, data);
  const { door } = data.school;
  const passage = lesson ? lessonPassage(lesson) : { way: 'out' as const, s: outS(door) };
  // (And in the frame she's all the way into the doorway.)
  const moving = passage && (passage.way !== 'inside' || state.lesson.phase === 'in');
  const hero = moving
    ? { ...state.hero, ...passagePlace(passage, 'school', door, data), goal: null }
    : state.hero;
  const next = { ...state, hero, lesson, school, rng };
  const landed = state.lesson.phase !== 'book' && lesson?.phase === 'book';
  return landed ? openBook(next, data) : next;
}

/**
 * Her way through a building's door now (see door.ts): the stable's, her house's, the
 * greenhouse's, or the schoolhouse's in a lesson.
 */
export function passageOf(state: GameState, building: Building): Passage | null {
  if (building === 'stable') return state.stable;
  if (building === 'house') return state.home;
  if (building === 'greenhouse') return state.greenhouse;
  return lessonPassage(state.lesson);
}

export { doorOf };

/** How far open a building's door is now (0 shut, 1 swung all the way in). */
export function doorOpenNow(state: GameState, building: Building, data: GameData): number {
  const hers = doorOpen(passageOf(state, building), doorOf(building, data));
  // The barn's doors swing for one walking in to rest too (the more open of the two).
  return building === 'stable' ? Math.max(hers, walkerDoorOpen(state, data)) : hers;
}

/** The sounds a building's door makes from one state to the next (see `doorSoundsBetween`). */
export function doorSoundsOf(
  before: GameState,
  after: GameState,
  building: Building,
  data: GameData,
): DoorSound[] {
  return doorSoundsBetween(doorOpenNow(before, building, data), doorOpenNow(after, building, data));
}

/**
 * She taps 🔁 after the gold star: another lesson, there and then, in the subject whose turn it is
 * (see `another`), and the turn moves on.
 */
export function anotherLesson(state: GameState, data: GameData): GameState {
  if (!state.lesson) return state;
  const rng = new Rng(state.rng);
  const lesson = another(state.lesson, state.school, rng, data);
  if (lesson === state.lesson) return state;
  return { ...state, lesson, school: nextTurn(state.school, data), rng: rng.state };
}

/** She taps one of the pictures, answering a first sound or reading question (see `pickPicture`). */
export function tapPicture(state: GameState, index: number, data: GameData): GameState {
  if (!state.lesson) return state;
  const tapped = pickPicture(state.lesson, state.school, index, data);
  return { ...state, lesson: tapped.lesson, school: tapped.school };
}

/** She drops a letter tile on one of spelling's slots (see `dropTile`). */
export function placeTile(state: GameState, tile: number, slot: number, data: GameData): GameState {
  if (!state.lesson) return state;
  const dropped = dropTile(state.lesson, state.school, tile, slot, data);
  return { ...state, lesson: dropped.lesson, school: dropped.school };
}

/** She taps a number on one of the big buttons, answering the owl (see `answer`). */
export function tapAnswer(state: GameState, choice: number, data: GameData): GameState {
  if (!state.lesson) return state;
  const tapped = answer(state.lesson, state.school, choice, data);
  return { ...state, lesson: tapped.lesson, school: tapped.school };
}

/**
 * She taps the door in class: out she goes (the fade, then her step out of the doorway as the
 * door shuts behind her), back to the ranch, and her unicorn in class comes out with her,
 * standing beside the door (`school.waits`) facing her.
 */
export function leaveSchool(state: GameState, data: GameData): GameState {
  const lesson = state.lesson;
  if (!lesson) return state;
  const going = goOut(lesson);
  if (going === lesson) return state;
  const at = data.school.waits;
  const heading = headingTo(at, state.hero.at);
  const out = (u: UnicornState): UnicornState =>
    u.look === lesson.classmate ? { ...stopUnicorn(u, data), at: [at[0], at[1]], heading } : u;
  return { ...state, lesson: going, unicorns: state.unicorns.map(out), book: null };
}

/**
 * She taps her gold star (anywhere on the screen): it swoops into her sticker book, which opens
 * when it lands (see `withLesson`).
 */
export function tapStar(state: GameState, data: GameData): GameState {
  if (!state.lesson) return state;
  const lesson = collectStar(state.lesson, data);
  return lesson === state.lesson ? state : { ...state, lesson };
}

/**
 * Her sticker book opens (in class, not going through the door): with three stickers to pick
 * from if she has a star that isn't a sticker yet, otherwise just to look. With her gold star
 * waiting, the 📖 collects it instead (it opens as the star lands), and while the star's swooping
 * in it's opening anyway.
 */
export function openBook(state: GameState, data: GameData): GameState {
  const phase = state.lesson?.phase;
  if (phase === 'star') return tapStar(state, data);
  if (state.book || !phase || phase === 'in' || phase === 'out' || phase === 'swoop') return state;
  return withOffer(
    {
      ...state,
      book: { offer: [], chosen: null, moving: null, prize: null, untiedS: null, gift: null },
    },
    data,
  );
}

/** The book with a new three to pick from if she has a star to place (none if not). */
function withOffer(state: GameState, data: GameData): GameState {
  if (!state.book) return state;
  if (toPlace(state.school.stars, state.stickers) === 0) {
    return { ...state, book: { ...state.book, offer: [], chosen: null } };
  }
  const rng = new Rng(state.rng);
  const offer = offerFor(state.stickers, rng, data);
  return { ...state, book: { ...state.book, offer, chosen: null }, rng: rng.state };
}

/** She takes one of the stickers offered (it's hers to place: the others float away). */
export function chooseSticker(state: GameState, sticker: string): GameState {
  const book = state.book;
  if (!book || book.chosen !== null || book.moving !== null || !book.offer.includes(sticker)) {
    return state;
  }
  return { ...state, book: { ...book, chosen: sticker } };
}

/**
 * She puts her finger on a sticker in the row she's filling (`index` in the book): it peels up
 * again, to be put somewhere else in the row (see `moveSticker`). Not while she's holding a new
 * one, or a prize box is open; never one in a full row.
 */
export function liftSticker(state: GameState, index: number, data: GameData): GameState {
  const book = state.book;
  if (!book || book.chosen !== null || book.moving !== null || book.prize !== null) return state;
  if (!movable(state.stickers, index, data)) return state;
  return { ...state, book: { ...book, moving: index } };
}

/** She lets go of the sticker she picked up away from the row: it goes back where it was. */
export function putStickerBack(state: GameState): GameState {
  const book = state.book;
  return book && book.moving !== null ? { ...state, book: { ...book, moving: null } } : state;
}

/**
 * She lets go of the sticker she took (or picked up again) in the row she's filling, `at` there
 * (shares of the row's room): it sticks. A row it fills gives its prize, hers at once (the box
 * opens to show it); then the next three to pick from, if she has another star.
 */
export function placeSticker(state: GameState, at: [number, number], data: GameData): GameState {
  const book = state.book;
  if (book && book.moving !== null) {
    // One she picked up again: pressed down where she let go, the same stickers, no prize.
    const rng = new Rng(state.rng);
    const stickers = moveSticker(state.stickers, book.moving, at, rng, data);
    return { ...state, stickers, rng: rng.state, book: { ...book, moving: null } };
  }
  if (!book?.chosen) return state;
  const rng = new Rng(state.rng);
  const stuck = stick(state.stickers, state.closet, book.chosen, at, rng, data);
  const { prize } = stuck;
  const next: GameState = {
    ...state,
    stickers: stuck.placed,
    closet: award(state.closet, prize),
    rng: rng.state,
    book: { ...book, chosen: null, prize, untiedS: null },
  };
  // A seed: hers to plant in the orchard (planting's rule: one of each colour); a crop's seeds, its
  // basket on the greenhouse's bench.
  if (prize?.kind === 'seed') return withOffer(giveSeed(next, prize.apple, data), data);
  if (prize?.kind === 'crop') return withOffer(giveCropSeeds(next, prize.crop, data), data);
  return withOffer(next, data);
}

/**
 * She's pulled the prize box's ribbon loose (queue 42): it falls open, the prize rises out of it
 * and Dad names it (`stickers.unbox`). Once: untied already, or no box, nothing changes. (The
 * prize was hers the moment the row filled; this is the unwrapping.)
 */
export function untiePrize(state: GameState): GameState {
  const book = state.book;
  if (!book?.prize || book.untiedS !== null) return state;
  return { ...state, book: { ...book, untiedS: state.elapsedS } };
}

/**
 * The prize box shuts (she's seen it; it's already hers). Opened by a lesson's gold star, with
 * nothing more to place, the book shuts with it (see `closeBook`).
 */
export function closePrize(state: GameState): GameState {
  const book = state.book;
  if (!book?.prize) return state;
  // A present from the calendar: the next one's box comes (one at a time), or the book shuts.
  if (book.gift) return openGift({ ...state, book: null });
  const shut = { ...state, book: { ...book, prize: null, untiedS: null } };
  return state.lesson?.phase === 'book' && book.offer.length === 0 ? closeBook(shut) : shut;
}

/**
 * The book shuts (a star not placed yet stays hers, for the next time it opens). Opened by a
 * lesson's gold star, the owl then asks if she'd like another lesson.
 */
export function closeBook(state: GameState): GameState {
  if (!state.book) return state;
  return { ...state, book: null, lesson: state.lesson && bookShut(state.lesson) };
}
