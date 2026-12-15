import type { Log } from '@qcfailed/kit/logs';
import type { cameraModes, GameData } from '../data';
import type { Screen } from '../data/logs';
import { cropStage, cropThirsty } from './greenhouse';
import { isSum, type LessonState } from './lesson';
import type { GameState, UnicornState } from './state';
import { areaAt, type Walker } from './walk';

/**
 * The playtest log's events, read off the game as it changes: each frame the game hands its state
 * before and after (`watch`), and what happened between them is logged. So the rules log nothing
 * themselves and stay as they were, and every way a change can come (a tap, a frame's step, a test
 * hook) is logged the same. Only the game's own things: which unicorn (by its look, never a photo),
 * what she did and where; nothing about her beyond the hero data already in the game.
 */

/** Where she is, for the frame-rate log: the camera's view, or (following her) her area. */
export function screenOf(
  mode: (typeof cameraModes)[number],
  state: GameState,
  data: GameData,
): Screen {
  return mode === 'follow' ? areaAt(state.hero.at, data) : mode;
}

/** The care she's giving now: petting (the care view), a chore's view, or none. */
type Care = 'pet' | 'water' | 'hose' | 'hay' | 'tree' | 'plant';

function caringFor(state: GameState): { care: Care; unicorn?: string; plot?: number } | null {
  if (state.caring !== null) {
    const unicorn = state.unicorns[state.caring]?.look;
    return unicorn === undefined ? { care: 'pet' } : { care: 'pet', unicorn };
  }
  if (state.watering) return { care: 'water' };
  if (state.hosing) return { care: 'hose' };
  if (state.haying) return { care: 'hay' };
  if (state.picking) return { care: 'tree' };
  if (state.planting)
    return state.plot === null ? { care: 'plant' } : { care: 'plant', plot: state.plot };
  return null;
}

