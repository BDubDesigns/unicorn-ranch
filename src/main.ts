import { dress, newGame, sendToGround, sendToSpot, sendToUnicorn, step } from './core/state';
import { loadGameData } from './data';
import { RanchView, type Tap } from './view/ranch';

// Bad data throws here, at startup, with every problem listed.
const data = loadGameData();
const host = document.getElementById('app');
const mapButton = document.getElementById('map');
if (!host || !mapButton) throw new Error('Missing #app or #map');
const params = new URLSearchParams(location.search);

let state = newGame(data);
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
 * A tap sends Lara there: to a spot, up to the unicorn, or to that patch of grass. From the map,
 * the camera swoops back down to follow her. Test hook: <body>'s data-goal says where she's off to.
 */
view.listen((tap: Tap) => {
  if (tap.kind === 'spot') state = sendToSpot(state, tap.spot, data);
  else if (tap.kind === 'unicorn') state = sendToUnicorn(state, tap.index, data);
  else state = sendToGround(state, tap.at, data);
  document.body.dataset['goal'] = tap.kind === 'spot' ? tap.spot : tap.kind;
  view.setMode('follow');
  showMode();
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
