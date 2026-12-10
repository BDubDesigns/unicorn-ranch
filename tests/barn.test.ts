import { describe, expect, it } from 'vitest';
import {
  besideBarn,
  chooseRest,
  closeRestCard,
  grownOut,
  intoBarn,
  restChoices,
  roomInHerd,
  sendOutside,
  stallOf,
  stallsBuilt,
  swapLengths,
  swapPlaces,
} from '../src/core/barn';
import { doorwayPoint } from '../src/core/door';
import { guestLook, guestUnicorn, withGuests } from '../src/core/guests';
import { withHearts } from '../src/core/levels';
import { fromSave, toSave } from '../src/core/save';
import {
  atMirror,
  forwardToMirror,
  insideStable,
  stepForward,
  stepOut,
  touchMirror,
  wearAtMirror,
} from '../src/core/stable';
import {
  doorOpenNow,
  doorSoundsOf,
  newGame,
  startCare,
  step,
  touchUnicorn,
  type GameState,
} from '../src/core/state';
import { canCome, comeToFence, join } from '../src/core/wild';
import { loadGameData } from '../src/data';

const data = withGuests(loadGameData(), 7);
const frame = 1 / 30;
const first = data.unicorn.start;
const midnight = 'midnight';

/** Steps the game on `seconds` of play (frame by frame). */
function play(s: GameState, seconds: number): GameState {
  let now = s;
  for (let i = 0; i < seconds / frame; i++) now = step(now, frame, data);
  return now;
}

/** Her first and Midnight out (Midnight befriended), as after M2. */
function twoOut(): GameState {
  return join(comeToFence(newGame(data), 'midnight', data), data);
}

/** A stand-in joins her on the ranch, by the barn, as a new friend does. */
function arrives(s: GameState, guest: number): GameState {
  const friend = guestUnicorn(guest, besideBarn(data), 0, data);
  return { ...s, unicorns: [...s.unicorns, friend] };
}

/** Her two out, and these stand-ins resting in the barn (in stall order). */
function withResting(...guests: number[]): GameState {
  const s = twoOut();
  return { ...s, barn: guests.map((g) => guestUnicorn(g, [0, 0], 0, data)) };
}

const looks = (list: { look: string }[]): string[] => list.map((u) => u.look);

