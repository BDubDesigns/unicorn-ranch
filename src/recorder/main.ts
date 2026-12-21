import {
  asIsPicks,
  firstUnrecorded,
  toDb,
  type RecorderItem,
  type RecorderVoice,
} from '../core/recorder';
import { encodeWav, peakOf } from './wav';

/**
 * The voice recorder's page (queue 36; Brandon, Dec 13): pick a voice, and it starts at that voice's
 * first line without both its takes. The words big, the note in brackets, when it plays and its
 * file; one big button (or Space) starts and stops a take, which is saved at once (so stopping and
 * coming back picks up there); play it back, redo it, and only then the next line (a line has
 * `recorder.takes` takes: one since Dec 20). Skip and Back, progress, and a live level meter that
 * warns of clipping. The pick screen plays a line's takes and ships one, or "Use every take as is"
 * ships every line that has a take and isn't in the game yet. The server (tools/voice/record.mjs)
 * keeps the files; this page only records.
 *
 * Test hooks on <body>: data-screen (voices, record, pick), data-file (the line on screen),
 * data-take (the take the big button records next, or "done"), data-state (ready, recording,
 * saving, saved, error), data-batch ("use every take as is": running, done, or absent).
 */

interface VoiceState extends RecorderVoice {
  items: RecorderItem[];
  counts: number[];
  shipped: boolean[];
}

interface State {
  takes: number;
  clip: number;
  quietDb: number;
  floorDb: number;
  rawDir: string;
  ffmpeg: boolean;
  voices: VoiceState[];
}

const app = document.getElementById('app') as HTMLElement;
const body = document.body;
let state: State;
let voiceId = '';
let index = 0;
/** The take the big button records next on this line (1 to `takes`), past `takes` when done. */
let take = 1;
let recording: { chunks: Float32Array[]; startedAt: string } | null = null;
let clipped = false;
/** The last take was too quiet (see `recorder.quietDb`). */
let quiet = false;
let error = '';
/** "Use every take as is": how far along it is, then what it did. */
let batch: { at: number; of: number; running: boolean; summary: string[] } | null = null;

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

async function refresh(): Promise<void> {
  const response = await fetch('/api/state');
  state = (await response.json()) as State;
}

function voice(): VoiceState {
  const found = state.voices.find((v) => v.id === voiceId);
  if (!found) throw new Error(`No voice ${voiceId}`);
  return found;
}

const done = (v: VoiceState): number => v.counts.filter((n) => n >= state.takes).length;

// The mic: raw (no echo cancelling, noise suppression or auto gain: the pick step evens levels),
// captured sample by sample, and a meter on it.
let audio: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let mic = '';
let hold = 0;

async function startMic(): Promise<void> {
  if (audio) return;
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    },
  });
  mic = stream.getAudioTracks()[0]?.label ?? '';
  audio = new AudioContext();
  const capture = `class Capture extends AudioWorkletProcessor {
    process(inputs) { const ch = inputs[0] && inputs[0][0]; if (ch) this.port.postMessage(ch.slice(0)); return true; }
  }
  registerProcessor('capture', Capture);`;
  const url = URL.createObjectURL(new Blob([capture], { type: 'text/javascript' }));
  await audio.audioWorklet.addModule(url);
  const source = audio.createMediaStreamSource(stream);
  analyser = audio.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);
  const worklet = new AudioWorkletNode(audio, 'capture');
  worklet.port.onmessage = (event: MessageEvent<Float32Array>) => {
    if (!recording) return;
    recording.chunks.push(event.data);
    if (peakOf(event.data) >= state.clip) clipped = true;
  };
  // (A node runs only while something pulls on it: into silence.)
  const mute = audio.createGain();
  mute.gain.value = 0;
  source.connect(worklet).connect(mute).connect(audio.destination);
  requestAnimationFrame(meter);
}

/** The level meter: the loudest sample now, a hold that falls back slowly, red when clipping. */
function meter(): void {
  requestAnimationFrame(meter);
  const level = document.querySelector<HTMLElement>('.meter .level');
  const mark = document.querySelector<HTMLElement>('.meter .hold');
  if (!analyser || !level || !mark) return;
  const samples = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(samples);
  const peak = peakOf(samples);
  hold = Math.max(peak, hold * 0.97);
  const share = (p: number): string =>
    `${String((1 - toDb(p, state.floorDb) / state.floorDb) * 100)}%`;
  level.style.width = share(peak);
  mark.style.left = share(hold);
  if (peak >= state.clip && recording) clipped = true;
}

