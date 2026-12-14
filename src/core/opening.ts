import { gateSwing, type GameData } from '../data';
import { nearHer } from './attention';
import { openNaming, unnamed } from './naming';
import {
  isFull,
  isThirsty,
  leaveCare,
  stopUnicorn,
  type GameState,
  type UnicornState,
} from './state';
import { goToGround, headingTo, type Point } from './walk';

/**
 * The opening, first game only (queue 31; Brandon, Dec 12): she walks in by the gate on the
 * ranch's left edge, her first unicorn greets her, and one step at a time she pets it, names it and
 * does one care job, Dad saying what to do and praising her. Each step that waits for her nudges
 * her if she waits (`opening.nudge`), never for ever. The gate shuts behind her for good: it's why
 * she can't walk back out that way. Plain rules: the view draws the gate and the green cue, and
 * main.ts says Dad's lines (`openingLines`) and plays the gate's sounds (`gateSounds`).
 *
 * The steps, in order:
 * - arrive: she walks up the lane to the gate, as the camera's flight down lands, and stops at it.
 * - gate: it swings open.
 * - walk: she walks in through it on her own (no taps), and once she's clear of its swing it
 *   swings shut behind her.
 * - look: her unicorn, grazing in the yard, looks up.
 * - trot: it trots over to her (she's looking the other way, up the yard).
 * - greet: once it's with her and the gate's shut, it says hello; she turns to it, surprised (her
 *   hands to her cheeks, a "!" over her head: `openingSurprise`), a moment.
 * - pet: it glows (the green cue) and Dad tells her to tap it; up close, to rub it, and after its
 *   first heart to keep on till it sparkles (no ✓: she stays till then). Done once it's full of
 *   love.
 * - loved: a moment of Dad's praise (full-of-love's line), then she's back on the ranch.
 * - name: the naming card (skipped if it has a name already: `?opening` on a named save).
 * - care: it's thirsty (its thought bubble, its ask) and goes to the trough, she walking along with
 *   it; Dad says to fill the trough, which glows. As she takes the hose he tells her of the valve
 *   wheel, and once it's drunk its fill, to fill the trough to the top. Done once it's full.
 * - praise: Dad's praise, a moment, and the opening is over: free play.
 */
export const openingSteps = [
  'arrive',
  'gate',
  'walk',
  'look',
  'trot',
  'greet',
  'pet',
  'loved',
  'name',
  'care',
  'praise',
] as const;
export type OpeningStep = (typeof openingSteps)[number];

/** Where she is in the opening. Never saved: closed part way, it plays again from the start. */
export interface Opening {
  step: OpeningStep;
  /** How long (s) since this step began. */
  s: number;
  /** How far along her way in (m) she's walked. */
  walkedM: number;
  /** How long (s) since the gate began to shut behind her, or null before it has. */
  shutS: number | null;
  /** How long (s) she's waited, this step, without doing what it asks (for the log). */
  waitS: number;
  /**
   * How long (s) she's waited since she last did what it asks (or this part of it began), and how
   * long she'd waited at Dad's last nudge since then (null before one): for its nudges.
   */
  idleS: number;
  nudgedS: number | null;
  /** How many times Dad's nudged her this step. */
  nudges: number;
  /**
   * How far through the step she is: the pet's "tap" (to go up close), "rub" (up close) and
   * "hearted" (its first heart given), the care job's "hose" (she's taken it) and "drunk" (her
   * unicorn's had its fill); null at its start. (Dad's lines go by these, set by the rules each
   * frame: a stroke or a tap lands between frames, so it's never seen as a change within one.)
   */
  part: OpeningPart | null;
  /** Her first unicorn's hearts and stroking as last seen (a change is her petting it). */
  petted: number;
}

/** The parts of a step, as far as she's got (`Opening.part`). */
export type OpeningPart = 'tap' | 'rub' | 'hearted' | 'hose' | 'drunk';

/** What a gate does now: a sound as it starts to open or shut, or meets its post. */
export type GateSound = 'open' | 'shut' | 'bump';

/** The steps where she watches, and taps do nothing (she's walking in and being greeted). */
const watching: readonly OpeningStep[] = ['arrive', 'gate', 'walk', 'look', 'trot', 'greet'];
/** The steps where her unicorn's held by the opening: it waits with her, its needs waiting too. */
const holding: readonly OpeningStep[] = [
  'arrive',
  'gate',
  'walk',
  'look',
  'trot',
  'greet',
  'pet',
  'loved',
  'name',
];

/** Whether the opening's playing a step she only watches: taps do nothing (as an introduction). */
export function openingBusy(state: GameState): boolean {
  return state.opening !== null && watching.includes(state.opening.step);
}

