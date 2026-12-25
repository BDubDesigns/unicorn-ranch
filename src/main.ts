import { mountDebugMenu } from '@qcfailed/kit/debug-menu';
import { buildLabel } from '@qcfailed/kit/logs';
import { startLogger } from '@qcfailed/kit/logs/browser';
import { FrameRecorder } from '@qcfailed/kit/perf';
import { Voice } from './audio/voice';
import { fillRate } from './audio/sounds';
import { keepFullscreen } from './offline/fullscreen';
import { startHomeApp } from './offline/register';
import { EventWatcher, screenOf } from './core/events';
import { inTrough } from './core/water';
import { newWhinnies, stepWhinnies, whinnyPitch } from './core/whinny';
import { inFrame, sideOf } from './core/care';
import { buildings } from './core/door';
import {
  asking,
  choicesFor,
  nextLessonOn,
  quickLessons,
  starReady,
  sumOf,
  wordOf,
} from './core/lesson';
import { Rng } from './core/rng';
import { mood, needs, type Mood } from './core/mood';
import { fromSave, saveVersion, toSave } from './core/save';
import { areaAt, spotPoint, standPoint } from './core/walk';
import type { Point } from './core/route';
import { growPlot, growTree } from './core/orchard';
import {
  anotherLesson,
  atPlot,
  coverPlot,
  chooseSticker,
  closeBook,
  closePrize,
  untiePrize,
  crossing,
  digPlot,
  doorOf,
  doorSoundsOf,
  dress,
  giveCropSeeds,
  giveSeed,
  ripeTree,
  pickingColour,
  pickingTree,
  plotStand,
  sendToPlot,
  sowSeed,
  holdShovel,
  isFull,
  jobDone,
  leave,
  leaveSchool,
  liftSticker,
  newGame,
  openBook,
  pause,
  placeSticker,
  putStickerBack,
  resume,
  sendToGround,
  sendToSpot,
  startLesson,
  step,
  tapAnswer,
  tapPicture,
  placeTile,
  tapStar,
  pour,
  salt,
  sprayOn,
  stroke,
  tossHay,
  pickApple,
  waterTree,
  touchUnicorn,
  touchWild,
  turnValve,
  type GameState,
} from './core/state';
import {
  archPoint,
  brides,
  closeArch,
  addFoal,
  besideParent,
  looksOf,
  newFoal,
  openArch,
  pickBride,
  placeGarland,
  quickWedding,
  weddingLine,
} from './core/wedding';
import { comeToFence, feedWild, join, wildStand } from './core/wild';
import { openedOn, withHolidayShirts, withHolidayUmbrellas } from './core/holidays';
import { greetingDue, seasonFor, snowfall, withSeason } from './core/seasons';
import { isDateKey, localToday, todayOf } from './core/today';
import {
  freeToLook,
  gloom,
  liftShare,
  newWeather,
  noWeather,
  rainbowNow,
  rainbowShown,
  rainfall,
  rainNow,
  rainOn,
  saysRainbow,
  stepWeather,
} from './core/weather';
import { newReactions, stepReactions } from './core/reactions';
import {
  grantUmbrellas,
  heldAtMirror,
  stepUmbrella,
  umbrellaFrame,
  wantsUmbrella,
  type UmbrellaFrame,
  type UmbrellaPlace,
} from './core/umbrella';
import { brush, holdBrush } from './core/brush';
import { feedTreat, fillBasket, holdTreat, holdHand } from './core/treats';
import { keepReward, meter, putBack, withHearts } from './core/levels';
import {
  keepName,
  nameAll,
  nameChoice,
  nameOf,
  openNaming,
  pickName,
  unnamed,
} from './core/naming';
import { guideCue, guideLines, quickGuides, seeing } from './core/guides';
import { inviteLines } from './core/invites';
import {
  comingIn,
  firstIndex,
  gateSounds,
  openingBusy,
  openingLines,
  quickOpening,
  startOpening,
} from './core/opening';
import {
  chooseAtMirror,
  forwardToMirror,
  insideStable,
  isInside,
  stepForward,
  stepOut,
  touchMirror,
  wearAtMirror,
} from './core/stable';
import { besideBarn, chooseRest, closeRestCard, isFoal, sendOutside } from './core/barn';
import { guestLook, guestsToCome, guestUnicorn, mostGuests, withGuests } from './core/guests';
import {
  grantCloset,
  insideHome,
  isHome,
  lookInMirror,
  stepOutOfHome,
  wearAtHome,
  type OutfitChoice,
} from './core/home';
import { twirlTurn } from './core/twirl';
import { fadePhase, stepMirrorFade } from './core/mirrorFade';
import {
  cropStage,
  cropThirsty,
  harvest,
  insideGreenhouse,
  isInGreenhouse,
  plantSeed,
  quickCrops,
  growWatered,
  readyBeds,
  readyCount,
  stepOutOfGreenhouse,
  waterSpot,
} from './core/greenhouse';
import { guideIds, loadGameData } from './data';
import { BackGuard } from '@qcfailed/kit/back-guard';
import { fitText } from './view/fitText';
import { cssColour, frameImage } from './view/frameArt';
import { LevelCard } from './view/levelCard';
import { RestCard } from './view/restCard';
import { SeasonCard } from './view/seasonCard';
import { SettingsCard } from './view/settingsCard';
import { fromSettings, stepAim, toSettings, volumeLevels, type Settings } from './core/settings';
import { mixer } from './audio/mixer';
import { ArchCard } from './view/archCard';
import { PhotoCard, SnapCard } from './view/photoCard';
import { closePhoto, openPhoto, takePhoto } from './core/photos';
import { GrownCard } from './view/grownCard';
import { closeGrownUp, quickGrowth } from './core/growing';
import { NamingCard } from './view/namingCard';
import { unicornPicks } from './view/mirrorTools';
import { OutfitShelves, outfitPicks } from './view/outfits';
import { umbrellaPicture } from './view/umbrellaPicture';
import { MirrorPicker } from './view/picker';
import { arrowStyle, styleArrow } from './view/scrollArrows';
import { PerfTour } from './view/perfTour';
import type { Screen } from './data/logs';
import { RanchView, type Tap } from './view/ranch';
import { StarSwoop } from './view/starSwoop';
import { StickerBook } from './view/stickerBook';
import { TurnMe } from './view/turnMe';
import { shapePage as fitPage } from './view/page';
import { titleScreen } from './view/title';
import { tourAt } from './core/tour';
import { WordLesson } from './view/wordLesson';
import { brushIcon, Tray } from './view/tray';

const params = new URLSearchParams(location.search);
// The title screen (queue 30), up since boot.ts: the game's code is in, its first part of the bar.
// Null in a test that skips it (?test without ?title).
const title = titleScreen();
title?.done('code');
// Bad data throws here, at startup, with every problem listed. ?quick (a test hook) paces lessons,
// weddings and the opening's waits faster.
const paced = params.has('quick')
  ? quickGuides(quickOpening(quickWedding(quickLessons(loadGameData()))))
  : loadGameData();
// ?grow=40: foals grow up in that many seconds of play (to try growing up, and test it), the same
// three steps.
const growLink = Number(params.get('grow'));
const grown = growLink > 0 ? quickGrowth(paced, growLink) : paced;
// ?quickgrow: the greenhouse's crops grow at `greenhouse.quick` of their pace (a test hook, and to
// try a whole crop in a few seconds).
const loaded = params.has('quickgrow') ? quickCrops(grown) : grown;
// ?guests=3: her two out (Midnight befriended) and three stand-in unicorns resting in the barn's
// stalls, and ?arrive: one more arriving on the ranch now as a new friend (the "who goes to rest?" card follows, with two out), for the
// barn's tests and screenshots, and to try it (queue 10: today she can only have two). Stand-ins
// aren't real unicorns, so a game with them is a sandbox: it starts fresh and never saves, and her
// own save is left as it was.
const guests = Math.min(mostGuests, Math.max(0, Math.floor(Number(params.get('guests')) || 0)));
const arriving = params.has('arrive');
// ?family: as ?guests=2, with the two resting stand-ins sisters (grown foals of her first and
// Midnight, who are married), to try the wedding's "family can't marry" (queue 24).
const kin = params.has('family');
// ?foal: her first and Midnight married, their foal following her first (queue 26), to try
// growing up without a wedding first (add &grow=40 to see it grow).
const withFoal = params.has('foal');
// ?photos (or ?photos=2): her first and Midnight married, their foal, and their family photo on her
// room's wall; =2 adds a second family (two stand-ins married, their grown foal, all resting in the
// barn) and its photo: to see the photo wall and the married ones in the arch's picker at once
// (Brandon, Dec 11). With ?named, all named. Like the stand-ins, it never saves.
const photoLink = params.has('photos')
  ? Math.min(2, Math.max(1, Math.floor(Number(params.get('photos')) || 1)))
  : 0;
// ?perf: the frame-rate tour (view/perfTour.ts), for a budget phone nobody's holding. Like the
// stand-ins, a sandbox: it never saves.
const perfLink = params.has('perf');
const sandbox = params.has('guests') || arriving || kin || withFoal || photoLink > 0 || perfLink;
const guestCount = Math.max(guests, kin ? 2 : 0, photoLink === 2 ? 3 : 0);
// The season (core/seasons.ts, data/seasons.ts): from Dec 15 to Jan 2 the ranch is dressed for
// Christmas, by the calendar and nothing saved. In the tests (?test, ?notitle), the ?perf tour and
// the stand-ins' sandbox there's none unless a day or the link names one: ?today=2026-12-25 plays as
// that day, ?season=christmas forces it (and ?season=off forbids it, whatever the day). Set before
// the first frame, so its shaders are compiled behind the title. ?snow=<0 to 1> forces how hard it
// snows (to look at), ?greeting=off keeps the greeting card away (tests that tap the ranch).
const season = seasonFor(
  params,
  params.has('test') || params.has('notitle') || perfLink || sandbox,
  loaded,
);
// (Chosen before the data's final form: a season's tree and snowman are solid, and the walking
// rules read that off the data, see `withSeason`.)
const data = withSeason(
  withHolidayUmbrellas(
    withHolidayShirts(
      sandbox ? withGuests(loaded, guestCount + (arriving ? 1 : 0)) : loaded,
      params.get('holidayshirts'),
    ),
    params.get('holidayumbrellas'),
  ),
  season,
);
// The first wild unicorn to come (Midnight): her friend in the stand-ins' sandbox and the tests.
const firstWild = data.wild.arrivals[0]?.look ?? '';
// The playtest log (qc-kit's logs): kept on this device, sent from the grown-ups' menu. JS errors
// are logged with the screen she was on (`screenNow`, once the view's up).
const build = buildLabel(import.meta.env.VITE_BRANCH, import.meta.env.VITE_COMMIT);
let screenNow = (): string => 'loading';
const logger = await startLogger({
  dbName: data.logs.dbName,
  keepEvents: data.logs.keepEvents,
  build,
  start: { save: saveVersion, link: location.search, sandbox },
  screen: () => screenNow(),
});
// The home-screen app (queue 32): how it's being shown is logged, and its offline cache registered;
// in a browser tab, her taps take it full screen.
keepFullscreen(logger, startHomeApp(logger, params), data.app.fullscreenOnTap, params);
const host = document.getElementById('app');
const mapButton = document.getElementById('map');
const heartBadge = document.getElementById('hearts');
const doneButton = document.getElementById('done');
if (!host || !mapButton || !heartBadge || !doneButton) {
  throw new Error('Missing #app, #map, #hearts or #done');
}
// The guides' green cue on a page button is the shared glow's colour (queue 40).
document.documentElement.style.setProperty(
  '--guide-glow',
  `#${(data.palette[data.scene.glow.colour] ?? 0).toString(16).padStart(6, '0')}`,
);
/**
 * "Turn me", the fallback for a phone on its side if playing sideways doesn't work out (off in the
 * data; ?turnme switches it on, to try it).
 */
const turnMe = new TurnMe(document.body, data);
const turnMeOn = data.scene.page.turnMe.on || params.has('turnme');
/** The page's shape, kept up as the phone turns or the window's resized (view/page.ts). */
function shapePage(): void {
  const shape = fitPage(data.scene.page);
  turnMe.show(turnMeOn && shape.phoneSideways);
}
shapePage();

/**
 * The game this device was playing, or a fresh one: ?new starts over (and clears the save). A save
 * that doesn't fit the current game is thrown away, and why is logged.
 */
function load(): GameState {
  try {
    if (sandbox) {
      logger.log('save.sandbox');
      return newGame(data);
    }
    if (params.has('new')) {
      localStorage.removeItem(data.save.key);
      logger.log('save.cleared');
    }
    const text = localStorage.getItem(data.save.key);
    if (text === null) {
      logger.log('save.new');
      return newGame(data);
    }
    const loaded = fromSave(text, data);
    if ('state' in loaded) {
      logger.log('save.loaded', { bytes: text.length, playedS: Math.round(loaded.state.elapsedS) });
      return loaded.state;
    }
    logger.log('save.discarded', { problem: loaded.problem });
  } catch (error) {
    logger.log('save.failed', { when: 'load', error: String(error) });
  }
  return newGame(data);
}

/**
 * Writes the save; a full or blocked storage just means no save this time (logged the first time,
 * not every few seconds after).
 */
let saveFailed = false;
/** Leaving for a fresh game or a restored one (queue 44): nothing's written over it on the way. */
let leaving = false;
function save(): void {
  if (leaving) return;
  // (Nor behind the title: the game stands still till she presses Play. Nor while she's walking in
  // by the gate, off the ranch: the opening plays again from the start.)
  if (sandbox || behindTitle() || comingIn(state)) return;
  try {
    localStorage.setItem(data.save.key, toSave(state));
  } catch (error) {
    if (!saveFailed) logger.log('save.failed', { when: 'save', error: String(error) });
    saveFailed = true;
  }
}

let state = load();

/**
 * Her settings (the ⚙️ card, queue 43), kept on this device under their own key, apart from the
 * save: ?new, starting over or a save that doesn't fit never touches them. One that doesn't fit
 * falls back to its default on its own (logged). ?aim=<0 to most> sets the aim for this visit (for
 * try-links, tests and screenshots), kept only if she then moves the slider.
 */
function loadSettings(): Settings {
  let text: string | null = null;
  try {
    text = localStorage.getItem(data.settings.key);
  } catch (error) {
    logger.log('settings.failed', { when: 'load', error: String(error) });
  }
  const { settings, problems } = fromSettings(text, data);
  if (problems.length > 0) logger.log('settings.discarded', { problems: problems.join(', ') });
  const aim = params.get('aim');
  if (aim !== null && aim !== '') settings.aim = stepAim(Number(aim), data);
  logger.log('settings.loaded', { ...settings, kept: text !== null });
  return settings;
}
/** Her volumes (queue 44) into the mixer: every sound of each kind plays through its slider. */
function mixSettings(): void {
  mixer.set(volumeLevels(settings), data.settings.volume.curve);
}
function keepSettings(): void {
  try {
    localStorage.setItem(data.settings.key, toSettings(settings));
  } catch (error) {
    logger.log('settings.failed', { when: 'save', error: String(error) });
  }
}
let settings = loadSettings();
mixSettings();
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
// ?tangled: her unicorns just tangled enough to want brushing, as when they first ask (25% left),
// straight away (to try brushing without waiting ten minutes: brushed to full, three hearts).
if (params.has('tangled')) {
  const { messy } = data.brush.tangles;
  state = { ...state, unicorns: state.unicorns.map((u) => ({ ...u, tangles: messy })) };
}
/** She's at the trough, in the water view, its valve shut (the ?trough link and the test hook). */
function atTrough(s: GameState): GameState {
  const there = { ...leave(s, data), watering: true, valve: 0 };
  return { ...there, hero: { ...there.hero, at: standPoint('trough', data), goal: null } };
}
// ?trough: straight to the trough, nearly empty, her unicorns not thirsty (to hear the hose's water
// on the grass, into the trough as it fills, and full, without walking there or a unicorn drinking).
if (params.has('trough')) {
  state = atTrough({
    ...state,
    trough: 0.05,
    unicorns: state.unicorns.map((u) => ({ ...u, thirst: 0 })),
  });
}
// ?closet=loose,sunny puts those hair styles and shirts in her closet, as the sticker book's rows
// would (to try her mirror at home without filling rows first); write hair:name or shirt:name if a
// name is both; ?closet=all puts in every one there is. Names that aren't in the wardrobe are left out with a warning.
const closetLink = params.get('closet');
if (closetLink !== null) {
  const granted = grantCloset(
    state.closet,
    closetLink.split(',').filter((name) => name !== ''),
    data,
  );
  state = { ...state, closet: granted.closet };
  if (granted.unknown.length > 0)
    console.warn(`Not in the wardrobe: ${granted.unknown.join(', ')}`);
}
// ?umbrellas=all puts every umbrella design in her closet (or name some: umbrella-halloween-1,...) to
// try them at her mirror; ?umbrella=umbrella-halloween-1 puts that one in and has her carrying it
// (with ?weather=rain, to see it up). Names that aren't in the wardrobe are left out with a warning.
// ?umbrellacycle (or ?umbrellacycle=5, seconds) gives her every design and changes the one she carries
// to the next every few seconds, naming it at the top of the screen: to see them all in the rain
// (with ?weather=rain) without the mirror.
const umbrellaCycle = params.has('umbrellacycle')
  ? Math.max(1, Number(params.get('umbrellacycle')) || 4)
  : null;
