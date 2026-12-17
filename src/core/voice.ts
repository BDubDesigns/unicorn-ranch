import {
  askTriggers,
  lessonTriggers,
  type AskTrigger,
  type GameData,
  type Subject,
  type VoiceLine,
  type VoiceTrigger,
} from '../data';
import { lessonRunning } from './guides';
import { isFoal } from './barn';
import { thoughts, wildThoughts, type Thought } from './mood';
import { crossing, isFull, jobDone, type GameState, type UnicornState } from './state';
import { offering } from './levels';
import { lessonMoments } from './lesson';
import { filledWords, type Fill } from './recordings';
import { readyCount, readyCrops } from './greenhouse';
import { prizeKey } from './stickers';
import { treatsInBasket } from './treats';
import { areaAt, type Point } from './walk';

/**
 * The voice's rules: which moments just happened (from one state to the next), what the unicorns
 * are asking for, and which line they say. Plain data, no sound: the player (src/audio/voice.ts)
 * plays what these pick.
 */
export interface VoiceState {
  /** When (s of play) each line last played, by id. */
  playedS: Record<string, number>;
  /** When (s of play) the last line of any kind started, or null before the first. */
  lastS: number | null;
  /** Whether that last line was a unicorn asking for something (a moment may cut it off). */
  lastAsked: boolean;
  /** When (s of play) each unicorn (by its name in the herd) last asked for each thing it needs. */
  askedS: Record<string, Partial<Record<AskTrigger, number>>>;
}

/** No lines said yet. */
export function newVoice(): VoiceState {
  return { playedS: {}, lastS: null, lastAsked: false, askedS: {} };
}

/**
 * Something to say: the moment, and the unicorn it's about (its name in the herd), who says it if
 * it's a unicorn's line; null when it's no unicorn's in particular. `line`: the one line it's said
 * with, when it has its own (an offer's names its reward). In a lesson, its `subject` (some lines
 * are only for one subject's) and what fills its line's blank (`fill`: a story sum's number of
 * apples, a word, or a letter whose sound it says).
 */
export interface Moment {
  on: VoiceTrigger;
  by: string | null;
  line?: string;
  /** A treat moment's treat: what she fed (an apple's colour, a carrot). */
  fed?: string;
  /** A crop-ready moment's crop: the one that's just got something ready (queue 35). */
  crop?: string;
  /** A prize moment's prize, as 'kind:name' (queue 42: 'seed:green', 'hair:loose'). */
  prize?: string;
  subject?: Subject;
  fill?: Fill;
}

/** Which line a unicorn asks with for what its bubble shows. A new need is one more line here. */
const askFor: Record<Thought, AskTrigger> = {
  water: 'thirsty',
  hay: 'hungry',
  attention: 'lonely',
  brush: 'messy',
  treat: 'wantsApple',
};

/** Whether a moment is a unicorn asking for something. */
const isAsk = (on: VoiceTrigger): on is AskTrigger => askTriggers.some((a) => a === on);
/** Whether a moment is part of the owl's lesson (its script: never held back by the gap). */
const isScripted = (on: VoiceTrigger): boolean => lessonTriggers.some((l) => l === on);

/** The close-up job she's at (the unicorn she's caring for, by index), or null walking round. */
function job(state: GameState): string | null {
  if (state.caring !== null) return `caring ${String(state.caring)}`;
  if (state.befriending) return 'befriending';
  if (state.watering) return 'watering';
  if (state.hosing) return 'hosing';
  if (state.haying) return 'haying';
  if (state.picking) return 'picking';
  return null;
}

/** Whether a unicorn is drinking (at the trough, and there's water in it). */
const drinking = (unicorn: UnicornState | undefined, state: GameState): boolean =>
  unicorn?.drinking === true && state.trough > 0;
/** Whether a unicorn is eating (at the manger, and there's hay in it). */
const eating = (unicorn: UnicornState | undefined, state: GameState): boolean =>
  unicorn?.eating === true && state.manger > 0;

