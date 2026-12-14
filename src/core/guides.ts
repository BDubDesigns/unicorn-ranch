import {
  placeIds,
  type GameData,
  type GuideId,
  type InviteId,
  type NeedId,
  type PlaceId,
} from '../data';
import { isSmooth } from './brush';
import { waited } from './opening';
import {
  placeFrom,
  placeNow,
  placePlot,
  placeStarts,
  placeStays,
  type PlaceFrom,
  type PlacePart,
} from './placeGuides';
import { crossing, wants, type GameState } from './state';
import { areaAt } from './walk';

/**
 * First-time guides (queue 39; Brandon, Dec 13): the opening teaches water and petting; each need
 * after it (`guides.order`: hay, then brushing) is taught the first time it comes up, the opening's
 * way. Each step's thing glows (the green cue), Dad says one short line naming what to tap or do,
 * he nudges if she waits, and once a need's taught it's never guided again.
 *
 * One lesson at a time: while a guide or the opening runs, every unicorn's needs stop building
 * (`needBuilds`), and nothing else grabs her attention (a wild one's arrival waits, the greenhouse's
 * roof bubble and Dad's other lines too). An untaught need doesn't build at all till its turn. Its
 * turn comes `guides.gapS` of free play after the last lesson ended, once she's free on the ranch
 * with one of her unicorns on the screen that needs nothing else (`sees`, from the view): that one
 * becomes hungry, or tangled, and its guide starts. Plain rules: the view draws the cues, and
 * main.ts says the lines (`guideLines`).
 *
 * A guide's parts, as she gets on:
 * - hay: "ask" (the manger glows), at the manger "scoop" (the pile glows) and "drop" (a forkful on
 *   her fork: the manger's rim glows); after the first forkful lands, on till it's full.
 * - brush: "ask" (her unicorn glows), up close "pick" (the brush in the tray glows), then "rub".
 * Done (the manger full or its unicorn fed, the unicorn smooth): Dad's praise, and it's over
 * `praiseS` later. Every part she can be waited on in has a nudge (`guideParts`, tested), so
 * Dad never goes quiet while something glows.
 *
 * The places (queue 40, core/placeGuides.ts) are guides too, run the same way: each starts the
 * first time she's there, whatever the order, once no other lesson's playing (a need's turn waits
 * for it; it waits for a need's guide). Its parts and its lines come from `guides.places`.
 */
export type GuidePart = 'ask' | 'scoop' | 'drop' | 'pick' | 'rub' | PlacePart;

/** Each need's guide's parts, every one waited on in (and so nudged) at some point. */
export const guideParts: Readonly<Record<NeedId, readonly GuidePart[]>> = {
  hay: ['ask', 'scoop', 'drop'],
  brush: ['ask', 'pick', 'rub'],
};

/** What's been told this guide (each once): a part's line, and hay's "more" (its first forkful). */
export type GuideTold = GuidePart | 'more';

/** A guide under way. Never saved: closed part way, it comes again in its turn. */
export interface Guide {
  id: GuideId;
  /** The unicorn it's about (by name: indices change as unicorns come and go). */
  look: string;
  step: 'on' | 'praise';
  /** How long (s) since this step began. */
  s: number;
  part: GuidePart;
  /** The parts whose lines Dad's said (and hay's "more"), in order. */
  told: GuideTold[];
  waitS: number;
  idleS: number;
  nudgedS: number | null;
  nudges: number;
  /** The manger's level as it started (hay's first forkful lands above it). */
  from: number;
  /**
   * How far along her doing is, as last seen: the guided unicorn's tangles (less is her brushing
   * it); a place's part's (more is her doing it: see placeNow).
   */
  progress: number;
  /** Where a place's guide began (null for a need's). */
  at: PlaceFrom | null;
}

/**
 * What the view tells the guides each frame: which unicorns are on the screen, her fork; and for
 * the buildings' invites (core/invites.ts), which buildings are on the screen and whether nothing's
 * being said just now.
 */
export interface Sees {
  looks: readonly string[];
  forked: boolean;
  spots: readonly InviteId[];
  quiet: boolean;
}

/** Whether a lesson's playing: the opening, or a guide. One at a time; the rest waits. */
export function lessonRunning(state: GameState): boolean {
  return state.opening !== null || state.guide !== null;
}