const umbrellasLink = umbrellaCycle === null ? params.get('umbrellas') : 'all';
const umbrellaLink = params.get('umbrella');
if (umbrellasLink !== null || umbrellaLink !== null) {
  const names = [...(umbrellasLink ?? '').split(','), umbrellaLink ?? ''].filter((n) => n !== '');
  const granted = grantUmbrellas(state.closet, names, data);
  state = { ...state, closet: granted.closet };
  if (umbrellaLink !== null && granted.closet.umbrellas.includes(umbrellaLink)) {
    state = { ...state, hero: { ...state.hero, umbrella: umbrellaLink } };
  }
  if (granted.unknown.length > 0) console.warn(`No such umbrella: ${granted.unknown.join(', ')}`);
}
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

// ?carrots: every spot in the greenhouse's carrot bed planted and ready to tug (queue 34), to try
// tugging, her basket of carrots and Sunnysnap at the fence without growing them first; and
// ?strawberries the same for the strawberry bed (queue 35): bushes of ripe berries to tap off, and
// Berrybelle. Each gives her that crop's seeds too, as if won in the sticker book (queue 41).
if (params.has('carrots')) {
  state = { ...giveCropSeeds(state, 'carrot', data), beds: readyBeds(data, 'carrot', state.beds) };
}
if (params.has('strawberries')) {
  state = giveCropSeeds(state, 'strawberry', data);
  state = { ...state, beds: readyBeds(data, 'strawberry', state.beds) };
}
// ?cropseeds: every crop's seeds won, their baskets on the greenhouse's bench (queue 41: a fresh
// game's bench is bare till the sticker book gives them), to plant without filling rows first;
// ?cropseeds=carrot only those. Crops with no seed basket are left out with a warning.
const cropSeedsLink = params.get('cropseeds');
if (cropSeedsLink !== null) {
  const all = data.greenhouse.beds.map((bed) => bed.crop);
  const named = cropSeedsLink.split(',').filter((c) => c !== '');
  for (const crop of named.length > 0 ? named : all) {
    const was = state;
    state = giveCropSeeds(state, crop, data);
    if (state === was && !was.cropSeeds.includes(crop)) console.warn(`No seeds of ${crop}`);
  }
}

// ?seed=green (or ?seed=green,golden) gives her those seeds to plant, as the sticker book's row
// prizes will (one of each colour, none she's planted already). Seeds that aren't in the data are
// left out with a warning.
const seedLink = params.get('seed');
if (seedLink !== null) {
  for (const seed of seedLink.split(',').filter((s) => s !== '')) {
    if (!data.planting.seeds.includes(seed)) console.warn(`No such seed: ${seed}`);
    state = giveSeed(state, seed, data);
  }
}

// ?tree=green: a green tree grown in the first bare plot, its apples ripe to pick (to try what the
// first pick of that colour brings, Cotton Candy, without planting and waiting; ?tree=golden brings
// Honeydrop). ?friends=midnight (or ?friends=midnight,cottonCandy): those wild unicorns already
// befriended, out on the ranch (the "who goes to rest?" card follows with more than two out). Names that aren't in the data are left
// out with a warning.
const treeLink = params.get('tree');
if (treeLink !== null) {
  for (const seed of treeLink.split(',').filter((s) => s !== '')) {
    const grown = ripeTree(state, seed, data);
    if (grown === state) console.warn(`?tree=${seed}: no such seed, planted already or no room`);
    state = grown;
  }
}
const friendsLink = params.get('friends');
if (friendsLink !== null) {
  for (const look of friendsLink.split(',').filter((s) => s !== '')) {
    const came = comeToFence(state, look, data);
    if (came === state) console.warn(`?friends=${look}: not a wild one that could come now`);
    else state = join(came, data);
  }
}

// ?hearts=34 gives her first unicorn that many hearts, at the level they reach and wearing all it's
// earned (no celebrations), so the levels near the top can be tried straight away: one more heart
// and it goes up.
const heartsLink = Number(params.get('hearts'));
if (params.has('hearts') && Number.isInteger(heartsLink) && heartsLink >= 0) {
  state = {
    ...state,
    unicorns: state.unicorns.map((u, i) => (i === 0 ? withHearts(u, heartsLink, data) : u)),
  };
}

// ?stars=6: that many gold stars waiting to go in her sticker book (opened from the 📖 in class), to
// reach a row's prize without that many lessons first (queue 41: row 2's carrot seeds at 6).
const starsLink = Number(params.get('stars'));
if (params.has('stars') && Number.isInteger(starsLink) && starsLink >= 0) {
  state = { ...state, school: { ...state.school, stars: state.school.stars + starsLink } };
}

// ?lesson=spelling (any rung's id: first-sounds, reading, spelling, add-5…): her next lesson is
// that subject, on that rung, so Brandon can try each step on his phone straight away.
const lessonLink = params.get('lesson');
if (lessonLink) {
  const school = nextLessonOn(state.school, lessonLink, data);
  if (school) state = { ...state, school };
  else console.warn(`?lesson=${lessonLink}: no rung called that`);
}

// ?named (or ?named=dewdrop, an id in naming.names): her first unicorn already named, with no naming
// card (the list's first name if that's not in it), for tests and screenshots. A real new game
// shows the card.
if (params.has('named')) state = nameAll(state, params.get('named') || null, data);

// The voice: says a line at the moments in its list, and the unicorns ask for what they need
// (text-to-speech or placeholder chimes till the recordings land).
const voice = new Voice(data, state, logger);

// The stand-ins (see ?guests): with her two out (Midnight befriended, as after M2), resting in the
// barn, a stall each, and one arriving by the barn.
if (sandbox) {
  state = join(comeToFence(state, firstWild, data), data);
  const coming = guestsToCome(state, data);
  for (const guest of coming.slice(0, guestCount)) {
    state = { ...state, barn: [...state.barn, guestUnicorn(guest, [0, 0], 0, data)] };
  }
  if (kin) {
    const first = data.unicorn.start;
    const sisters = coming.slice(0, 2).flatMap((guest) => {
      const look = guestLook(guest);
      const looks = data.herd[look];
      const parents: [string, string] = [first, firstWild];
      return looks ? [newFoal(look, looks, parents, data.foals.switchS.min, data, true)] : [];
    });
    state = { ...state, foals: sisters };
  }
  if (withFoal || photoLink > 0) {
    const first = state.unicorns.find((u) => u.look === data.unicorn.start);
    // Standing at her first's shoulder, where it walks (not trotting over to it as the game starts).
    const spot = first ? besideParent(first, first, state.hero.at, data.foals.small, data) : null;
    const at: [number, number] = spot ? [spot[0], spot[1]] : [0, 0];
    const added = addFoal(state, data.unicorn.start, firstWild, at, first?.heading ?? 0, data);
    if (added) state = added.state;
    // Named (with ?named) the list's second name, not her first unicorn's.
    const second = data.naming.names[1]?.id ?? null;
    if (params.has('named')) state = nameAll(state, second, data);
    // Their family photo, as the wedding would have taken it.
    const foal = added?.look;
    if (photoLink > 0 && foal) state = takePhoto(state, data.unicorn.start, firstWild, foal, data);
  }
  if (photoLink === 2) {
    // Two of the stand-ins resting married, the third their grown foal (resting too), and its photo.
    const [a, b, c] = coming.slice(0, 3).map(guestLook);
    const looks = c === undefined ? undefined : data.herd[c];
    if (a && b && c && looks) {
      const grown = newFoal(c, looks, [a, b], data.foals.switchS.min, data, true);
      state = takePhoto({ ...state, foals: [...state.foals, grown] }, a, b, c, data);
    }
  }
  const next = coming[guestCount];
  if (arriving && next !== undefined) {
    const friend = guestUnicorn(next, besideBarn(data), 0, data);
    state = { ...state, unicorns: [...state.unicorns, friend] };
  }
}

// The holidays since she last played (queue 53, Brandon, Dec 17: "she will unlock them if she
// plays again after those holidays happen"): their shirts go in her closet, to be unboxed as
// presents once she's free on the ranch (core/holidays.ts, core/gifts.ts). Her first game, or one
// that's never been opened before, just notes today. In the tests (?test), the ?perf tour and the
// stand-ins' sandbox, none is checked unless ?today is given (they stay as they were), as the
// weather is off there. ?today=2027-11-01 plays as if it were that day (to try a holiday, and the
// tests), and ?since=2026-12-17 as if she'd last played then; neither is kept in the save (it keeps
// the real day), so trying one can't leave her game dated in the future.
const todayLink = params.has('today');
if (todayLink || !(params.has('test') || perfLink || sandbox)) {
  const realSince = state.lastOpened;
  const sinceLink = params.get('since');
  if (todayLink && sinceLink !== null && isDateKey(sinceLink)) {
    state = { ...state, lastOpened: sinceLink };
  }
  const today = todayOf(params);
  const since = state.lastOpened;
  const opened = openedOn(state, today, data);
  state = todayLink ? { ...opened.state, lastOpened: realSince ?? localToday() } : opened.state;
  logger.log('holidays.opened', { today, since, unlocked: opened.unlocked });
}
// The opening (queue 31): a new game plays it first (after Play), from outside the gate; ?opening
// plays it again on any save. A test or screenshot link that names her unicorn (?named), skips it
// (?opened) or is a sandbox counts it as played.
if (params.has('named') || params.has('opened') || sandbox) state = { ...state, opened: true };
if (params.has('opening') || !state.opened) {
  // A first game: the needs after it are taught the first time each comes up (queue 39).
  if (!state.opened) state = { ...state, taught: [] };
  state = startOpening(state, data);
  logger.log('opening.start', { replay: state.opened });
}
// ?guide=hay (or brush): that need's guide is next, its turn come; ?guide=orchard (or another
// place, queue 40): that place's plays the next time she's there; ?guide=book,prize: those two
// (test and screenshot links).
const guideLinks = (params.get('guide') ?? '').split(',');
if (guideIds.some((id) => guideLinks.includes(id))) {
  const taught = guideIds.filter((id) => !guideLinks.includes(id));
  state = { ...state, opened: true, taught, freeS: data.guides.gapS };
}

// Her unicorns (out, and resting in the barn), and the wild ones that may come to the fence (ready
// for when they do).
const mine = [...state.unicorns, ...state.barn].map((u) => u.look);
const looks = [
  ...mine,
  ...data.wild.arrivals.map((a) => a.look).filter((look) => !mine.includes(look)),
].flatMap((look) => {
  const own = looksOf(state, look, data);
  return own ? [{ look, looks: own }] : [];
});
const view = await RanchView.create(
  host,
  data,
  looks,
  title
    ? (path, bytes, total) => {
        title.bytes(path, bytes, total);
      }
    : undefined,
);
view.settings = settings;
view.season = season;
// Whether the Christmas tree's lights are on: a tap on the tree switches them (this play session).
let treeLights = true;
const snowLink = params.has('snow')
  ? Math.min(1, Math.max(0, Number(params.get('snow')) || 0))
  : null;
logger.log('season.chosen', { season: season?.id ?? 'none', today: todayOf(params) });
// The weather (core/weather.ts): rain now and then, and the rainbow after it. Never saved: its
// schedule starts afresh each time the game opens. In the tests (?test) and the ?perf tour there's
// none unless asked for. ?weather=rain: a shower now; ?weather=rainbow: one just over, the rainbow
// about to come out; ?weather=off: none. ?rainbow=<0 to 1>: at least that much of the rainbow
// showing, to look at.
const weatherLink = params.get('weather');
let weather = newWeather(data);
if (weatherLink === 'rain') weather = rainNow(weather);
else if (weatherLink === 'rainbow') weather = rainbowNow(weather);
else if (weatherLink === 'off' || params.has('test') || params.has('perf')) {
  weather = noWeather(weather);
}
const rainbowLink = Math.min(1, Math.max(0, Number(params.get('rainbow')) || 0));
/** How long (s) since Dad pointed the rainbow out with her free to look up; null otherwise. */
let liftedS: number | null = null;
/** Whether her finger's down (she may be dragging: the camera doesn't lift under it). */
let fingerDown = false;
for (const [type, down] of [
  ['pointerdown', true],
  ['pointerup', false],
  ['pointercancel', false],
] as const) {
  window.addEventListener(type, () => {
    fingerDown = down;
  });
}

/** Whether she's indoors: the barn, her house, the greenhouse or class (no rain drawn there). */
function indoors(): boolean {
  return isInside(state) || isHome(state) || isInGreenhouse(state) || view.inClass;
}

/**
 * A frame of weather (`dtS` of play): it rains on the trees and into the trough; the view draws the
 * drops, the grey and the rainbow; the patter plays; and as the rainbow comes out Dad says so, the
 * camera lifting to it if she's free (out walking, her finger up). Test hooks: <body>'s
 * data-weather is "dry", "rain" or "rainbow" (and the view's data-rain and data-rainbow).
 */