/**
 * Whether the opening holds the unicorn at `index` now: it's her first, and the care job hasn't
 * started.
 */
export function openingHolds(state: GameState, index: number, data: GameData): boolean {
  const opening = state.opening;
  if (!opening || !holding.includes(opening.step)) return false;
  return index === firstIndex(state, data);
}

/** Whether she's still outside, or walking in (her save waits: she isn't on the ranch yet). */
export function comingIn(state: GameState): boolean {
  const step = state.opening?.step;
  return step === 'arrive' || step === 'gate' || step === 'walk';
}

/** Her first unicorn's index among those out (the first out, if it's resting in the barn). */
export function firstIndex(state: GameState, data: GameData): number {
  return Math.max(
    0,
    state.unicorns.findIndex((u) => u.look === data.unicorn.start),
  );
}

/** How long her way in is (m), along its points. */
function wayLength(points: readonly Point[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b) length += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return length;
}

/** How far along her way in (m) she waits at the gate till it's open (`walk.wait`). */
function waitAlong(data: GameData): number {
  const { points, wait } = data.opening.walk;
  return wayLength(points.slice(0, wait + 1));
}

/** Where she is `m` along her way in, and which way she's facing. */
function alongWay(points: readonly Point[], m: number): { at: Point; heading: number } {
  let left = Math.max(0, m);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= length || i === points.length - 1) {
      const t = length > 0 ? Math.min(1, left / length) : 1;
      return { at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], heading: headingTo(a, b) };
    }
    left -= length;
  }
  const only = points[0] ?? [0, 0];
  return { at: [only[0], only[1]], heading: 0 };
}

/** How far along her way in (m) the gate is: the nearest point on it to the gate. */
function gateAlong(data: GameData): number {
  const points = data.opening.walk.points;
  const gate = data.ranch.gate.at;
  let best = { off: Infinity, along: 0 };
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(dx, dz);
    const t =
      length > 0
        ? Math.max(0, Math.min(1, ((gate[0] - a[0]) * dx + (gate[1] - a[1]) * dz) / length ** 2))
        : 0;
    const off = Math.hypot(a[0] + dx * t - gate[0], a[1] + dz * t - gate[1]);
    if (off < best.off) best = { off, along: walked + length * t };
    walked += length;
  }
  return best.along;
}

/**
 * The opening starts (a new game, or `?opening` on any save): she's outside the gate on the lane,
 * facing in, and her first unicorn's grazing in the yard, not thirsty yet (it will be, for the
 * care job), with nothing up close or open. A unicorn full of love would make her pet done before
 * she'd begun: it's ready for her.
 */
export function startOpening(state: GameState, data: GameData): GameState {
  const { opening } = data;
  const [from, next] = opening.walk.points;
  if (!from || !next) return state;
  const index = firstIndex(state, data);
  const unicorns = state.unicorns.map((u, i) =>
    i === index
      ? {
          ...stopUnicorn(u, data),
          at: [opening.unicorn.at[0], opening.unicorn.at[1]] as Point,
          heading: opening.unicorn.yaw,
          thirst: 0,
          fullUntilS: 0,
          given: 0,
          strokeS: 0,
        }
      : u,
  );
  // (The trough empty, as in a new game: the care job is to fill it, ?opening or not.)
  return {
    ...state,
    trough: 0,
    caring: null,
    naming: null,
    watering: false,
    valve: 0,
    hero: {
      ...state.hero,
      at: [from[0], from[1]],
      heading: headingTo(from, next),
      goal: null,
      stuckS: 0,
      slide: 0,
      held: null,
    },
    unicorns,
    opening: { step: 'arrive', s: 0, walkedM: 0, shutS: null, ...fresh },
  };
}

/** A step's own clock, waits, nudges and part, at its start. */
const fresh = {
  waitS: 0,
  idleS: 0,
  nudgedS: null,
  nudges: 0,
  part: null,
  petted: 0,
} as const satisfies Partial<Opening>;

/** On to the next step of the opening (its clock, nudges and part start over). */
function goOn(state: GameState, opening: Opening, step: OpeningStep): GameState {
  return { ...state, opening: { ...opening, step, s: 0, ...fresh } };
}

/** Her first unicorn changed by `change`. */
function withFirst(
  state: GameState,
  data: GameData,
  change: (u: UnicornState) => UnicornState,
): GameState {
  const index = firstIndex(state, data);
  return { ...state, unicorns: state.unicorns.map((u, i) => (i === index ? change(u) : u)) };
}