describe('who is out on the ranch', () => {
  it('asks who goes to rest when a third friend arrives, with the other two on the card', () => {
    const s = play(arrives(twoOut(), 0), frame);
    expect(s.resting).toEqual({ coming: guestLook(0) });
    expect(looks(restChoices(s))).toEqual([first, midnight]);
    // Nobody leaves without her choosing: the card can't be waved off, and time going by changes
    // nothing.
    expect(closeRestCard(s)).toBe(s);
    const later = play(s, 5);
    expect(later.unicorns).toHaveLength(3);
    expect(later.resting).toEqual({ coming: guestLook(0) });
    // One not on the card (the new friend herself, or nobody she has) does nothing.
    expect(chooseRest(s, guestLook(0), data)).toBe(s);
    expect(chooseRest(s, 'nobody', data)).toBe(s);
  });

  it('walks the one she chose to the barn, in to its own stall, its needs paused there', () => {
    const asked = play(arrives(twoOut(), 0), frame);
    let s = chooseRest(asked, midnight, data);
    expect(s.resting).toBeNull();
    expect(s.toBarn).toBe(midnight);
    // She chose it: a tap on it as it goes doesn't stop it.
    const index = s.unicorns.findIndex((u) => u.look === midnight);
    expect(touchUnicorn(s, index, data)).toBe(s);
    for (let i = 0; i < 60 / frame && s.toBarn; i++) s = step(s, frame, data);
    expect(s.toBarn).toBeNull();
    expect(looks(s.unicorns)).toEqual([first, guestLook(0)]);
    expect(looks(s.barn)).toEqual([midnight]);
    expect(stallOf(s, midnight)).toBe(0);
    // It got there: through the barn's doors, into the doorway, when it went in.
    const door = doorwayPoint('stable', data.stable.door, data);
    const resting = s.barn[0];
    expect(
      Math.hypot((resting?.at[0] ?? 0) - door[0], (resting?.at[1] ?? 0) - door[1]),
    ).toBeLessThan(data.walk.arrive * 5);
    // Its needs wait while it rests; the two out go on missing her.
    const later = play(s, 30);
    expect(later.barn[0]?.thirst).toBe(resting?.thirst);
    expect(later.barn[0]?.loneliness).toBe(resting?.loneliness);
    expect(later.unicorns[0]?.loneliness).toBeGreaterThan(s.unicorns[0]?.loneliness ?? 1);
    expect(later.resting).toBeNull();
  });

  it('swings the barn doors open for it, it steps in, and they swing shut behind it', () => {
    let s = chooseRest(play(arrives(twoOut(), 0), frame), midnight, data);
    const opens: number[] = [];
    const sounds: string[] = [];
    let inAt = -1;
    for (let i = 0; i < 60 / frame && (s.toBarn !== null || s.barnDoorS !== null); i++) {
      const before = s;
      s = step(s, frame, data);
      opens.push(doorOpenNow(s, 'stable', data));
      sounds.push(...doorSoundsOf(before, s, 'stable', data));
      if (inAt < 0 && s.toBarn === null) inAt = opens.length - 1;
    }
    expect(looks(s.barn)).toEqual([midnight]);
    expect(s.barnDoorS).toBeNull();
    // Shut, opening, wide open as it goes in, then shutting, and shut again.
    expect(opens[inAt - 1]).toBe(1);
    expect(Math.max(...opens.slice(0, inAt))).toBe(1);
    expect(opens.some((o) => o > 0 && o < 1)).toBe(true);
    expect(opens[opens.length - 1]).toBe(0);
    expect(opens.filter((o, i) => i > inAt && o > 0 && o < 1).length).toBeGreaterThan(0);
    // The doors' own sounds: a creak opening, a softer one shutting, a bump as they meet.
    expect(sounds).toEqual(['open', 'shut', 'bump']);
  });

  it("leaves the doors open if she's going in herself at the same time", () => {
    let s = chooseRest(play(arrives(twoOut(), 0), frame), midnight, data);
    for (let i = 0; i < 60 / frame && s.barnDoorS === null; i++) s = step(s, frame, data);
    // She's inside (the doors wide open for her): they stay open as it goes in, and after.
    s = insideStable(s);
    for (let i = 0; i < 10 / frame && s.barnDoorS !== null; i++) {
      s = step(s, frame, data);
      expect(doorOpenNow(s, 'stable', data)).toBe(1);
    }
    expect(looks(s.barn)).toEqual([midnight]);
  });

  it('never has more than two grown out once she has chosen, however many arrive', () => {
    let s = twoOut();
    for (let guest = 0; guest < 5; guest++) {
      s = play(arrives(s, guest), frame);
      const pick = restChoices(s)[guest % 2];
      if (!pick) throw new Error('No card');
      s = chooseRest(s, pick.look, data);
      for (let i = 0; i < 60 / frame && s.toBarn; i++) s = step(s, frame, data);
      expect(grownOut(s)).toHaveLength(data.rest.out);
      expect(s.unicorns).toHaveLength(data.rest.out);
      expect(s.barn).toHaveLength(guest + 1);
    }
    expect(stallsBuilt(s, data)).toBe(5);
  });

  it('waits to ask till she is free: not over an introduction, a level-up or inside', () => {
    const busy = arrives(twoOut(), 0);
    expect(play({ ...busy, intro: { look: midnight, s: 0 } }, frame).resting).toBeNull();
    expect(play(insideStable(busy), frame).resting).toBeNull();
    // Midnight just went up to level 2 (hearts to match): it celebrates first.
    const hearts = data.levels.ladder[0]?.hearts ?? 0;
    const up = {
      ...busy,
      unicorns: busy.unicorns.map((u, i) => (i === 1 ? withHearts(u, hearts, data) : u)),
    };
    const was = { horn: up.unicorns[1]?.horn ?? '', sparkles: false, shimmer: false };
    const levelling = { ...up, levelUp: { index: 1, level: 2, s: 0, was } };
    expect(play(levelling, frame).resting).toBeNull();
    expect(play(busy, frame).resting).not.toBeNull();
  });

  it('builds a stall for each resting, never fewer than the least, never more than the most', () => {
    const { least, most } = data.stable.stalls;
    expect(stallsBuilt(twoOut(), data)).toBe(least);
    expect(stallsBuilt(withResting(0), data)).toBe(Math.max(least, 1));
    expect(stallsBuilt(withResting(0, 1, 2, 3, 4, 5, 6), data)).toBe(most);
  });

  it('lets a wild one come while two are out, till the herd and the barn are full', () => {
    expect(canCome(newGame(data), 'midnight', data)).toBe(true);
    const two = {
      ...newGame(data),
      unicorns: [...twoOut().unicorns.filter((u) => u.look === first)],
    };
    expect(canCome(arrives(two, 0), 'midnight', data)).toBe(true);
    const full = withResting(0, 1, 2, 3, 4, 5);
    expect(full.barn).toHaveLength(data.stable.stalls.most);
    expect(roomInHerd(full, data)).toBe(false);
    expect(
      canCome(
        { ...full, unicorns: full.unicorns.filter((u) => u.look === first) },
        'midnight',
        data,
      ),
    ).toBe(true);
  });

  it('keeps who she is caring for when another goes in ahead of it', () => {
    let s = arrives(twoOut(), 0);
    s = startCare({ ...s, hero: { ...s.hero, at: s.unicorns[2]?.at ?? [0, 0] } }, 2, data);
    if (s.caring !== 2) {
      // Not quite beside it: put her there.
      s = { ...s, caring: 2 };
    }
    const gone = intoBarn(s, 0, data);
    expect(gone.caring).toBe(1);
    expect(gone.unicorns[gone.caring ?? -1]?.look).toBe(guestLook(0));
    // The one she was caring for going in: she isn't any more.
    expect(intoBarn(s, 2, data).caring).toBeNull();
  });
});

