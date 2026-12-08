import { Voice } from './audio/voice';
import { inTrough } from './core/water';
import { inFrame, sideOf } from './core/care';
import { mood, needs, type Mood } from './core/mood';
import { fromSave, toSave } from './core/save';
import { areaAt, standPoint } from './core/walk';
import {
  crossing,
  dress,
  isFull,
  jobDone,
  leave,
  newGame,
  sendToGround,
  sendToSpot,
  step,
  pour,
  salt,
  stroke,
  tossHay,
  pickApple,
  waterTree,
  touchUnicorn,
  turnValve,
  type GameState,
} from './core/state';
import { feedApple, fillBasket, holdApple, holdHand } from './core/treats';
import { loadGameData } from './data';
import { RanchView, type Tap } from './view/ranch';
import { Tray } from './view/tray';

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
// Try-on links: ?hair=, ?shirt=, ?horn=, ?frame= and ?look= (another unicorn from the herd, as her
// first one: ?look=midnight) start in those, for screenshots, tests and showing off an unlock.
// Names that aren't in the data are left out with a warning.
const tryOn = dress(
  state,
  {
    hair: params.get('hair') ?? undefined,
    shirt: params.get('shirt') ?? undefined,
    horn: params.get('horn') ?? undefined,
    frame: params.get('frame') ?? undefined,
    look: params.get('look') ?? undefined,
  },
  data,
);
state = tryOn.state;
if (tryOn.unknown.length > 0) console.warn(`Not in the data: ${tryOn.unknown.join(', ')}`);
// ?basket=red:3,green:2 puts those apples in her basket (to try apples she can't grow yet, or feed
// without picking first). Apples that aren't in the data are left out with a warning.
const basketLink = params.get('basket');
if (basketLink !== null) {
  const apples = Object.fromEntries(
    basketLink.split(',').map((item) => {
      const [name = '', count = '1'] = item.split(':');
      return [name, Number(count) || 0];
    }),
  );
  const filled = fillBasket(state, apples, data);
  state = filled.state;
  if (filled.unknown.length > 0) console.warn(`No such apples: ${filled.unknown.join(', ')}`);
}

// The voice: says a line at the moments in its list (placeholder chimes till the recordings land).
const voice = new Voice(data, state);

const view = await RanchView.create(host, data, state.unicorns[0]?.look ?? data.unicorn.start);
window.addEventListener('resize', () => {
  view.resize();
});

/**
 * A tap sends Lara there: to a spot, or to that patch of grass; a tap on the unicorn walks her over
 * to care for it, up close; a tap on the trough, to water. From the map, the camera swoops back
 * down to follow her. Up close, the view hands back her strokes, turns of the valve and the hose's
 * water. Test hook: <body>'s data-goal says what she
 * was sent to.
 */
view.listen({
  tap: (tap: Tap) => {
    // Crossing between the ranch and the orchard she walks the whole way: a tap does nothing till
    // she's there. A tap on the grass between them (it sends her nowhere) does nothing either.
    if (crossing(state)) return;
    const before = state;
    if (tap.kind === 'spot') state = sendToSpot(state, tap.spot, data);
    else if (tap.kind === 'unicorn') state = touchUnicorn(state, tap.index, data);
    else state = sendToGround(state, tap.at, data);
    if (tap.kind === 'ground' && state === before) return;
    document.body.dataset['goal'] = tap.kind === 'spot' ? tap.spot : tap.kind;
    view.setMode('follow');
    showMode();
  },
  stroke: (seconds: number) => {
    state = stroke(state, seconds, data);
  },
  turn: (radians: number) => {
    state = turnValve(state, radians, data);
  },
  pour: (at, seconds: number) => {
    state = pour(state, at, seconds, data);
  },
  toss: (at) => {
    state = tossHay(state, at, data);
  },
  waterTree: (at, seconds: number) => {
    state = waterTree(state, at, seconds, data);
  },
  pick: () => {
    state = pickApple(state, data);
  },
  // A good shake knocks one ripe apple loose, into her basket as a tap would pick it.
  shake: () => {
    state = pickApple(state, data);
  },
  feed: () => {
    state = feedApple(state, data);
  },
});

