import { inFrame, sideOf } from './core/care';
import { fromSave, toSave } from './core/save';
import {
  dress,
  isFull,
  leaveCare,
  newGame,
  sendToGround,
  sendToSpot,
  step,
  stroke,
  touchUnicorn,
  type GameState,
} from './core/state';
import { loadGameData } from './data';
import { RanchView, type Tap } from './view/ranch';

// Bad data throws here, at startup, with every problem listed.
const data = loadGameData();
const host = document.getElementById('app');
const mapButton = document.getElementById('map');
const heartBadge = document.getElementById('hearts');
const doneButton = document.getElementById('done');
if (!host || !mapButton || !heartBadge || !doneButton) {
  throw new Error('Missing #app, #map, #hearts or #done');
}
const params = new URLSearchParams(location.search);

/**
 * The game this device was playing, or a fresh one: ?new starts over (and clears the save). A save
 * that doesn't fit the current game is thrown away, and why is logged.
 */
function load(): GameState {
  try {
    if (params.has('new')) localStorage.removeItem(data.save.key);
    const text = localStorage.getItem(data.save.key);
    if (text === null) return newGame(data);
    const loaded = fromSave(text, data);
    if ('state' in loaded) return loaded.state;
    console.info(`Save thrown away (it doesn't fit this version): ${loaded.problem}`);
  } catch (error) {
    console.info('No save on this device:', error);
  }
  return newGame(data);
}

/** Writes the save; a full or blocked storage just means no save this time. */
function save(): void {
  try {
    localStorage.setItem(data.save.key, toSave(state));
  } catch (error) {
    console.info('Could not save:', error);
  }
}

let state = load();
// Try-on links: ?hair=, ?shirt= and ?horn= start in those (for screenshots, tests and showing off
// an unlock). Names that aren't in the wardrobe are left out with a warning.
const tryOn = dress(
  state,
  {
    hair: params.get('hair') ?? undefined,
    shirt: params.get('shirt') ?? undefined,
    horn: params.get('horn') ?? undefined,
  },
  data,
);
state = tryOn.state;
if (tryOn.unknown.length > 0) console.warn(`Not in the wardrobe: ${tryOn.unknown.join(', ')}`);

const view = await RanchView.create(host, data);
window.addEventListener('resize', () => {
  view.resize();
});

/**
 * A tap sends Lara there: to a spot, or to that patch of grass; a tap on the unicorn walks her over
 * to care for it, up close. From the map, the camera swoops back down to follow her. In the care
 * view, each stroke of her hand along it is a stroke. Test hook: <body>'s data-goal says what she
 * was sent to.
 */
view.listen({
  tap: (tap: Tap) => {
    if (tap.kind === 'spot') state = sendToSpot(state, tap.spot, data);
    else if (tap.kind === 'unicorn') state = touchUnicorn(state, tap.index, data);
    else state = sendToGround(state, tap.at, data);
    document.body.dataset['goal'] = tap.kind === 'spot' ? tap.spot : tap.kind;
    view.setMode('follow');
    showMode();
  },
  stroke: (seconds: number) => {
    state = stroke(state, seconds, data);
  },
});

/** The ✓ button: done caring, back to the ranch. */
doneButton.addEventListener('click', () => {
  state = leaveCare(state, data);
});

/** The map button: the whole ranch to tap on, or back to following Lara. */
function showMode(): void {
  const map = view.mode === 'map';
  mapButton?.setAttribute('aria-label', map ? 'Back to Lara' : 'Map');
  if (mapButton) mapButton.textContent = map ? '🔍' : '🗺️';
}
mapButton.addEventListener('click', () => {
  view.setMode(view.mode === 'map' ? 'follow' : 'map');
  showMode();
});
showMode();

/**
 * In the care view the ✓ shows in place of the map button, and pulses once the unicorn is full of
 * love (time to go and do something else). Test hooks: <body>'s data-caring is the unicorn she's
 * with (gone on the ranch), and data-full is there while it's full, from the frame the state says.
 */
let caringShown: string | undefined;
function showCaring(): void {
  const full = state.caring !== null && isFull(state, state.caring);
  const now = `${String(state.caring)} ${String(full)}`;
  if (now === caringShown) return;
  caringShown = now;
  const caring = state.caring !== null;
  if (doneButton) {
    doneButton.hidden = !caring;
    doneButton.classList.toggle('full', full);
  }
  if (mapButton) mapButton.hidden = caring;
  const tags = document.body.dataset;
  if (caring) tags['caring'] = String(state.caring);
  else delete tags['caring'];
  if (full) tags['full'] = '';
  else delete tags['full'];
}

/** The hearts she's given, shown in the corner. Test hook: <body>'s data-hearts. */
let heartsShown = -1;
function showHearts(): void {
  const hearts = state.unicorns.reduce((sum, unicorn) => sum + unicorn.hearts, 0);
  if (hearts === heartsShown) return;
  const first = heartsShown < 0;
  heartsShown = hearts;
  if (heartBadge) heartBadge.textContent = `❤️ ${String(hearts)}`;
  document.body.dataset['hearts'] = String(hearts);
  // Saved the moment she earns one, so a heart is never lost.
  if (!first) save();
}

// The save: every few seconds while playing, and whenever the game goes to the background.
let savedAtS = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') save();
});
window.addEventListener('pagehide', save);

// ?test: hooks for the end-to-end tests: where the unicorn is on the screen, and where to put a
// finger to stroke its side in the care view (her hand is drawn a little above the finger).
if (params.has('test')) {
  Object.assign(window, {
    unicornOnScreen: () => (state.unicorns[0] ? view.screenOf(state.unicorns[0].at) : null),
    strokeAt: () => {
      const unicorn = state.unicorns[0];
      if (!unicorn) return null;
      // Its neck, on her side.
      const [x, y] = view.screenOf(
        inFrame(unicorn, 0.15 * sideOf(unicorn, state.hero.at), 0.7),
        1.1,
      );
      return [x, y + data.camera.hand.liftPx];
    },
  });
}

// ?hud: frame rate and what each frame costs, for checks on a budget phone.
const hud = params.has('hud') ? document.createElement('div') : undefined;
if (hud) {
  hud.id = 'hud';
  document.body.appendChild(hud);
}
let frames = 0;
let since = performance.now();
let fps = 0;

let last = performance.now();
let ready = false;
function frame(now: number): void {
  const dtS = Math.min(Math.max((now - last) / 1000, 0), data.timing.maxStepS);
  last = now;
  const going = state.hero.goal;
  state = step(state, dtS, data);
  // Test hook: data-arrived names the spot she got to (or the kind of place), the frame she does.
  if (going && !state.hero.goal) {
    document.body.dataset['arrived'] = document.body.dataset['goal'] ?? '';
  }
  showHearts();
  showCaring();
  if (state.elapsedS - savedAtS >= data.save.everyS) {
    savedAtS = state.elapsedS;
    save();
  }
  view.render(state, dtS);

  if (hud) {
    frames++;
    if (now - since >= 1000) {
      fps = (frames * 1000) / (now - since);
      frames = 0;
      since = now;
    }
    const { calls, triangles, pixelRatio } = view.stats;
    hud.textContent = `${data.hero.name} · ${fps.toFixed(0)} fps · ${String(calls)} draws · ${String(triangles)} tris · ${pixelRatio.toFixed(2)}x`;
  }
  // Test hook: set once the first frame is drawn (the e2e tests wait for it).
  if (!ready) {
    ready = true;
    document.body.dataset['view'] = 'ready';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