/** Whether a need's been taught (or never needs it: water and petting come with the opening). */
export function isTaught(state: GameState, id: GuideId): boolean {
  return state.taught.includes(id);
}

/** Whether a guide's a place's (rather than a need's). */
export function isPlace(id: GuideId): id is PlaceId {
  return (placeIds as readonly string[]).includes(id);
}

/** The next need to teach, in order, or null once they all are. */
export function nextGuide(state: GameState, data: GameData): NeedId | null {
  return data.guides.order.find((id) => !isTaught(state, id)) ?? null;
}

/**
 * Whether a need builds now: never while a lesson runs; hunger only once hay's taught (or being
 * taught), tangles once brushing is. (Drinking and eating still go on: only wanting stops.)
 */
export function needBuilds(
  state: GameState,
  need: 'thirst' | 'hunger' | 'loneliness' | 'tangles',
): boolean {
  if (lessonRunning(state)) return false;
  if (need === 'hunger') return isTaught(state, 'hay');
  if (need === 'tangles') return isTaught(state, 'brush');
  return true;
}

/** Whether she's free to be taught: walking round the ranch, nothing else up or going on. */
function free(state: GameState, data: GameData): boolean {
  return !busy(state) && areaAt(state.hero.at, data) === 'ranch' && !crossing(state);
}

/** Whether she's busy: up close, at a chore, inside somewhere, or a card's up. */
export function busy(state: GameState): boolean {
  return (
    state.caring !== null ||
    state.befriending ||
    state.watering ||
    state.hosing ||
    state.haying ||
    state.picking ||
    state.planting ||
    state.stable !== null ||
    state.home !== null ||
    state.greenhouse !== null ||
    state.lesson !== null ||
    state.intro !== null ||
    state.naming !== null ||
    state.wedding !== null ||
    state.levelUp !== null ||
    state.paused
  );
}

/** The guide's unicorn's index among those out, or -1 if it isn't (gone to the barn, say). */
function indexOf(state: GameState, guide: Guide): number {
  return state.unicorns.findIndex((u) => u.look === guide.look);
}

/** A unicorn the guide can start on: on the screen, grown, not drinking or eating, wanting nothing. */
function pick(state: GameState, data: GameData): number {
  return state.unicorns.findIndex(
    (u) =>
      state.sees.looks.includes(u.look) &&
      !state.foals.some((f) => f.look === u.look) &&
      !u.drinking &&
      !u.eating &&
      wants(u, data).length === 0,
  );
}

/** The next need's turn, if it's come: its unicorn hungry (or tangled), and its guide begun. */
function start(state: GameState, data: GameData): GameState {
  const id = nextGuide(state, data);
  if (id === null || state.freeS < data.guides.gapS || !free(state, data)) return state;
  const index = pick(state, data);
  const unicorn = state.unicorns[index];
  if (!unicorn) return state;
  const changed =
    id === 'hay'
      ? { ...unicorn, hunger: Math.max(unicorn.hunger, data.guides.hay.hunger) }
      : { ...unicorn, tangles: Math.max(unicorn.tangles, data.guides.brush.tangles) };
  const guide: Guide = {
    id,
    look: unicorn.look,
    step: 'on',
    s: 0,
    part: 'ask',
    told: [],
    waitS: 0,
    idleS: 0,
    nudgedS: null,
    nudges: 0,
    from: state.manger,
    progress: changed.tangles,
    at: null,
  };
  return {
    ...state,
    unicorns: state.unicorns.map((u, i) => (i === index ? changed : u)),
    guide,
  };
}

/** A place's guide, if one's due now (the first not taught whose time has come). */
function startPlace(state: GameState, data: GameData): GameState {
  const id = placeIds.find((p) => !isTaught(state, p) && placeStarts(state, p, data));
  if (id === undefined) return state;
  const at = placeFrom(state, id, data);
  const guide: Guide = {
    id,
    look: '',
    step: 'on',
    s: 0,
    part: placeNow(state, id, at, 0, data).part,
    told: [],
    waitS: 0,
    idleS: 0,
    nudgedS: null,
    nudges: 0,
    from: at.from,
    progress: 0,
    at,
  };
  return { ...state, guide };
}

/** Over: the need's taught for good, and free play's clock starts for the next. */
function end(state: GameState, guide: Guide): GameState {
  const taught = isTaught(state, guide.id) ? state.taught : [...state.taught, guide.id];
  return { ...state, guide: null, taught, freeS: 0 };
}