/** The care view's tool tray: what's in her hand (her hand, or an apple from her basket). */
const tray = new Tray(document.body, data, {
  hand: () => {
    state = holdHand(state);
  },
  apple: (apple: string) => {
    state = holdApple(state, apple);
  },
  grab: (x: number, y: number) => {
    view.grab(x, y);
  },
  drag: (x: number, y: number) => {
    view.drag(x, y);
  },
  release: (feed: boolean) => {
    view.release(feed);
  },
});

/**
 * The unicorn's tab, top left: its live portrait (the view draws it under the tab's window). A tap
 * opens its card (how it feels); a tap on the tab again, or anywhere else, closes it, and that tap
 * does nothing else. Test hook: <body>'s data-card is there while the card's open.
 */
const tab = document.getElementById('tab');
const card = document.getElementById('card');
const portraitWindow = document.getElementById('window');
if (!tab || !card || !portraitWindow) throw new Error('Missing #tab, #card or #window');
view.showPortrait(portraitWindow);
const nameTag = document.getElementById('name');
if (nameTag) nameTag.textContent = data.herd[state.unicorns[0]?.look ?? '']?.name ?? '';

/** The portrait tab in its frame's colours (from the palette), whenever the frame changes. */
let framed = '';
function showFrame(): void {
  if (!tab || state.frame === framed) return;
  const frame = data.frames[state.frame];
  if (!frame) return;
  const css = (key: string): string => `#${data.palette[key]?.toString(16).padStart(6, '0') ?? ''}`;
  tab.style.setProperty('--frame-face', css(frame.face));
  tab.style.setProperty('--frame-ring', css(frame.ring));
  framed = state.frame;
}
showFrame();
function openCard(open: boolean): void {
  if (!card || !tab) return;
  card.hidden = !open;
  tab.setAttribute('aria-expanded', String(open));
  if (open) document.body.setAttribute('data-card', '');
  else document.body.removeAttribute('data-card');
  // Filled in now, not on the next frame: its hooks never show the last time's.
  shownCard = '';
  showCard();
}
tab.addEventListener('click', () => {
  openCard(card.hidden !== false);
});
// A tap outside the card closes it, and goes no further (it doesn't send Lara off walking).
document.addEventListener(
  'pointerdown',
  (event) => {
    const target = event.target as Node | null;
    if (card.hidden || !target || card.contains(target) || tab.contains(target)) return;
    event.stopPropagation();
    event.preventDefault();
    openCard(false);
  },
  { capture: true },
);

/**
 * What each mood looks like on the card: a face, no words (Lara is only starting to read). A need
 * that's low shows as its bar turning red, and a pulsing red ring round its picture.
 */
const moodFace: Record<Mood, string> = {
  happy: '😊',
  thirsty: '🥺',
  hungry: '😋',
  lonely: '🤗',
  full: '🥰',
};
/**
 * Keeps the open card up to date (only when something on it changes). Test hook: the card's
 * data-water, data-food and data-love are its bars in hundredths, data-mood its mood.
 */
let shownCard = '';
function showCard(): void {
  if (!card || card.hidden) return;
  const feels = mood(state, 0, data);
  const bars = needs(state, 0, data);
  const water = Math.round(bars.water * 100);
  const food = Math.round(bars.food * 100);
  const love = Math.round(bars.love * 100);
  const now = [feels, water, food, love, bars.thirsty, bars.hungry, bars.lonely].join(' ');
  if (now === shownCard) return;
  shownCard = now;
  const set = (id: string, change: (el: HTMLElement) => void): void => {
    const el = document.getElementById(id);
    if (el) change(el);
  };
  set('face', (el) => (el.textContent = moodFace[feels]));
  set('water-need', (el) => el.classList.toggle('low', bars.thirsty));
  set('water-bar', (el) => (el.style.width = `${String(water)}%`));
  set('food-need', (el) => el.classList.toggle('low', bars.hungry));
  set('food-bar', (el) => (el.style.width = `${String(food)}%`));
  set('love-need', (el) => el.classList.toggle('low', bars.lonely));
  set('love-bar', (el) => (el.style.width = `${String(love)}%`));
  card.dataset['water'] = String(water);
  card.dataset['food'] = String(food);
  card.dataset['love'] = String(love);
  card.dataset['mood'] = feels;
}