describe('the barn: stalls, stepping forward and the swap', () => {
  it('steps a resting one forward with a tap, and back with another', () => {
    const s = insideStable(withResting(0, 1));
    const forward = stepForward(s, guestLook(1));
    expect(forward.stable?.forward).toBe(guestLook(1));
    expect(stepForward(forward, guestLook(1)).stable?.forward).toBeNull();
    expect(stepForward(forward, guestLook(0)).stable?.forward).toBe(guestLook(0));
    // One that's out isn't in a stall to step out of.
    expect(stepForward(s, midnight)).toBe(s);
  });

  it('takes the one stepped forward to the mirror (🪞), to wear what it has earned', () => {
    let s = insideStable(withResting(0));
    s = { ...s, barn: s.barn.map((u) => withHearts(u, 12, data)) };
    s = forwardToMirror(stepForward(s, guestLook(0)));
    expect(s.stable).toMatchObject({ who: guestLook(0), mirror: true, forward: null });
    expect(atMirror(s)?.look).toBe(guestLook(0));
    s = wearAtMirror(s, { kind: 'horn', horn: 'classic' }, data);
    expect(s.barn[0]?.horn).toBe('classic');
    // Back to the room, it's still at the mirror; a tap on the glass goes back up.
    s = stepOut(s);
    expect(s.stable?.mirror).toBe(false);
    expect(touchMirror(s).stable?.mirror).toBe(true);
  });

  it('sends it outside (☀️) through the card: she taps one out and they swap', () => {
    let s = insideStable(withResting(0, 1));
    const restingNeeds = s.barn[1]?.thirst;
    s = sendOutside(stepForward(s, guestLook(1)), data);
    expect(s.resting).toEqual({ coming: guestLook(1) });
    expect(looks(restChoices(s))).toEqual([first, midnight]);
    // A tap on one resting while the card's up does nothing.
    expect(stepForward(s, guestLook(0))).toBe(s);
    s = chooseRest(s, first, data);
    expect(s.resting).toBeNull();
    // Swapped at once: her first takes the stall the other came out of, and it's out by the barn.
    expect(looks(s.barn)).toEqual([guestLook(0), first]);
    expect(looks(s.unicorns)).toEqual([midnight, guestLook(1)]);
    expect(s.unicorns[1]?.at).toEqual(besideBarn(data));
    expect(s.unicorns[1]?.thirst).toBe(restingNeeds);
    // Her first was at the mirror: it walks from there to the stall as the other trots out.
    const swap = s.stable?.swap;
    expect(swap).toMatchObject({ out: guestLook(1), in: first, from: 'mirror', stall: 1, s: 0 });
    expect(s.stable?.who).toBeNull();
    if (!swap) throw new Error('No swap');
    const lengths = swapLengths(swap, data);
    expect(lengths.out).toBeGreaterThan(0.5);
    expect(lengths.in).toBeGreaterThan(0.5);
    const start = swapPlaces(swap, data);
    expect(start.in?.at).toEqual(data.stable.spots.mirror.at);
    // It plays through, then it's over: the one going in stands in its stall.
    const end = swapPlaces({ ...swap, s: Math.max(lengths.out, lengths.in) }, data);
    expect(end.out).toBeNull();
    expect(end.in?.speed).toBe(0);
    s = play(s, Math.max(lengths.out, lengths.in) + 0.1);
    expect(s.stable?.swap).toBeNull();
    // Out on the ranch it gets thirsty again; her first, resting, doesn't.
    const restingFirst = s.barn[1]?.thirst;
    s = play(stepOut(s), 20);
    expect(s.barn[1]?.thirst).toBe(restingFirst);
    expect(s.unicorns[1]?.thirst).toBeGreaterThan(restingNeeds ?? 1);
  });

  it('walks the one going in from the door when it was out on the ranch', () => {
    let s = insideStable(withResting(0));
    s = sendOutside(stepForward(s, guestLook(0)), data);
    s = chooseRest(s, midnight, data);
    expect(s.stable?.swap).toMatchObject({ in: midnight, from: 'door' });
    expect(s.stable?.who).toBe(first);
  });

  it('lets her change her mind on the card from the barn (✗)', () => {
    const forward = stepForward(insideStable(withResting(0)), guestLook(0));
    const asked = sendOutside(forward, data);
    const closed = closeRestCard(asked);
    expect(closed.resting).toBeNull();
    expect(closed.barn).toEqual(forward.barn);
    expect(closed.unicorns).toEqual(forward.unicorns);
  });

  it('trots straight out with room outside (only one out), no card', () => {
    const one = { ...withResting(0), unicorns: withResting(0).unicorns.slice(0, 1) };
    const s = sendOutside(stepForward(insideStable(one), guestLook(0)), data);
    expect(s.resting).toBeNull();
    expect(looks(s.unicorns)).toEqual([first, guestLook(0)]);
    expect(s.barn).toHaveLength(0);
    expect(s.stable?.swap).toMatchObject({ out: guestLook(0), in: null });
  });
});