/**
 * The moments that happened between two states (a frame apart), each once, with the unicorn each
 * is about (the first it happened to):
 * - petHeart: the unicorn she was already caring for has more hearts (from her stroking it; not
 *   the hearts a drink or meal it stops for gives as she gets there, nor an apple's)
 * - treat: she fed the unicorn she was already caring for an apple (one fewer in her basket), or
 *   the wild one at the fence she was already feeding
 * - fullOfLove: a unicorn that wasn't full of love is
 * - unicornDrinks / unicornEats: a unicorn starts drinking (at the trough with water in it: it's
 *   just got there, or she's just poured some in) / eating (likewise, the manger and hay)
 * - jobDone: the job she's doing up close, the same one, has just become done (the ✓ pulses); not
 *   on arriving at one that's already done
 * - orchard: she's just finished crossing, in the orchard
 * - joins: the wild one at the fence has just joined her unicorns (one of hers now)
 * - wildArrives: a wild unicorn has just arrived at the fence, its introduction beginning
 * - levelUp: one of her unicorns has just started going up a level (its celebration beginning)
 * - offer: a level-up's celebration has just ended, its reward offered (with its level's `ask`)
 * In the schoolhouse, only the lesson's moments (`lessonMoments`; her unicorn in class munches).
 */
export function moments(before: GameState, after: GameState, data: GameData): Moment[] {
  if (after.lesson) {
    const classmate = after.lesson.classmate;
    const said: Moment[] = lessonMoments(before.lesson, after.lesson, data).map(
      ({ on, subject, fill }) => ({
        on,
        by: on === 'sumMunch' ? classmate : null,
        subject,
        ...(fill !== undefined && { fill }),
      }),
    );
    // (The sticker book opens in class, after a lesson's gold star.)
    const prize = prizeMoment(before, after, data);
    return prize ? [...said, prize] : said;
  }
  const found = new Map<VoiceTrigger, Moment>();
  const add = (on: VoiceTrigger, by: string | null = null, line?: string): void => {
    if (!found.has(on)) found.set(on, line === undefined ? { on, by } : { on, by, line });
  };
  // A treat fed: which (the one she was holding).
  const addFed = (by: string | null, was: GameState): void => {
    if (found.has('treat')) return;
    const fed = was.held.kind === 'treat' ? was.held.treat : undefined;
    found.set('treat', fed === undefined ? { on: 'treat', by } : { on: 'treat', by, fed });
  };
  const index = after.caring;
  if (index !== null && before.caring === index) {
    const unicorn = after.unicorns[index];
    const was = before.unicorns[index]?.hearts ?? 0;
    const fed = treatsInBasket(after) < treatsInBasket(before);
    if (fed) addFed(unicorn?.look ?? null, before);
    else if ((unicorn?.hearts ?? 0) > was) add('petHeart', unicorn?.look);
  }
  const fedWild = before.befriending && after.befriending;
  if (fedWild && treatsInBasket(after) < treatsInBasket(before)) {
    addFed(after.wild?.look ?? null, before);
  }
  // A crop in the greenhouse is ready (none of it was): its bubble pops up over the roof, and Dad
  // says which (the first, in the beds' order, if two come at once). Not mid-lesson (one thing at a
  // time): then as the lesson ends, if it still is.
  const lesson = lessonRunning(after);
  const lessonOver = lessonRunning(before) && !lesson;
  for (const crop of lesson ? [] : readyCrops(after, data)) {
    if (found.has('cropReady') || (readyCount(before, data, crop) > 0 && !lessonOver)) continue;
    found.set('cropReady', { on: 'cropReady', by: null, crop });
  }
  const prize = prizeMoment(before, after, data);
  if (prize) found.set('prize', prize);
  // The wild one at the fence is one of hers now (not just one more out, from the barn).
  const friend = before.wild?.look;
  if (friend !== undefined && !after.wild && after.unicorns.some((u) => u.look === friend)) {
    add('joins', friend);
  }
  // (A foal's reveal card has its own line on the card, and the owl's just spoken.)
  if (after.intro && !before.intro && !isFoal(after, after.intro.look)) {
    add('wildArrives', after.intro.look);
  }
  const up = after.levelUp;
  const was = before.levelUp;
  const upLook = up ? after.unicorns[up.index]?.look : undefined;
  if (up && (!was || was.index !== up.index || was.level !== up.level)) add('levelUp', upLook);
  if (up && offering(after, data) && !offering(before, data)) {
    add('offer', upLook, data.levels.ladder[up.level - 2]?.ask);
  }
  for (const [i, unicorn] of after.unicorns.entries()) {
    const was = before.unicorns[i];
    if (isFull(after, i) && !isFull(before, i)) add('fullOfLove', unicorn.look);
    if (drinking(unicorn, after) && !drinking(was, before)) add('unicornDrinks', unicorn.look);
    if (eating(unicorn, after) && !eating(was, before)) add('unicornEats', unicorn.look);
  }
  const doing = job(after);
  // (Mid-lesson, Dad's own praise says it.)
  if (!lesson && doing !== null && doing === job(before) && jobDone(after) && !jobDone(before)) {
    add('jobDone');
  }
  // (Her first time, the orchard's guide says it: queue 40.)
  const arrived = crossing(before) && !crossing(after);
  if (!lesson && arrived && areaAt(after.hero.at, data) === 'orchard') {
    add('orchard');
  }
  return [...found.values()];
}