/** The ✓ button: done caring, watering, hosing, haying or picking, back to walking round. */
doneButton.addEventListener('click', () => {
  state = leave(state, data);
});

/** The map button: the whole of the area she's in to tap on, or back to following Lara. */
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
 * Up close (caring, watering, hosing, haying or picking) the ✓ shows in place of the map button,
 * and pulses once the job's done (`jobDone`: full of love, a full trough or manger, no tree that
 * needs water, a tree picked bare; time to go and do something else). Test hooks, from the frame
 * the state says so: <body>'s data-caring is the unicorn she's with, data-full is there while it's
 * full of love, data-done while the ✓ pulses, data-watering while she's at the trough,
 * data-hosing at the orchard's tap, data-haying at the manger; data-trough and data-manger are how
 * full they are (in hundredths) and data-valve how far the valve she's at is open (likewise);
 * data-eating is there while the first unicorn eats hay; data-picking while she's at the apple
 * tree, data-apples is how many are ripe on it, data-tree-water how watered its roots are (in
 * hundredths) and data-basket how many apples she's picked (of its colour); data-held is what's in
 * her hand in the care view ("hand", or an apple's colour); data-area is the area she's in
 * ("ranch" or "orchard"), and data-crossing is there while she walks from one to the other.
 */
let shown: string | undefined;
function showCaring(): void {
  const full = state.caring !== null && isFull(state, state.caring);
  const done = jobDone(state);
  const trough = Math.round(state.trough * 100);
  const valve = Math.round(state.valve * 100);
  const manger = Math.round(state.manger * 100);
  const eating = state.unicorns[0]?.eating === true && state.manger > 0;
  const treeWater = Math.round(state.tree.water * 100);
  const basket = state.basket[data.ranch.spots.tree.apple] ?? 0;
  const area = areaAt(state.hero.at, data);
  const held = state.held.kind === 'apple' ? state.held.apple : state.held.kind;
  const now = [
    state.caring,
    full,
    done,
    state.watering,
    state.hosing,
    area,
    crossing(state),
    state.haying,
    trough,
    valve,
    manger,
    eating,
    state.picking,
    state.tree.apples,
    treeWater,
    basket,
    held,
  ].join(' ');
  if (now === shown) return;
  shown = now;
  const close =
    state.caring !== null || state.watering || state.hosing || state.haying || state.picking;
  if (doneButton) {
    doneButton.hidden = !close;
    doneButton.classList.toggle('done', done);
  }
  if (mapButton) mapButton.hidden = close;
  const tag = (name: string, value: string | null): void => {
    if (value === null) document.body.removeAttribute(`data-${name}`);
    else document.body.setAttribute(`data-${name}`, value);
  };
  tag('caring', state.caring === null ? null : String(state.caring));
  tag('full', full ? '' : null);
  tag('done', done ? '' : null);
  tag('watering', state.watering ? '' : null);
  tag('hosing', state.hosing ? '' : null);
  tag('area', area);
  tag('crossing', crossing(state) ? '' : null);
  tag('trough', String(trough));
  tag('valve', String(valve));
  tag('haying', state.haying ? '' : null);
  tag('manger', String(manger));
  tag('eating', eating ? '' : null);
  tag('picking', state.picking ? '' : null);
  tag('apples', String(state.tree.apples));
  tag('tree-water', String(treeWater));
  tag('basket', String(basket));
  tag('held', held);
}

/** Test hook: <body>'s data-thought is what the unicorn's thought bubble shows, while it does. */
let thinkingShown: string | null = null;
function showThinking(): void {
  const now = view.thinking;
  if (now === thinkingShown) return;
  thinkingShown = now;
  if (now === null) document.body.removeAttribute('data-thought');
  else document.body.setAttribute('data-thought', now);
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
    // Every voice line said so far: its id, when (s of play) and how it sounded.
    said: () => voice.said,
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
    // At the trough: the valve wheel's middle, and where to put a finger to aim the hose into the
    // trough's middle (its opening; the aim is a little above the finger).
    wheelAt: () => view.wheelOnScreen(),
    // Where the unicorn's muzzle is, against the trough and its water.
    noseInTrough: () => view.noseInTrough(state.trough),
    // A full trough, straight away (so a test of drinking needn't fill it first).
    fillTrough: () => {
      state = { ...state, trough: 1 };
    },
    // Where the hose's water lands, and whether the rules count it as in the trough.
    landing: () => {
      const { at, into } = view.landing();
      return { at, inTrough: into && inTrough([at[0], at[2]], data) };
    },
    // The trough this full (0 to 1), so a test can see it fill from there.
    setTrough: (level: number) => {
      state = { ...state, trough: level };
    },
    // Straight to the trough, in the water view (so a test of the valve needn't walk there).
    atTrough: () => {
      state = { ...leave(state, data), watering: true, valve: 0 };
      state = { ...state, hero: { ...state.hero, at: standPoint('trough', data), goal: null } };
    },
    // Straight to the manger, in the hay view (so a test of forking needn't walk there).
    atManger: () => {
      state = { ...leave(state, data), haying: true };
      state = { ...state, hero: { ...state.hero, at: standPoint('feed', data), goal: null } };
    },
    // The manger this full (0 to 1).
    setManger: (level: number) => {
      state = { ...state, manger: level };
    },
    // Straight to the apple tree, in the tree view.
    atTree: () => {
      state = { ...leave(state, data), picking: true };
      state = { ...state, hero: { ...state.hero, at: standPoint('tree', data), goal: null } };
    },
    // Straight to the orchard's tap, in the hose view (so a test of watering needn't walk there).
    atTap: () => {
      state = { ...leave(state, data), hosing: true, valve: 0 };
      state = { ...state, hero: { ...state.hero, at: standPoint('tap', data), goal: null } };
    },
    // Where the apple tree's canopy is on the screen (to shake it across).
    treeAt: () => view.treeOnScreen(),
    // Where Lara is on the ground (x, z), and a walk to a point there as a tap on it would send her.
    heroAt: () => state.hero.at,
    walkTo: (x: number, z: number) => {
      state = sendToGround(state, [x, z], data);
    },
    // The apple tree as the test needs it: its roots watered this much, these apples on it, and
    // grown this long (s) since watered.
    setTree: (water: number, apples: number, grownS = 0) => {
      state = { ...state, tree: { ...state.tree, water, grownS, apples } };
    },
    // Where an apple on the tree is on the screen (to tap it).
    appleAt: (index: number) => view.appleOnScreen(index),
    // Where to put a finger to aim the orchard's hose at the apple tree's roots.
    rootsAt: () => view.rootsFinger(),
    // The first unicorn as hungry as can be, and not thirsty (so a test of eating needn't wait).
    hungry: () => {
      state = {
        ...state,
        unicorns: state.unicorns.map((u, i) => (i === 0 ? { ...u, hunger: 1, thirst: 0 } : u)),
      };
    },
    // The first unicorn this lonely (0 to 1), and not thirsty or hungry (so a test of it wanting her
    // needn't wait minutes).
    setLoneliness: (level: number) => {
      state = {
        ...state,
        unicorns: state.unicorns.map((u, i) =>
          i === 0 ? { ...u, loneliness: level, thirst: 0, hunger: 0 } : u,
        ),
      };
    },
    // Where to put a finger to hold an apple at the unicorn's mouth, in the care view.
    mouthAt: () => view.mouthFinger(),
    // Where to put a finger to hold her fork's tines over a point in the manger's own frame (m):
    // the pile is at x = feed.pile.at.
    forkAt: (x: number, z: number) => view.forkFinger(x, z),
    // Where to put a finger to aim the hose at a point in the trough's own frame (m).
    aimAt: (x: number, y: number, z: number) => {
      const [sx, sy] = view.troughPointOnScreen(x, y, z);
      return [sx, sy + view.aimPx];
    },
    troughAt: () => {
      const [x, y] = view.troughOnScreen();
      return [x, y + view.aimPx];
    },
  });
}

// ?debug: testing tools, never in her game. A salt lick makes the unicorn as thirsty as can be.
const saltButton = document.getElementById('salt');
if (params.has('debug') && saltButton) {
  saltButton.hidden = false;
  saltButton.addEventListener('click', () => {
    state = salt(state, 0);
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
  tray.show(state);
  voice.hear(state);
  showCard();
  showFrame();
  if (state.elapsedS - savedAtS >= data.save.everyS) {
    savedAtS = state.elapsedS;
    save();
  }
  view.render(state, dtS);
  showThinking();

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