let reactions = newReactions(data);
// ?umbrellacycle: the design she carries changes every few seconds of play, and its name's shown.
let cycleS = 0;
const cycleLabel = umbrellaCycle === null ? null : document.createElement('div');
if (cycleLabel) {
  cycleLabel.style.cssText =
    'position:fixed;top:4px;left:50%;translate:-50% 0;padding:2px 10px;border-radius:12px;' +
    'background:#fffc;font:600 14px system-ui,sans-serif;z-index:20;pointer-events:none';
  document.body.appendChild(cycleLabel);
}
function cycleUmbrella(dtS: number): void {
  if (umbrellaCycle === null || !cycleLabel || state.paused) return;
  const designs = Object.keys(data.wardrobe.umbrellas);
  cycleS += Math.min(dtS, data.timing.maxStepS);
  if (cycleS >= umbrellaCycle || cycleLabel.textContent === '') {
    cycleS = 0;
    const next = designs[(designs.indexOf(state.hero.umbrella) + 1) % designs.length];
    if (next !== undefined && cycleLabel.textContent !== '') {
      state = { ...state, hero: { ...state.hero, umbrella: next } };
    }
  }
  if (cycleLabel.textContent !== state.hero.umbrella) cycleLabel.textContent = state.hero.umbrella;
}
/** How far through opening her umbrella is (0 shut, 1 open), and how it's drawn this frame. */
let umbrellaShare = 0;
let umbrellaUp = false;
const umbrellaDrawn: UmbrellaFrame = { arm: 0, canopy: 0, scale: 0 };
const umbrellaPlace: UmbrellaPlace = { turn: 1, lean: 0 };
let umbrellaLean = 0;
// At her mirror: the last kind of thing she picked there (an umbrella design has her hold it up;
// a shirt or hair puts it away), and how long (s) since the umbrella's been picked, which turns it
// about its stick once, as her twirl turns her, once it's open. Mirror-only; never saved.
let mirrorPick: OutfitChoice['kind'] | null = null;
let umbrellaTurnS = Infinity;
function pickedAtMirror(choice: OutfitChoice): void {
  mirrorPick = choice.kind;
  if (choice.kind === 'umbrella') umbrellaTurnS = 0;
}
function showWeather(dtS: number): void {
  cycleUmbrella(dtS);
  const before = weather;
  weather = stepWeather(weather, state, dtS, data);
  state = rainOn(state, weather, dtS, data);
  const rain = rainfall(weather, data);
  view.weather = {
    rain,
    gloom: gloom(weather, data),
    rainbow: Math.max(rainbowLink, rainbowShown(weather, data)),
  };
  effects.rain(state.paused ? 0 : rain, data.weather.sound, indoors());
  // Her umbrella (core/umbrella.ts): she opens it herself when it rains out of doors and shuts it
  // when it clears. Test hooks: <body>'s data-umbrella is the design while it's up, and
  // data-umbrella-phase "opening", "open" or "closing".
  const out = !indoors();
  // (At her mirror she holds it up while an umbrella is the last thing she picked: a path of its
  // own, so the rain's rule keeps it shut indoors, mirror or not.)
  if (!state.home?.mirror) mirrorPick = null;
  const atMirror = heldAtMirror(mirrorPick, state.home?.mirror === true);
  umbrellaUp = atMirror || wantsUmbrella(rain, !out, umbrellaShare > 0, data);
  umbrellaShare = stepUmbrella(umbrellaShare, umbrellaUp, state.paused ? 0 : dtS, data);
  // It turns once it's open, at the pace of her twirl (data's home.twirlS), and is leant in for the
  // mirror as it comes up (and back as it's put away): none of it in the rain.
  if (atMirror && umbrellaShare >= 1 && !state.paused) {
    umbrellaTurnS += Math.min(dtS, data.timing.maxStepS);
  } else if (!atMirror) umbrellaTurnS = Infinity;
  umbrellaLean = stepUmbrella(umbrellaLean, atMirror, state.paused ? 0 : dtS, data);
  umbrellaPlace.turn = twirlTurn(umbrellaTurnS, data);
  umbrellaPlace.lean = umbrellaLean;
  const hero = state.hero;
  view.holdUmbrella(
    hero.umbrella,
    umbrellaShare > 0 ? umbrellaFrame(umbrellaShare, !umbrellaUp, data, umbrellaDrawn) : null,
    umbrellaPlace,
  );
  const tags = document.body.dataset;
  if (umbrellaShare <= 0) {
    delete tags['umbrella'];
    delete tags['umbrellaPhase'];
    delete tags['umbrellaTurning'];
  } else {
    const phase = umbrellaShare >= 1 && umbrellaUp ? 'open' : umbrellaUp ? 'opening' : 'closing';
    if (tags['umbrella'] !== hero.umbrella) tags['umbrella'] = hero.umbrella;
    if (tags['umbrellaPhase'] !== phase) tags['umbrellaPhase'] = phase;
    // data-umbrella-turning is there while the design's turning about its stick (its pick's turn).
    if (umbrellaShare >= 1 && umbrellaTurnS < data.home.twirlS) tags['umbrellaTurning'] = '';
    else delete tags['umbrellaTurning'];
  }
  // The unicorns out in the rain: now and then one shakes its head or shivers.
  const stirred = stepReactions(reactions, rain, state.unicorns, dtS, state.paused, data);
  reactions = stirred.reactions;
  if (stirred.fired) view.rainReact(stirred.fired.look, stirred.fired.kind);
  // The season's snow: none while it rains (core/seasons.ts); the view draws none indoors.
  view.snow = snowLink ?? (season ? snowfall(season, state.elapsedS, rain) : 0);
  if (saysRainbow(before, weather, data)) {
    voice.say(data.weather.rainbow.line, state.elapsedS);
    if (freeToLook(state) && view.mode === 'follow' && !fingerDown) liftedS = 0;
  }
  if (liftedS !== null) {
    liftedS += state.paused ? 0 : Math.min(dtS, data.timing.maxStepS);
    // (She's off doing something: it lets go at once, and the camera glides to where she is.)
    const free = freeToLook(state) && view.mode === 'follow';
    const share = free ? liftShare(liftedS, data) : 0;
    view.lift = share;
    if (share <= 0 && (!free || liftedS >= data.weather.rainbow.lift.liftS)) liftedS = null;
  }
  // Test hooks: data-lift while the camera's lifted to the rainbow, data-patter while the rain's
  // sound plays: "outdoors", or "roof" indoors.
  if (liftedS !== null) document.body.dataset['lift'] = '';
  else delete document.body.dataset['lift'];
  const patter = effects.patter;
  if (patter) document.body.dataset['patter'] = patter;
  else delete document.body.dataset['patter'];
  if (document.body.dataset['weather'] !== weather.phase) {
    document.body.dataset['weather'] = weather.phase;
  }
}
// Behind the title, the rest of the load: the ranch built, then every shader compiled, so her first
// look at each place doesn't stutter.
if (title) {
  title.modelsDone();
  title.done('build');
  await view.warmUp();
  title.done('compile');
}
screenNow = () => screenOf(view.mode, state, data);
// ?pose=crown: every twirl at her mirror is in that dance pose (to show one off, or screenshot and
// test it), not one at random. A name that isn't in the data is left out with a warning.
const poseLink = params.get('pose');
if (poseLink !== null && !view.pinPose(poseLink)) {
  console.warn(
    `No pose called ${poseLink} (there are: ${data.home.poses.map((p) => p.id).join(', ')})`,
  );
}
// Turning the phone (or resizing the window) only lays the page out again and fits the camera:
// the game carries on where it was.
window.addEventListener('resize', () => {
  shapePage();
  view.resize();
});

/**
 * A tap sends Lara there: to a spot, or to that patch of grass; a tap on a unicorn walks her over
 * to care for it, up close; a tap on the wild one at the fence, to the rail to feed it; a tap on
 * the trough, to water. From the map, the camera swoops back
 * down to follow her. Up close, the view hands back her strokes, turns of the valve and the hose's
 * water. Test hook: <body>'s data-goal says what she
 * was sent to.
 */
/**
 * Her moments' own sounds (queue 37, src/data/sounds.ts), each only when it did something (a tap on
 * a bare tree picks nothing, and sounds like nothing). A stroke (brushing, digging, pushing the dirt
 * back) makes its sound every `sounds.strokeM` m of finger, not every frame.
 */
const effects = voice.sounds;
const soundOf = data.sounds.on;
let stroked = 0;
const strokeSound = (name: string, metres: number): void => {
  stroked += metres;
  if (stroked < data.sounds.strokeM) return;
  stroked %= data.sounds.strokeM;
  effects.play(name);
};
let brushedS = 0;
const changed = (before: typeof state, name: string): void => {
  if (state !== before) effects.play(name);
};
/**
 * The hose's water, sounding of what it lands on at `at` (the rules say: see `sprayOn`), into the
 * trough rising in pitch as it fills. Its first moment splashes, and so does its first moment in
 * the trough's water. ?overflow plays the other try for a full trough (a trickle over the rim).
 */
const hoseSound = (at: Parameters<typeof sprayOn>[1]): void => {
  const { loops } = data.sounds;
  const on = sprayOn(state, at, data);
  const name = on === 'full' && params.has('overflow') ? loops.overflow : loops.hose[on];
  const running = [...Object.values(loops.hose), loops.overflow].some((n) => effects.holding(n));
  const rate = on === 'water' ? fillRate(state.trough, loops.filling) : 1;
  effects.hold(name, !running || on === 'water', rate);
};

view.listen({
  tap: (tap: Tap) => {
    // A wild unicorn's introduction: taps do nothing till it's over. Crossing between the ranch
    // and the orchard she walks the whole way: a tap does nothing till she's there. A tap on the grass between them (it sends her nowhere) does nothing either.
    // Nor while she's naming one (the card's over everything). In the schoolhouse, the big number
    // buttons and the door are what she taps.
    // (Nor while she's walking in by the gate and being greeted: the opening.)
    if (state.intro || state.naming || crossing(state) || state.lesson || openingBusy(state)) {
      return;
    }
    // The gate she came in by: shut, a tap rattles it and does nothing (she can't go back out).
    if (tap.kind === 'gate') {
      view.rattleGate();
      voice.sound(data.ranch.gate.sounds.rattle);
      logger.log('gate.rattle');
      return;
    }
    // At a wedding: a tap on the garland (or the couple) puts it over their necks; nothing else.
    if (state.wedding) {
      if (tap.kind === 'garland') state = placeGarland(state);
      return;
    }
    // Inside the stable: a tap on the mirror, or on the unicorn at it (it stands in front of it),
    // goes up to the mirror; a tap on one resting (or its stall) steps it forward, with 🪞 and ☀️.
    if (state.stable) {
      if (tap.kind === 'mirror') state = touchMirror(state);
      if (tap.kind === 'stall') state = stepForward(state, tap.look);
      if (tap.kind === 'unicorn') state = chooseAtMirror(state, tap.index);
      return;
    }
    // In her room: a tap on her mirror, or on her standing at it, goes up to it; a tap on a family
    // photo on her wall opens it big.
    if (state.home) {
      if (tap.kind === 'mirror') state = lookInMirror(state);
      if (tap.kind === 'photo') state = openPhoto(state, tap.index);
      return;
    }
    // The Christmas tree: a tap switches its lights on or off (a sound each way). Only the lights
    // (never saved: they're on again next time), and she stays where she is.
    if (tap.kind === 'decor') {
      treeLights = !treeLights;
      view.treeLights = treeLights;
      voice.ring(data.seasons.look.tree.chimes[treeLights ? 'on' : 'off']);
      logger.log('season.tree', { lights: treeLights });
      return;
    }
    const before = state;
    if (tap.kind === 'spot') state = sendToSpot(state, tap.spot, data);
    else if (tap.kind === 'unicorn') state = touchUnicorn(state, tap.index, data);
    else if (tap.kind === 'wild') state = touchWild(state, data);
    else if (tap.kind === 'plot') state = sendToPlot(state, tap.index, data);
    else if (tap.kind === 'ground') state = sendToGround(state, tap.at, data);
    else return;
    if ((tap.kind === 'ground' || tap.kind === 'plot') && state === before) return;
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
    hoseSound(at);
  },
  toss: (at) => {
    const before = state;
    state = tossHay(state, at, data);
    changed(before, soundOf.toss);
  },
  waterTree: (at, seconds: number) => {
    state = waterTree(state, at, seconds, data);
    hoseSound(at);
  },
  pick: () => {
    const before = state;
    state = pickApple(state, data);
    changed(before, soundOf.pick);
  },
  // A good shake knocks one ripe apple loose, into her basket as a tap would pick it.
  shake: () => {
    const before = state;
    state = pickApple(state, data);
    effects.play(soundOf.shake);
    changed(before, soundOf.pick);
  },
  // An apple let go at a mouth: the unicorn she's caring for, or the wild one at the fence.
  feed: () => {
    state = state.befriending ? feedWild(state, data) : feedTreat(state, data);
  },
  // Her brush moved on the unicorn she's caring for, for this long: a swish every `brushEveryS` of
  // it (timed as the brushing is, so a leaping finger can't rattle them off every frame).
  brush: (seconds: number) => {
    state = brush(state, seconds, data);
    brushedS += seconds;
    if (brushedS >= data.sounds.brushEveryS) {
      brushedS %= data.sounds.brushEveryS;
      effects.play(soundOf.brush);
    }
  },
  // At a seed plot: the shovel's blade through the soil, a seed let go over the hole, her hand
  // pushing the dug dirt back in.
  dig: (from, to) => {
    const before = state;
    state = digPlot(state, from, to, data);
    if (state !== before) strokeSound(soundOf.dig, Math.hypot(to.x - from.x, to.z - from.z));
  },
  sow: (seed: string) => {
    const before = state;
    state = sowSeed(state, seed, data);
    changed(before, soundOf.sow);
  },
  cover: (from, to) => {
    const before = state;
    state = coverPlot(state, from, to, data);
    if (state !== before) strokeSound(soundOf.cover, Math.hypot(to.x - from.x, to.z - from.z));
  },
  // In the greenhouse: a seed let go over an empty spot, the can pouring on a crop, one picked into
  // her basket (a carrot tugged all the way up; a strawberry tapped off its bush, with a pop).
  plantSeed: (bed, spot) => {
    const before = state;
    state = plantSeed(state, bed, spot, data);
    changed(before, soundOf.plantSeed);
  },
  waterCrop: (bed, spot) => {
    const before = state;
    state = waterSpot(state, bed, spot, data);
    changed(before, soundOf.waterCrop);
  },
  harvest: (bed, spot) => {
    const crop = state.beds[bed]?.[spot];
    const before = state;
    state = harvest(state, bed, spot, data);
    // A berry tapped off its bush plips; a carrot tugged up pops.
    const tapped = crop && data.crops[crop.crop]?.pick === 'tap';
    if (state !== before && tapped) voice.ring(data.greenhouse.tap.pop);
    else changed(before, soundOf.harvest);
  },
});