/**
 * A sticker book row's prize is out of its box (queue 42): Dad names it once it's risen
 * (`stickers.unbox.sayAfterS` after she pulled the ribbon loose), or as she shuts it, if she's
 * quicker. Never while it's still tied; and a holiday's box says it only the once (its first item,
 * its first box, a game). Or null.
 */
function prizeMoment(before: GameState, after: GameState, data: GameData): Moment | null {
  const book = before.book;
  const won = book?.prize;
  if (!book || !won || book.untiedS === null) return null;
  // A holiday's box: Dad's line only over the first item of the first one (core/gifts.ts).
  if (book.gift && !book.gift.say) return null;
  const sayS = book.untiedS + data.stickers.unbox.sayAfterS;
  const shut = after.book?.prize !== won;
  if (before.elapsedS >= sayS || (after.elapsedS < sayS && !shut)) return null;
  return { on: 'prize', by: null, prize: prizeKey(won) };
}

/** Whether she'd hear a unicorn standing here: near her, or on the screen (`seen`, by name). */
function inEarshot(
  state: GameState,
  look: string,
  at: Point,
  seen: ReadonlySet<string>,
  data: GameData,
): boolean {
  const [x, z] = state.hero.at;
  return seen.has(look) || Math.hypot(at[0] - x, at[1] - z) <= data.voice.asking.nearM;
}

/**
 * What the unicorns would ask for at `nowS` (s of play), one thing each at most: its most urgent
 * need its bubble shows (`thoughts`; for a wild one at the fence, its favourite apple), as the
 * need starts and again every `asking.againS` while it lasts, never sooner. Nothing from one that
 * asked for anything in the last `asking.quietS`, nor from one she wouldn't hear (far from her and
 * off the screen: `seen` names those on it), nor while a wild one's being introduced, she's
 * naming one (the card's up), she's in class, or at a wedding.
 */
export function asks(
  state: GameState,
  voice: VoiceState,
  nowS: number,
  seen: ReadonlySet<string>,
  data: GameData,
): Moment[] {
  if (state.intro || state.naming || state.lesson || state.wedding) return [];
  const { againS, quietS } = data.voice.asking;
  const who = state.unicorns.map((unicorn, index) => ({
    look: unicorn.look,
    at: unicorn.at,
    wants: thoughts(state, index, data),
  }));
  if (state.wild) {
    who.push({ look: state.wild.look, at: state.wild.at, wants: wildThoughts(state) });
  }
  const found: Moment[] = [];
  for (const { look, at, wants } of who) {
    if (wants.length === 0 || !inEarshot(state, look, at, seen, data)) continue;
    const asked = voice.askedS[look] ?? {};
    if (nowS - Math.max(-Infinity, ...Object.values(asked)) < quietS) continue;
    const due = wants
      .map((thought) => askFor[thought])
      .find((on) => {
        const lastS = asked[on];
        return lastS === undefined || nowS - lastS >= againS;
      });
    if (due) found.push({ on: due, by: look });
  }
  return found;
}

/** Whether a line is past its cooldown at `nowS`. */
function ready(voice: VoiceState, line: VoiceLine, nowS: number): boolean {
  const last = voice.playedS[line.id];
  return last === undefined || nowS - last >= line.cooldownS;
}

/**
 * Whether a line suits a moment: its own line, if it has one; and a unicorn would say any, but one
 * about a favourite apple only if it's its, and one about a unicorn only of that one.
 */