/** A lesson's wait on her (the opening's steps, a guide's): its clocks and nudges. */
export interface Waiting {
  waitS: number;
  idleS: number;
  nudgedS: number | null;
  nudges: number;
}

/**
 * Waiting on her: its clock runs while `waiting` (she isn't doing what the step asks) and starts
 * over once she does; a nudge is due once it passes `nudge.afterS`, then every `nudge.againS`.
 */
export function waited<T extends Waiting>(
  o: T,
  waiting: boolean,
  dt: number,
  nudge: { afterS: number; againS: number },
): T {
  if (!waiting) return { ...o, idleS: 0, nudgedS: null };
  const idleS = o.idleS + dt;
  const due = o.nudgedS === null ? nudge.afterS : o.nudgedS + nudge.againS;
  const nudged = idleS >= due;
  return {
    ...o,
    waitS: o.waitS + dt,
    idleS,
    nudgedS: nudged ? idleS : o.nudgedS,
    nudges: o.nudges + (nudged ? 1 : 0),
  };
}

/** Whether she's clear of the gate's swing at `at` (it can shut without touching her). */
function clearOfGate(at: Point, data: GameData): boolean {
  const { hinge, radius } = gateSwing(data.ranch.gate);
  const clear = radius + data.walk.hero.radius + data.opening.gate.clearM;
  return Math.hypot(at[0] - hinge[0], at[1] - hinge[1]) >= clear;
}

/**
 * A moment of the opening, after the rest of the rules' (`state` is the game this frame). One
 * step at a time; the gate shuts behind her as she walks on.
 */
export function stepOpening(state: GameState, dt: number, data: GameData): GameState {
  const was = state.opening;
  if (!was) return state;
  const { opening } = data;
  const o: Opening = {
    ...was,
    s: was.s + dt,
    shutS: was.shutS === null ? null : was.shutS + dt,
  };
  const index = firstIndex(state, data);
  const first = state.unicorns[index];
  const here = { ...state, opening: o };
  switch (o.step) {
    case 'arrive': {
      // Up the lane to the gate, setting off as the camera comes down; she waits at it.
      if (o.s < opening.walk.afterS) return here;
      const waitM = waitAlong(data);
      const walkedM = Math.min(waitM, o.walkedM + data.walk.hero.speed * dt);
      const pose = alongWay(opening.walk.points, walkedM);
      const hero = { ...state.hero, at: pose.at, heading: pose.heading, goal: null };
      const walking = { ...here, hero, opening: { ...o, walkedM } };
      return walkedM >= waitM ? goOn(walking, { ...o, walkedM }, 'gate') : walking;
    }
    case 'gate':
      return o.s >= opening.gate.waitS + opening.gate.openS ? goOn(here, o, 'walk') : here;
    case 'walk': {
      // She walks in at her own pace, through the gate; once she's past it and clear of its swing,
      // it shuts behind her (her stop is clear of it: validate.ts).
      const points = opening.walk.points;
      const total = wayLength(points);
      const walkedM = Math.min(total, o.walkedM + data.walk.hero.speed * dt);
      const pose = alongWay(points, walkedM);
      const through = walkedM >= gateAlong(data) && clearOfGate(pose.at, data);
      const shutS = o.shutS ?? (through ? 0 : null);
      const hero = { ...state.hero, at: pose.at, heading: pose.heading, goal: null };
      const walking = { ...here, hero, opening: { ...o, walkedM, shutS } };
      return walkedM >= total ? goOn(walking, { ...o, walkedM, shutS }, 'look') : walking;
    }
    case 'look': {
      if (o.s < opening.greet.lookS || !first) return here;
      // It trots over to stand near her, facing her (or, with nowhere near her free, stays).
      const near = nearHer(first.at, state.hero.at, data);
      if (!near) return goOn(here, o, 'greet');
      const trotting = withFirst(here, data, (u) => ({
        ...u,
        goal: { at: near.at, spot: null, face: near.face, pet: null },
        pace: data.care.come.pace,
      }));
      return goOn(trotting, o, 'trot');
    }
    case 'trot': {
      // With her (and the gate shut behind her): they face each other as it says hello.
      const shut = o.shutS !== null && o.shutS >= opening.gate.closeS;
      if (first?.goal || !shut) return here;
      const met = first
        ? {
            ...here,
            hero: { ...here.hero, heading: headingTo(here.hero.at, first.at) },
          }
        : here;
      return goOn(
        withFirst(met, data, (u) => ({ ...u, heading: headingTo(u.at, state.hero.at) })),
        o,
        'greet',
      );
    }
    case 'greet':
      return o.s >= opening.greet.holdS ? goOn(here, o, 'pet') : here;
    case 'pet': {
      if (isFull(state, index)) return goOn(here, o, 'loved');
      // To tap it (to go up close), then up close to rub it (its first heart, then on to full):
      // waiting while she isn't rubbing.
      const up = state.caring === index;
      const part: OpeningPart = !up ? 'tap' : (first?.given ?? 0) > 0 ? 'hearted' : 'rub';
      const petted = first ? first.hearts + first.strokeS : 0;
      const begun = part !== o.part;
      const now = begun ? { ...o, part, idleS: 0, nudgedS: null } : o;
      const rubbing = !begun && up && petted !== o.petted;
      return { ...here, opening: { ...waited(now, !rubbing, dt, opening.nudge), petted } };
    }
    case 'loved': {
      if (o.s < opening.pet.lovedS) return here;
      // Back on the ranch, for the naming card (none if it's named already).
      const back = leaveCare(here, data);
      if (unnamed(back, data) === null) return startCare(back, o, data);
      return goOn(openNaming(back, data), o, 'name');
    }
    case 'name': {
      if (unnamed(state, data) === null) return startCare(here, o, data);
      // (The card's up till she keeps a name.)
      return state.naming ? here : openNaming(here, data);
    }
    case 'care': {
      if (state.trough >= 1) return goOn(here, o, 'praise');
      // She's taken the hose; then her unicorn's had its fill (the trough not full yet).
      let part = o.part;
      if (part === null && state.watering) part = 'hose';
      const drunk = first !== undefined && !first.drinking && !isThirsty(first, data);
      if (part === 'hose' && drunk) part = 'drunk';
      // Waiting while she isn't at the trough or on her way there (once Dad's said what to do).
      const going = state.watering || state.hero.goal?.spot === 'trough';
      const asked = o.s >= opening.care.sayAfterS;
      return { ...here, opening: waited({ ...o, part }, asked && !going, dt, opening.nudge) };
    }
    case 'praise':
      return o.s >= opening.care.praiseS ? { ...here, opening: null, opened: true } : here;
  }
}