/** The care view's tool tray: what's in her hand (her hand, the brush, or an apple from her basket). */
const tray = new Tray(document.body, data, {
  hand: () => {
    state = holdHand(state);
  },
  brush: () => {
    state = holdBrush(state);
  },
  shovel: () => {
    state = holdShovel(state);
  },
  apple: (apple: string) => {
    state = holdTreat(state, apple);
  },
  seed: (seed: string) => {
    view.carrySeed(seed);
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
 * Her unicorns' tabs, a row top left: each its live portrait (the view draws it under the tab's
 * window). A tap opens its card (how it feels); a tap on that tab again, or anywhere else, closes
 * it, and that tap does nothing else (a tap on another tab opens that one's). A friend who joins
 * gets a tab of her own. Test hooks: <body>'s data-card is the index of the unicorn whose card is
 * open, and data-tabs how many tabs there are.
 */
const tabs = document.getElementById('tabs');
const card = document.getElementById('card');
if (!tabs || !card) throw new Error('Missing #tabs or #card');
let tabButtons: HTMLButtonElement[] = [];
let tabLooks = '';
/** The unicorn whose card is open (its index), or null. */
let cardFor: number | null = null;
function showTabs(): void {
  if (!tabs) return;
  const names = state.unicorns.map((unicorn) => `${unicorn.look}:${nameOf(unicorn, data)}`);
  const foals = state.foals.filter((f) => !f.grown).map((f) => f.look);
  const now = `${names.join(' ')} ${state.toBarn ?? ''} ${foals.join(' ')}`;
  if (now === tabLooks) return;
  tabLooks = now;
  tabButtons = state.unicorns.map((unicorn, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tab';
    // Her first by what she is to her (and its name, once she's named it); the others by name.
    const name = nameOf(unicorn, data);
    const mine = unicorn.look === data.unicorn.start;
    const label = mine ? ['Your unicorn', name].filter(Boolean).join(', ') : name;
    button.setAttribute('aria-label', label || unicorn.look);
    button.setAttribute('aria-expanded', 'false');
    const window = document.createElement('span');
    window.className = 'window';
    // Its meter (the ring round its window, filling with its hearts) and its level, in a star.
    const ring = document.createElement('span');
    ring.className = 'meter';
    const level = document.createElement('span');
    level.className = 'level';
    // Its name on a little plate under it (none till she's named it).
    const plate = document.createElement('span');
    plate.className = 'plate';
    plate.textContent = name;
    plate.hidden = name === '';
    button.append(ring, window, level, plate);
    // One walking to the barn for a rest: she's chosen, so its tab's gone already (queue 10).
    // A foal has no tab till it's grown: no needs, no card (queue 24).
    button.hidden = unicorn.look === state.toBarn || foals.includes(unicorn.look);
    button.addEventListener('click', () => {
      // In the stable, its tab brings it to the mirror; elsewhere it opens its card.
      if (state.stable) state = chooseAtMirror(state, index);
      else openCard(cardFor === index ? null : index);
    });
    return button;
  });
  tabs.replaceChildren(...tabButtons);
  // A long name (Moontwinkle, Snickerdoodle) shrinks to fit its plate rather than being cut off.
  for (const plate of tabs.querySelectorAll<HTMLElement>('.plate:not([hidden])')) fitText(plate);
  view.showPortraits(tabButtons.map((button) => button.querySelector('.window') ?? button));
  levelsShown = [];
  const shownTabs = tabButtons.filter((button) => !button.hidden).length;
  document.body.dataset['tabs'] = String(shownTabs);
  // (How many, for the page: sideways, its card sits beside them.)
  document.body.style.setProperty('--tabs', String(shownTabs));
  openCard(cardFor !== null && cardFor < tabButtons.length ? cardFor : null);
}

/** The portrait tabs in their frame (its art, sizes and colours, from the data), whenever it changes. */
let framed = '';
function showFrame(): void {
  if (!tabs || state.frame === framed) return;
  const frame = data.frames[state.frame];
  if (!frame) return;
  const set = (name: string, value: string): void => {
    document.body.style.setProperty(name, value);
  };
  const px = (n: number): string => `calc(${String(n)} * var(--u))`;
  // On the page, for the tabs and the cards (in the page's px: see index.html).
  set('--frame-art', frameImage(frame, data.palette));
  set('--tab-size', px(frame.size));
  set('--window-px', px(frame.windowPx));
  set('--ring-px', px(frame.ringPx));
  set('--badge-px', px(frame.badgePx));
  set('--badge-right', px(frame.badgePx * frame.badgeAt.right));
  set('--badge-bottom', px(frame.badgePx * frame.badgeAt.bottom));
  set('--meter-colour', cssColour(data.palette, frame.meter));
  set('--badge', cssColour(data.palette, frame.badge));
  set('--ink', cssColour(data.palette, frame.ink));
  framed = state.frame;
}

/**
 * Each unicorn's level on its tab (its star) and its hearts toward the next (the ring round its
 * window fills), whenever they change. Test hooks: each tab's data-level, and data-meter (how full,
 * in hundredths).
 */
let levelsShown: string[] = [];
function showLevels(): void {
  for (const [index, button] of tabButtons.entries()) {
    const unicorn = state.unicorns[index];
    if (!unicorn) continue;
    const { level, share } = meter(unicorn, data);
    const full = Math.round(share * 100);
    const now = `${String(level)} ${String(full)}`;
    if (levelsShown[index] === now) continue;
    levelsShown[index] = now;
    button.style.setProperty('--meter', String(share));
    button.dataset['level'] = String(level);
    button.dataset['meter'] = String(full);
    const star = button.querySelector('.level');
    if (star) star.textContent = String(level);
  }
}
function openCard(index: number | null): void {
  if (!card) return;
  cardFor = index;
  card.hidden = index === null;
  for (const [i, button] of tabButtons.entries()) {
    button.setAttribute('aria-expanded', String(i === index));
  }
  if (index === null) document.body.removeAttribute('data-card');
  else document.body.setAttribute('data-card', String(index));
  const nameTag = document.getElementById('name');
  const unicorn = index === null ? undefined : state.unicorns[index];
  if (nameTag) nameTag.textContent = unicorn ? nameOf(unicorn, data) : '';
  // Filled in now, not on the next frame: its hooks never show the last unicorn's, or the last
  // time's.
  shownCard = '';
  showCard();
}
// (The tabs are made on the first frame, and again whenever a friend joins: see showTabs.)
showFrame();
// The brushed bar's picture: the pink hairbrush in the brush's colours, as the tray and its
// thought bubble draw it (no emoji: there's no hairbrush, and 🪮 is a comb, too new for older
// phones).
const brushPicture = document.getElementById('brush-icon');
if (brushPicture) {
  const { back, bristles } = data.scene.brush;
  brushPicture.innerHTML = brushIcon(
    cssColour(data.palette, back),
    cssColour(data.palette, bristles),
  );
}
// A tap outside the card closes it, and goes no further (it doesn't send Lara off walking).
document.addEventListener(
  'pointerdown',
  (event) => {
    const target = event.target as Node | null;
    if (card.hidden || !target || card.contains(target) || tabs.contains(target)) return;
    event.stopPropagation();
    event.preventDefault();
    openCard(null);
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
  messy: '😖',
  full: '🥰',
};
/**
 * Keeps the open card up to date (only when something on it changes). Test hook: the card's
 * data-water, data-food, data-love and data-shine are its bars in hundredths, data-mood its mood.
 */
let shownCard = '';
function showCard(): void {
  if (!card || card.hidden || cardFor === null) return;
  const feels = mood(state, cardFor, data);
  const bars = needs(state, cardFor, data);
  const unicorn = state.unicorns[cardFor];
  const level = unicorn ? meter(unicorn, data) : { level: 1, share: 0 };
  const own = unicorn?.hearts ?? 0;
  const water = Math.round(bars.water * 100);
  const food = Math.round(bars.food * 100);
  const love = Math.round(bars.love * 100);
  const shine = Math.round(bars.shine * 100);
  const now = [
    cardFor,
    feels,
    water,
    food,
    love,
    shine,
    bars.thirsty,
    bars.hungry,
    bars.lonely,
    bars.messy,
    level.level,
    level.share,
    own,
  ].join(' ');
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
  set('brush-need', (el) => el.classList.toggle('low', bars.messy));
  set('brush-bar', (el) => (el.style.width = `${String(shine)}%`));
  // Its own level and hearts (Brandon, Dec 8: the total's top right, each unicorn's on its card).
  set('card-level', (el) => (el.textContent = String(level.level)));
  set('card-hearts', (el) => (el.textContent = `❤️ ${String(own)}`));
  card.style.setProperty('--meter', String(level.share));
  card.dataset['level'] = String(level.level);
  card.dataset['hearts'] = String(own);
  card.dataset['water'] = String(water);
  card.dataset['food'] = String(food);
  card.dataset['love'] = String(love);
  card.dataset['shine'] = String(shine);
  card.dataset['mood'] = feels;
}

/**
 * A level-up's card (wherever she is: it covers the screen), the view drawing its unicorn in its
 * window: ✓ keeps the reward it's wearing, ✗ puts the old one back.
 */
const levelRoot = document.getElementById('levelup');
if (!levelRoot) throw new Error('Missing #levelup');
const levelCard = new LevelCard(levelRoot, data, {
  keep: () => {
    state = keepReward(state, data);
  },
  back: () => {
    state = putBack(state, data);
  },
});
view.showLevelCard(levelCard.window);

/**
 * Naming (Brandon, Dec 9): on a new game, her first tap (it turns the sound on) brings up the naming
 * card, and goes no further. A tap on a name says it (Dad, through the voice) and her unicorn
 * perks up; ✓ keeps the last one tapped, saved at once, and the card never comes up for it again.
 */
const namingRoot = document.getElementById('naming');
if (!namingRoot) throw new Error('Missing #naming');
const namingCard = new NamingCard(namingRoot, data, {
  pick: (id: string) => {
    const naming = state.naming;
    if (!naming) return;
    state = pickName(state, id, data);
    const line = nameChoice(id, data)?.line;
    if (line !== undefined) voice.say(line, state.elapsedS);
    view.perk(state.unicorns[naming.index]?.look);
  },
  keep: () => {
    state = keepName(state);
    save();
  },
});
view.showNamingCard(namingCard.window);
/** Whether Dad's asked her what to call the unicorn on the card that's up (once there's sound). */
let namingAsked = false;
function askName(): void {
  if (!state.naming) namingAsked = false;
  else if (!namingAsked && voice.on) {
    namingAsked = true;
    voice.say(data.naming.ask, state.elapsedS);
  }
}
document.addEventListener(
  'pointerdown',
  (event) => {
    if (state.naming || state.intro || state.paused || unnamed(state, data) === null) return;
    // (The opening brings the card up in its turn, after her first pet.)
    if (state.opening) return;
    // (On the title, a tap's the title's: Play opens the card once she's in.)
    if (title?.up) return;
    state = openNaming(state, data);
    namingCard.show(state);
    event.stopPropagation();
    event.preventDefault();
  },
  { capture: true },
);

/**
 * The barn (queue 10): the one she's tapped steps forward with 🪞 (to the mirror) and ☀️ (outside:
 * the "who goes to rest?" card asks which of the two out comes in, if two are). The card's up for a
 * new friend's arrival too; Dad asks as it comes up. Test hooks: <body>'s data-forward is who's
 * stepped forward, data-barn who's in the stalls (in order), data-swap the one going out while a
 * swap plays.
 */
const stallTools = document.getElementById('stall-tools');
const restRoot = document.getElementById('rest');
if (!stallTools || !restRoot) throw new Error('Missing #stall-tools or #rest');
stallTools.style.setProperty('--stall-button-px', `calc(${String(data.rest.buttonPx)} * var(--u))`);
stallTools.querySelector('.to-mirror')?.addEventListener('click', () => {
  state = forwardToMirror(state);
});
stallTools.querySelector('.outside')?.addEventListener('click', () => {
  state = sendOutside(state, data);
});
// The stall row's arrows (Brandon, Dec 10), while there's more row that way: a tap moves it a stall.
// Test hooks: <body>'s data-row-arrows is which show ("left", "right", "left right").
const rowLeft = document.getElementById('row-left');
const rowRight = document.getElementById('row-right');
if (!rowLeft || !rowRight) throw new Error('Missing #row-left or #row-right');
{
  const look = arrowStyle(data);
  for (const arrow of [rowLeft, rowRight]) styleArrow(arrow, look);
}
// A swipe can start on an arrow too (it invites one): the row follows the finger, and then the
// arrow's click is no tap.
for (const [arrow, way] of [
  [rowLeft, 'left'],
  [rowRight, 'right'],
] as const) {
  let swiped = false;
  arrow.addEventListener('pointerdown', (event) => {
    swiped = false;
    arrow.setPointerCapture(event.pointerId);
    view.rowDragStart(event.clientX, event.timeStamp);
  });
  arrow.addEventListener('pointermove', (event) => {
    view.rowDragMove(event.clientX, event.timeStamp);
  });
  arrow.addEventListener('pointerup', (event) => {
    swiped = view.rowDragEnd(event.timeStamp);
  });
  arrow.addEventListener('pointercancel', () => {
    swiped = view.rowDragEnd(Infinity);
  });
  arrow.addEventListener('click', () => {
    if (!swiped) view.rowStep(way);
    swiped = false;
  });
}
function showRowArrows(): void {
  const arrows = view.rowArrows;
  const left = arrows?.left === true;
  const right = arrows?.right === true;
  if (rowLeft) rowLeft.hidden = !left;
  if (rowRight) rowRight.hidden = !right;
  const now = [left ? 'left' : '', right ? 'right' : ''].filter(Boolean).join(' ');
  if (now) document.body.dataset['rowArrows'] = now;
  else delete document.body.dataset['rowArrows'];
}
/**
 * Dad asks as the card comes up ("which unicorn…?"), and it must be heard: a phone keeps the sound
 * off till her first touch, and a new friend's card can come up before she's touched anything
 * (Brandon, Dec 10: "It didn't say it out loud when I did the ?arrive flag"). So till he's asked,
 * her first tap on the card asks instead of choosing (that tap turns the sound on; the card stays
 * up, and her next tap chooses); and a tap on the card's barn or round it asks again any time.
 * Only one tap is held back, so a phone whose sound never comes on can still choose.
 */
let restAsked = false;
let restHeldBack = false;
function askRest(): void {
  if (!voice.on) return;
  restAsked = true;
  voice.say(data.rest.ask, state.elapsedS);
}
const restCard = new RestCard(restRoot, data, {
  choose: (look: string) => {
    if (!restAsked && !restHeldBack) {
      restHeldBack = true;
      // The sound's coming on with this very tap: ask as soon as it's on (see showRest).
      askRest();
      return;
    }
    state = chooseRest(state, look, data);
    save();
  },
  close: () => {
    state = closeRestCard(state);
  },
  ask: () => {
    if (voice.on) voice.say(data.rest.ask, state.elapsedS);
  },
});
function showRest(): void {
  restCard.show(state);
  view.showRestWindows(restCard.windows);
  if (!state.resting) {
    restAsked = false;
    restHeldBack = false;
  } else if (!restAsked) askRest();
  const stable = state.stable;
  const forward = stable?.way === 'inside' && !stable.mirror ? stable.forward : null;
  if (stallTools) stallTools.hidden = forward === null || state.resting !== null;
}

/**
 * The wedding (queue 24): the arch's picker (she taps two; Dad asks who's getting married as it
 * comes up, again at a tap on its arch or round it), and each of the owl's lines as its part of the
 * wedding starts (`weddingLine`). The foal's figure is made the moment it's born. Test hooks:
 * <body>'s data-wedding is the wedding's phase, data-foals how many foals she has.
 */
const archRoot = document.getElementById('wedding');
if (!archRoot) throw new Error('Missing #wedding');
const archCard = new ArchCard(archRoot, data, {
  pick: (look: string) => {
    state = pickBride(state, look, data);
  },
  close: () => {
    state = closeArch(state);
  },
  ask: () => {
    if (voice.on && state.wedding?.phase === 'pick') {
      const few = brides(state).length < 2;
      voice.say(few ? data.wedding.lines.few : data.wedding.lines.ask, state.elapsedS);
    }
  },
});
/**
 * Growing up (queue 26): the "All grown up!" card (Dad says it as it comes up; ✓ back to the
 * ranch), and a foal's squeak when she taps it. Test hooks: <body>'s data-grown-up (the card's:
 * see GrownCard), data-foal-hops how many times a foal's hopped for her.
 */
const grownRoot = document.getElementById('grown');
if (!grownRoot) throw new Error('Missing #grown');
const grownCard = new GrownCard(grownRoot, data, () => {
  state = closeGrownUp(state);
  save();
});
view.showGrownCard(grownCard.window);
let foalHops = 0;
let grownHeard = state;
function showGrowing(): void {
  grownCard.show(state);
  if (state.grownUp !== null && grownHeard.grownUp === null) {
    voice.say(data.foals.growth.line, state.elapsedS);
  }
  for (const foal of state.foals) {
    const was = grownHeard.foals.find((f) => f.look === foal.look);
    // A hop's just begun (the frame's step has already moved it on from 0).
    const hopping = foal.reactS !== null && (was?.reactS == null || foal.reactS < was.reactS);
    if (hopping) {
      foalHops++;
      voice.ring(data.foals.squeak);
      document.body.dataset['foalHops'] = String(foalHops);
    }
  }
  grownHeard = state;
}
/**
 * The family photos (Brandon, Dec 11): one opened big from her wall (the three names said one after
 * another as it opens, `photos.card.nameGapS` apart; a tap on a name says it again; a tap anywhere
 * else puts it back), and the snap at the end of a wedding (the camera's click as the flash goes,
 * then the photo slides off toward her house).
 */
const photoRoot = document.getElementById('photo');
const snapRoot = document.getElementById('snap');
if (!photoRoot || !snapRoot) throw new Error('Missing #photo or #snap');
const photoCard = new PhotoCard(photoRoot, data, {
  say: (line: string) => {
    photoNames = [];
    voice.say(line, state.elapsedS);
  },
  close: () => {
    state = closePhoto(state);
  },
});
const snapCard = new SnapCard(snapRoot, data);
view.showPhotoCards(photoCard.window, snapCard.window);
/** The names still to say under the photo opened big, and how long (s) since the last ended. */
let photoNames: string[] = [];
let photoQuietS = 0;
let photoHeard = state;
function showPhotos(dtS: number): void {
  photoCard.show(state);
  const open = state.home?.photo ?? null;
  if (open !== (photoHeard.home?.photo ?? null)) {
    photoNames = open === null ? [] : photoCard.lines(state);
    photoQuietS = data.photos.card.nameGapS;
  }
  // One name after the other, each once the last's been said (and a short gap).
  photoQuietS = voice.speaking ? 0 : photoQuietS + dtS;
  const next = photoNames[0];
  if (next !== undefined && voice.on && photoQuietS >= data.photos.card.nameGapS) {
    photoNames = photoNames.slice(1);
    voice.say(next, state.elapsedS);
    photoQuietS = 0;
  }
  // The snap: the camera's click as the photo's taken.
  const w = state.wedding;
  if (w?.phase === 'snap' && state.photos.length > photoHeard.photos.length) {
    voice.ring(data.wedding.snap.click);
  }
  const { house } = data.ranch.spots;
  snapCard.show(state, w?.phase === 'snap' ? view.screenOf(house.at, house.size[1] / 2) : null);
  photoHeard = state;
}

let weddingHeard = state;
function showWedding(): void {
  archCard.show(state);
  view.showArchWindows(archCard.windows);
  const line = weddingLine(weddingHeard, state, data);
  if (line !== null) voice.say(line, state.elapsedS);
  weddingHeard = state;
  for (const foal of state.foals) void view.addUnicorn(foal.look, foal.looks);
  const tags = document.body.dataset;
  const phase = state.wedding?.phase;
  if (phase === undefined) delete tags['wedding'];
  else if (tags['wedding'] !== phase) tags['wedding'] = phase;
  if (tags['foals'] !== String(state.foals.length)) tags['foals'] = String(state.foals.length);
}

/**
 * The ✓ button: done caring, befriending, watering, hosing, haying, picking or planting, back to
 * walking round.
 */
doneButton.addEventListener('click', () => {
  // In the stable or her house it's the door: from the mirror back to the room, from the room out;
  // in the greenhouse, out.
  state = state.stable
    ? stepOut(state)
    : state.home
      ? stepOutOfHome(state)
      : state.greenhouse
        ? stepOutOfGreenhouse(state)
        : leave(state, data);
});

/**
 * The mirror's buttons, one picker for both mirrors: in the stable, the horns and sparkles the
 * unicorn at it has earned; at home, the hair and shirts in her closet.
 */
const mirrorRoot = document.getElementById('mirror-tools');
if (!mirrorRoot) throw new Error('Missing #mirror-tools');
const picker = new MirrorPicker(mirrorRoot, arrowStyle(data), data.home.picks);
// Which of her shirt drawers and umbrella drawers is open, and which she's looked in: the mirror's,
// not the save's.
const drawers = new OutfitShelves();
function showPicker(): void {
  picker.show(
    unicornPicks(state, data, (choice) => {
      state = wearAtMirror(state, choice, data);
    }) ??
      outfitPicks(state, data, view.outfits, drawers, (choice) => {
        const was = state;
        state = wearAtHome(state, choice, data);
        pickedAtMirror(choice);
        // (A hair style or shirt she's already wearing changes nothing, so there's nothing to show
        // off; an umbrella's turned again each time.)
        if (state !== was || choice.kind === 'umbrella') mirrorFadeHeld = true;
      }),
  );
}

/**
 * Her mirror's rows dim while she shows off what she just picked (core/mirrorFade.ts): held from
 * the pick until her twirl (or her umbrella's turn) is over, then they come back. Run after the
 * view's frame (a twirl begins there). Test hook: <body>'s data-mirror-fade is "out", "faded" or
 * "in" (none when solid), from the frame it's so.
 */
let mirrorFadeHeld = false;
let mirrorFadeLevel = 1;
let mirrorFadePhase = 'solid';
function showMirrorFade(dtS: number): void {
  const showing = state.home?.mirror === true;
  if (!showing) {
    // (Looking in the mirror again starts solid.)
    mirrorFadeHeld = false;
    mirrorFadeLevel = 1;
  } else if (mirrorFadeHeld) {
    const turning = mirrorPick === 'umbrella' && umbrellaTurnS < data.home.twirlS;
    if (!view.twirling && !turning) mirrorFadeHeld = false;
  }
  const level = stepMirrorFade(mirrorFadeLevel, mirrorFadeHeld, dtS, data);
  const phase = fadePhase(level, mirrorFadeHeld, data);
  if (level !== mirrorFadeLevel || phase !== mirrorFadePhase) picker.fade(level, phase);
  mirrorFadeLevel = level;
  mirrorFadePhase = phase;
}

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
 * Up close (caring, befriending, watering, hosing, haying or picking) the ✓ shows in place of the map button,
 * and pulses once the job's done (`jobDone`: full of love, a full trough or manger, no tree that
 * needs water, a tree picked bare; time to go and do something else). Test hooks, from the frame
 * the state says so: <body>'s data-caring is the unicorn she's with, data-full is there while it's
 * full of love, data-done while the ✓ pulses, data-watering while she's at the trough,
 * data-hosing at the orchard's tap, data-haying at the manger; data-trough and data-manger are how
 * full they are (in hundredths) and data-valve how far the valve she's at is open (likewise);
 * data-eating is there while the first unicorn eats hay; data-picking while she's at the apple
 * tree, data-apples is how many are ripe on it, data-tree-water how watered its roots are (in
 * hundredths) and data-basket how many apples she's picked (of its colour); data-held is what's in
 * her hand in the care view ("hand", "brush", or an apple's colour) and data-tangles how tangled
 * the unicorn she's caring for is (in hundredths); data-area is the area she's in
 * ("ranch" or "orchard"), and data-crossing is there while she walks from one to the other;
 * data-unicorns is how many unicorns she has out, data-drinkers and data-eaters how many are
 * drinking and eating now; data-wild is how many of its favourite apples the wild one at the fence
 * has eaten (there while one is there), and data-befriending while she's at the fence feeding it.
 */
let shown: string | undefined;
function showCaring(): void {
  const full = state.caring !== null && isFull(state, state.caring);
  const done = jobDone(state);
  const trough = Math.round(state.trough * 100);
  const valve = Math.round(state.valve * 100);
  const manger = Math.round(state.manger * 100);
  const eating = state.unicorns[0]?.eating === true && state.manger > 0;
  const drinkers = state.unicorns.filter((u) => u.drinking && state.trough > 0).length;
  const eaters = state.unicorns.filter((u) => u.eating && state.manger > 0).length;
  const wild = state.wild === null ? null : String(state.wild.fed);
  const treeWater = Math.round(state.tree.water * 100);
  // At a tree, its apples and the basket's of its colour; walking round, the red tree's.
  const picking = state.picking ? pickingTree(state) : state.tree;
  const apples = picking?.apples ?? 0;
  const colour = state.picking ? pickingColour(state, data) : data.ranch.spots.tree.apple;
  const basket = state.basket[colour] ?? 0;
  const seeds = Object.values(state.seeds).reduce((sum, n) => sum + n, 0);
  const area = areaAt(state.hero.at, data);
  const held = state.held.kind === 'treat' ? state.held.treat : state.held.kind;
  const bedsTag = bedLetters();
  // (Her treats are watched for themselves: a berry tapped off a bush that's still ripe changes
  // nothing else here.)
  const treatsTag = Object.entries(state.basket)
    .filter(([, n]) => n > 0)
    .map(([name, n]) => `${name}:${String(n)}`)
    .join(',');
  const caredFor = state.caring === null ? undefined : state.unicorns[state.caring];
  const tangles = caredFor ? Math.round(caredFor.tangles * 100) : null;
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
    state.planting,
    state.plot,
    apples,
    seeds,
    treeWater,
    basket,
    held,
    tangles,
    state.unicorns.length,
    drinkers,
    eaters,
    wild,
    state.befriending,
    state.stable?.mirror,
    state.stable?.who,
    state.stable?.way,
    state.stable?.forward,
    state.stable?.swap?.out,
    state.barn.map((u) => u.look).join(','),
    state.home?.mirror,
    state.home?.way,
    state.greenhouse?.way,
    bedsTag,
    treatsTag,
    readyCount(state, data),
    state.opening?.step,
  ].join(' ');
  if (now === shown) return;
  shown = now;
  const close =
    state.caring !== null ||
    state.befriending ||
    state.watering ||
    state.hosing ||
    state.haying ||
    state.picking ||
    state.planting ||
    isInside(state) ||
    isHome(state) ||
    isInGreenhouse(state);
  // The opening's first pet has no ✓: she stays till it's full of love (Brandon, Dec 13).
  const staying = state.opening?.step === 'pet' || state.opening?.step === 'loved';
  if (doneButton) {
    doneButton.hidden = !close || (staying && state.caring !== null);
    doneButton.classList.toggle('done', done);
    // In the stable or her house, a door out (at the mirror, ✓ back to the room).
    const door =
      (isInside(state) && state.stable?.mirror === false) ||
      (isHome(state) && state.home?.mirror === false) ||
      isInGreenhouse(state);
    doneButton.classList.toggle('door', door);
    doneButton.textContent = door ? '🚪' : '✓';
    doneButton.setAttribute('aria-label', door ? 'Go out' : 'Done');
  }
  // Going in or out of the stable's doors (or her own), neither (she's on her way).
  if (mapButton) {
    mapButton.hidden =
      close || state.stable !== null || state.home !== null || state.greenhouse !== null;
  }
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
  tag('apples', String(apples));
  tag('planting', state.planting ? String(state.plot ?? '') : null);
  tag('seeds', String(seeds));
  tag('tree-water', String(treeWater));
  tag('basket', String(basket));
  tag('held', held);
  tag('tangles', tangles === null ? null : String(tangles));
  tag('unicorns', String(state.unicorns.length));
  tag('drinkers', String(drinkers));
  tag('eaters', String(eaters));
  tag('wild', wild);
  tag('befriending', state.befriending ? '' : null);
  // "in" and "out" while she's going through its doors, "room" or "mirror" inside.
  const way = state.stable?.way;
  tag('stable', way === 'inside' ? (state.stable?.mirror ? 'mirror' : 'room') : (way ?? null));
  tag('at-mirror', state.stable ? (state.stable.who ?? '') : null);
  tag('forward', state.stable?.forward ?? null);
  tag('swap', state.stable?.swap?.out ?? null);
  tag('barn', state.barn.map((u) => u.look).join(','));
  // Her house: "in" and "out" through her door, "room" or "mirror" inside.
  const home = state.home?.way;
  tag('home', home === 'inside' ? (state.home?.mirror ? 'mirror' : 'room') : (home ?? null));
  // The greenhouse (queue 34): "in", "room" and "out"; each bed's spots, in order, as a letter for
  // its stage ("-" empty, "s" a seed, "p" a sprout, "l" leaves, "f" flowers, "r" ready; capital
  // while thirsty), a bed to a comma; how many crops are ready; and her treats
  // (data-treats="carrot:2,red:1").
  const glass = state.greenhouse?.way;
  tag('greenhouse', glass === 'inside' ? 'room' : (glass ?? null));
  tag('beds', bedsTag);
  tag('ready', String(readyCount(state, data)));
  tag('treats', treatsTag);
}

/** A bed's spots as letters (see the greenhouse's test hooks in `showMode`). */
function bedLetters(): string {
  return state.beds
    .map((bed) =>
      bed
        .map((crop) => {
          if (!crop) return '-';
          const stage = cropStage(crop, data);
          const letters: Record<string, string> = {
            seed: 's',
            sprout: 'p',
            flowers: 'f',
            ready: 'r',
          };
          const letter = letters[stage] ?? 'l';
          return cropThirsty(crop, data) ? letter.toUpperCase() : letter;
        })
        .join(''),
    )
    .join(',');
}

/**
 * Test hooks: <body>'s data-thought is what her first unicorn's thought bubble shows, while it
 * does, and data-wild-thought what the wild one's at the fence shows ("treat": the one it loves).
 */
let thinkingShown: string | null = null;
let wildThinkingShown: string | null = null;
function showThinking(): void {
  const now = view.thinking;
  if (now !== thinkingShown) {
    thinkingShown = now;
    if (now === null) document.body.removeAttribute('data-thought');
    else document.body.setAttribute('data-thought', now);
  }
  const wild = view.wildThinking;
  if (wild !== wildThinkingShown) {
    wildThinkingShown = wild;
    if (wild === null) document.body.removeAttribute('data-wild-thought');
    else document.body.setAttribute('data-wild-thought', wild);
  }
}

/**
 * A wild unicorn's introduction as it arrives: its name and a line, over its card (the view swoops
 * the camera in, slides the card's bands in behind it and sparkles it), slanted as the bands are,
 * landing just after the last band and going as they slide out. Test hook: <body>'s data-intro is
 * who's being introduced, from the frame it starts to the frame it ends.
 */
const intro = document.getElementById('intro');
const introName = document.getElementById('intro-name');
const introLine = document.getElementById('intro-line');
if (!intro || !introName || !introLine) throw new Error('Missing #intro');
{
  const { seconds, fadeS, card } = data.wild.intro;
  const lastBand = Math.max(...card.bands.map((band) => band.delayS));
  const set = (name: string, value: string): void => {
    intro.style.setProperty(name, value);
  };
  set('--intro-fade', `${String(fadeS)}s`);
  set('--intro-delay', `${String(data.camera.swoopS + lastBand + card.slideS * 0.6)}s`);
  set('--intro-out', `${String(card.outS)}s`);
  set('--intro-out-delay', `${String(seconds - card.outS)}s`);
  set('--intro-slant', `${String(-(card.bands[0]?.slantDeg ?? 0))}deg`);
  const hex = (name: string): string =>
    `#${(data.palette[name] ?? 0).toString(16).padStart(6, '0')}`;
  set('--intro-ink', hex(card.ink));
  set('--intro-gold', hex(card.gold));
  introLine.textContent = card.line;
}
let introShown: string | null = null;
function showIntro(): void {
  const now = state.intro?.look ?? null;
  if (now === introShown || !intro || !introName) return;
  introShown = now;
  intro.hidden = now === null;
  // A foal's reveal: its own line, and no name yet (she names it next).
  const foal = now !== null && state.foals.some((f) => f.look === now);
  const unicorn = state.unicorns.find((u) => u.look === now);
  introName.textContent =
    now === null ? '' : unicorn ? nameOf(unicorn, data) : (data.herd[now]?.name ?? now);
  if (introLine) introLine.textContent = foal ? data.wedding.line : data.wild.intro.card.line;
  if (now === null) document.body.removeAttribute('data-intro');
  else document.body.setAttribute('data-intro', now);
}

/**
 * The schoolhouse (in and out by its door, as the barn's: the view swings it and fades through), and
 * in class the owl's three big number buttons (up while he asks: a tap answers; a wrong one
 * wobbles, the right one glows), the gold star at the end of the lesson (hers to tap: it swoops
 * into her sticker book, see `StarSwoop`), then, the book shut, two big picture buttons (she can't
 * read yet): 🔁 another lesson, and 🚪 out of the door (it pulses). The corner buttons step aside,
 * the corner door the way out till the star. Test hooks: <body>'s data-lesson is
 * where the lesson is (its phase) and data-question which sum (from 0), data-wobble how many wrong
 * taps this sum has had, data-stars her gold stars and data-rung where she is on the maths ladder,
 * each from the frame it changes (and the view's data-school, while the camera's in class).
 */
const schoolRoot = document.getElementById('school');
const answerRow = document.getElementById('answers');
const starCard = document.getElementById('star');
const leaveButton = document.getElementById('leave');
const afterRow = document.getElementById('after');
const anotherButton = document.getElementById('another');
const outButton = document.getElementById('out');
if (!schoolRoot || !answerRow || !starCard || !leaveButton || !afterRow) {
  throw new Error('Missing #school, #answers, #star, #leave or #after');
}
const answerButtons = Array.from({ length: data.school.maths.choices }, () => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'answer';
  button.addEventListener('click', () => {
    const n = Number(button.dataset['n']);
    if (Number.isInteger(n)) state = tapAnswer(state, n, data);
  });
  return button;
});
answerRow.replaceChildren(...answerButtons);
for (const button of [leaveButton, outButton]) {
  button?.addEventListener('click', () => {
    state = leaveSchool(state, data);
  });
}
anotherButton?.addEventListener('click', () => {
  state = anotherLesson(state, data);
});

/**
 * A words lesson's question (reading and spelling, queue item 19): its card, pictures and tiles
 * (see `WordLesson`). A tile she touches says its letter's sound at once, in the owl's voice, and
 * the right one dropping into its slot tocks; tapping a first sound's or spelling's card, the owl
 * asks again.
 */
const letterLine = data.voice.lines.find((line) => line.on === 'letterSound');
const wordLesson = new WordLesson(schoolRoot, data, {
  pick: (index) => {
    state = tapPicture(state, index, data);
  },
  touch: (tile) => {
    const letter = wordOf(state.lesson)?.choices[tile];
    if (letter && letterLine) voice.say(letterLine.id, state.elapsedS, letter);
  },
  drop: (tile, slot) => {
    const before = state.lesson;
    state = placeTile(state, tile, slot, data);
    const after = state.lesson;
    if (!before || !after) return 'back';
    if (after.wrong > before.wrong) return 'wrong';
    if (after.slots[slot] === tile) {
      voice.ring(data.school.words.placed);
      return 'in';
    }
    return 'back';
  },
  again: () => {
    const task = wordOf(state.lesson);
    if (!task || state.lesson?.phase !== 'ask') return;
    const on = task.kind === 'sound' ? 'askSound' : 'askSpell';
    const line = data.voice.lines.find((l) => l.on === on);
    if (line) voice.say(line.id, state.elapsedS, task.kind === 'sound' ? task.word[0] : task.word);
  },
});

/**
 * Her sticker book, opened from the schoolhouse (the 📖 under the door, any time in class), and as
 * a lesson's gold star lands in it (she taps the star: see `StarSwoop`): she takes one of three
 * stickers and drags it into her row, where it sticks with a squish (saved at once, where she put
 * it); a full row's prize box opens, the prize hers. The sounds are synthesized stand-ins from the
 * data.
 */
const bookButton = document.getElementById('book-open');
if (!bookButton) throw new Error('Missing #book-open');
bookButton.addEventListener('click', () => {
  state = openBook(state, data);
});
const starSwoop = new StarSwoop(
  data,
  starCard,
  bookButton,
  schoolRoot,
  () => {
    state = tapStar(state, data);
  },
  () => {
    voice.ring(data.school.star.chime);
  },
);
const { sounds } = data.stickers;
const stickerBook = new StickerBook(document.body, data, {
  choose: (sticker) => {
    state = chooseSticker(state, sticker);
  },
  lift: (index) => {
    state = liftSticker(state, index, data);
  },
  stick: (at) => {
    state = placeSticker(state, at, data);
    save();
  },
  putBack: () => {
    state = putStickerBack(state);
  },
  untie: () => {
    state = untiePrize(state);
  },
  closePrize: () => {
    state = closePrize(state);
  },
  close: () => {
    state = closeBook(state);
  },
  sound: (sound) => {
    if (sound === 'peel') voice.rustle(sounds.peel);
    else if (sound === 'squish') {
      voice.rustle(sounds.squish.noise);
      voice.ring(sounds.squish.thud);
    } else voice.ring(sounds.prize);
  },
});
let lessonShown = '';
let wobbled = 0;
function showLesson(): void {
  if (!schoolRoot || !answerRow || !starCard || !leaveButton || !afterRow) return;
  const lesson = state.lesson;
  const inside = view.inClass;
  const tags = document.body.dataset;
  const rung = String(state.school.progress.maths.rung);
  if (tags['rung'] !== rung) tags['rung'] = rung;
  const wordRung = String(state.school.progress.words.rung);
  if (tags['wordRung'] !== wordRung) tags['wordRung'] = wordRung;
  const turn = String(state.school.turn);
  if (tags['turn'] !== turn) tags['turn'] = turn;
  const stars = String(state.school.stars);
  if (tags['stars'] !== stars) {
    // A gold star is saved the moment she's given it.
    if (tags['stars'] !== undefined) save();
    tags['stars'] = stars;
  }
  const now = [
    inside,
    lesson?.phase,
    starReady(lesson, data),
    lesson?.question,
    lesson?.wrong,
    lesson?.tapped,
    lesson?.subject,
    lesson?.task.choices.join(','),
  ].join(' ');
  if (now === lessonShown) return;
  lessonShown = now;
  schoolRoot.hidden = !inside;
  const tag = (name: string, value: string | null): void => {
    if (value === null) document.body.removeAttribute(`data-${name}`);
    else document.body.setAttribute(`data-${name}`, value);
  };
  tag('lesson', lesson?.phase ?? null);
  tag('subject', lesson?.subject ?? null);
  tag('question', lesson ? String(lesson.question) : null);
  tag('wobble', lesson ? String(lesson.wrong) : null);
  // The number buttons are a sum's (a words question has its own: see `WordLesson`).
  const sum = sumOf(lesson);
  answerRow.hidden = !sum || !(asking(lesson) || lesson?.phase === 'right');
  const right = lesson?.phase === 'right';
  for (const [index, button] of answerButtons.entries()) {
    const n = sum?.choices[index];
    button.dataset['n'] = n === undefined ? '' : String(n);
    button.textContent = n === undefined ? '' : String(n);
    button.setAttribute('aria-label', n === undefined ? '' : String(n));
    const tapped = n !== undefined && n === lesson?.tapped;
    button.classList.toggle('right', right && tapped);
    button.classList.toggle('dim', right && !tapped);
    button.disabled = !asking(lesson);
  }
  // A wrong tap: its button wobbles (again, at each one).
  const wrong = lesson?.wrong ?? 0;
  if (sum && lesson && wrong > wobbled) {
    const index = sum.choices.indexOf(lesson.tapped ?? NaN);
    const button = answerButtons[index];
    if (button) {
      // Off and on again, with a layout between, so its animation starts over.
      button.classList.remove('wobble');
      button.getBoundingClientRect();
      button.classList.add('wobble');
    }
  }
  if (!lesson || wrong === 0) for (const button of answerButtons) button.classList.remove('wobble');
  wobbled = wrong;
  const phase = lesson?.phase;
  const done = phase === 'done';
  starCard.hidden = !(phase === 'star' || phase === 'swoop');
  // The book shut after the gold star: another lesson, or out (the big door's the way out now).
  afterRow.hidden = !done;
  // From the gold star on, the corner door steps aside (a tap anywhere's for the star).
  leaveButton.hidden = phase === 'star' || phase === 'swoop' || phase === 'book' || done;
}

/** The book's button in class: there whenever the book's shut (its own redraw, every frame). */
function showBookButton(): void {
  const hidden = state.book !== null;
  if (bookButton && bookButton.hidden !== hidden) bookButton.hidden = hidden;
}

/** The hearts she's given, shown in the corner. Test hook: <body>'s data-hearts. */
let heartsShown = -1;
function showHearts(): void {
  // Hers, and those her apples gave the wild one at the fence.
  const given = state.unicorns.reduce((sum, unicorn) => sum + unicorn.hearts, 0);
  const hearts = given + (state.wild?.hearts ?? 0);
  if (hearts === heartsShown) return;
  const first = heartsShown < 0;
  heartsShown = hearts;
  if (heartBadge) heartBadge.textContent = `❤️ ${String(hearts)}`;
  document.body.dataset['hearts'] = String(hearts);
  // Saved the moment she earns one, so a heart is never lost.
  if (!first) save();
}

/**
 * The phone's back (gesture or button) pauses the game instead of leaving it: she never means it
 * (it's her thumb at the edge while dragging), so it loses nothing. Paused, game time stops, the
 * save's written, and the game shows dimmed behind one big ▶ that plays on exactly where she was. A
 * second back while paused leaves (the grown-ups' way out). Test hook: <body>'s data-paused is
 * there while it's paused, from the frame it pauses.
 */
const pausedCard = document.getElementById('paused');
const playButton = pausedCard?.querySelector<HTMLButtonElement>('.play');
if (!pausedCard || !playButton) throw new Error('Missing #paused');
pausedCard.style.setProperty(
  '--pause-dim',
  `color-mix(in srgb, ${cssColour(data.palette, data.scene.pause.dim)} ${String(data.scene.pause.dimShare * 100)}%, transparent)`,
);
function showPaused(): void {
  // Played on (from anywhere): the ⚙️ card goes too.
  if (!state.paused && settingsCard.open) settingsCard.hide();
  if (!pausedCard || pausedCard.hidden === !state.paused) return;
  pausedCard.hidden = !state.paused;
  if (state.paused) document.body.dataset['paused'] = '';
  else delete document.body.dataset['paused'];
}
const backGuard = new BackGuard(() => {
  // Over the ⚙️ card, back closes it (⚙️ armed it): back to the pause card.
  if (settingsCard.open) {
    settingsCard.hide();
    logger.log('settings.closed', { by: 'back' });
    return;
  }
  // On the title there's nothing to pause (a second back leaves, as ever; Play arms it again).
  if (behindTitle()) return;
  state = pause(state);
  save();
  showPaused();
});
// The pause button, bottom left (Brandon, Dec 13): the same pause as the back gesture.
const pauseButton = document.getElementById('pause');
if (!pauseButton) throw new Error('Missing #pause');
pauseButton.addEventListener('click', () => {
  if (behindTitle() || state.paused) return;
  state = pause(state);
  save();
  showPaused();
});
/** The ⏸ button shows bottom left, but not on a screen whose own buttons are there (data). */
function showPauseButton(): void {
  const hide = data.scene.pause.hideOn.includes(screenOf(view.mode, state, data));
  if (pauseButton && pauseButton.hidden !== hide) pauseButton.hidden = hide;
}
/**
 * The season's greeting (data/seasons.ts): the first time on a Christmas-season day she's free on the
 * ranch, "Merry Christmas, Lara!" on a big card; a tap anywhere puts it away. Once a play session
 * and never saved (it's a hello, not a prize), so the game opened again tomorrow says it again.
 * Test hook: <body>'s data-greeting is the season's id while it's up.
 */
const seasonRoot = document.getElementById('season');
if (!seasonRoot) throw new Error('Missing #season');
let greeted = season === null || season.greeting === null || params.get('greeting') === 'off';
const seasonCard = new SeasonCard(seasonRoot, data, () => {
  seasonCard.hide();
  logger.log('season.greeting', { shown: false, season: season?.id ?? 'none' });
});
function showGreeting(): void {
  if (greeted || behindTitle() || !greetingDue(state)) return;
  greeted = true;
  if (!season) return;
  seasonCard.show(season, data.hero.name);
  logger.log('season.greeting', { shown: true, season: season.id });
}
/**
 * The ⚙️ Settings card (queue 43), from the pause card: open to her. A change is used at once
 * (the view's tools land where it says) and kept; ✓ (or back) goes back to the pause card.
 */
const settingsRoot = document.getElementById('settings');
const gearButton = pausedCard.querySelector<HTMLButtonElement>('.gear');
if (!settingsRoot || !gearButton) throw new Error('Missing #settings');
const settingsCard = new SettingsCard(settingsRoot, pausedCard, data, {
  change: (changed, why) => {
    if (changed.aim !== settings.aim) logger.log('settings.aim', { aim: changed.aim, why });
    const was = volumeLevels(settings);
    const now = volumeLevels(changed);
    if (Object.entries(now).some(([k, v]) => was[k as keyof typeof was] !== v)) {
      logger.log('settings.volume', { ...now, why });
    }
    settings = changed;
    view.settings = settings;
    mixSettings();
    keepSettings();
  },
  close: () => {
    settingsCard.hide();
    logger.log('settings.closed', { by: 'done' });
  },
  gate: (opened, heldS) => {
    logger.log('settings.gate', { opened, heldS: Math.round(heldS * 10) / 10 });
  },
  startOver: () => {
    logger.log('save.startedOver', { playedS: Math.round(state.elapsedS) });
    try {
      localStorage.removeItem(data.save.key);
    } catch (error) {
      logger.log('save.failed', { when: 'startOver', error: String(error) });
    }
    leaveFor();
  },
  backup: () => {
    // The save as it is now (paused: nothing's moving), as a file to keep.
    const text = toSave(state);
    const day = new Date().toISOString().slice(0, 10);
    const name = `${data.settings.grownUps.file}-${day}.json`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = name;
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(link.href);
    }, 10_000);
    settingsCard.note(`Saved as ${name}.`);
    logger.log('save.backedUp', { bytes: text.length, playedS: Math.round(state.elapsedS) });
  },
  restore: (text, name) => {
    // Checked as a save is when the game loads: one that doesn't fit is refused whole, and nothing
    // here changes.
    const loaded = fromSave(text, data);
    if ('problem' in loaded) {
      logger.log('save.restoreRefused', { problem: loaded.problem, bytes: text.length });
      settingsCard.note(
        `${name} isn't a ranch this game can load, so nothing was changed. (${loaded.problem})`,
        true,
      );
      return;
    }
    settingsCard.askFirst(
      `Load the ranch in ${name}? The ranch here now will be replaced. (Back it up first to keep it.)`,
      'Cancel',
      'Load it',
      () => {
        try {
          localStorage.setItem(data.save.key, text);
        } catch (error) {
          logger.log('save.failed', { when: 'restore', error: String(error) });
          settingsCard.note('This device would not keep it, so nothing was changed.', true);
          return;
        }
        logger.log('save.restored', {
          bytes: text.length,
          playedS: Math.round(loaded.state.elapsedS),
        });
        leaveFor();
      },
    );
  },
});
/**
 * Starts the game again from what's in the storage now (a fresh game, or a restored one): nothing
 * of this one is written on the way out. ?test is kept (its hooks), nothing else.
 */