/** Her part of a hay guide now, and whether she's waiting (not doing what it asks). */
function hayPart(
  state: GameState,
  guide: Guide,
  data: GameData,
): { part: GuidePart; waiting: boolean } {
  if (!state.haying) {
    const going = state.hero.goal?.spot === 'feed';
    return { part: 'ask', waiting: guide.s >= data.guides.hay.sayAfterS && !going };
  }
  return { part: state.sees.forked ? 'drop' : 'scoop', waiting: true };
}

/** Her part of a brushing guide now, and whether she's waiting. */
function brushPart(
  state: GameState,
  guide: Guide,
  index: number,
  data: GameData,
): { part: GuidePart; waiting: boolean } {
  if (state.caring !== index) {
    const going = state.hero.goal?.pet === index;
    return { part: 'ask', waiting: guide.s >= data.guides.brush.sayAfterS && !going };
  }
  if (state.held.kind !== 'brush') return { part: 'pick', waiting: true };
  const brushing = (state.unicorns[index]?.tangles ?? 0) < guide.progress;
  return { part: 'rub', waiting: !brushing };
}

/**
 * Whether its job's done: the manger full or its unicorn fed (it's eaten its fill: Brandon, Dec 13,
 * the manger glowed on with nothing said after it had and walked off; filling it no longer
 * matters), or the unicorn brushed smooth.
 */
function done(state: GameState, guide: Guide, index: number): boolean {
  const unicorn = state.unicorns[index];
  if (guide.id === 'hay') {
    const fed = unicorn !== undefined && unicorn.hunger <= 0 && !unicorn.eating;
    return state.manger >= 1 || fed;
  }
  return unicorn !== undefined && isSmooth(unicorn);
}

/** The lines told by now: its "ask" once Dad's due to say it, and each part as she reaches it. */
function told(guide: Guide, part: GuidePart, landed: boolean, data: GameData): GuideTold[] {
  const list = [...guide.told];
  const add = (t: GuideTold): void => {
    if (!list.includes(t)) list.push(t);
  };
  const sayAfterS = guide.id === 'hay' ? data.guides.hay.sayAfterS : data.guides.brush.sayAfterS;
  if (part === 'ask' && guide.s >= sayAfterS) add('ask');
  // Hay's scoop and drop are told for the first forkful; after it lands, "more" (once).
  if (part !== 'ask' && !(guide.id === 'hay' && list.includes('more'))) add(part);
  if (landed) add('more');
  return list;
}

/**
 * A moment of the guides, after the rest of the rules' (`state` is the game this frame): free
 * play's clock toward the next need's turn, its guide starting once she's free with a unicorn on
 * the screen, and a guide under way moving on as she does what it asks.
 */
export function stepGuides(state: GameState, dt: number, data: GameData): GameState {
  const guide = state.guide;
  if (!guide) {
    if (state.opening || !state.opened) return state;
    const place = startPlace(state, data);
    if (place.guide || nextGuide(state, data) === null) return place;
    // (Free play's clock: not while she's away inside, up close or a card's up.)
    const freeS = free(state, data) ? state.freeS + dt : state.freeS;
    return start({ ...state, freeS }, data);
  }
  if (isPlace(guide.id)) return stepPlace(state, guide, guide.id, dt, data);
  const index = indexOf(state, guide);
  // Its unicorn gone (to the barn): over, taught well enough; it won't come round again.
  if (index < 0) return end(state, guide);
  const g: Guide = { ...guide, s: guide.s + dt };
  if (g.step === 'praise') {
    return g.s >= data.guides.praiseS ? end(state, g) : { ...state, guide: g };
  }
  if (done(state, g, index)) {
    return { ...state, guide: { ...g, step: 'praise', s: 0, idleS: 0, nudgedS: null } };
  }
  const { part, waiting } =
    g.id === 'hay' ? hayPart(state, g, data) : brushPart(state, g, index, data);
  const landed = g.id === 'hay' && state.manger > g.from;
  const moved = part !== g.part;
  const base: Guide = moved ? { ...g, part, idleS: 0, nudgedS: null } : g;
  const next = waited(base, waiting && !moved, dt, data.guides.nudge);
  const progress = state.unicorns[index]?.tangles ?? g.progress;
  return { ...state, guide: { ...next, told: told(next, part, landed, data), progress } };
}

