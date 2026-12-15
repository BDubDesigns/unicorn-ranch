import publicBytes from 'virtual:public-bytes';
import { mixer } from './audio/mixer';
import { Song } from './audio/song';
import { fromSettings, volumeLevels } from './core/settings';
import { loadGameData } from './data';
import { shapePage } from './view/page';
import { showTitle, TitleScreen } from './view/title';

// The game starts here (queue 30): the title screen goes up at once, before any 3D (three.js and
// the game's code are still on their way), then the game's code loads behind it (main.ts), filling
// the loading bar as it goes.
//
// Test switches: ?test skips the title (the e2e tests start in the game, as before), as does
// ?notitle (a test without ?test's hooks) and ?perf (the frame-rate tour runs by itself, nobody to
// press Play); ?title shows it even then (the title's own tests). ?title=loading holds it loading (the bar never finishes),
// for screenshots of the bar. ?tourAt=20 starts the tour 20 s in (main.ts).

const params = new URLSearchParams(location.search);
const data = loadGameData();
shapePage(data.scene.page);
// Her volumes (queue 44), before the title's song plays a note (main.ts reads them again, logged).
try {
  const { settings } = fromSettings(localStorage.getItem(data.settings.key), data);
  mixer.set(volumeLevels(settings), data.settings.volume.curve);
} catch {
  // (No storage: full volume, as ever.)
}
const root = document.getElementById('title');
if (!root) throw new Error('Missing #title');
if ((params.has('test') || params.has('notitle') || params.has('perf')) && !params.has('title')) {
  root.hidden = true;
} else {
  // The models the game loads, and how big each is (the build measures them).
  const models = [
    data.unicorn.model,
    ...data.ranch.nature.models.map((name) => `${data.ranch.nature.folder}/${name}.glb`),
  ];
  const expected: Record<string, number> = {};
  for (const path of models) expected[path] = publicBytes[path] ?? 0;
  const title = new TitleScreen(root, data, expected, params.get('title') === 'loading');
  showTitle(title);
  window.addEventListener('resize', () => shapePage(data.scene.page));
  const song = new Song(data.title, import.meta.env.BASE_URL);
  title.listen(song);
  // The song's part of the bar: its first chunk's in and it's playing, or it has to wait for her
  // first tap (it can't load before one where sound isn't allowed).
  void song.start(document).then(() => {
    title.done('song');
  });
}

await import('./main');