/**
 * The care job starts: her first unicorn's thirsty (its bubble shows, and it asks), and off it
 * goes to the trough; she walks along with it, to where the trough's on the screen.
 */
function startCare(state: GameState, o: Opening, data: GameData): GameState {
  const { thirst, walkTo } = data.opening.care;
  const thirsty = withFirst(state, data, (u) => ({ ...u, thirst: Math.max(u.thirst, thirst) }));
  const goal = goToGround(walkTo, data.walk.hero.radius, data, state.hero.at);
  const hero = goal ? { ...thirsty.hero, goal, stuckS: 0, slide: 0 } : thirsty.hero;
  return goOn({ ...thirsty, hero }, o, 'care');
}

/** Smoothstep, clamped to 0 to 1: eases in and out. */
function smooth(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/** Her surprise as her unicorn says hello (`openingSurprise`). */
export interface Surprise {
  /** How far her arms are into the surprise's pose (0 as they hang, 1 hands to her cheeks). */
  pose: number;
  /** The "!" over her head: its size (a share of `pop.size`), how far it's risen (m), how solid. */
  pop: { scale: number; rise: number; opacity: number };
}

/**
 * Her surprise while her unicorn says hello (the greet step's first moments), or null: her hands
 * fly to her cheeks and back down, and the "!" pops up (growing past its size by `overshoot` and
 * settling), rises a little, and fades. Looks only: the view draws it.
 */
export function openingSurprise(state: GameState, data: GameData): Surprise | null {
  const o = state.opening;
  if (o?.step !== 'greet') return null;
  const { inS, holdS, outS, pop } = data.opening.surprise;
  const s = o.s;
  const popEnd = pop.inS + pop.holdS + pop.outS;
  if (s >= Math.max(inS + holdS + outS, popEnd)) return null;
  const pose = smooth(Math.min(s / inS, 1 - (s - inS - holdS) / outS));
  const grow = Math.min(1, s / pop.inS);
  // Up past its size and back: a pop.
  const scale = grow < 1 ? smooth(grow) * (1 + pop.overshoot * Math.sin(grow * Math.PI)) : 1;
  const opacity = s >= popEnd ? 0 : 1 - smooth((s - pop.inS - pop.holdS) / pop.outS);
  return { pose, pop: { scale, rise: pop.rise * smooth(s / (pop.inS + pop.holdS)), opacity } };
}

/** How far open the gate is (0 shut, 1 all the way): shut but in the opening. */
export function gateOpen(state: GameState, data: GameData): number {
  const opening = state.opening;
  if (!opening) return 0;
  const { gate } = data.opening;
  if (opening.shutS !== null) return Math.max(0, 1 - opening.shutS / gate.closeS);
  if (opening.step === 'gate')
    return Math.min(1, Math.max(0, (opening.s - gate.waitS) / gate.openS));
  return opening.step === 'walk' ? 1 : 0;
}

/** The gate's sounds between two frames: as it starts to open or to shut, and as it meets its post. */
export function gateSounds(before: GameState, after: GameState, data: GameData): GateSound[] {
  const was = gateOpen(before, data);
  const now = gateOpen(after, data);
  if (was === 0 && now > 0) return ['open'];
  if ((before.opening?.shutS ?? null) === null && after.opening?.shutS != null) return ['shut'];
  if (was > 0 && now === 0 && after.opening?.shutS != null) return ['bump'];
  return [];
}

/**
 * Dad's lines to say between two frames (ids in voice.lines): as each step that has one comes,
 * as he nudges her (the nudge for the part she's at), the pet's as she goes up close and after its
 * first heart, and the care job's once its thirst has been asked for (`care.sayAfterS`), as she
 * takes the hose and once it's drunk its fill.
 */
export function openingLines(before: GameState, after: GameState, data: GameData): string[] {
  const now = after.opening;
  if (!now) return [];
  const was = before.opening;
  const { lines, care } = data.opening;
  // (Begun this frame: its clock and nudges started over.)
  const same = was !== null && was.step === now.step ? was : null;
  const began = same === null;
  const said: string[] = [];
  if (began && now.step === 'greet') said.push(lines.hello);
  if (began && now.step === 'pet') said.push(lines.tap);
  const reached = (part: OpeningPart): boolean => now.part === part && same?.part !== part;
  const crossed = (atS: number): boolean => (same === null || same.s < atS) && now.s >= atS;
  if (now.step === 'greet' && crossed(data.opening.greet.ranchAfterS)) said.push(lines.ranch);
  if (now.step === 'pet' && reached('rub')) said.push(lines.pet);
  if (now.step === 'pet' && reached('hearted')) said.push(lines.keep);
  if (now.step === 'praise' && crossed(care.praiseAfterS)) said.push(lines.praise);
  if (now.step === 'care' && crossed(care.sayAfterS)) said.push(lines.care);
  if (now.step === 'care' && reached('hose')) said.push(lines.wheel);
  if (now.step === 'care' && reached('drunk')) said.push(lines.fill);
  if (same !== null && now.nudges > same.nudges) {
    if (now.step === 'pet') said.push(now.part === 'tap' ? lines.tapNudge : lines.petNudge);
    if (now.step === 'care') said.push(lines.careNudge);
  }
  return said;
}

/**
 * The green cue: what glows for her to tap now (her first unicorn while she's to pet it, the
 * trough once Dad's said to fill it, while she isn't there or on her way), and how strongly
 * (stronger once she's been nudged); null when nothing does.
 */
export function openingCue(
  state: GameState,
  data: GameData,
): { on: 'unicorn' | 'trough'; strength: number } | null {
  const o = state.opening;
  if (!o) return null;
  const { cue, care } = data.opening;
  const strength = o.nudges > 0 ? cue.nudged : cue.strength;
  if (o.step === 'pet' && state.caring === null) return { on: 'unicorn', strength };
  const going = state.watering || state.hero.goal?.spot === 'trough';
  if (o.step === 'care' && o.s >= care.sayAfterS && !going) return { on: 'trough', strength };
  return null;
}

/**
 * ?quick: the opening's waits paced at `timing.quickLessons` of their length (a test hook), her
 * walk at her own pace.
 */
export function quickOpening(data: GameData): GameData {
  const share = data.timing.quickLessons;
  const o = data.opening;
  return {
    ...data,
    opening: {
      ...o,
      gate: {
        ...o.gate,
        waitS: o.gate.waitS * share,
        openS: o.gate.openS * share,
        closeS: o.gate.closeS * share,
      },
      walk: { ...o.walk, afterS: o.walk.afterS * share },
      greet: {
        lookS: o.greet.lookS * share,
        ranchAfterS: o.greet.ranchAfterS * share,
        holdS: o.greet.holdS * share,
      },
      pet: { lovedS: o.pet.lovedS * share },
      care: {
        ...o.care,
        sayAfterS: o.care.sayAfterS * share,
        praiseAfterS: o.care.praiseAfterS * share,
        praiseS: o.care.praiseS * share,
      },
      nudge: { afterS: o.nudge.afterS * share, againS: o.nudge.againS * share },
    },
  };
}