/**
 * A moment of a place's guide: on as she does what it asks, each part's line told as she gets to
 * it; done, Dad's praise (if it has one) and over; gone from the place part way, dropped (it'll
 * start again next time she's there, from wherever she'd got to).
 */
function stepPlace(
  state: GameState,
  guide: Guide,
  id: PlaceId,
  dt: number,
  data: GameData,
): GameState {
  const config = data.guides.places[id];
  const g: Guide = { ...guide, s: guide.s + dt };
  if (g.step === 'praise') {
    return g.s >= data.guides.praiseS ? end(state, g) : { ...state, guide: g };
  }
  const at = placePlot(state, g.at ?? placeFrom(state, id, data));
  const now = placeNow(state, id, at, g.progress, data);
  if (now.done) {
    if (config.praise === undefined) return end(state, g);
    return { ...state, guide: { ...g, at, step: 'praise', s: 0, idleS: 0, nudgedS: null } };
  }
  if (!placeStays(state, id, data)) return { ...state, guide: null };
  const moved = now.part !== g.part;
  const base: Guide = moved ? { ...g, part: now.part, idleS: 0, nudgedS: null } : g;
  const next = waited(base, now.waiting && !moved, dt, data.guides.nudge);
  // Each part's line, once, as she gets to it (the first a moment after she arrives).
  const lines: Partial<Record<string, unknown>> = config.lines;
  const say = g.s >= config.sayAfterS && lines[now.part] !== undefined;
  const told = say && !next.told.includes(now.part) ? [...next.told, now.part] : next.told;
  return { ...state, guide: { ...next, at, told, progress: now.progress } };
}

/** Lines for each part of a guide, and its nudge. */
export function linesOf(
  id: GuideId,
  data: GameData,
): Partial<Record<GuideTold, { say: string; nudge?: string | undefined }>> {
  if (isPlace(id)) return data.guides.places[id].lines;
  if (id === 'hay') {
    const l = data.guides.lines.hay;
    return {
      ask: { say: l.ask, nudge: l.askNudge },
      scoop: { say: l.scoop, nudge: l.scoopNudge },
      drop: { say: l.drop, nudge: l.dropNudge },
      more: { say: l.more },
    };
  }
  const l = data.guides.lines.brush;
  return {
    ask: { say: l.ask, nudge: l.askNudge },
    pick: { say: l.pick, nudge: l.pickNudge },
    rub: { say: l.rub, nudge: l.rubNudge },
  };
}

/** A guide's praise, once it's done (a place's may have none). */
function praiseOf(id: GuideId, data: GameData): string | undefined {
  if (isPlace(id)) return data.guides.places[id].praise;
  return id === 'hay' ? data.guides.lines.hay.praise : data.guides.lines.brush.praise;
}

/**
 * Dad's lines to say between two frames (ids in voice.lines): each part's as it's told, a nudge
 * for the part she's at, and the praise once it's done.
 */
export function guideLines(before: GameState, after: GameState, data: GameData): string[] {
  const now = after.guide;
  if (!now) return [];
  const was = before.guide?.id === now.id ? before.guide : null;
  const lines = linesOf(now.id, data);
  const said: string[] = [];
  for (const t of now.told.slice(was?.told.length ?? 0)) {
    const say = lines[t]?.say;
    if (say) said.push(say);
  }
  if (now.step === 'praise' && was?.step !== 'praise') {
    const praise = praiseOf(now.id, data);
    if (praise) said.push(praise);
  }
  if (was && was.step === 'on' && now.step === 'on' && now.nudges > was.nudges) {
    const nudge = lines[now.part]?.nudge;
    if (nudge) said.push(nudge);
  }
  return said;
}

/**
 * What a guide's green cue can be on: the manger, the hay pile, her unicorn, a tool in the tray (the
 * brush, the shovel, her seed); the places' (queue 40): her apple tree, its apples, the tap, the
 * tree's roots, a seed plot, the greenhouse's seed basket, its can, a ready carrot and a ripe strawberry jar, her mirror,
 * its choices, the door out (the 🚪), the sticker book's picks, a prize box's ribbon and its ✓.
 */
export type CueOn =
  | 'manger'
  | 'pile'
  | 'unicorn'
  | 'brush'
  | 'tree'
  | 'apples'
  | 'tap'
  | 'roots'
  | 'plot'
  | 'shovel'
  | 'seed'
  | 'seeds'
  | 'can'
  | 'carrot'
  | 'berry'
  | 'mirror'
  | 'wear'
  | 'door'
  | 'picks'
  | 'ribbon'
  | 'take';