function leaveFor(): void {
  leaving = true;
  location.replace(`${location.pathname}${params.has('test') ? '?test' : ''}`);
}
gearButton.addEventListener('click', () => {
  if (!state.paused) return;
  settingsCard.show(settings);
  logger.log('settings.opened', { aim: settings.aim });
  // From inside the tap: back closes the card again (not the page).
  backGuard.arm();
});
playButton.addEventListener('click', () => {
  state = resume(state);
  // From inside the tap (Chrome skips an entry added without one): back pauses again.
  backGuard.arm();
  showPaused();
});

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
    // Time played (s): it stands still while paused.
    elapsed: () => state.elapsedS,
    // The settings (queue 43): the aim now, and set it (as the slider does: used and kept).
    settingsNow: () => ({ ...settings }),
    setAim: (aim: number) => {
      settings = { ...settings, aim: stepAim(aim, data) };
      view.settings = settings;
      keepSettings();
    },
    // The save as it'd be written now (queue 44's backup round trip compares it).
    saveText: () => toSave(state),
    // Where the aim's ring is showing (CSS px), or null.
    aimRingAt: () => {
      const ring = document.getElementById('aim-ring');
      if (!ring || ring.hidden) return null;
      const r = ring.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    },
    // The title's tour: on to `s` s into its loop (it carries on from there).
    tourTo: (s: number) => {
      tourS = s;
    },
    // Every voice line said so far: its id, when (s of play) and how it sounded.
    said: () => voice.said,
    // The skyline's clouds drift on `seconds` (and after that only when asked).
    skyStep: (seconds: number) => {
      view.skyStep(seconds);
    },
    // The camera pinned somewhere (the world's m), to look at the sky by itself; no arguments lets
    // it go.
    pinCamera: (
      eye: [number, number, number] | null = null,
      look: [number, number, number] = [0, 0, 0],
    ) => {
      view.pinCamera(eye, look);
    },
    // Where one of her unicorns is on the screen (the first, unless another's index is given).
    unicornOnScreen: (index = 0) => {
      const unicorn = state.unicorns[index];
      return unicorn ? view.screenOf(unicorn.at) : null;
    },
    // Where the wild one at the fence is on the screen (its side, a little above its middle).
    wildOnScreen: () => (state.wild ? view.screenOf(state.wild.at, 1.0) : null),
    // Straight home to the ranch, by the yard's middle (so a test of something there needn't walk).
    // Home on the ranch, a step from one of her unicorns (toward the yard's middle), so it's near
    // her wherever it's wandered.
    besideUnicorn: (index = 0) => {
      const unicorn = state.unicorns[index];
      if (!unicorn) return;
      const [cx, cz] = data.walk.areas.ranch.at;
      const [x, z] = unicorn.at;
      const d = Math.hypot(cx - x, cz - z) || 1;
      const step = Math.min(1.5, d);
      const at: [number, number] = [x + ((cx - x) / d) * step, z + ((cz - z) / d) * step];
      state = { ...leave(state, data), hero: { ...state.hero, at, goal: null } };
    },
    goHome: () => {
      const [x, , z] = data.ranch.hero.position;
      state = { ...leave(state, data), hero: { ...state.hero, at: [x, z], goal: null } };
    },
    // Straight into the schoolhouse for a lesson, from its door (so a test needn't walk there).
    atSchool: () => {
      const hero = { ...state.hero, at: standPoint('school', data), goal: null };
      state = startLesson({ ...leave(state, data), hero }, data);
    },
    // A take-away of these numbers for the lesson's sum now (so a test of the eating needn't wait
    // for the ladder to pick one with plenty eaten).
    takeSum: (have: number, change: number) => {
      const lesson = state.lesson;
      if (!lesson) return;
      const answer = have - change;
      const choices = choicesFor(answer, new Rng(state.rng), data);
      state = {
        ...state,
        lesson: { ...lesson, task: { kind: 'take', have, change, answer, choices } },
      };
    },
    // Straight to the lesson's gold star, as if she'd just answered its last sum right (so a test
    // of the star and the book needn't sit through the whole lesson).
    toStar: () => {
      const lesson = state.lesson;
      if (!lesson) return;
      const school = { ...state.school, stars: state.school.stars + 1 };
      const question = data.school.questions - 1;
      state = { ...state, lesson: { ...lesson, phase: 'star', s: 0, question }, school };
    },
    // Her gold star as if it had waited this long (s) for her tap (so a test of the owl's nudge
    // needn't sit through the wait).
    starWaited: (s: number) => {
      const lesson = state.lesson;
      if (lesson?.phase !== 'star') return;
      state = { ...state, lesson: { ...lesson, s } };
    },
    // The lesson as it is (its sum, its phase), and her school (where she is, her stars).
    lesson: () => state.lesson,
    school: () => state.school,
    // This many more gold stars, as if she'd had the lessons (to fill the sticker book quickly).
    giveStars: (n: number) => {
      state = { ...state, school: { ...state.school, stars: state.school.stars + n } };
    },
    // The sticker book: open (in class), and what's in it; her seeds and what she's unlocked.
    openBook: () => {
      state = openBook(state, data);
    },
    book: () => state.book,
    // The first of the three offered stuck straight into the row she's filling, as if she'd
    // dragged it to its own place there (any prize box open first untied and shut, as if she'd
    // seen it): to reach a later row's prize without dragging every sticker before it.
    stickFirst: () => {
      state = closePrize(untiePrize(state));
      const first = state.book?.offer[0];
      if (!first) return;
      const inRow = state.stickers.length % data.stickers.perRow;
      state = chooseSticker(state, first);
      state = placeSticker(state, [(inRow + 0.5) / data.stickers.perRow, 0.5], data);
    },
    stickers: () => state.stickers,
    prizes: () => ({ seeds: state.seeds, cropSeeds: state.cropSeeds, closet: state.closet }),
    // Her next lesson on this rung (its id, on either ladder: 'spelling', 'add-5'…), that
    // subject's turn next; and straight into class for it, if `go`.
    nextLesson: (id: string, go = false) => {
      const school = nextLessonOn(state.school, id, data);
      if (!school) throw new Error(`No rung called "${id}"`);
      state = { ...state, school };
      if (go) {
        const hero = { ...state.hero, at: standPoint('school', data), goal: null };
        state = startLesson({ ...leave(state, data), hero }, data);
      }
    },
    // Whose turn the next lesson is (a subject), where she is on its ladder untouched.
    turnOf: (subject: string) => {
      const turn = data.school.turns.findIndex((t) => t === subject);
      if (turn < 0) throw new Error(`No turn for ${subject}`);
      state = { ...state, school: { ...state.school, turn } };
    },
    // Her place on the maths ladder (a rung's index), so a test can start on take-aways.
    setRung: (rung: number) => {
      const progress = { ...state.school.progress, maths: { rung, streak: 0 } };
      state = { ...state, school: { ...state.school, progress } };
    },
    // A wild one comes to the fence now (Midnight, or the one named), with no introduction (as if
    // it had come a while ago).
    callWild: (look: string = firstWild) => {
      state = comeToFence(state, look, data);
    },
    // The wild one at the fence with this many of its favourite apples eaten (standing where they
    // brought it), so a test of the last needn't feed the others.
    wildFed: (fed: number) => {
      const wild = state.wild;
      if (wild) state = { ...state, wild: { ...wild, fed, at: wildStand(wild.look, fed, data) } };
    },
    // A wild one (Midnight, or the one named) comes and joins her straight away (for a test of two
    // unicorns on the ranch).
    befriend: (look: string = firstWild) => {
      state = join(comeToFence(state, look, data), data);
    },
    // One of her unicorns with this many hearts (its level stays: if they reach the next, it goes
    // up, celebrating, as if she'd just given them).
    setHearts: (index: number, hearts: number) => {
      state = {
        ...state,
        unicorns: state.unicorns.map((u, i) => (i === index ? { ...u, hearts } : u)),
      };
    },
    // Where one of her unicorns is on the screen inside the stable (its middle), and the mirror.
    unicornInside: (look: string = data.unicorn.start) => view.insideOnScreen(look),
    // In the barn: how far along the stall row the view is, where it's settling, and the stall
    // in its middle, whole (its index), or null.
    rowView: () => view.rowView(),
    mirrorOnScreen: () => view.mirrorOnScreen(),
    // How far round (radians) the barn's left door has swung in, as drawn.
    doorAngle: () => view.doorAngle,
    // How far the schoolhouse's door has swung in (radians), as last drawn.
    schoolDoorAngle: () => view.schoolDoorAngle,
    // In class, the apple her unicorn's eating and how far its muzzle is from it (m), or null.
    muzzleGap: () => view.muzzleGap,
    // How far open the owl's beak is (radians; 0 is shut), as last drawn.
    beakOpen: () => view.beakOpen,
    // Where a level-up's card frames the new thing: the part, where its middle lands in the window
    // (0, 0 is centred) and how far out its farthest corner does (the round window is 1).
    levelFraming: () => view.levelFraming(state),
    // What one of her unicorns has from levels: its level, its horn, its sparkles and shimmer.
    levelOf: (index = 0) => {
      const u = state.unicorns[index];
      return u && { level: u.level, horn: u.horn, sparkles: u.sparkles, shimmer: u.shimmer };
    },
    // One of her unicorns as thirsty, hungry, lonely and tangled as this (0 to 1 each; any left out
    // stay).
    setNeeds: (
      index: number,
      needs: { thirst?: number; hunger?: number; loneliness?: number; tangles?: number },
    ) => {
      state = {
        ...state,
        unicorns: state.unicorns.map((u, i) => (i === index ? { ...u, ...needs, restS: 0 } : u)),
      };
    },
    strokeAt: () => {
      const unicorn = state.unicorns[state.caring ?? 0];
      if (!unicorn) return null;
      // Its neck, on her side.
      const [x, y] = view.screenOf(
        inFrame(unicorn, 0.15 * sideOf(unicorn, state.hero.at), 0.7),
        1.1,
      );
      return [x, y + view.handPx];
    },
    // At the trough: the valve wheel's middle, and where to put a finger to aim the hose into the
    // trough's middle (its opening; the aim is a little above the finger).
    wheelAt: () => view.wheelOnScreen(),
    // How near its middle (CSS px) a finger turns the wheel (a share of it as drawn).
    wheelGrabPx: () => view.wheelGrabPx,
    // Where the unicorn's muzzle is, against the trough and its water.
    noseInTrough: () => view.noseInTrough(state.trough),
    // Where the gate she came in by (queue 31) is on the screen, half way up it; and the trough.
    gateOnScreen: () => view.screenOf(data.ranch.gate.at, data.ranch.gate.height / 2),
    // The Christmas tree's middle on the screen (a third of the way up it), or null with no tree.
    treeOnScreen: () => {
      const tree = season?.decor.find((piece) => piece.kind === 'tree');
      return tree ? view.screenOf(tree.at, tree.height * 0.33) : null;
    },
    // (Its front wall, half way up: the water's middle can be behind a unicorn drinking there.)
    troughOnScreen: () => {
      const trough = data.ranch.spots.trough;
      return view.screenOf(spotPoint(trough, 0, trough.size[2] / 2), trough.size[1] * 0.6);
    },
    // The manger's front wall, half way up (a guide's "Tap the manger", queue 39).
    // The buildings' invites (queue 40), and what the view last told them (on the screen, quiet).
    invites: () => ({ ...state.invites, sees: state.sees, taught: state.taught }),
    // A building's front wall, half way up (an invite's "Tap the school!", queue 40).
    buildingOnScreen: (id: 'school' | 'house' | 'greenhouse') => {
      const building = data.ranch.spots[id];
      return view.screenOf(spotPoint(building, 0, building.size[2] / 2), building.size[1] * 0.5);
    },
    mangerOnScreen: () => {
      const feed = data.ranch.spots.feed;
      return view.screenOf(spotPoint(feed, 0, feed.size[2] / 2), feed.size[1] * 0.6);
    },
    // A full trough, straight away (so a test of drinking needn't fill it first).
    // The screen she's on (logs.ts's screens), as the ⏸ button's hiding and the log name it.
    screenName: () => screenOf(view.mode, state, data),
    fillTrough: () => {
      state = { ...state, trough: 1 };
    },
    // Where the hose's water lands, and whether the rules count it as in the trough.
    landing: () => {
      const { at, into } = view.landing();
      return { at, inTrough: into && inTrough([at[0], at[2]], data) };
    },
    // The weather (core/weather.ts): the red tree picked bare and thirsty; how full the trough is;
    // and `seconds` of play's weather on at once, with what its rain does (a shower's minute
    // needn't be waited out).
    thirstyTree: () => {
      state = { ...state, tree: { ...state.tree, apples: 0, water: 0, grownS: 0 } };
    },
    troughNow: () => state.trough,
    weatherOn: (seconds: number) => {
      for (let t = 0; t < seconds; t += data.timing.maxStepS) {
        weather = stepWeather(weather, state, data.timing.maxStepS, data);
        state = rainOn(state, weather, data.timing.maxStepS, data);
      }
    },
    // Every unicorn out on the ranch shakes or shivers now (a screenshot of it, mid-reaction).
    rainReact: (kind: 'shake' | 'shiver') => {
      for (const u of state.unicorns) view.rainReact(u.look, kind);
    },
    // Every umbrella design there is (ids, in the wardrobe's order), for the contact sheet.
    umbrellaDesigns: () => Object.keys(data.wardrobe.umbrellas),
    // Each design's picture (the mirror's button and the present box's), by id, for the sheet.
    umbrellaPictures: () =>
      Object.fromEntries(
        Object.entries(data.wardrobe.umbrellas).map(([id, look]) => [
          id,
          umbrellaPicture(look, data.palette),
        ]),
      ),
    // The trough this full (0 to 1), so a test can see it fill from there.
    setTrough: (level: number) => {
      state = { ...state, trough: level };
    },
    // Straight to the trough, in the water view (so a test of the valve needn't walk there).
    atTrough: () => {
      state = atTrough(state);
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
    // Straight into the stable, at its door (so a test of the mirror needn't walk there).
    atStable: () => {
      state = {
        ...leave(state, data),
        hero: { ...state.hero, at: standPoint('stable', data), goal: null },
      };
      state = insideStable(state);
    },
    // Her family photos (how many), and where one on her wall is on the screen (in her room).
    photos: () => state.photos.length,
    photoOnScreen: (index = 0) => view.photoOnScreen(index),
    // Straight into the greenhouse, at its door (so a test of its beds needn't walk to the orchard),
    // and where its things are on the screen inside (seeds, can, basket, a spot, a crop's leaves).
    atGreenhouse: () => {
      state = {
        ...leave(state, data),
        hero: { ...state.hero, at: standPoint('greenhouse', data), goal: null },
      };
      state = insideGreenhouse(state);
    },
    greenhouseOnScreen: (
      what: 'seeds' | 'can' | 'basket' | 'spot' | 'leaves' | 'berry' | 'jar' | 'sow' | 'pour',
      bed = 0,
      spot = 0,
      index = 0,
    ) => view.greenhouseOnScreen(what, bed, spot, index),
    // What her finger's holding in the greenhouse, whether the can's pouring, how far up a carrot,
    // whether anything picked is still flying to her basket.
    greenhouseHolding: () => view.greenhouseHolding,
    // Whether a recorded sound (by its name in `sounds.samples`) is loaded and ready to play.
    soundReady: (name: string) => voice.sounds.ready(name),
    // The looping sounds playing now (the hose's water, by what it lands on), each with its rate.
    soundsHeld: () => voice.sounds.held(),
    // One of her unicorns whinnies now (by name; her first if none's given), at its own pitch.
    whinny: (look?: string) => {
      const who = look ?? state.unicorns[0]?.look;
      if (who) whinnyNow(who, 'test', whinnyPitch(state, who, data));
    },
    // The crop in a bed's spot (its name, how long it's grown, how far its water lasts), or null.
    cropAt: (bed: number, spot: number) => state.beds[bed]?.[spot] ?? null,
    // A seed planted in a bed's spot, as a drag from the basket would (inside the greenhouse).
    plantAt: (bed: number, spot: number) => {
      state = plantSeed(state, bed, spot, data);
    },
    // Crops in the greenhouse grown on this many seconds (watered as they need), as play would: every
    // one, or the one in a bed's spot.
    growCrops: (seconds: number, bed?: number, spot?: number) => {
      const one = (b: number, s: number): boolean => bed === undefined || (b === bed && s === spot);
      state = {
        ...state,
        beds: state.beds.map((crops, b) =>
          crops.map((c, s) => (c && one(b, s) ? growWatered(c, seconds, data) : c)),
        ),
      };
    },
    // Straight into her house, at her front door (so a test of her mirror needn't walk there).
    atHome: () => {
      state = {
        ...leave(state, data),
        hero: { ...state.hero, at: standPoint('house', data), goal: null },
      };
      state = insideHome(state);
    },
    // What she has on, and what's in her closet.
    outfit: () => ({
      hair: state.hero.hair,
      shirt: state.hero.shirt,
      umbrella: state.hero.umbrella,
      closet: state.closet,
    }),
    // The day she last played, and the holiday presents still to unbox.
    holidays: () => ({ lastOpened: state.lastOpened, gifts: state.gifts }),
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
    // In the orchard, a few steps in front of the wedding arch (so a test of a wedding needn't
    // walk the lane), and where the arch is on the screen (its flowered top), to tap.
    nearArch: () => {
      const at = archPoint(0.3, data.wedding.places.hero[1] + 0.7, data);
      state = { ...leave(state, data), hero: { ...state.hero, at, goal: null } };
    },
    // At the arch, its picker up (for screenshots and layout tests: a wedding test taps the arch).
    atArch: () => {
      const at = standPoint('arch', data);
      state = openArch({ ...leave(state, data), hero: { ...state.hero, at, goal: null } });
    },
    archAt: () => view.screenOf(data.ranch.spots.arch.at, data.ranch.spots.arch.size[1] * 0.8),
    // The wedding (its phase, who's picked, its foal), her foals, and on the screen the garland
    // and the couple (between their heads), to tap or drag it onto.
    wedding: () => state.wedding,
    foals: () =>
      state.foals.map((f) => ({
        look: f.look,
        parents: f.parents,
        follows: f.follows,
        grown: f.grown,
        ageS: f.ageS,
      })),
    // Her unicorns out on the ranch, in order (who each is).
    unicornsOut: () => state.unicorns.map((u) => ({ look: u.look })),
    // Where one of her unicorns is on the screen, by who it is (a foal's middle: it's small).
    unicornAt: (look: string) => {
      const unicorn = state.unicorns.find((u) => u.look === look);
      const small = state.foals.some((f) => f.look === look && !f.grown);
      return unicorn ? view.screenOf(unicorn.at, small ? 0.35 : 0.8) : null;
    },
    garlandAt: () => view.garlandOnScreen(),
    coupleAt: () => view.coupleOnScreen(),
    // How close the wedding's figures come as drawn (m), and a camera pinned in the arch's frame
    // (a side view for frame sheets; null lets it go).
    weddingGaps: () => view.weddingGaps(),
    weddingShot: () => view.weddingShot(),
    // Each foal and the parent it's with, as drawn (see the view's foalGaps); the ranch camera on
    // one of her unicorns rather than her (null, her).
    foalGaps: () => view.foalGaps(),
    cameraOn: (look: string | null) => {
      view.pinCameraOn(look);
    },
    archCamera: (eye: [number, number, number] | null, look?: [number, number, number]) => {
      view.pinArchCamera(eye, look);
    },
    // Where one of her unicorns is, by who it is (out on the ranch), or null.
    unicornNamed: (look: string) => state.unicorns.find((u) => u.look === look) ?? null,
    // Where the apple tree's canopy is on the screen (to shake it across).
    treeAt: () => view.treeOnScreen(),
    // Straight to a seed plot (its index), as if she'd walked there: its planting view, or its
    // tree's to pick.
    atPlot: (index: number) => {
      const at = plotStand(index, data);
      if (!at) return;
      state = { ...leave(state, data), hero: { ...state.hero, at, goal: null } };
      state = atPlot(state, index);
    },
    // Where a seed plot's middle is on the screen (to tap it, or swipe over it).
    plotAt: (index: number, cornerX?: number, cornerZ?: number, up?: number) =>
      view.plotOnScreen(index, cornerX, cornerZ, up),
    // What a tap at a point on the screen (CSS px) would land on.
    tapAt: (x: number, y: number) => view.tapOnScreen(x, y),
    // Where to put a finger for her shovel's tip (or her hand) to be on a plot's soil at (x, z) m
    // from its middle (its hole's middle by default), and where a heap round its hole is (m).
    workAt: (index: number, x?: number, z?: number) => view.workFinger(index, x, z),
    heapSpot: (index: number, heap: number) => view.heapSpot(index, heap),
    // Where to put a finger carrying a seed for it to be over a plot's hole.
    holeAt: (index: number) => view.holeFinger(index),
    // Where to put a finger to aim the orchard's hose at a seed plot's soil.
    plotWaterAt: (index: number) => view.plotWaterFinger(index),
    // Fast growth: every tree and planted seed grows on this many seconds of play at once (a
    // second at a time, as the frames would), so a test needn't wait five minutes for apples.
    grow: (seconds: number) => {
      for (let s = 0; s < seconds; s++) {
        state = {
          ...state,
          tree: growTree(state.tree, 1, data),
          plots: state.plots.map((plot) => growPlot(plot, 1, data)),
        };
      }
    },
    // What's in her basket, by colour, and her seeds.
    basket: () => state.basket,
    seeds: () => state.seeds,
    // Where Lara is on the ground (x, z), and a walk to a point there as a tap on it would send her.
    heroAt: () => state.hero.at,
    // Where her chest is on the screen (her shirt's patch), for a close look at what she's wearing.
    heroOnScreen: () => view.screenOf(state.hero.at, 0.45),
    walkTo: (x: number, z: number) => {
      state = sendToGround(state, [x, z], data);
    },
    // Lara set down standing at (x, z) on the ground, and one of her unicorns standing at (x, z)
    // facing `heading`, wanting nothing and resting a long while: in her way, for a test.
    putHero: (x: number, z: number) => {
      state = { ...leave(state, data), hero: { ...state.hero, at: [x, z], goal: null } };
    },
    standUnicorn: (index: number, x: number, z: number, heading: number) => {
      const stand = { at: [x, z] as const, heading, goal: null, restS: 600 };
      const content = { thirst: 0, hunger: 0, loneliness: 0 };
      state = {
        ...state,
        unicorns: state.unicorns.map((u, i) => (i === index ? { ...u, ...stand, ...content } : u)),
      };
    },
    // Where the follow camera looks, ahead of her (x, z m): see core/lead.ts.
    lead: () => view.lead,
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
    // Every unicorn out wanting her as much as can be, and nothing else, and done resting: they
    // set off to her at once (or, with her in the orchard, to wait for her by the grove).
    allWantHer: () => {
      const wanting = { loneliness: 1, thirst: 0, hunger: 0, restS: 0 };
      state = { ...state, unicorns: state.unicorns.map((u) => ({ ...u, ...wanting })) };
    },
    // Where to put a finger to hold an apple at the unicorn's mouth, in the care view.
    mouthAt: () => view.mouthFinger(),
    // Where to put a finger for her hand to be well inside the coat and the mane of the unicorn
    // she's with, for brushing (null for one she can't reach), clear of the buttons top and bottom.
    brushSpotsAt: () => view.brushSpotsOnScreen(110, innerHeight - 120),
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

/**
 * The title's tour (queue 30): once everything's loaded, a slow loop round the ranch, the orchard
 * and inside the barn, her house and the school (title.tour), behind the logo. ?tourAt=20 starts
 * it 20 s in (screenshots). Test hook: <body>'s data-tour names the stop it's at.
 */
let tourS = Math.max(0, Number(params.get('tourAt')) || 0);
/** Play: from inside a building, fading out onto the ranch first (s so far), then flying down. */
let leavingS: number | null = null;
/** Whether the naming card's still to come up once she's in (a new game). */
let nameAfterPlay = false;
/** When Play could first be pressed (ms since the page opened), for the log. */
let readyAtMs: number | null = null;

/** Whether the game's standing still behind the title (it's up, and she hasn't pressed Play). */
function behindTitle(): boolean {
  return title !== null && title.up && !title.going;
}

/** Moves the tour on by `dtS`; false once it's over (she's pressed Play and is on her way in). */
function touring(dtS: number): boolean {
  if (!title?.up || (title.going && leavingS === null)) return false;
  const { tour: path } = data.title;
  if (leavingS !== null) {
    // Going in from inside a building: fade to the sky, then out onto the ranch and down to her.
    leavingS += dtS;
    title.tourFade = Math.min(1, Math.max(title.tourFade, leavingS / path.fadeS));
    if (title.tourFade < 1) return true;
    const first = path.stops.find((stop) => stop.place === 'ranch');
    if (first) view.tour('ranch', first.from);
    flyDown();
    return true;
  }
  if (title.ready) tourS += dtS;
  if (title.ready && readyAtMs === null) {
    // The load: how long from opening the page till Play could be pressed, and the song's state.
    readyAtMs = performance.now();
    logger.log('title.ready', {
      loadMs: Math.round(readyAtMs),
      song: document.body.dataset['song'] ?? 'none',
    });
  }
  const at = tourAt(path.stops, path.fadeS, tourS);
  title.tourFade = at.fade;
  view.tour(at.stop.place, at.shot);
  if (document.body.dataset['tour'] !== at.stop.id) document.body.dataset['tour'] = at.stop.id;
  return true;
}

/** The camera flies down to her, and the sky's fade (if any) lifts as it does. */
function flyDown(): void {
  leavingS = null;
  view.endTour(data.title.play.flyS);
  delete document.body.dataset['tour'];
  const lift = (): void => {
    if (!title) return;
    title.tourFade = Math.max(0, title.tourFade - 1 / 30 / data.title.tour.fadeS);
    if (title.tourFade > 0 && title.up) requestAnimationFrame(lift);
  };
  requestAnimationFrame(lift);
}

if (title) {
  title.onPlay = () => {
    // From inside the tap: back pauses again from here on.
    backGuard.arm();
    // (Not in the opening: it brings the card up in its turn.)
    nameAfterPlay = unnamed(state, data) !== null && !state.opening;
    logger.log('title.play', {
      waitedS: readyAtMs === null ? 0 : Math.round((performance.now() - readyAtMs) / 100) / 10,
      song: document.body.dataset['song'] ?? 'none',
      newGame: nameAfterPlay,
    });
    const place = document.body.dataset['tour'];
    const outside = data.title.tour.stops.find((stop) => stop.id === place)?.place === 'ranch';
    if (outside) flyDown();
    else leavingS = 0;
  };
}

/** A new game: once the title's gone (she's in), the naming card comes up, as her first tap did. */
function openNamingAfterPlay(): void {
  if (!nameAfterPlay || title?.up) return;
  nameAfterPlay = false;
  if (state.naming || unnamed(state, data) === null) return;
  state = openNaming(state, data);
  namingCard.show(state);
}

// The playtest log's events (core/events.ts: what changed each frame), the frame rate per screen
// (qc-kit's FrameRecorder), and the grown-ups' menu: a pattern of corner taps (logs.gesture), never
// a button, so it can stay on her own link (Brandon, Dec 11). It pauses the game while it's open.
const watcher = new EventWatcher(logger, data);
let seen = state;
const recorder = new FrameRecorder(logger, data.logs.recorder);
const menu = mountDebugMenu({
  root: document.body,
  logger,
  build,
  upload: data.logs.upload,
  filePrefix: data.logs.filePrefix,
  gesture: data.logs.gesture,
  title: 'Grown-ups',
  sections: [
    {
      title: 'Frame rate',
      note: 'A tour of every screen, twice (it never saves), then a summary to send.',
      items: [
        {
          label: 'Run the frame-rate tour',
          run: () => {
            location.assign(`${location.pathname}?named&perf`);
          },
        },
      ],
    },
  ],
  // Paused as the phone's back pauses it: the save's written, and ▶ plays on once it's closed.
  onOpen: () => {
    state = pause(state);
    save();
    showPaused();
  },
  beforeExport: () => {
    recorder.flush();
  },
});
document.addEventListener('visibilitychange', () => {
  const hidden = document.visibilityState === 'hidden';
  // Its stretch of frames is logged before the phone may drop the page.
  if (hidden) recorder.flush();
  logger.log(hidden ? 'page.hidden' : 'page.shown');
});

/**
 * ?perf: each step of the tour from the game it started with (so a step never depends on how the
 * last ended): on the ranch and in the orchard walking somewhere, in her house, in the barn, in the
 * greenhouse (its beds all ready), in a lesson, and at a wedding of her two (Midnight's joined, in
 * the sandbox).
 */
const tourStart = state;
function tourTo(screen: Screen): void {
  const start = leave(tourStart, data);
  const put = (at: Point): GameState => ({ ...start, hero: { ...start.hero, at, goal: null } });
  const [x, , z] = data.ranch.hero.position;
  switch (screen) {
    case 'orchard':
      state = sendToGround(put(data.walk.areas.orchard.at), standPoint('tap', data), data);
      return;
    case 'home':
      state = insideHome(put(standPoint('house', data)));
      return;
    case 'stable':
      state = insideStable(put(standPoint('stable', data)));
      return;
    case 'greenhouse':
      // Every spot grown ready: the most it ever draws.
      state = { ...insideGreenhouse(put(standPoint('greenhouse', data))), beds: readyBeds(data) };
      for (const bed of data.greenhouse.beds) state = giveCropSeeds(state, bed.crop, data);
      return;
    case 'school':
      state = startLesson(put(standPoint('school', data)), data);
      return;
    case 'wedding': {
      let at = openArch(put(standPoint('arch', data)));
      for (const bride of brides(at).slice(0, 2)) at = pickBride(at, bride.look, data);
      state = at;
      return;
    }
    default:
      state = sendToGround(put([x, z]), standPoint('trough', data), data);
  }
}
const tour = perfLink
  ? new PerfTour({
      plan: data.logs.perf,
      pace: params.has('quick') ? data.logs.perf.quick : 1,
      recorder,
      log: logger,
      goTo: tourTo,
      capPixelRatio: (cap) => {
        view.pixelRatioCap = cap;
      },
      send: () => menu.send(),
      done: () => {
        state = tourStart;
      },
    })
  : null;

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

/** The opening's lines waiting for her unicorn to finish saying hello (nobody talks over it). */
let openingSaying: string[] = [];

/**
 * The opening (queue 31), as the rules move it on: its lines as each step comes (and Dad's
 * nudges), each once her unicorn's done speaking (its hello comes in two: neither half, nor Dad,
 * cuts it off), the gate's creaks and bump, her unicorn looking up from its grazing and greeting
 * her (a happy toss of its head), and each step logged (how long she waited at the last, how many
 * nudges it took). Test hook: <body>'s data-opening is the step it's at.
 */
function showOpening(before: GameState): void {
  openingSaying.push(...openingLines(before, state, data));
  while (openingSaying.length > 0 && voice.speaking !== 'unicorn') {
    const [id, ...rest] = openingSaying;
    openingSaying = rest;
    if (id !== undefined) voice.say(id, state.elapsedS);
  }
  for (const sound of gateSounds(before, state, data)) voice.sound(data.ranch.gate.sounds[sound]);
  const was = before.opening;
  const now = state.opening;
  if (was?.step === now?.step) return;
  if (now?.step === 'look' || now?.step === 'greet') {
    view.perk(state.unicorns[firstIndex(state, data)]?.look);
  }
  if (was) {
    logger.log('opening.step', {
      done: was.step,
      waitedS: Math.round(was.waitS * 10) / 10,
      nudges: was.nudges,
      next: now?.step ?? 'free',
    });
  }
  if (now) document.body.dataset['opening'] = now.step;
  else delete document.body.dataset['opening'];
}
if (state.opening) document.body.dataset['opening'] = state.opening.step;

/**
 * First-time guides (queue 39), as the rules move them on: Dad's lines (each step's, his nudges,
 * the praise), the tray's brush glowing when it's the thing to tap, and each guide's start and end
 * logged. Test hook: <body>'s data-guide is "need:step:part" while one plays.
 */
/** A button's green guide cue (the shared `.cued` ring, pulsing at `strength`), on or off. */
function cueButton(button: HTMLElement | null, on: boolean, strength: number): void {
  if (!button) return;
  if (button.classList.contains('cued') !== on) button.classList.toggle('cued', on);
  if (on) button.style.setProperty('--cue-strength', String(strength));
}

function showGuide(before: GameState): void {
  for (const id of guideLines(before, state, data)) voice.say(id, state.elapsedS);
  const cue = guideCue(state, data);
  const strength = cue?.strength ?? 1;
  const tool = cue?.on === 'brush' || cue?.on === 'shovel' || cue?.on === 'seed' ? cue.on : null;
  tray.cue(tool, strength);
  // (The places' on the page, queue 40: the door out, her mirror's choices, the sticker book's.)
  cueButton(doneButton, cue?.on === 'door', strength);
  for (const button of document.querySelectorAll<HTMLElement>('#mirror-tools [data-wear]')) {
    cueButton(button, cue?.on === 'wear', strength);
  }
  const bookCue = cue?.on === 'picks' || cue?.on === 'ribbon' || cue?.on === 'take' ? cue.on : null;
  stickerBook.cue(bookCue, strength);
  const was = before.guide;
  const now = state.guide;
  if (!was && now) logger.log('guide.start', { need: now.id, unicorn: now.look });
  if (was && !now) {
    // (Or, a place's left part way: dropped, to start again next time she's there.)
    const taught = state.taught.includes(was.id);
    logger.log(taught ? 'guide.done' : 'guide.dropped', {
      need: was.id,
      waitedS: Math.round(was.waitS * 10) / 10,
    });
  }
  const tag = now ? `${now.id}:${now.step}:${now.part}` : undefined;
  if (tag === undefined) delete document.body.dataset['guide'];
  else if (document.body.dataset['guide'] !== tag) document.body.dataset['guide'] = tag;
  showInvite(before);
}

/**
 * The buildings' invites (queue 40): Dad's line as one comes, and each logged as shown and as
 * followed (she's on her way in while it glows). Test hook: <body>'s data-invite names the building
 * glowing.
 */
function showInvite(before: GameState): void {
  for (const id of inviteLines(before, state, data)) voice.say(id, state.elapsedS);
  const was = before.invites.on;
  const now = state.invites.on;
  if (now && !was) {
    logger.log('invite.shown', {
      building: now.id,
      again: before.invites.invited.includes(now.id),
    });
  }
  if (was && !now && state.hero.goal?.spot === was.id) {
    logger.log('invite.followed', { building: was.id, afterS: Math.round(was.s * 10) / 10 });
  }
  if (!now) delete document.body.dataset['invite'];
  else if (document.body.dataset['invite'] !== now.id) document.body.dataset['invite'] = now.id;
}

let last = performance.now();
let ready = false;
/**
 * The sounds of the moment (queue 37): the can's pour while it pours; hooves out on the ranch (not
 * heard from indoors, or while paused); the ranch's music, everywhere but class (the owl's lessons
 * need her ears), ducking while anyone speaks. Test hooks: <body>'s data-music is on or off, and
 * data-sound the last sound played (by its name in `sounds.samples`).
 */
function showSounds(): void {
  if (view.greenhouseHolding.pouring) effects.hold(data.sounds.loops.pour);
  if (!indoors() && !state.paused) {
    const herd = state.unicorns.map((u) => ({
      look: u.look,
      at: u.at,
      foal: isFoal(state, u.look),
    }));
    effects.walk(herd, state.hero.at);
  }
  effects.update(!view.inClass, voice.speaking !== null);
  document.body.dataset['music'] = effects.music ? 'on' : 'off';
  document.body.dataset['sound'] = effects.last ?? '';
}

/**
 * Her unicorns' whinnies (queue 45; src/core/whinny.ts says when): its whinny at its own pitch and
 * its head tossing up in time with it, each logged (who, and why: she came up to it, or now and
 * then). Test hooks: <body>'s data-whinny names the unicorn whinnying while its toss goes, and the
 * `whinny` hook makes one whinny now.
 */
let whinnies = newWhinnies(data);
function whinnyNow(look: string, why: 'near' | 'now' | 'test', pitch: number): void {
  effects.play(data.sounds.whinny.sample, 1, pitch);
  view.whinny(look, pitch);
  logger.log('whinny', { look, why, pitch });
}
function showWhinnies(dtS: number): void {
  const heard = stepWhinnies(whinnies, state, dtS, data);
  whinnies = heard.whinnies;
  if (heard.whinny) whinnyNow(heard.whinny.look, heard.whinny.why, heard.whinny.pitch);
  const tossing = view.whinnying;
  if (tossing === null) delete document.body.dataset['whinny'];
  else if (document.body.dataset['whinny'] !== tossing) document.body.dataset['whinny'] = tossing;
}

function frame(now: number): void {
  const frameMs = now - last;
  const dtS = Math.min(Math.max((now - last) / 1000, 0), data.timing.maxStepS);
  last = now;
  // On the title: the tour, and nothing else (the game stands still: not a step, a save or a word).
  if (touring(dtS)) {
    view.render(state, dtS);
    // Its frame rate, as a screen of its own (the tour draws every place behind the logo).
    recorder.frame(frameMs, 'title', view.stats.pixelRatio);
    if (!ready) {
      ready = true;
      document.body.dataset['view'] = 'ready';
    }
    requestAnimationFrame(frame);
    return;
  }
  openNamingAfterPlay();
  const going = state.hero.goal;
  // What the guides need from the view (queue 39): her unicorns on the screen, and her fork; and
  // the invites (queue 40): the buildings on the screen, and whether anyone's talking.
  state = seeing(state, {
    looks: [...view.onScreen(state)],
    forked: view.forked,
    spots: view.buildingsOnScreen(),
    quiet: voice.speaking === null,
  });
  const before = state;
  // (Behind "turn me" the game waits where it is, as if paused, and carries on when it's gone.)
  if (!turnMe.shown || !ready) state = step(state, dtS, data);
  if (!turnMe.shown) showWeather(dtS);
  showOpening(before);
  showGuide(before);
  showGreeting();
  if (!turnMe.shown) showWhinnies(state.paused ? 0 : dtS);
  // The barn's and the schoolhouse's doors creak as they swing, and bump as they meet.
  for (const building of buildings) {
    const { sounds } = doorOf(building, data);
    for (const sound of doorSoundsOf(before, state, building, data)) voice.sound(sounds[sound]);
  }
  // Test hook: data-arrived names the spot she got to (or the kind of place), the frame she does.
  if (going && !state.hero.goal) {
    document.body.dataset['arrived'] = document.body.dataset['goal'] ?? '';
  }
  showTabs();
  showLevels();
  levelCard.show(state);
  namingCard.show(state);
  askName();
  showRest();
  showWedding();
  showPhotos(dtS);
  showGrowing();
  showPicker();
  showIntro();
  showHearts();
  showCaring();
  showPauseButton();
  showLesson();
  wordLesson.update(state.lesson, view.inClass);
  showBookButton();
  starSwoop.show(state);
  stickerBook.show(state);
  tray.show(state);
  // Paused, the unicorns say nothing.
  if (!state.paused && !turnMe.shown) voice.hear(state, view.onScreen(state));
  showCard();
  showFrame();
  if (state.elapsedS - savedAtS >= data.save.everyS) {
    savedAtS = state.elapsedS;
    save();
  }
  // The owl's beak goes while one of his lines can be heard.
  view.owlSpeaking = voice.speaking === 'owl';
  showSounds();
  // (Paused, the view only draws the frame again, as it was.)
  // (And behind "turn me", as paused: drawn as it was.)
  // (Not the very first frame, which places the camera.)
  view.render(turnMe.shown && ready ? { ...state, paused: true } : state, dtS);
  showMirrorFade(dtS);
  showThinking();
  showRowArrows();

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
  // The log: what changed this frame, and the frame's time on the screen she's on.
  if (state !== seen) {
    watcher.watch(seen, state);
    seen = state;
  }
  const sample = recorder.frame(frameMs, screenNow(), view.stats.pixelRatio);
  tour?.frame(
    Math.min(frameMs, data.logs.recorder.pauseMs) / 1000,
    sample,
    state.paused || turnMe.shown,
  );
  // Test hook: set once the first frame is drawn (the e2e tests wait for it).
  if (!ready) {
    ready = true;
    document.body.dataset['view'] = 'ready';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