describe('the barn in the save', () => {
  it('keeps who rests, who is walking there, and a new friend’s card', () => {
    const asked = play(arrives(withResting(1), 0), frame);
    const loadedAsk = fromSave(toSave(asked), data);
    if (!('state' in loadedAsk)) throw new Error(loadedAsk.problem);
    expect(loadedAsk.state.resting).toEqual({ coming: guestLook(0) });
    expect(looks(loadedAsk.state.barn)).toEqual([guestLook(1)]);
    const walking = chooseRest(asked, first, data);
    const loaded = fromSave(toSave(walking), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.toBarn).toBe(first);
    // Loaded standing still, it sets off again and goes in.
    let s = loaded.state;
    for (let i = 0; i < 60 / frame && s.toBarn; i++) s = step(s, frame, data);
    expect(looks(s.barn)).toEqual([guestLook(1), first]);
  });

  it('drops a card from the barn (the barn is not saved), and turns away a save that breaks the rules', () => {
    const swapping = sendOutside(stepForward(insideStable(withResting(0)), guestLook(0)), data);
    const loaded = fromSave(toSave(swapping), data);
    if (!('state' in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.resting).toBeNull();
    const three = { ...arrives(twoOut(), 0), resting: null, toBarn: null };
    expect(fromSave(toSave(three), data)).toHaveProperty('problem');
    const twice = {
      ...twoOut(),
      barn: [guestUnicorn(0, [0, 0], 0, data), ...twoOut().unicorns.slice(1)],
    };
    expect(fromSave(toSave(twice), data)).toHaveProperty('problem');
  });
});
