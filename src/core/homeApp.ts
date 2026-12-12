import type { GameData } from '../data';

/**
 * The home-screen app (queue 32): its web app manifest, the icons' files, and how the page is being
 * shown (installed or in the browser). Pure, so the build (vite.config.ts), the icon tool
 * (tools/icons/) and the game share one copy.
 */

/** One icon file: its path inside the site, its size, and what it's for. */
export interface IconFile {
  path: string;
  px: number;
  kind: 'any' | 'maskable' | 'apple' | 'favicon';
}

/** Every icon the app ships (data.app.icons), each a PNG in public/<dir>. */
export function iconFiles(icons: GameData['app']['icons']): IconFile[] {
  const at = (name: string): string => `${icons.dir}/${name}.png`;
  return [
    ...icons.any.map((px) => ({ path: at(`icon-${String(px)}`), px, kind: 'any' as const })),
    ...icons.maskable.map((px) => ({
      path: at(`icon-maskable-${String(px)}`),
      px,
      kind: 'maskable' as const,
    })),
    { path: at('apple-touch-icon'), px: icons.apple, kind: 'apple' },
    { path: at(`favicon-${String(icons.favicon)}`), px: icons.favicon, kind: 'favicon' },
  ];
}

/** A palette colour as CSS hex (#cfe9ff). */
export function hex(colour: number): string {
  return `#${colour.toString(16).padStart(6, '0')}`;
}

/** The app's name, with her name in it. */
export function appName(app: GameData['app'], heroName: string): string {
  return app.name.replaceAll('{hero}', heroName);
}

/**
 * The web app manifest (manifest.webmanifest) for a site at `base`. It always starts at the site's
 * root with no query: installed from a test link (?new, say) it must never open that link again.
 */
export function manifestOf(
  app: GameData['app'],
  heroName: string,
  palette: Readonly<Record<string, number>>,
  base: string,
): Record<string, unknown> {
  const colour = (key: string): string => hex(palette[key] ?? 0);
  return {
    id: base,
    name: appName(app, heroName),
    short_name: app.shortName,
    description: app.description,
    lang: 'en',
    start_url: base,
    scope: base,
    display: app.display,
    display_override: app.displayOverride,
    orientation: app.orientation,
    theme_color: colour(app.themeColour),
    background_color: colour(app.backgroundColour),
    icons: iconFiles(app.icons)
      .filter((icon) => icon.kind === 'any' || icon.kind === 'maskable')
      .map((icon) => ({
        src: `${base}${icon.path}`,
        sizes: `${String(icon.px)}x${String(icon.px)}`,
        type: 'image/png',
        purpose: icon.kind,
      })),
  };
}

/** How the game's running: installed full screen or standalone, or in the browser. */
export type DisplayMode = 'fullscreen' | 'standalone' | 'minimal-ui' | 'browser';

/**
 * Which display mode the page is in, asked of the browser's `(display-mode: …)` media queries
 * (`matches`), and of iOS's `navigator.standalone` (older Safari answers no query for it).
 */
export function displayModeOf(
  matches: (mode: DisplayMode) => boolean,
  iosStandalone: boolean,
): DisplayMode {
  for (const mode of ['fullscreen', 'standalone', 'minimal-ui'] as const) {
    if (matches(mode)) return mode;
  }
  return iosStandalone ? 'standalone' : 'browser';
}