/** A guide's cue: on what (and which unicorn, or seed plot), how strongly. */
export interface Cue {
  on: CueOn;
  look: string;
  /** The seed plot (`on: 'plot'`), or null. */
  plot: number | null;
  strength: number;
}

/**
 * The green cue for a guide: what glows for her to tap now, and how strongly; null when nothing
 * does (or she's on her way to it).
 */
export function guideCue(state: GameState, data: GameData): Cue | null {
  const g = state.guide;
  if (!g) return null;
  const { cue } = data.guides;
  const strength = g.nudges > 0 ? cue.nudged : cue.strength;
  const at = (on: CueOn): Cue => ({ on, look: g.look, plot: g.at?.plot ?? null, strength });
  if (isPlace(g.id)) {
    // (The house's praise names the door out: it glows while he says it.)
    if (g.step === 'praise') return g.id === 'house' ? at('door') : null;
    // (A part with a line glows once it's said; one with none, at once.)
    const said = linesOf(g.id, data)[g.part] !== undefined;
    if (said && !g.told.includes(g.part)) return null;
    const on = placeCue(state, g);
    return on && at(on);
  }
  if (g.step !== 'on') return null;
  if (g.part === 'ask') {
    if (!g.told.includes('ask')) return null;
    if (g.id === 'hay') return state.hero.goal?.spot === 'feed' ? null : at('manger');
    return state.hero.goal?.pet === indexOf(state, g) ? null : at('unicorn');
  }
  if (g.part === 'scoop') return at('pile');
  if (g.part === 'drop') return at('manger');
  if (g.part === 'pick') return at('brush');
  return null;
}

/** What a place guide's part cues, or null (nothing, or she's on her way to it). */
function placeCue(state: GameState, g: Guide): CueOn | null {
  const goal = state.hero.goal;
  switch (g.part) {
    case 'tree':
      return goal?.spot === 'tree' ? null : 'tree';
    case 'apples':
      return 'apples';
    case 'tap':
      return goal?.spot === 'tap' ? null : 'tap';
    case 'hose':
      return 'roots';
    case 'plot':
      return goal?.plot !== undefined && goal.plot === g.at?.plot ? null : 'plot';
    case 'dig':
      return state.held.kind === 'shovel' ? 'plot' : 'shovel';
    case 'seed':
      return 'seed';
    case 'cover':
      return 'plot';
    case 'water':
      if (state.hosing) return 'plot';
      return goal?.spot === 'tap' ? null : 'tap';
    case 'seeds':
      return 'seeds';
    case 'can':
      return 'can';
    case 'pull':
      return 'carrot';
    case 'berry':
      return 'berry';
    case 'mirror':
      return 'mirror';
    case 'wear':
      return 'wear';
    case 'pick':
      return 'picks';
    case 'ribbon':
      return 'ribbon';
    case 'take':
      return 'take';
    default:
      return null;
  }
}

/** What the view sees this frame (which unicorns are on the screen, her fork), for the guides. */
export function seeing(state: GameState, sees: Sees): GameState {
  const was = state.sees;
  const same =
    was.forked === sees.forked &&
    was.quiet === sees.quiet &&
    was.looks.length === sees.looks.length &&
    was.looks.every((look, i) => look === sees.looks[i]) &&
    was.spots.length === sees.spots.length &&
    was.spots.every((spot, i) => spot === sees.spots[i]);
  if (same) return state;
  return {
    ...state,
    sees: {
      looks: [...sees.looks],
      forked: sees.forked,
      spots: [...sees.spots],
      quiet: sees.quiet,
    },
  };
}

/** ?quick: the guides' waits paced at `timing.quickLessons` of their length (a test hook). */
export function quickGuides(data: GameData): GameData {
  const share = data.timing.quickLessons;
  const g = data.guides;
  return {
    ...data,
    guides: {
      ...g,
      gapS: g.gapS * share,
      hay: { ...g.hay, sayAfterS: g.hay.sayAfterS * share },
      brush: { ...g.brush, sayAfterS: g.brush.sayAfterS * share },
      praiseS: g.praiseS * share,
      nudge: { afterS: g.nudge.afterS * share, againS: g.nudge.againS * share },
    },
  };
}
