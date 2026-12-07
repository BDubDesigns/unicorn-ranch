import { dress, newGame, step } from './core/state';
import { loadGameData } from './data';
import { RanchView } from './view/ranch';

// Bad data throws here, at startup, with every problem listed.
const data = loadGameData();
const host = document.getElementById('app');
if (!host) throw new Error('Missing #app');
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
  state = step(state, dtS, data);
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
