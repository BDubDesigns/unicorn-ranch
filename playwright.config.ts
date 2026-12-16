import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PW_PORT ?? 4173);
const origin = `http://localhost:${String(port)}`;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  // Every test is its own page and save, so CI's shards split by test, not by file.
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  // Every test's limit is at least twice its slowest normal CI time. A runner can run ~1.7× slow
  // for minutes at a time (Dec 12: main's e2e (1) did, and two tests that used 60–80% of their
  // limit timed out on both tries while the same code had passed twice on the PR). So CI's
  // default is 60 s, not Playwright's 30 s; a test that sets its own limit keeps the same rule.
  timeout: process.env.CI ? 60_000 : 30_000,
  // One browser per CI machine: two software-3D browsers on one runner slow each other's frames.
  // Locally in software (PW_SOFTWARE=1) likewise only two at once: the software renderer is
  // itself multi-threaded, so a browser per core starves them all, and every finger move a test
  // sends takes most of a second to land (nothing like CI, or a phone).
  // Locally on the GPU, three at once. Playwright's default is half the cores (11 here), but every
  // browser's startup compiles shaders on the one GPU, so ready took 2.4 s alone, 3.9 s with four
  // starting together and 10 s with twelve (measured Dec 15): past the expect limit, a false
  // failure at the very first wait of a test. Three keeps it near 3 s even when other agents' runs
  // share the machine, and `e2e/ready.ts` gives that first wait a longer limit of its own.
  ...(process.env.CI ? { workers: 1 } : process.env.PW_SOFTWARE ? { workers: 2 } : { workers: 3 }),
  // The shard reporter (qc-kit) records each test's time in CI; it does nothing locally.
  reporter: process.env.CI
    ? [['github'], ['list'], ['@qcfailed/kit/e2e-shards/reporter']]
    : [['list'], ['@qcfailed/kit/e2e-shards/reporter']],
  use: {
    baseURL: origin,
    trace: 'retain-on-failure',
    // Local runs draw 3D on the machine's GPU (ANGLE on Vulkan, as a phone does): about 5× faster
    // than the software renderer, and a machine with no GPU falls back to software anyway. CI's
    // runners have no GPU and stay in software; PW_SOFTWARE=1 does the same locally.
    ...(!process.env.CI &&
      !process.env.PW_SOFTWARE && {
        launchOptions: {
          args: [
            '--use-angle=vulkan',
            '--enable-features=Vulkan',
            '--ignore-gpu-blocklist',
            '--enable-gpu',
          ],
        },
      }),
  },
  // A Pixel 7's screen, drawn at 1x: CI draws 3D in software, and at the phone's own 2.6x (capped
  // to 2 by the game) every frame is four times the pixels, so each step that waits for a frame
  // crawled (a wheel move took 0.75 s) and the valve test ran out of time. One test keeps the
  // phone's real resolution (the first, in app.spec.ts).
  //
  // And a wide screen with a mouse and no touch screen (a Chromebook): the tests tagged @wide (a
  // walk through every view, its aiming and its cards) and wide.spec.ts. Not all of them: drawn in
  // software on CI, 1280 × 800 is nearly three times the phone's pixels, and the whole suite again
  // would more than double the e2e time. (Not the tree shake: drawn in software at this size its
  // moves land 0.4 to 0.6 s apart, as long as a finger held still, so a shake would start over.
  // Its swipe is measured in shares of the screen's short side, the same on any screen.)
  projects: [
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'], deviceScaleFactor: 1 },
      testIgnore: ['wide.spec.ts', 'sideways.spec.ts'],
    },
    {
      name: 'wide-chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
      grep: /@wide/,
      testIgnore: 'sideways.spec.ts',
    },
    // And a phone held sideways (a finger, 640 × 360: the same pixels as upright, so no slower):
    // sideways.spec.ts (every screen's layout, turning the phone mid-chore, "turn me") and the
    // tests tagged @sideways.
    {
      name: 'sideways-chromium',
      use: { ...devices['Pixel 7'], deviceScaleFactor: 1, viewport: { width: 640, height: 360 } },
      grep: /@sideways/,
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${String(port)} --strictPort`,
    port,
    reuseExistingServer: !process.env.CI,
  },
});