async function record(): Promise<void> {
  try {
    await startMic();
  } catch {
    error = 'No microphone: plug one in and allow it, then try again.';
    render();
    return;
  }
  clipped = false;
  quiet = false;
  recording = { chunks: [], startedAt: new Date().toISOString() };
  body.dataset['state'] = 'recording';
  render();
}

async function stop(): Promise<void> {
  if (!recording || !audio) return;
  const { chunks, startedAt } = recording;
  recording = null;
  body.dataset['state'] = 'saving';
  render();
  const length = chunks.reduce((n, c) => n + c.length, 0);
  const samples = new Float32Array(length);
  let at = 0;
  for (const chunk of chunks) {
    samples.set(chunk, at);
    at += chunk.length;
  }
  const item = voice().items[index];
  if (!item) return;
  quiet = toDb(peakOf(samples), state.floorDb) < state.quietDb;
  // (The server reads its sample rate, length and peak from the WAV itself.)
  const meta = { recordedAt: startedAt, clipped, mic };

  const query = new URLSearchParams({
    file: item.file,
    take: String(take),
    meta: JSON.stringify(meta),
  });
  const response = await fetch(`/api/take?${query.toString()}`, {
    method: 'POST',
    body: encodeWav(samples, audio.sampleRate),
  });
  if (!response.ok) {
    error = 'That take didn’t save. Try again.';
    body.dataset['state'] = 'error';
    render();
    return;
  }
  await refresh();
  take += 1;
  body.dataset['state'] = 'saved';
  render();
}

function play(file: string, n: number): void {
  const query = new URLSearchParams({ file, take: String(n), at: String(Date.now()) });
  void new Audio(`/api/take?${query.toString()}`).play();
}

/** On to line `at` (clamped), at its first take not yet saved. */
function goTo(at: number): void {
  const v = voice();
  index = Math.max(0, Math.min(v.items.length - 1, at));
  take = Math.min(state.takes, (v.counts[index] ?? 0) + 1);
  if ((v.counts[index] ?? 0) >= state.takes) take = state.takes + 1;
  clipped = false;
  quiet = false;
  error = '';
  body.dataset['state'] = 'ready';
  render();
}

/** The big button: record, stop, or (both takes in) the next line without its takes. */
function big(): void {
  if (recording) void stop();
  else if (take > state.takes) {
    const v = voice();
    const rest = v.counts.slice(index + 1);
    const next = firstUnrecorded(rest, state.takes);
    goTo(next < rest.length ? index + 1 + next : index + 1);
  } else void record();
}

function openVoice(id: string, screen: 'record' | 'pick'): void {
  voiceId = id;
  body.dataset['screen'] = screen;
  // (A finished "use every take as is" is about the voice it ran on.)
  if (!batch?.running) {
    batch = null;
    delete body.dataset['batch'];
  }
  if (screen === 'record') {
    goTo(firstUnrecorded(voice().counts, state.takes));
    return;
  }
  render();
}

function render(): void {
  app.replaceChildren();
  const screen = body.dataset['screen'] ?? 'voices';
  if (screen === 'voices') {
    renderVoices();
    return;
  }
  if (screen === 'pick') {
    renderPick();
    return;
  }
  renderRecord();
}

function renderVoices(): void {
  body.dataset['file'] = '';
  app.append(el('h1', { textContent: 'Voice recorder: who’s at the mic?' }));
  const list = el('div', { className: 'voices' });
  for (const v of state.voices) {
    const card = el(
      'div',
      { className: 'voice' },
      el('strong', { textContent: v.label }),
      el('span', {
        className: 'progress',
        textContent: `${String(done(v))} of ${String(v.items.length)} recorded · ${String(v.shipped.filter(Boolean).length)} picked`,
      }),
    );
    const row = el('div', { className: 'row' });
    row.append(
      el('button', {
        textContent: 'Record',
        onclick: () => {
          openVoice(v.id, 'record');
        },
      }),
      el('button', {
        textContent: 'Pick takes',
        onclick: () => {
          openVoice(v.id, 'pick');
        },
      }),
    );
    card.append(row);
    card.dataset['voice'] = v.id;
    list.append(card);
  }
  app.append(list, el('p', { className: 'hint', textContent: `Raw takes: ${state.rawDir}` }));
}

function topBar(text: string): HTMLElement {
  return el(
    'div',
    { className: 'bar' },
    el('button', {
      textContent: '← Voices',
      onclick: () => {
        if (recording) return;
        body.dataset['screen'] = 'voices';
        render();
      },
    }),
    el('span', { className: 'grow' }),
    el('span', { className: 'progress', textContent: text }),
  );
}

