import type { GameData, VoiceLine, VoiceTrigger } from '../data';
import { crossing, isFull, jobDone, type GameState, type UnicornState } from './state';
import { offering } from './levels';
import { applesInBasket } from './treats';
import { areaAt } from './walk';

/**
 * The voice's rules: which moments just happened (from one state to the next), and which line
 * they say. Plain data, no sound: the player (src/audio/voice.ts) plays what these pick.
 */
export interface VoiceState {
  /** When (s of play) each line last played, by id. */
  playedS: Record<string, number>;
  /** When (s of play) the last line of any kind started, or null before the first. */
  lastS: number | null;
}

/** No lines said yet. */
export function newVoice(): VoiceState {
  return { playedS: {}, lastS: null };
}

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
 * The moments that happened between two states (a frame apart), each once:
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
 * - joins: a wild unicorn has just joined her unicorns (one more of them)
 * - wildArrives: a wild unicorn has just arrived at the fence, its introduction beginning
 * - levelUp: one of her unicorns has just started going up a level (its celebration beginning)
 * - offer: a level-up's celebration has just ended, its reward offered
 */
export function moments(before: GameState, after: GameState, data: GameData): VoiceTrigger[] {
  const found = new Set<VoiceTrigger>();
  const index = after.caring;
  if (index !== null && before.caring === index) {
    const was = before.unicorns[index]?.hearts ?? 0;
    const fed = applesInBasket(after) < applesInBasket(before);
    if (fed) found.add('treat');
    else if ((after.unicorns[index]?.hearts ?? 0) > was) found.add('petHeart');
  }
  const fedWild = before.befriending && after.befriending;
  if (fedWild && applesInBasket(after) < applesInBasket(before)) found.add('treat');
  if (after.unicorns.length > before.unicorns.length) found.add('joins');
  if (after.intro && !before.intro) found.add('wildArrives');
  const up = after.levelUp;
  const was = before.levelUp;
  if (up && (!was || was.index !== up.index || was.level !== up.level)) found.add('levelUp');
  if (offering(after, data) && !offering(before, data)) found.add('offer');
  for (const [i, unicorn] of after.unicorns.entries()) {
    const was = before.unicorns[i];
    if (isFull(after, i) && !isFull(before, i)) found.add('fullOfLove');
    if (drinking(unicorn, after) && !drinking(was, before)) found.add('unicornDrinks');
    if (eating(unicorn, after) && !eating(was, before)) found.add('unicornEats');
  }
  const doing = job(after);
  if (doing !== null && doing === job(before) && jobDone(after) && !jobDone(before)) {
    found.add('jobDone');
  }
  if (crossing(before) && !crossing(after) && areaAt(after.hero.at, data) === 'orchard') {
    found.add('orchard');
  }
  return [...found];
}

/** Whether a line is past its cooldown at `nowS`. */
function ready(voice: VoiceState, line: VoiceLine, nowS: number): boolean {
  const last = voice.playedS[line.id];
  return last === undefined || nowS - last >= line.cooldownS;
}

/**
 * The line to say for these moments at `nowS` (s of play), and the voice's state after it, or no
 * line (and the state as it was). A line past its cooldown, for one of the moments; when several
 * moments come together, the moment whose first ready line is higher in the list wins, and of its
 * ready lines the one said longest ago (never said first; on a tie, the higher), so a moment with
 * several lines takes them in turn. Nothing starts within `gapS` of the last line.
 */
export function pickLine(
  voice: VoiceState,
  triggers: readonly VoiceTrigger[],
  nowS: number,
  data: GameData,
): { line: VoiceLine | null; voice: VoiceState } {
  const none = { line: null, voice };
  if (triggers.length === 0) return none;
  if (voice.lastS !== null && nowS - voice.lastS < data.voice.gapS) return none;
  const candidates = data.voice.lines.filter(
    (line) => triggers.includes(line.on) && ready(voice, line, nowS),
  );
  const first = candidates[0];
  if (!first) return none;
  const playedS = (line: VoiceLine): number => voice.playedS[line.id] ?? -Infinity;
  const line = candidates
    .filter((l) => l.on === first.on)
    .reduce((best, l) => (playedS(l) < playedS(best) ? l : best));
  return {
    line,
    voice: { playedS: { ...voice.playedS, [line.id]: nowS }, lastS: nowS },
  };
}

/**
 * Where a line's recording loads from (`<base>/<id>.<ext>`), or null while there's no base (every
 * line plays its placeholder).
 */
export function recordingUrl(line: VoiceLine, data: GameData): string | null {
  const { base, ext } = data.voice.recordings;
  const trimmed = base.replace(/\/+$/, '');
  return trimmed === '' ? null : `${trimmed}/${line.id}.${ext}`;
}