/** Inside: the barn, her house, the greenhouse, or the schoolhouse for a lesson. */
function placeOf(state: GameState): 'stable' | 'home' | 'greenhouse' | 'school' | null {
  if (state.stable) return 'stable';
  if (state.home) return 'home';
  if (state.greenhouse) return 'greenhouse';
  if (state.lesson) return 'school';
  return null;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const where = (p: readonly [number, number]): [number, number] => [round2(p[0]), round2(p[1])];

/** The question a lesson's on, as words: "3+2=5", or the word. */
function questionOf(lesson: LessonState): { kind: string; question: string } {
  const task = lesson.task;
  if (isSum(task)) {
    const sign = task.kind === 'add' ? '+' : '-';
    return {
      kind: task.kind,
      question: `${String(task.have)}${sign}${String(task.change)}=${String(task.answer)}`,
    };
  }
  return { kind: task.kind, question: task.word };
}

/** Every unicorn she has, out on the ranch or resting in the barn, by its look. */
function everyUnicorn(state: GameState): Map<string, UnicornState> {
  return new Map([...state.unicorns, ...state.barn].map((u) => [u.look, u]));
}

/**
 * Watches the game change and logs what happened (see the top of the file). It keeps the little
 * it needs to say how long something took (when care or a place began).
 */
export class EventWatcher {
  readonly #log: Log;
  readonly #data: GameData;
  #careFrom = 0;
  #placeFrom = 0;
  #weddingFrom = 0;

  constructor(log: Log, data: GameData) {
    this.#log = log;
    this.#data = data;
  }

  /** Logs what changed from `before` to `after`. */
  watch(before: GameState, after: GameState): void {
    if (before === after) return;
    const log = (type: string, details: Record<string, unknown>): void => {
      this.#log.log(type, { atS: round2(after.elapsedS), ...details });
    };

    if (before.paused !== after.paused) log(after.paused ? 'game.pause' : 'game.resume', {});

    // Care: started and finished, with how long and the hearts it brought.
    const was = caringFor(before);
    const now = caringFor(after);
    const same =
      was?.care === now?.care && was?.unicorn === now?.unicorn && was?.plot === now?.plot;
    if (!same) {
      if (was) {
        log('care.end', { ...was, s: round2(after.elapsedS - this.#careFrom) });
      }
      if (now) {
        this.#careFrom = after.elapsedS;
        log('care.start', now);
      }
    }
    if (now && before.held.kind !== after.held.kind) {
      log(
        'care.tool',
        after.held.kind === 'treat'
          ? { tool: 'treat', treat: after.held.treat }
          : { tool: after.held.kind },
      );
    }

    // A treat fed from her hand (to one of hers, or the wild one at the fence): which, to whom.
    const held = before.held;
    if (
      held.kind === 'treat' &&
      (after.basket[held.treat] ?? 0) < (before.basket[held.treat] ?? 0)
    ) {
      const unicorn =
        after.caring !== null ? after.unicorns[after.caring]?.look : (before.wild?.look ?? null);
      log('treat.fed', { treat: held.treat, unicorn: unicorn ?? null });
    }

    // The greenhouse's beds (queue 34): planted, watered, grown a stage, picked.
    if (after.beds !== before.beds) this.#beds(before, after, log);
    // A crop's seeds won in the sticker book (queue 41): its basket's on the greenhouse's bench.
    for (const crop of after.cropSeeds) {
      if (!before.cropSeeds.includes(crop)) log('crop.seedsWon', { crop });
    }

    // Going in and out: the barn, her house, the greenhouse, the schoolhouse.
    const from = placeOf(before);
    const to = placeOf(after);
    if (from !== to) {
      if (from) log('place.leave', { place: from, s: round2(after.elapsedS - this.#placeFrom) });
      if (to) {
        this.#placeFrom = after.elapsedS;
        log('place.enter', { place: to });
      }
    }

    // Hearts and levels, each unicorn's own, and new friends.
    const old = everyUnicorn(before);
    for (const [look, u] of everyUnicorn(after)) {
      const prior = old.get(look);
      if (!prior) {
        log('unicorn.joined', { unicorn: look, count: after.unicorns.length + after.barn.length });
        continue;
      }
      if (u.hearts > prior.hearts) {
        log('hearts', { unicorn: look, gained: u.hearts - prior.hearts, total: u.hearts });
      }
      if (u.level > prior.level) log('level.up', { unicorn: look, level: u.level });
    }
    if (after.grownUp !== null && after.grownUp !== before.grownUp) {
      log('foal.grownUp', { unicorn: after.grownUp });
    }

    // The wedding, phase by phase, and its photo.
    const wedding = after.wedding;
    if (wedding && wedding.phase !== before.wedding?.phase) {
      if (!before.wedding) this.#weddingFrom = after.elapsedS;
      log('wedding.phase', { phase: wedding.phase, couple: wedding.picked });
    }
    if (!wedding && before.wedding) {
      // (Which parent their foal sets off home with, `leads`: the one with the shorter way home.)
      const foal = before.wedding.foal;
      const leads = after.foals.find((f) => f.look === foal)?.follows;
      log('wedding.end', {
        phase: before.wedding.phase,
        s: round2(after.elapsedS - this.#weddingFrom),
        ...(leads === undefined ? {} : { leads }),
      });
    }
    if (after.photos.length > before.photos.length) {
      log('photo.taken', { photos: after.photos.length });
    }

    // Lessons: each answer right or wrong, and the question it was.
    const lesson = after.lesson;
    if (lesson && !before.lesson) log('lesson.start', { subject: lesson.subject });
    if (lesson && before.lesson) {
      const wrong = lesson.wrong > before.lesson.wrong;
      const right = lesson.phase === 'right' && before.lesson.phase !== 'right';
      if (wrong || right) {
        // What she tapped: a sum's number itself; a picture's or a letter tile's place in the row.
        const tapped = lesson.tapped;
        const chose =
          tapped === null ? undefined : isSum(lesson.task) ? tapped : lesson.task.choices[tapped];
        log('lesson.answer', {
          subject: lesson.subject,
          ...questionOf(lesson),
          right,
          ...(chose === undefined ? {} : { chose }),
          tries: lesson.wrong + (right ? 1 : 0),
        });
      }
    }
    if (!lesson && before.lesson) {
      log('lesson.end', { subject: before.lesson.subject, stars: after.school.stars });
    }

    // Her walks: one she gave up on (stalled), and walking through unicorns that held her up.
    this.#walk(before.hero, after.hero, log);
  }

  #beds(
    before: GameState,
    after: GameState,
    log: (type: string, details: Record<string, unknown>) => void,
  ): void {
    for (const [bed, spots] of after.beds.entries()) {
      for (const [spot, crop] of spots.entries()) {
        const was = before.beds[bed]?.[spot] ?? null;
        if (crop === was) continue;
        const where = { bed, spot };
        if (crop && !was) log('crop.planted', { crop: crop.crop, ...where });
        else if (!crop && was) {
          // Picked (or emptied some other way, as a test hook does): picked if it went in her basket
          // (a carrot tugged up, a bush's last berry).
          const picked = (after.basket[was.crop] ?? 0) > (before.basket[was.crop] ?? 0);
          if (picked) {
            log('crop.harvested', { crop: was.crop, ...where, basket: after.basket[was.crop] });
          }
        } else if (crop && was) {
          // A bush that stays picked bare: its last berry in her basket, it's back to its leaves.
          const gotOne = (after.basket[was.crop] ?? 0) > (before.basket[was.crop] ?? 0);
          if (gotOne && crop.picked <= was.picked) {
            const back = cropStage(crop, this.#data);
            log('crop.harvested', {
              crop: was.crop,
              ...where,
              basket: after.basket[was.crop],
              back,
            });
            continue;
          }
          // A berry tapped off a bush that has more on it (queue 35).
          if (crop.picked > was.picked) {
            log('crop.picked', {
              crop: crop.crop,
              ...where,
              picked: crop.picked,
              basket: after.basket[crop.crop],
            });
          }
          if (cropThirsty(was, this.#data) && !cropThirsty(crop, this.#data)) {
            log('crop.watered', { crop: crop.crop, ...where, stage: cropStage(crop, this.#data) });
          }
          const stage = cropStage(crop, this.#data);
          if (stage !== cropStage(was, this.#data)) {
            log('crop.grown', { crop: crop.crop, ...where, stage });
          }
        }
      }
    }
  }

  #walk(
    before: Walker,
    after: Walker,
    log: (type: string, details: Record<string, unknown>) => void,
  ): void {
    const goal = before.goal;
    if (goal && !after.goal && before.stuckS >= this.#data.logs.stallS) {
      log('walk.stall', {
        at: where(after.at),
        to: where(goal.at),
        spot: goal.spot,
        area: areaAt(after.at, this.#data),
        stuckS: round2(before.stuckS),
      });
    }
    if (after.held?.through === true && before.held?.through !== true) {
      log('walk.ghost', {
        at: where(after.at),
        to: where(after.held.to),
        heldS: round2(after.held.s),
        area: areaAt(after.at, this.#data),
      });
    }
  }
}
