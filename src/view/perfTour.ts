import type { SendResult } from '@qcfailed/kit/logs/browser';
import {
  combineSamples,
  TourClock,
  type CombinedStats,
  type FrameRecorder,
  type FrameSample,
  type TourPlan,
} from '@qcfailed/kit/perf';
import type { Log } from '@qcfailed/kit/logs';
import type { Screen } from '../data/logs';

/**
 * ?perf: the frame-rate tour for a budget phone nobody's holding (Brandon books a Galaxy A15 on
 * Samsung's Remote Test Lab, Dec 11). It takes her to each screen in `logs.perf.steps` for its
 * time, once per pass at each pass's pixel-ratio cap, logging the frame rate per screen as it
 * goes (qc-kit's FrameRecorder, the pass in each sample), then shows a summary card: each
 * screen's frame rate and worst frames, per pass, with Send. After it the recorder logs his own
 * play (pass "play"), so one Send covers both. The game is a sandbox meanwhile: it never saves.
 *
 * Test hooks: <body>'s data-perf is "touring" (data-perf-step "full:ranch") and then "done";
 * the card is role="dialog" "Frame-rate summary", and after Send its data-sent is the code (or
 * "failed").
 */
export interface PerfTourOptions {
  plan: TourPlan;
  /** Every step lasts this share of its time (?quick, for tests). */
  pace: number;
  recorder: FrameRecorder;
  log: Log;
  /** Takes her to a screen (from the tour's starting game, each time). */
  goTo: (screen: Screen, firstOfPass: boolean) => void;
  /** Caps the pixel ratio (null: the game's own). */
  capPixelRatio: (cap: number | null) => void;
  /** Sends the log (the grown-ups' menu's Send). */
  send: () => Promise<SendResult>;
  /** When the tour's done and the card's closed: the game goes back to how it started. */
  done: () => void;
}

type Props<K extends keyof HTMLElementTagNameMap> = Partial<HTMLElementTagNameMap[K]>;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props<K> = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

export class PerfTour {
  readonly #options: PerfTourOptions;
  readonly #clock: TourClock;
  readonly #samples: FrameSample[] = [];
  readonly #banner: HTMLElement;
  readonly #card: HTMLElement;
  #finished = false;

  constructor(options: PerfTourOptions) {
    this.#options = options;
    const { plan, pace } = options;
    this.#clock = new TourClock({
      ...plan,
      steps: plan.steps.map((step) => ({ ...step, seconds: step.seconds * pace })),
    });
    this.#banner = el('div', { id: 'perf-banner' });
    this.#card = el('div', { id: 'perf-card', hidden: true, role: 'dialog' });
    this.#card.setAttribute('aria-label', 'Frame-rate summary');
    document.body.append(this.#banner, this.#card);
    document.body.dataset['perf'] = 'touring';
    options.log.log('perf.tour', { steps: plan.steps.length, passes: plan.passes.length, pace });
  }

  get touring(): boolean {
    return !this.#finished;
  }

  /** A frame: `dtS` real seconds since the last, and the sample the recorder logged (if any). */
  frame(dtS: number, sample: FrameSample | undefined, paused: boolean): void {
    if (sample && !this.#finished) this.#samples.push(sample);
    if (this.#finished || paused) return;
    const at = this.#clock.advance(dtS);
    if (!at.entered) return;
    const { recorder, log } = this.#options;
    if (at.done) {
      this.#finish();
      return;
    }
    const firstOfPass = at.stepIndex === 0;
    if (firstOfPass) {
      // The pass's samples start clean: the last stretch of the one before is logged with it.
      const last = recorder.flush();
      if (last) this.#samples.push(last);
      recorder.context = { pass: at.pass.id };
      this.#options.capPixelRatio(at.pass.pixelRatioCap);
    } else {
      const last = recorder.flush();
      if (last) this.#samples.push(last);
    }
    const step = at.step.id as Screen;
    this.#options.goTo(step, firstOfPass);
    log.log('perf.step', { pass: at.pass.id, screen: step, cap: at.pass.pixelRatioCap });
    document.body.dataset['perfStep'] = `${at.pass.id}:${step}`;
    this.#banner.textContent = `Frame-rate tour · ${at.pass.id} · ${step}`;
  }

  #finish(): void {
    const { recorder, log } = this.#options;
    const last = recorder.flush();
    if (last) this.#samples.push(last);
    this.#finished = true;
    recorder.context = { pass: 'play' };
    this.#options.capPixelRatio(null);
    this.#banner.remove();
    delete document.body.dataset['perfStep'];
    const byPass = this.#options.plan.passes.map((pass) => ({
      pass,
      screens: combineSamples(
        this.#samples.filter((s) => s['pass'] === pass.id),
        (s) => s.screen,
      ),
    }));
    log.log('perf.summary', {
      passes: byPass.map(({ pass, screens }) => ({
        pass: pass.id,
        cap: pass.pixelRatioCap,
        screens: Object.fromEntries(screens),
      })),
    });
    this.#showCard(byPass);
    document.body.dataset['perf'] = 'done';
  }

  #showCard(
    byPass: { pass: TourPlan['passes'][number]; screens: Map<string, CombinedStats> }[],
  ): void {
    const tables = byPass.map(({ pass, screens }) => {
      const cap =
        pass.pixelRatioCap === null ? 'the game’s cap' : `cap ${String(pass.pixelRatioCap)}`;
      const head = el(
        'tr',
        {},
        ['Screen', 'fps', '1% low', 'slow', 'worst'].map((h) => el('th', { textContent: h })),
      );
      const rows = [...screens].map(([screen, stats]) =>
        el('tr', {}, [
          el('td', { textContent: screen }),
          el('td', { textContent: stats.averageFps.toFixed(0) }),
          el('td', { textContent: stats.low1Fps.toFixed(0) }),
          el('td', { textContent: String(stats.slowFrames) }),
          el('td', { textContent: `${stats.worstMs.toFixed(0)} ms` }),
        ]),
      );
      return el('section', {}, [
        el('h3', { textContent: `${pass.id} (${cap})` }),
        el('table', {}, [el('thead', {}, [head]), el('tbody', {}, rows)]),
      ]);
    });
    const status = el('p', { className: 'status', role: 'status' });
    const code = el('p', { className: 'code' });
    code.setAttribute('aria-label', 'Log code');
    const send = el('button', { type: 'button', className: 'send', textContent: 'Send' });
    const play = el('button', { type: 'button', className: 'play', textContent: 'Play on' });
    send.addEventListener('click', () => {
      send.disabled = true;
      status.textContent = 'Sending…';
      void this.#options.send().then((result) => {
        send.disabled = false;
        if (result.ok) {
          code.textContent = result.code;
          status.textContent = 'Sent ✓ Tell Claude this code:';
          this.#card.dataset['sent'] = result.code;
        } else {
          status.textContent = `Couldn't send: ${result.error}`;
          this.#card.dataset['sent'] = 'failed';
        }
      });
    });
    play.addEventListener('click', () => {
      this.#card.hidden = true;
      this.#options.log.log('perf.playOn');
      this.#options.done();
    });
    this.#card.replaceChildren(
      el('div', { className: 'sheet' }, [
        el('h2', { textContent: 'Frame rate' }),
        el('p', {
          className: 'note',
          textContent: 'Play on to log your own play too; send any time from the grown-ups’ menu.',
        }),
        el('div', { className: 'tables' }, tables),
        status,
        code,
        el('div', { className: 'buttons' }, [send, play]),
      ]),
    );
    this.#card.hidden = false;
  }
}
