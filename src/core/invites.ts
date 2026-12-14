import { inviteIds, type GameData, type InviteId, type VisitId } from '../data';
import { hasCropSeeds } from './greenhouse';
import { busy, lessonRunning } from './guides';
import { crossing, type GameState } from './state';

/**
 * The buildings' invites (queue 40; Brandon, Dec 13: "I like it calling her over if she hasn't
 * visited yet", and "If she ignores it it needs to remind her in like a minute again"). Till
 * she's been inside each (`taught` keeps a visit: `schoolVisit`…), the school, her house and the
 * greenhouse take turns (`guides.invites.order`) calling her over: when she's free (no lesson
 * playing, not busy, nothing said just now) with the building on the screen, it glows round its
 * foot for `showS` and Dad says its line; ignored, it comes again `againS` after it was shown, with
 * the nudge. Not a lesson: her unicorns' needs carry on through it. Once she's inside, the place's
 * own guide takes over (core/placeGuides.ts). The greenhouse waits till she's won a crop's seeds
 * (queue 41): before that it's only a room, and going in doesn't count as her visit.
 */
export interface Invites {
  /** The building glowing for her now, and how long (s) it has; or null. */
  on: { id: InviteId; s: number } | null;
  /** How long (s) since the last invite was shown (or a lesson ended), counting toward the next. */
  waitS: number;
  /** The buildings that have invited her (each's first time is its full line, then the nudge). */
  invited: InviteId[];
}

/** No invite showing, none shown yet. Never saved: a game always starts this way. */
export const noInvites: Invites = { on: null, waitS: 0, invited: [] };

/** What `taught` keeps for a building she's been in. */
export function visitOf(id: InviteId): VisitId {
  return `${id}Visit`;
}

/** Whether she's in (or going into) a building: the school's a lesson, her house, the greenhouse. */
function inside(state: GameState, id: InviteId): boolean {
  if (id === 'school') return state.lesson !== null;
  if (id === 'house') return state.home !== null;
  return state.greenhouse !== null;
}

/** Whether a building has something for her yet: the greenhouse once she has seeds to plant. */
function welcoming(state: GameState, id: InviteId): boolean {
  return id !== 'greenhouse' || hasCropSeeds(state);
}

/** The building whose turn it is to invite her (the first she hasn't been in, open), or null. */
export function nextInvite(state: GameState, data: GameData): InviteId | null {
  const { order } = data.guides.invites;
  return order.find((id) => !state.taught.includes(visitOf(id)) && welcoming(state, id)) ?? null;
}

/**
 * A moment of the invites, after the rest of the rules': a building she's in is visited for good;
 * one glowing goes off once she's on her way to it, or after `showS`; and the next comes once its
 * wait's up and she's free with the building on the screen. A lesson puts it off (and the wait
 * starts again as it ends).
 */
export function stepInvites(state: GameState, dt: number, data: GameData): GameState {
  const visits = inviteIds.filter(
    (id) => inside(state, id) && welcoming(state, id) && !state.taught.includes(visitOf(id)),
  );
  const taught = visits.length > 0 ? [...state.taught, ...visits.map(visitOf)] : state.taught;
  const was = state.invites;
  const done = (invites: Invites): GameState =>
    invites === was && taught === state.taught ? state : { ...state, taught, invites };
  if (!state.opened || lessonRunning(state)) {
    return done(was.on || was.waitS > 0 ? { ...was, on: null, waitS: 0 } : was);
  }
  const config = data.guides.invites;
  const turn = nextInvite({ ...state, taught }, data);
  const on = was.on;
  if (on) {
    const s = on.s + dt;
    // On her way (or in), over; glowed its while, or another's turn now: off, the wait from when
    // it was shown.
    const going = state.hero.goal?.spot === on.id || inside(state, on.id);
    if (going) return done({ ...was, on: null, waitS: 0 });
    if (s >= config.showS || turn !== on.id) return done({ ...was, on: null, waitS: s });
    return done({ ...was, on: { id: on.id, s } });
  }
  const waitS = was.waitS + dt;
  const due =
    turn !== null && waitS >= (was.invited.includes(turn) ? config.againS : config.afterS);
  const free = !busy(state) && !crossing(state) && state.sees.quiet;
  if (turn !== null && due && free && state.sees.spots.includes(turn)) {
    const invited = was.invited.includes(turn) ? was.invited : [...was.invited, turn];
    return done({ on: { id: turn, s: 0 }, waitS: 0, invited });
  }
  return done({ ...was, waitS });
}

/** Dad's line between two frames, as an invite comes: its full line the first time, then its nudge. */
export function inviteLines(before: GameState, after: GameState, data: GameData): string[] {
  const on = after.invites.on;
  if (!on || before.invites.on) return [];
  const line = data.guides.invites.lines[on.id];
  const again = before.invites.invited.includes(on.id);
  return [again ? (line.nudge ?? line.say) : line.say];
}

/** The building glowing for her now, or null. */
export function inviteCue(state: GameState): InviteId | null {
  return state.invites.on?.id ?? null;
}