function renderRecord(): void {
  const v = voice();
  const item = v.items[index];
  if (!item) return;
  body.dataset['file'] = item.file;
  body.dataset['take'] = take > state.takes ? 'done' : String(take);
  app.append(
    topBar(
      `${String(index + 1)} of ${String(v.items.length)} for ${v.label} · ${String(done(v))} done`,
    ),
  );
  const say = el('div', { className: 'say' });
  const pause = (): HTMLElement => el('span', { className: 'pause', textContent: '⏸ name' });
  if (item.pause === 'first') say.append(pause());
  say.append(item.say);
  if (item.pause === 'last') say.append(pause());
  const card = el('div', { className: 'card' }, say);
  if (item.pause) {
    card.append(
      el('div', {
        className: 'note',
        textContent: 'Leave the name out: a short pause where it goes',
      }),
    );
  }
  if (item.note) card.append(el('div', { className: 'note', textContent: `(${item.note})` }));
  card.append(
    el('div', { className: 'when', textContent: `When it plays: ${item.when}` }),
    el('div', { className: 'file', textContent: item.file }),
  );
  // Its takes: a dot each, filled once saved.
  const saved = v.counts[index] ?? 0;
  const takes = el('div', { className: 'takes' });
  for (let n = 1; n <= state.takes; n++) {
    takes.append(el('span', { className: n <= saved ? 'dot done' : 'dot' }));
  }
  const word = state.takes === 1 ? 'Take' : `Take ${String(take)} of ${String(state.takes)}`;
  takes.append(
    take > state.takes
      ? state.takes === 1
        ? 'Saved: play it back, redo it, or go on'
        : 'All takes in'
      : `${word}${recording ? ': recording…' : ''}`,
  );
  card.append(takes);
  // A dashed line where loud enough starts (`quietDb`): a take whose loudest stays left of it is too
  // quiet. (Dec 15: with the laptop's mic turned down, the bar moved but never got near it, so every
  // take came out "a bit quiet" with nothing on screen to say how far off.)
  const enough = el('div', { className: 'enough' });
  enough.style.left = `${String((1 - state.quietDb / state.floorDb) * 100)}%`;
  card.append(
    el(
      'div',
      { className: 'meter' },
      el('div', { className: 'level' }),
      enough,
      el('div', { className: 'hold' }),
    ),
  );
  if (clipped) {
    card.append(
      el('div', {
        className: 'loud',
        textContent: 'Too loud: it clipped. Redo it a little further from the mic.',
      }),
    );
  }
  if (quiet && !clipped && !recording) {
    card.append(
      el('div', {
        className: 'loud',
        textContent:
          'A bit quiet: your loudest should pass the dashed line. Redo it a little closer to the mic, or a little louder. Always quiet? Turn the microphone up in the computer’s sound settings.',
      }),
    );
  }
  if (error) card.append(el('div', { className: 'error', textContent: error }));
  const controls = el('div', { className: 'controls' });
  const label = recording
    ? '■ Stop'
    : take > state.takes
      ? 'Next line →'
      : state.takes === 1
        ? '● Record'
        : `● Record take ${String(take)}`;
  const button = el('button', {
    className: recording ? 'big recording' : take > state.takes ? 'big next' : 'big',
    textContent: label,
    onclick: big,
  });
  button.dataset['big'] = '';
  controls.append(button);
  const last = take - 1;
  if (!recording && last >= 1 && last <= saved) {
    controls.append(
      el('button', {
        textContent: `▶ Play take ${String(last)}`,
        onclick: () => {
          play(item.file, last);
        },
      }),
      el('button', {
        textContent: `↺ Redo take ${String(last)}`,
        onclick: () => {
          take = last;
          clipped = false;
          quiet = false;
          render();
        },
      }),
    );
  }
  card.append(controls);
  card.append(
    el(
      'div',
      { className: 'controls' },
      el('button', {
        textContent: '← Back',
        disabled: index === 0 || !!recording,
        onclick: () => {
          goTo(index - 1);
        },
      }),
      el('button', {
        textContent: 'Skip →',
        disabled: index >= v.items.length - 1 || !!recording,
        onclick: () => {
          goTo(index + 1);
        },
      }),
      el('span', { className: 'hint', textContent: 'Space starts and stops a take' }),
    ),
  );
  app.append(card);
}

