import { newGame, step } from './core/state';
import { loadGameData } from './data';
import { DemoView } from './view/scene';

// Bad data throws here, at startup, with every problem listed.
const data = loadGameData();
const host = document.getElementById('app');
if (!host) throw new Error('Missing #app');

const view = new DemoView(host, data);
let state = newGame('demo');
let last = performance.now();
let ready = false;

window.addEventListener('resize', () => {
  view.resize();
});

function frame(now: number): void {
  state = step(state, (now - last) / 1000, data);
  last = now;
  view.render(state);
  // Test hook: set once the first frame is drawn (e2e/app.spec.ts waits for it).
  if (!ready) {
    ready = true;
    document.body.dataset['view'] = 'ready';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
