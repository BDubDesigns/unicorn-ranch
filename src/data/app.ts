import type { GameDataInput } from './schema';

// The home-screen app (queue 32, M5): the game installed on her devices from its link, so it opens
// full screen with no browser bar, plays with the Wi-Fi off once it's been loaded, and picks up a
// new deploy the next time it's opened. The build writes the manifest and the offline cache's
// service worker from this (vite.config.ts's homeApp plugin), and tools/icons/ draws the icons.
export const app = {
  // The name an install prompt and the app list show ({hero} is her name, from the hero data), and
  // the label under the icon (home screens cut long names short: Brandon, Dec 12).
  name: "{hero}'s Unicorn Ranch",
  shortName: 'Unicorn Ranch',
  description: 'Look after your unicorns on your own ranch.',
  // Full screen, no bars; a browser that can't do that falls back to standalone (still no URL bar).
  display: 'fullscreen',
  displayOverride: ['fullscreen', 'standalone'],
  // In a browser tab (not installed, or a browser that installs a plain bookmark, like Silk on her
  // Fire tablet), her tap asks the browser for full screen, and asks again on the next tap if she
  // leaves it (a back swipe, a parent's). Brandon, Dec 24: "I can't get it to go full screen in
  // silk internet on her fire tablet. Can't we do it in the game itself?"
  fullscreenOnTap: true,
  // Upright and sideways both: the game lays itself out for either (queue 29).
  orientation: 'any',
  // The bar's colour (where a phone still shows one) and the splash screen's behind the icon:
  // palette names, the game's own sky.
  themeColour: 'sky',
  backgroundColour: 'sky',
  icons: {
    // Where the build and tools/icons/ put them (public/<dir>).
    dir: 'icons',
    // Android and ChromeOS want 192 and 512 (a maskable pair, drawn with its safe padding, for the
    // shapes a launcher cuts), iOS 180 (apple-touch-icon), and the browser tab a small one.
    any: [192, 512],
    maskable: [192, 512],
    apple: 180,
    favicon: 48,
    // How it's drawn (tools/icons/): the portrait tab's view of her first unicorn, that view filling
    // `face` of the icon's width (`maskableFace` on a maskable one, inside the middle 80% a launcher
    // always keeps) and centred `faceDrop` of the width below the middle, the rest of it drawn
    // round it so its neck runs off the edge. Behind it, the sky (a fade from top to bottom) and a
    // rainbow arc centred across it, a bit wider than the icon so its ends run off both sides
    // (Brandon, Dec 12: "a bit bigger than the screen is wide so it looks better"): its outer edge
    // `arcRadius` of the width round a centre `arcDrop` below the middle, each band `bandShare` of
    // the width, from the outside in. The same on the maskable ones (a launcher's crop trims it). A soft shadow round the
    // unicorn keeps its white coat clear of the pale sky. Guesses, for Brandon to judge.
    look: {
      unicorn: 'first',
      sky: ['iconSkyTop', 'sky'],
      bands: [
        'rainbowRed',
        'rainbowOrange',
        'rainbowYellow',
        'rainbowGreen',
        'rainbowBlue',
        'rainbowPurple',
      ],
      arcRadius: 0.62,
      arcDrop: 0.3,
      bandShare: 0.06,
      face: 0.92,
      maskableFace: 0.66,
      faceDrop: 0.1,
      shadow: { colour: 'eyeDark', opacity: 0.35, blurShare: 0.025 },
      // Rendered this big, then each size drawn down from it (smoother edges than drawing small).
      renderPx: 1024,
    },
  },
  offline: {
    // The whole build is kept on the device as the app installs (each new build's files too, but
    // only those it changed): the page, code, models, icons, recordings and the title's song. The
    // page (index.html) still asks the network first, so a new deploy is picked up on the next
    // open, but waits only this long before it opens the copy it has (a slow Wi-Fi shouldn't hold
    // up Christmas morning). Files that keep their name across deploys (the models, the icons) are
    // asked the same way.
    networkTimeoutMs: 3000,
    // Folders in public/ of sound <audio> plays in ranges: the voice's recordings
    // (voice.recordings.dir) and the title's song. Each range is cut from the kept copy.
    media: ['voice', 'music'],
    // Never cached, never answered by the worker: the playtest log's endpoint (functions/api).
    network: ['api'],
    // The caches' names start with this (each build's own, the old ones deleted once it's in).
    cachePrefix: 'ranch',
  },
} satisfies GameDataInput['app'];