function renderPick(): void {
  const v = voice();
  body.dataset['file'] = '';
  app.append(topBar(`Pick takes for ${v.label}`));
  if (!state.ffmpeg) {
    app.append(
      el('p', { className: 'error', textContent: 'ffmpeg isn’t installed: picking needs it.' }),
    );
  }
  if (error) app.append(el('p', { className: 'error', textContent: error }));
  // One press ships every take as it is (Brandon, Dec 20): the voice's lines with a take and not in
  // the game yet, each through the same /api/pick as a single pick.
  const waiting = asIsPicks(v.items, v.counts, v.shipped).length;
  const all = el('button', {
    className: 'big',
    textContent: `Use every take as is (${String(waiting)} to go in the game)`,
    disabled: !state.ffmpeg || waiting === 0 || batch?.running === true,
    onclick: () => void pickAll(),
  });
  all.dataset['all'] = '';
  app.append(all);
  if (batch) {
    app.append(
      el('p', {
        className: 'progress',
        textContent: batch.running
          ? `Putting lines in the game: ${String(batch.at)} of ${String(batch.of)}…`
          : '',
      }),
      ...batch.summary.map((line) => el('p', { className: 'hint', textContent: line })),
    );
  }
  const table = el('table');
  for (const [i, item] of v.items.entries()) {
    const count = v.counts[i] ?? 0;
    if (count === 0) continue;
    const row = el('tr');
    row.dataset['file'] = item.file;
    const actions = el('div', { className: 'row' });
    for (let n = 1; n <= count; n++) {
      actions.append(
        el('button', {
          textContent: `▶ ${String(n)}`,
          onclick: () => {
            play(item.file, n);
          },
        }),
      );
    }
    for (let n = 1; n <= count; n++) {
      const use = el('button', {
        textContent: `Use take ${String(n)}`,
        onclick: () => void pick(item.file, n),
      });
      use.dataset['use'] = String(n);
      actions.append(use);
    }
    row.append(
      el('td', { className: 'words', textContent: item.say }),
      el('td', { className: 'file', textContent: item.file }),
      el('td', {}, actions),
      el('td', { className: 'shipped', textContent: v.shipped[i] ? '✓ in the game' : '' }),
    );
    table.append(row);
  }
  app.append(table);
}

async function pick(file: string, n: number): Promise<void> {
  error = '';
  body.dataset['state'] = 'saving';
  const query = new URLSearchParams({ file, take: String(n) });
  const response = await fetch(`/api/pick?${query.toString()}`, { method: 'POST' });
  if (!response.ok) {
    const { error: why } = (await response.json()) as { error?: string };
    error = why ?? 'That didn’t work';
    body.dataset['state'] = 'error';
  } else body.dataset['state'] = 'saved';
  await refresh();
  render();
}

/** Ships every take of this voice as it is, one /api/pick after another, then says what it did. */
async function pickAll(): Promise<void> {
  if (batch?.running) return;
  const v = voice();
  await refresh();
  const fresh = voice();
  const todo = asIsPicks(fresh.items, fresh.counts, fresh.shipped);
  const none = fresh.counts.filter((n) => n === 0).length;
  batch = { at: 0, of: todo.length, running: true, summary: [] };
  body.dataset['batch'] = 'running';
  body.dataset['state'] = 'saving';
  const failed: string[] = [];
  let shipped = 0;
  let skipped = 0;
  for (const { file, take: n } of todo) {
    batch.at += 1;
    if (body.dataset['screen'] === 'pick' && voiceId === v.id) render();
    // (`unless-shipped`: if it got into the game since, the server leaves it be.)
    const query = new URLSearchParams({ file, take: String(n), 'unless-shipped': '' });
    try {
      const response = await fetch(`/api/pick?${query.toString()}`, { method: 'POST' });
      const result = (await response.json()) as { error?: string; skipped?: string };
      if (!response.ok) failed.push(`${file}: ${result.error ?? 'that didn’t work'}`);
      else if (result.skipped) skipped += 1;
      else shipped += 1;
    } catch {
      failed.push(`${file}: the recorder stopped answering`);
    }
  }
  await refresh();
  const already = fresh.shipped.filter(Boolean).length + skipped;
  batch = {
    at: todo.length,
    of: todo.length,
    running: false,
    summary: [
      `Done: ${String(shipped)} put in the game as they were.`,
      `${String(already)} already in the game (left alone); ${String(none)} with no take yet (skipped).`,
      ...failed.map((line) => `Didn’t work: ${line}`),
    ],
  };
  body.dataset['batch'] = 'done';
  body.dataset['state'] = failed.length > 0 ? 'error' : 'saved';
  if (body.dataset['screen'] === 'pick' && voiceId === v.id) render();
}

window.addEventListener('keydown', (event) => {
  if (event.code !== 'Space' || body.dataset['screen'] !== 'record') return;
  event.preventDefault();
  if (!event.repeat) big();
});

await refresh();
body.dataset['state'] = 'ready';
body.dataset['screen'] = 'voices';
render();