function suits(line: VoiceLine, moment: Moment, data: GameData): boolean {
  if (moment.line !== undefined && moment.line !== line.id) return false;
  if (line.subject !== undefined && line.subject !== moment.subject) return false;
  const { by } = moment;
  if (line.about !== undefined && line.about !== by) return false;
  if (line.fed !== undefined && line.fed !== moment.fed) return false;
  if (line.crop !== undefined && line.crop !== moment.crop) return false;
  // A prize's own line, or its kind's ('hair' for any hair style).
  const prize = moment.prize;
  if (line.prize !== undefined && line.prize !== prize && line.prize !== prize?.split(':')[0]) {
    return false;
  }
  return line.likes === undefined || (by !== null && data.herd[by]?.favourite === line.likes);
}

/**
 * The line to say for these moments at `nowS` (s of play), who says it (the unicorn the moment's
 * about, if any) and the voice's state after it; or no line (and the state as it was). A line past
 * its cooldown, for one of the moments, that its unicorn would say; when several moments come
 * together, the moment whose first ready line is higher in the list wins, and of its ready lines
 * the one said longest ago (never said first; on a tie, the higher), so a moment with several
 * lines takes them in turn. Nothing starts within `gapS` of the last line, but a moment that's just
 * happened may cut off a unicorn asking (asking can wait; "Midnight is your friend now!" can't).
 * The owl's lesson is never held back by the gap: its next line always plays, cutting off the last.
 * `fill` fills the line's blank, from its moment.
 */
export function pickLine(
  voice: VoiceState,
  said: readonly Moment[],
  nowS: number,
  data: GameData,
): { line: VoiceLine | null; by: string | null; fill?: Fill; voice: VoiceState } {
  const none = { line: null, by: null, voice };
  if (said.length === 0) return none;
  const soon = voice.lastS !== null && nowS - voice.lastS < data.voice.gapS;
  const scripted = said.some((m) => isScripted(m.on));
  if (soon && !voice.lastAsked && !scripted) return none;
  const candidates = data.voice.lines.flatMap((line) => {
    if (!ready(voice, line, nowS)) return [];
    if (soon && !isScripted(line.on) && (isAsk(line.on) || !voice.lastAsked)) return [];
    const moment = said.find((m) => m.on === line.on && suits(line, m, data));
    return moment ? [{ line, by: moment.by, fill: moment.fill }] : [];
  });
  const first = candidates[0];
  if (!first) return none;
  const playedS = (line: VoiceLine): number => voice.playedS[line.id] ?? -Infinity;
  const { line, by, fill } = candidates
    .filter((c) => c.line.on === first.line.on && c.by === first.by)
    .reduce((best, c) => (playedS(c.line) < playedS(best.line) ? c : best));
  const on = line.on;
  const asked = isAsk(on);
  // A unicorn that asks for something: when, so it waits its turn to ask again.
  const askedS =
    asked && by !== null
      ? { ...voice.askedS, [by]: { ...voice.askedS[by], [on]: nowS } }
      : voice.askedS;
  return {
    line,
    by,
    ...(fill !== undefined && { fill }),
    voice: {
      playedS: { ...voice.playedS, [line.id]: nowS },
      lastS: nowS,
      lastAsked: asked,
      askedS,
    },
  };
}

/**
 * The voice's state after a line said straight away, not picked (a name she taps on the naming
 * card): it's played now, so nothing else starts within the gap after it.
 */
export function sayNow(voice: VoiceState, line: VoiceLine, nowS: number): VoiceState {
  return {
    ...voice,
    playedS: { ...voice.playedS, [line.id]: nowS },
    lastS: nowS,
    lastAsked: false,
  };
}

/**
 * A line's words as said: the hero's name (from the data) filled in, and its blank (`fill`: a story
 * sum's number of apples, its words for one apple when it's one; a word; a letter's sound).
 */
export function wordsOf(line: VoiceLine, data: GameData, fill?: Fill): string {
  return filledWords(line, data, fill).replace('{name}', data.hero.name);
}

/**
 * How a line sounds in text-to-speech: its speaker's voice; a unicorn's line said by one in the
 * herd (`by`), in the unicorn's voice with that one's own changes.
 */
export function voiceOf(
  line: VoiceLine,
  by: string | null,
  data: GameData,
): { pitch: number; rate: number; volume: number; voices: string[] } {
  const { speakers, unicorns } = data.voice.speech;
  const base = speakers[line.who];
  const own = line.who === 'unicorn' && by !== null ? unicorns[by] : undefined;
  return {
    pitch: own?.pitch ?? base.pitch,
    rate: own?.rate ?? base.rate,
    volume: own?.volume ?? base.volume,
    voices: own?.voices ?? base.voices,
  };
}
